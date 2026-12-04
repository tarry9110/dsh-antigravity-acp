import { describe, expect, it } from 'vitest';
import { validatePluginPatch, validateSubagentPolicy } from '../src/settings/bridge.js';
import { serverArgs } from '../src/acp/process.js';
import { resolveConfig } from '../src/config.js';

describe('settings validation and portable binary discovery', () => {
  it('validates allowed plugin patch fields and rejects unknown keys', () => {
    const patch = validatePluginPatch({
      command: '',
      autoInstall: true,
      maxActiveToolSessions: 1,
      contextWindow: 1000000,
      maxMcpCatalogBytes: 48000,
      enforceSubagentRoute: true,
      defaultSubagentRoute: {
        provider: 'deepseek-account',
        model: 'deepseek-flash',
        reasoningEffort: 'high',
      },
      commanderProtocolEnabled: true,
      commanderProtocolText: 'Use {{provider}}/{{model}}',
    });
    expect(patch.contextWindow).toBe(1000000);
    expect(patch.defaultSubagentRoute).toEqual({
      provider: 'deepseek-account',
      model: 'deepseek-flash',
      reasoningEffort: 'high',
    });
    expect(() => validatePluginPatch({ unknownField: 1 })).toThrow();
    expect(() =>
      validatePluginPatch({ defaultSubagentRoute: { provider: 'only-provider', model: '' } }),
    ).toThrow();
  });

  it('validates and deduplicates subagent allowlist policy', () => {
    const policy = validateSubagentPolicy({
      enabled: true,
      allowedModels: [
        { provider: 'deepseek-account', model: 'deepseek-flash' },
        { provider: 'deepseek-account', model: 'deepseek-flash' },
      ],
    });
    expect(policy.enabled).toBe(true);
    expect(policy.allowedModels).toEqual([
      { provider: 'deepseek-account', model: 'deepseek-flash' },
    ]);
  });

  it('auto-adds acp and --disable-telemetry for local agy CLI binaries', () => {
    const cfg = resolveConfig();
    expect(serverArgs(cfg, 'C:\\Users\\Demo\\AppData\\Local\\agy\\bin\\agy.exe')).toEqual([
      'acp',
      '--disable-telemetry',
    ]);
    expect(serverArgs(cfg, '/usr/local/bin/agy')).toEqual(['acp', '--disable-telemetry']);
  });
});
