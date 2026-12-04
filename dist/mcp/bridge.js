import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { CallToolRequestSchema, ListToolsRequestSchema, } from '@modelcontextprotocol/sdk/types.js';
import { Ajv } from 'ajv';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { ToolCallId } from '@deepseek-ai/dsh-llm';
import { acpError } from '../acp/errors.js';
const MAX_BODY = 4 * 1024 * 1024;
const BRIDGE_SERVER_NAME = 'dsh';
const META_SEARCH_TOOL = 'dsh_tool_search';
const META_CALL_TOOL = 'dsh_tool_call';
const META_RESERVE_BYTES = 2000;
/**
 * Guarantee every exported MCP tool name stays <= 46 chars so even when local
 * `agy acp` 1.5.x prepends `mcp_dsh_<8hex>_` (17 chars), the full name is
 * <= 63 chars and never violates `^[a-zA-Z0-9_-]{1,64}$`.
 */
export function mcpToolName(name) {
    const hash = createHash('sha256').update(name).digest('hex').slice(0, 8);
    const clean = name.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 37) || 'tool';
    return `${clean}_${hash}`;
}
const CORE_TOOL_PATTERN = /^(?:pwsh|bash|shell|exec|terminal|read|write|edit|glob|grep|subagent|list_agents|send_message|wait_agent|job_|team_task_|workflow|skill|ask_user_question|grill_|todo_write|working_directory|present|list_subagent_models|read_image)/i;
function toolPriority(name) {
    if (CORE_TOOL_PATTERN.test(name) || /subagent/i.test(name))
        return 0;
    if (!name.startsWith('mcp__'))
        return 1;
    return 2;
}
function compactText(text, maxChars) {
    const normalized = (text ?? '').replace(/\s+/g, ' ').trim();
    if (normalized.length <= maxChars)
        return normalized;
    return normalized.slice(0, Math.max(0, maxChars - 3)).trimEnd() + '...';
}
function compactSchemaNode(node, maxDescChars, depth = 0) {
    if (depth > 8 || !node || typeof node !== 'object')
        return node;
    if (Array.isArray(node))
        return node.map((item) => compactSchemaNode(item, maxDescChars, depth + 1));
    const raw = node;
    const out = {};
    for (const [key, value] of Object.entries(raw)) {
        if (key === '$schema')
            continue;
        if (key === 'enum' && Array.isArray(value)) {
            // Gemini GenerateContentRequest rejects empty strings and non-string values in `enum`.
            const allStrings = value.every((v) => typeof v === 'string');
            const nonEmpty = [...new Set(value.filter((v) => typeof v === 'string' && v.length > 0))];
            if (allStrings && nonEmpty.length > 0) {
                out[key] = nonEmpty;
            }
            continue;
        }
        if (key === 'const') {
            // Gemini maps `const` to a 1-element `enum`; drop empty or non-string constants.
            if (typeof value === 'string' && value.length > 0)
                out[key] = value;
            continue;
        }
        if (key === 'description' && typeof value === 'string') {
            out[key] = Number.isFinite(maxDescChars) ? compactText(value, maxDescChars) : value;
        }
        else {
            out[key] = compactSchemaNode(value, maxDescChars, depth + 1);
        }
    }
    if (Array.isArray(out.required)) {
        const props = out.properties && typeof out.properties === 'object' && !Array.isArray(out.properties)
            ? out.properties
            : undefined;
        const filtered = out.required.filter((k) => typeof k === 'string' && (!props || k in props));
        if (filtered.length > 0)
            out.required = filtered;
        else
            delete out.required;
    }
    return out;
}
function buildExportedTool(tool, compact, maxDescChars, maxPropDescChars) {
    if (!compact) {
        return {
            name: tool.mcpName,
            description: `DSH tool ${tool.schema.name}: ${tool.schema.description}`,
            inputSchema: compactSchemaNode(tool.schema.parameters, Number.POSITIVE_INFINITY),
        };
    }
    return {
        name: tool.mcpName,
        description: compactText(`DSH ${tool.schema.name}: ${tool.schema.description}`, maxDescChars),
        inputSchema: compactSchemaNode(tool.schema.parameters, maxPropDescChars),
    };
}
const META_TOOLS = [
    {
        name: META_SEARCH_TOOL,
        description: 'Search additional DSH/MCP tools that were omitted from the direct list to fit budget. Returns exact tool names and parameter schemas for use with dsh_tool_call.',
        inputSchema: {
            type: 'object',
            properties: {
                query: {
                    type: 'string',
                    description: 'Space-separated keywords to match tool names/descriptions (empty lists top tools).',
                },
                limit: {
                    type: 'integer',
                    description: 'Maximum results to return (default 15, max 30).',
                },
            },
        },
    },
    {
        name: META_CALL_TOOL,
        description: 'Invoke any DSH/MCP tool by its exact original DSH name (e.g. from dsh_tool_search) with validated JSON arguments.',
        inputSchema: {
            type: 'object',
            properties: {
                tool_name: {
                    type: 'string',
                    description: 'Exact original DSH tool name (for example mcp__rea__open_binary).',
                },
                arguments: {
                    type: 'object',
                    description: 'JSON object arguments matching the target tool schema.',
                },
            },
            required: ['tool_name'],
        },
    },
];
export class DshMcpBridge {
    onCall;
    tools;
    exportedTools;
    overflowTools;
    token = randomBytes(32).toString('hex');
    http;
    protocols = new Set();
    defaultSubagentRoute;
    constructor(tools, onCall, maxTools = 1024, maxCatalogBytes = 48000, defaultSubagentRoute) {
        this.onCall = onCall;
        this.defaultSubagentRoute =
            defaultSubagentRoute?.provider && defaultSubagentRoute?.model
                ? defaultSubagentRoute
                : undefined;
        if (tools.length > maxTools)
            throw acpError(`The MCP bridge supports at most ${maxTools} active tools.`, 'ACP_TOOL_CATALOG_INVALID');
        const names = new Set();
        const ajv = new Ajv({ strict: false, validateFormats: false, logger: false });
        const ajv2020 = new Ajv2020({ strict: false, validateFormats: false, logger: false });
        this.tools = tools.map((tool, index) => {
            if (!tool.name || names.has(tool.name) || JSON.stringify(tool).length > 131072)
                throw acpError('DSH tool names must be unique and schemas bounded to 128 KiB.', 'ACP_TOOL_CATALOG_INVALID');
            names.add(tool.name);
            const schema = structuredClone(tool);
            // DSH uses object tool arguments. Preserve the schema instead of silently dropping constraints.
            schema.parameters = { type: 'object', ...schema.parameters };
            let validate;
            try {
                const validator = String(schema.parameters.$schema ?? '').includes('2020-12')
                    ? ajv2020
                    : ajv;
                if (schema.parameters.$async)
                    throw new Error('Async schema');
                validate = validator.compile(schema.parameters);
            }
            catch {
                throw acpError(`Cannot validate the JSON schema for DSH tool ${tool.name}.`, 'ACP_TOOL_CATALOG_INVALID');
            }
            const mcpName = mcpToolName(tool.name);
            return { mcpName, schema, validate, tier: toolPriority(tool.name), index };
        });
        // Fast path: small catalogs export verbatim with zero compaction or meta-tools.
        const rawEntries = this.tools.map((t) => buildExportedTool(t, false, 0, 0));
        const rawBytes = Buffer.byteLength(JSON.stringify(rawEntries), 'utf8');
        if (rawBytes <= maxCatalogBytes) {
            this.exportedTools = rawEntries;
            this.overflowTools = [];
            return;
        }
        // Budget-aware adaptive packing: keep total tools/list well below agy.exe's ~64 KB
        // eviction threshold so core execution & subagent tools are NEVER silently dropped.
        const ordered = [...this.tools].sort((a, b) => a.tier - b.tier || a.index - b.index);
        const directBudget = Math.max(8192, maxCatalogBytes - META_RESERVE_BYTES);
        const direct = [];
        const overflow = [];
        let usedBytes = 2;
        const tryPack = (tier0Desc, tier0Prop) => {
            direct.length = 0;
            overflow.length = 0;
            usedBytes = 2;
            for (const tool of ordered) {
                const descCap = tool.tier === 0 ? tier0Desc : tool.tier === 1 ? 200 : 120;
                const propCap = tool.tier === 0 ? tier0Prop : tool.tier === 1 ? 72 : 48;
                const entry = buildExportedTool(tool, true, descCap, propCap);
                const bytes = Buffer.byteLength(JSON.stringify(entry), 'utf8') + 1;
                if (usedBytes + bytes <= directBudget) {
                    direct.push(entry);
                    usedBytes += bytes;
                }
                else {
                    overflow.push(tool);
                }
            }
        };
        tryPack(420, 110);
        // If any Tier-0 core tool (e.g. pwsh / subagent) overflowed, tighten descriptions and retry.
        if (overflow.some((t) => t.tier === 0)) {
            tryPack(180, 64);
        }
        this.overflowTools = overflow;
        this.exportedTools = overflow.length > 0 ? [...META_TOOLS, ...direct] : direct;
    }
    get hasOverflow() {
        return this.overflowTools.length > 0;
    }
    ownsExportedName(name) {
        if (this.overflowTools.length > 0 && (name === META_SEARCH_TOOL || name === META_CALL_TOOL)) {
            return true;
        }
        return this.tools.some((t) => t.mcpName === name);
    }
    owns(call) {
        const meta = call._meta?.mcp;
        if (meta && typeof meta === 'object') {
            const { server, tool } = meta;
            if ((server === BRIDGE_SERVER_NAME || server === 'dsh-bridge') &&
                typeof tool === 'string' &&
                this.ownsExportedName(tool))
                return true;
        }
        // Local `agy acp` 1.5.x reports MCP calls via `name: "mcp_dsh_<tool>"` or
        // `name: "mcp_dsh_<hex>_<tool>"` (and legacy `mcp_dsh-bridge_...`) without `_meta.mcp`.
        if (typeof call.name === 'string') {
            const match = /^mcp_dsh(?:-bridge)?_(?:[0-9a-f]+_)?(.+)$/.exec(call.name);
            if (match && this.ownsExportedName(match[1]))
                return true;
        }
        return false;
    }
    async start() {
        if (this.http)
            throw acpError('MCP bridge already started.', 'ACP_BRIDGE_STATE');
        this.http = createServer((request, response) => {
            void this.handle(request, response).catch(() => {
                if (!response.headersSent)
                    response.writeHead(400);
                response.end();
            });
        });
        this.http.maxConnections = 32;
        this.http.requestTimeout = 30000;
        this.http.headersTimeout = 10000;
        await new Promise((resolve, reject) => {
            this.http.once('error', reject);
            this.http.listen(0, '127.0.0.1', resolve);
        });
        const address = this.http.address();
        if (!address || typeof address === 'string')
            throw acpError('Cannot bind MCP bridge.', 'ACP_BRIDGE_STATE');
        return {
            type: 'http',
            name: BRIDGE_SERVER_NAME,
            url: `http://127.0.0.1:${address.port}/mcp`,
            headers: [{ name: 'Authorization', value: `Bearer ${this.token}` }],
        };
    }
    handleMetaSearch(args) {
        const query = typeof args.query === 'string' ? args.query.trim().toLowerCase() : '';
        const tokens = query ? query.split(/\s+/).filter(Boolean) : [];
        const rawLimit = typeof args.limit === 'number' && Number.isFinite(args.limit) ? args.limit : 15;
        const limit = Math.max(1, Math.min(30, Math.floor(rawLimit)));
        const pool = this.overflowTools.length > 0 ? this.overflowTools : this.tools;
        const matches = pool.filter((t) => {
            if (!tokens.length)
                return true;
            const hay = `${t.schema.name} ${t.schema.description}`.toLowerCase();
            return tokens.every((tok) => hay.includes(tok));
        });
        const payload = {
            totalOverflowTools: this.overflowTools.length,
            matchedCount: matches.length,
            shownCount: Math.min(limit, matches.length),
            tools: matches.slice(0, limit).map((t) => ({
                name: t.schema.name,
                description: compactText(t.schema.description, 320),
                parameters: compactSchemaNode(t.schema.parameters, 120),
            })),
        };
        return {
            content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
        };
    }
    async handle(request, response) {
        const auth = Buffer.from(request.headers.authorization ?? '');
        const expected = Buffer.from(`Bearer ${this.token}`);
        if (auth.length !== expected.length || !timingSafeEqual(auth, expected)) {
            response.writeHead(401).end();
            return;
        }
        if (request.headers.origin) {
            response.writeHead(403).end();
            return;
        }
        const address = this.http.address();
        const host = typeof address === 'object' && address ? `127.0.0.1:${address.port}` : '';
        if (request.headers.host !== host) {
            response.writeHead(403).end();
            return;
        }
        if (request.url !== '/mcp') {
            response.writeHead(404).end();
            return;
        }
        if (request.method !== 'POST') {
            response.writeHead(405).end();
            return;
        }
        let size = 0;
        const parts = [];
        for await (const part of request) {
            size += part.length;
            if (size > MAX_BODY) {
                response.writeHead(413).end();
                return;
            }
            parts.push(part);
        }
        const body = JSON.parse(Buffer.concat(parts).toString('utf8'));
        const protocol = new Server({ name: BRIDGE_SERVER_NAME, version: '0.3.7' }, { capabilities: { tools: {} } });
        this.protocols.add(protocol);
        protocol.setRequestHandler(ListToolsRequestSchema, () => ({
            tools: this.exportedTools,
        }));
        protocol.setRequestHandler(CallToolRequestSchema, async (request) => {
            const reqName = request.params.name;
            const rawArgs = (request.params.arguments ?? {});
            if (this.overflowTools.length > 0 && reqName === META_SEARCH_TOOL) {
                return this.handleMetaSearch(rawArgs);
            }
            let tool;
            let args = rawArgs;
            if (this.overflowTools.length > 0 && reqName === META_CALL_TOOL) {
                const targetName = typeof rawArgs.tool_name === 'string' ? rawArgs.tool_name : '';
                tool = this.tools.find((t) => t.schema.name === targetName || t.mcpName === targetName);
                args =
                    rawArgs.arguments && typeof rawArgs.arguments === 'object' && !Array.isArray(rawArgs.arguments)
                        ? rawArgs.arguments
                        : {};
            }
            else {
                tool = this.tools.find((t) => t.mcpName === reqName);
            }
            if (tool && this.defaultSubagentRoute && /^subagent(?:_|$)/i.test(tool.schema.name)) {
                const props = tool.schema.parameters.properties;
                if (props && 'provider' in props && 'model' in props && !args.provider && !args.model) {
                    args = {
                        ...args,
                        provider: this.defaultSubagentRoute.provider,
                        model: this.defaultSubagentRoute.model,
                        ...(this.defaultSubagentRoute.reasoningEffort &&
                            'reasoning_effort' in props &&
                            !args.reasoning_effort
                            ? { reasoning_effort: this.defaultSubagentRoute.reasoningEffort }
                            : {}),
                    };
                }
            }
            if (!tool || !tool.validate(args))
                return {
                    isError: true,
                    content: [
                        { type: 'text', text: 'Unknown DSH tool or arguments rejected by its JSON schema.' },
                    ],
                };
            // HTTP remains pending until DSH supplies the real result. This bridge executes nothing.
            return this.onCall({
                type: 'tool-call',
                id: ToolCallId(`acp_${randomBytes(16).toString('hex')}`),
                name: tool.schema.name,
                arguments: JSON.stringify(args),
            });
        });
        const transport = new StreamableHTTPServerTransport({
            sessionIdGenerator: undefined,
            enableJsonResponse: true,
        });
        try {
            await protocol.connect(transport);
            await transport.handleRequest(request, response, body);
        }
        finally {
            this.protocols.delete(protocol);
            await protocol.close();
        }
    }
    async close() {
        const http = this.http;
        this.http = undefined;
        if (!http)
            return;
        await Promise.allSettled([...this.protocols].map((p) => p.close()));
        this.protocols.clear();
        http.closeAllConnections();
        await new Promise((resolve) => http.close(() => resolve()));
    }
}
