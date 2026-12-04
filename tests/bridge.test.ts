import { afterEach, describe, expect, it } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { DshMcpBridge } from '../src/mcp/bridge.js';
const live: DshMcpBridge[] = [];
const clients: Client[] = [];
afterEach(async () => {
  await Promise.all(clients.splice(0).map((c) => c.close()));
  await Promise.all(live.splice(0).map((b) => b.close()));
});
async function fixture(
  onCall = async (call: { name: string; arguments: string }) => ({
    content: [{ type: 'text' as const, text: call.name + call.arguments }],
  }),
) {
  const bridge = new DshMcpBridge(
    [
      {
        name: 'workspace.read',
        description: 'Read a file',
        parameters: {
          type: 'object',
          properties: { path: { type: 'string' } },
          required: ['path'],
          additionalProperties: false,
        },
      },
    ],
    onCall,
  );
  live.push(bridge);
  const descriptor = await bridge.start();
  const client = new Client({ name: 'test', version: '1' });
  clients.push(client);
  await client.connect(
    new StreamableHTTPClientTransport(new URL(descriptor.url), {
      requestInit: {
        headers: Object.fromEntries(descriptor.headers.map((h) => [h.name, h.value])),
      },
    }),
  );
  return { bridge, client, descriptor };
}
describe('local MCP bridge', () => {
  it('preserves the DSH tool name and exact arguments across an official MCP transport', async () => {
    const { client } = await fixture();
    const { tools } = await client.listTools();
    expect(tools).toHaveLength(1);
    const result = await client.callTool({ name: tools[0]!.name, arguments: { path: 'α.txt' } });
    expect(result.content).toEqual([{ type: 'text', text: 'workspace.read{"path":"α.txt"}' }]);
  });
  it('rejects invalid arguments without dispatching a harness call', async () => {
    let count = 0;
    const { client } = await fixture(async () => {
      count++;
      return { content: [] };
    });
    const { tools } = await client.listTools();
    expect((await client.callTool({ name: tools[0]!.name, arguments: { path: 7 } })).isError).toBe(
      true,
    );
    expect((await client.callTool({ name: 'unknown', arguments: {} })).isError).toBe(true);
    expect(count).toBe(0);
  });
  it('authenticates every request and rejects browser origins', async () => {
    const { descriptor } = await fixture();
    expect((await fetch(descriptor.url, { method: 'POST' })).status).toBe(401);
    expect(
      (
        await fetch(descriptor.url, {
          method: 'POST',
          headers: {
            ...Object.fromEntries(descriptor.headers.map((h) => [h.name, h.value])),
            Origin: 'https://example.org',
          },
        })
      ).status,
    ).toBe(403);
  });
  it('requires exact official MCP metadata for permission routing', async () => {
    const { bridge, client } = await fixture();
    const name = (await client.listTools()).tools[0]!.name;
    expect(
      bridge.owns({ _meta: { mcp: { server: 'dsh-bridge', tool: name }, is_mcp_tool_call: true } }),
    ).toBe(true);
    expect(bridge.owns({ name: `mcp_dsh_${name}` })).toBe(true);
    expect(bridge.owns({ name: `mcp_dsh_cee199ad_${name}` })).toBe(true);
    expect(bridge.owns({ name: `mcp_dsh-bridge_${name}` })).toBe(true);
    expect(bridge.owns({ name: `mcp_dsh-bridge_cee199ad_${name}` })).toBe(true);
    expect(bridge.owns({ name: `mcp_evil_${name}` })).toBe(false);
    expect(bridge.owns({ name: 'mcp_dsh-bridge_unknown' })).toBe(false);
    expect(bridge.owns({ _meta: { mcp: { server: 'evil', tool: name } } })).toBe(false);
    expect(bridge.owns({ title: `dsh-bridge_${name}` })).toBe(false);
  });
  it('injects defaultSubagentRoute when Antigravity omits provider/model on subagent calls', async () => {
    const called: { name: string; arguments: string }[] = [];
    const b = new DshMcpBridge(
      [
        {
          name: 'subagent',
          description: 'Delegate task',
          parameters: {
            type: 'object',
            properties: {
              prompt: { type: 'string' },
              provider: { type: 'string' },
              model: { type: 'string' },
              reasoning_effort: { type: 'string' },
            },
            required: ['prompt'],
            additionalProperties: false,
          },
        },
      ],
      async (call) => {
        called.push({ name: call.name, arguments: call.arguments });
        return { content: [{ type: 'text' as const, text: 'ok' }] };
      },
      1024,
      48000,
      { provider: 'deepseek-account', model: 'deepseek-flash', reasoningEffort: 'high' },
    );
    live.push(b);
    const descriptor = await b.start();
    const client = new Client({ name: 'test', version: '1' });
    clients.push(client);
    await client.connect(
      new StreamableHTTPClientTransport(new URL(descriptor.url), {
        requestInit: {
          headers: Object.fromEntries(descriptor.headers.map((h) => [h.name, h.value])),
        },
      }),
    );
    const { tools } = await client.listTools();
    await client.callTool({ name: tools[0]!.name, arguments: { prompt: 'do work' } });
    expect(JSON.parse(called[0]!.arguments)).toEqual({
      prompt: 'do work',
      provider: 'deepseek-account',
      model: 'deepseek-flash',
      reasoning_effort: 'high',
    });
  });
  it('sanitizes empty-string enums and empty const values in exported MCP schemas while preserving Ajv validation', async () => {
    const b = new DshMcpBridge(
      [
        {
          name: 'cite_format',
          description: 'Format citation',
          parameters: {
            type: 'object',
            properties: {
              style: { type: 'string', enum: ['', 'apa', 'mla'] },
              onlyEmpty: { type: 'string', enum: [''] },
              emptyConst: { type: 'string', const: '' },
              numEnum: { type: 'integer', enum: [1, 2, 3] },
            },
            required: ['style', 'missing_prop'],
          },
        },
      ],
      async (call) => ({ content: [{ type: 'text' as const, text: call.arguments }] }),
    );
    live.push(b);
    const descriptor = await b.start();
    const client = new Client({ name: 'test', version: '1' });
    clients.push(client);
    await client.connect(
      new StreamableHTTPClientTransport(new URL(descriptor.url), {
        requestInit: {
          headers: Object.fromEntries(descriptor.headers.map((h) => [h.name, h.value])),
        },
      }),
    );
    const { tools } = await client.listTools();
    const props = (tools[0]!.inputSchema as { properties: Record<string, Record<string, unknown>>; required?: string[] });
    expect(props.properties.style!.enum).toEqual(['apa', 'mla']);
    expect(props.properties.onlyEmpty!.enum).toBeUndefined();
    expect(props.properties.emptyConst!.const).toBeUndefined();
    expect(props.properties.numEnum!.enum).toBeUndefined();
    expect(props.required).toEqual(['style']);
  });
  it('keeps every exported tool name <= 46 chars so agy 1.5.x full name stays <= 63 chars', async () => {
    const longName = 'mcp__rea__verify_managed_native_boundaries_and_reconstruction_obligations';
    const b = new DshMcpBridge(
      [{ name: longName, description: 'Long name test', parameters: { type: 'object' } }],
      async () => ({ content: [] }),
    );
    live.push(b);
    expect(b.tools[0]!.mcpName.length).toBeLessThanOrEqual(46);
    expect(`mcp_dsh_8b4651bc_${b.tools[0]!.mcpName}`.length).toBeLessThanOrEqual(63);
  });
  it('prioritizes core/subagent tools and exposes overflow tools via dsh_tool_search + dsh_tool_call', async () => {
    const called: { name: string; arguments: string }[] = [];
    const manyTools = [
      ...Array.from({ length: 120 }, (_, i) => ({
        name: `mcp__rea__analyze_very_specific_binary_artifact_${i}`,
        description: `Reverse engineering tool #${i} ` + 'x'.repeat(500),
        parameters: {
          type: 'object',
          properties: { target: { type: 'string', description: 'Binary path ' + 'y'.repeat(150) } },
          required: ['target'],
          additionalProperties: false,
        },
      })),
      {
        name: 'pwsh',
        description: 'Run PowerShell commands ' + 'p'.repeat(4000),
        parameters: { type: 'object', properties: { command: { type: 'string' } }, required: ['command'] },
      },
      {
        name: 'subagent',
        description: 'Delegate tasks to subagent ' + 's'.repeat(4000),
        parameters: { type: 'object', properties: { prompt: { type: 'string' } }, required: ['prompt'] },
      },
      {
        name: 'custom_subagent_reviewer',
        description: 'Custom reviewer subagent',
        parameters: { type: 'object', properties: { prompt: { type: 'string' } } },
      },
    ];
    const b = new DshMcpBridge(
      manyTools,
      async (call) => {
        called.push({ name: call.name, arguments: call.arguments });
        return { content: [{ type: 'text' as const, text: `RAN:${call.name}` }] };
      },
      1024,
      12000,
    );
    live.push(b);
    const descriptor = await b.start();
    const client = new Client({ name: 'test', version: '1' });
    clients.push(client);
    await client.connect(
      new StreamableHTTPClientTransport(new URL(descriptor.url), {
        requestInit: {
          headers: Object.fromEntries(descriptor.headers.map((h) => [h.name, h.value])),
        },
      }),
    );
    const { tools } = await client.listTools();
    const listBytes = Buffer.byteLength(JSON.stringify(tools), 'utf8');
    expect(listBytes).toBeLessThanOrEqual(12000);
    const exportedNames = tools.map((t) => t.name);
    expect(exportedNames).toContain('dsh_tool_search');
    expect(exportedNames).toContain('dsh_tool_call');
    expect(exportedNames.some((n) => n.startsWith('pwsh_'))).toBe(true);
    expect(exportedNames.some((n) => n.startsWith('subagent_'))).toBe(true);
    expect(exportedNames.some((n) => n.startsWith('custom_subagent_reviewer_'))).toBe(true);
    expect(b.owns({ name: 'mcp_dsh_8b4651bc_dsh_tool_search' })).toBe(true);
    expect(b.owns({ name: 'mcp_dsh_8b4651bc_dsh_tool_call' })).toBe(true);

    // Search overflow tool locally (zero DSH dispatch)
    const searchRes = await client.callTool({
      name: 'dsh_tool_search',
      arguments: { query: 'artifact_119' },
    });
    expect(called).toHaveLength(0);
    const parsed = JSON.parse((searchRes.content as { text: string }[])[0]!.text);
    expect(parsed.tools[0].name).toBe('mcp__rea__analyze_very_specific_binary_artifact_119');

    // Invoke overflow tool via dsh_tool_call -> dispatches real DSH name with Ajv validation
    const badRes = await client.callTool({
      name: 'dsh_tool_call',
      arguments: { tool_name: 'mcp__rea__analyze_very_specific_binary_artifact_119', arguments: {} },
    });
    expect(badRes.isError).toBe(true);
    expect(called).toHaveLength(0);

    const okRes = await client.callTool({
      name: 'dsh_tool_call',
      arguments: {
        tool_name: 'mcp__rea__analyze_very_specific_binary_artifact_119',
        arguments: { target: 'app.exe' },
      },
    });
    expect(okRes.isError).toBeFalsy();
    expect(called).toEqual([
      {
        name: 'mcp__rea__analyze_very_specific_binary_artifact_119',
        arguments: '{"target":"app.exe"}',
      },
    ]);
  });
  it('creates distinct names for colliding normalized DSH names and rejects duplicate names', async () => {
    const b = new DshMcpBridge(
      ['a.b', 'a_b'].map((name) => ({ name, description: name, parameters: { type: 'object' } })),
      async () => ({ content: [] }),
    );
    live.push(b);
    expect(new Set(b.tools.map((t) => t.mcpName)).size).toBe(2);
    expect(
      () =>
        new DshMcpBridge(
          [
            { name: 'x', description: '', parameters: {} },
            { name: 'x', description: '', parameters: {} },
          ],
          async () => ({ content: [] }),
        ),
    ).toThrow();
  });
});
