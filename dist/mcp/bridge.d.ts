import { type CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { type ValidateFunction } from 'ajv';
import { type ToolSchema, type ToolCallBlock } from '@deepseek-ai/dsh-llm';
import type { McpServerHttp } from '@agentclientprotocol/sdk';
import type { DefaultSubagentRoute } from '../config.js';
/**
 * Guarantee every exported MCP tool name stays <= 46 chars so even when local
 * `agy acp` 1.5.x prepends `mcp_dsh_<8hex>_` (17 chars), the full name is
 * <= 63 chars and never violates `^[a-zA-Z0-9_-]{1,64}$`.
 */
export declare function mcpToolName(name: string): string;
interface CompiledTool {
    mcpName: string;
    schema: ToolSchema;
    validate: ValidateFunction;
    tier: number;
    index: number;
}
interface ExportedTool {
    name: string;
    description: string;
    inputSchema: {
        type: 'object';
        [key: string]: unknown;
    };
}
export declare class DshMcpBridge {
    private onCall;
    readonly tools: CompiledTool[];
    readonly exportedTools: ExportedTool[];
    readonly overflowTools: CompiledTool[];
    private token;
    private http?;
    private protocols;
    private defaultSubagentRoute?;
    constructor(tools: readonly ToolSchema[], onCall: (call: ToolCallBlock) => Promise<CallToolResult>, maxTools?: number, maxCatalogBytes?: number, defaultSubagentRoute?: DefaultSubagentRoute);
    get hasOverflow(): boolean;
    private ownsExportedName;
    owns(call: {
        _meta?: Record<string, unknown> | null;
        name?: string | null;
        title?: string | null;
    }): boolean;
    start(): Promise<McpServerHttp & {
        type: 'http';
    }>;
    private handleMetaSearch;
    private handle;
    close(): Promise<void>;
}
export {};
