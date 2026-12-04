import { createHash } from 'node:crypto';
import type { Context } from '@deepseek-ai/cordis';
import type { SubprocessRuntime } from '@deepseek-ai/dsh-subprocess';
import type { AntigravityAcpAdapter } from '../adapter.js';
import {
  DEFAULT_COMMANDER_PROTOCOL,
  resolveConfig,
  type Config,
  type DefaultSubagentRoute,
} from '../config.js';
import { resolveCommand } from '../acp/process.js';

export const SETTINGS_CHANNEL = '/dsh-antigravity-acp-settings';

interface ConfigEntryLike {
  options: { id?: string; name?: string };
  fiber?: { config?: Record<string, unknown> };
}

interface ConfigRowLike {
  entry: ConfigEntryLike;
  inherited?: Record<string, unknown>;
  override?: Record<string, unknown>;
}

interface ConfigEditorLike {
  configuration(): ConfigRowLike[];
  edit(
    entry: ConfigEntryLike,
    updater: (current: Record<string, unknown>) => Record<string, unknown>,
  ): Promise<void>;
}

interface ConnectionPeerLike {
  principal?: { kind?: string };
  signal?: AbortSignal;
}

interface ConnectionLike {
  browserPeer?: ConnectionPeerLike;
  rpc: {
    handle(
      channel: string,
      handler: (
        endpoint: string,
        payload: unknown,
        signal: AbortSignal,
        peer?: ConnectionPeerLike,
      ) => Promise<{
        ok: boolean;
        value?: unknown;
        error?: { code: string; message: string; details: Record<string, unknown> };
      }>,
    ): () => void;
  };
}

interface AllowedModelEntry {
  provider: string;
  model: string;
}

const MANAGED_KEYS = [
  'command',
  'args',
  'autoInstall',
  'defaultModel',
  'toolPolicy',
  'maxBridgeTools',
  'maxMcpCatalogBytes',
  'contextWindow',
  'maxActiveToolSessions',
  'idleProcessTimeoutMs',
  'timeoutMs',
  'toolTimeoutMs',
  'enforceSubagentRoute',
  'defaultSubagentRoute',
  'commanderProtocolEnabled',
  'commanderProtocolText',
] as const;

function invalid(message: string): never {
  throw Object.assign(new Error(message), { code: 'INVALID_INPUT' });
}

function asObject(value: unknown, label = '请求'): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    invalid(`${label}必须是对象`);
  }
  return value as Record<string, unknown>;
}

function fingerprintRevision(row: ConfigRowLike): number {
  const fp = JSON.stringify([row.inherited ?? null, row.override ?? null, row.entry.fiber?.config ?? null]);
  return Number.parseInt(createHash('sha256').update(fp).digest('hex').slice(0, 12), 16);
}

function findPluginRow(editor: ConfigEditorLike): ConfigRowLike {
  const rows = editor
    .configuration()
    .filter(
      (row) =>
        row.entry.options.name === 'dsh-antigravity-acp' ||
        row.entry.options.id === 'llm-antigravity-acp',
    );
  if (rows.length !== 1) {
    throw Object.assign(new Error('设置入口需要唯一的已激活 Antigravity ACP 插件实例'), {
      code: 'NOT_READY',
    });
  }
  return rows[0]!;
}

function findSubagentPolicyRow(editor: ConfigEditorLike): ConfigRowLike | undefined {
  return editor
    .configuration()
    .find(
      (row) =>
        row.entry.options.id === 'subagent-model-selection-settings' ||
        row.entry.options.name === '@deepseek-ai/dsh-tool-subagent/model-selection-settings',
    );
}

function pickManagedConfig(config: Config): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of MANAGED_KEYS) {
    out[key] = config[key];
  }
  return out;
}

export function validatePluginPatch(raw: unknown): Partial<Config> {
  const input = asObject(raw, '配置补丁');
  const allowed = new Set<string>(MANAGED_KEYS);
  for (const key of Object.keys(input)) {
    if (!allowed.has(key)) invalid(`不支持的配置字段：${key}`);
  }
  const patch: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (key === 'command' || key === 'defaultModel') {
      if (typeof value !== 'string' || value.length > 1024) invalid(`${key} 必须是字符串`);
      patch[key] = value.trim();
    } else if (key === 'commanderProtocolText') {
      if (typeof value !== 'string' || value.length > 32000)
        invalid('协作规范文本长度不能超过 32000 字符');
      patch[key] = value;
    } else if (key === 'args') {
      if (
        !Array.isArray(value) ||
        value.length > 32 ||
        value.some((v) => typeof v !== 'string' || v.length > 256)
      ) {
        invalid('args 必须是字符串数组');
      }
      patch[key] = value.map((v) => (v as string).trim()).filter(Boolean);
    } else if (
      key === 'autoInstall' ||
      key === 'enforceSubagentRoute' ||
      key === 'commanderProtocolEnabled'
    ) {
      if (typeof value !== 'boolean') invalid(`${key} 必须是布尔值`);
      patch[key] = value;
    } else if (key === 'toolPolicy') {
      if (value !== 'bridge' && value !== 'text-only' && value !== 'reject') {
        invalid('toolPolicy 仅支持 bridge / text-only / reject');
      }
      patch[key] = value;
    } else if (key === 'defaultSubagentRoute') {
      const route = asObject(value, 'defaultSubagentRoute');
      const provider = typeof route.provider === 'string' ? route.provider.trim() : '';
      const model = typeof route.model === 'string' ? route.model.trim() : '';
      const reasoningEffort =
        typeof route.reasoningEffort === 'string' ? route.reasoningEffort.trim() : '';
      if ((provider && !model) || (!provider && model)) {
        invalid('子代理默认路由的 provider 和 model 必须同时填写或同时留空');
      }
      patch[key] = { provider, model, reasoningEffort } satisfies DefaultSubagentRoute;
    } else {
      if (typeof value !== 'number' || !Number.isSafeInteger(value) || value <= 0) {
        invalid(`${key} 必须是正整数`);
      }
      if (key === 'maxActiveToolSessions' && value > 32)
        invalid('maxActiveToolSessions 不能超过 32');
      if (key === 'maxBridgeTools' && value > 4096) invalid('maxBridgeTools 不能超过 4096');
      if (key === 'maxMcpCatalogBytes' && (value < 8192 || value > 200000))
        invalid('maxMcpCatalogBytes 须在 8192 ~ 200000 之间');
      if (key === 'contextWindow' && value < 32768) invalid('contextWindow 不能小于 32768');
      patch[key] = value;
    }
  }
  // Run full config schema validator against merged defaults to guarantee consistency.
  resolveConfig(patch as Partial<Config>);
  return patch as Partial<Config>;
}

export function validateSubagentPolicy(raw: unknown): {
  enabled: boolean;
  allowedModels: AllowedModelEntry[];
} {
  const obj = asObject(raw, '子代理白名单配置');
  if (typeof obj.enabled !== 'boolean') invalid('subagentPolicy.enabled 必须是布尔值');
  if (!Array.isArray(obj.allowedModels) || obj.allowedModels.length > 64) {
    invalid('subagentPolicy.allowedModels 必须是数组');
  }
  const seen = new Set<string>();
  const allowedModels: AllowedModelEntry[] = [];
  for (const item of obj.allowedModels) {
    const entry = asObject(item, '白名单项');
    const provider = typeof entry.provider === 'string' ? entry.provider.trim() : '';
    const model = typeof entry.model === 'string' ? entry.model.trim() : '';
    if (!provider || !model) invalid('白名单项的 provider 与 model 不能为空');
    const key = `${provider}/${model}`;
    if (!seen.has(key)) {
      seen.add(key);
      allowedModels.push({ provider, model });
    }
  }
  return { enabled: obj.enabled, allowedModels };
}

async function listAvailableSubagentModels(
  ctx: Context,
  excludeProvider: string,
): Promise<{ provider: string; providerName: string; model: string; modelName: string }[]> {
  const llm = (
    ctx as unknown as {
      llm?: {
        listProviders?: () => { id: string; name?: string }[];
        listModels?: (provider: string) => Promise<readonly { id: string; name?: string }[]>;
      };
    }
  ).llm;
  if (!llm?.listProviders || !llm?.listModels) return [];
  const providers = llm.listProviders().filter((p) => p.id !== excludeProvider);
  const results: { provider: string; providerName: string; model: string; modelName: string }[] = [];
  await Promise.all(
    providers.map(async (p) => {
      try {
        const models = await Promise.race([
          llm.listModels!(p.id),
          new Promise<readonly { id: string; name?: string }[]>((resolve) =>
            setTimeout(() => resolve([]), 3000),
          ),
        ]);
        for (const m of models) {
          results.push({
            provider: p.id,
            providerName: p.name ?? p.id,
            model: m.id,
            modelName: m.name ?? m.id,
          });
        }
      } catch {
        // Ignore unavailable providers when building UI dropdown.
      }
    }),
  );
  return results.sort((a, b) =>
    `${a.provider}/${a.model}`.localeCompare(`${b.provider}/${b.model}`),
  );
}

async function detectLocalBinary(
  config: Config,
  runtime: SubprocessRuntime,
  signal: AbortSignal,
): Promise<{ found: boolean; path: string }> {
  try {
    const path = await resolveCommand({ ...config, autoInstall: false }, runtime, signal);
    return { found: true, path };
  } catch {
    return { found: false, path: '' };
  }
}

export function installSettingsBridge(
  ctx: Context,
  adapter: AntigravityAcpAdapter,
  runtime: SubprocessRuntime,
): void {
  const anyCtx = ctx as unknown as {
    inject(deps: string[], callback: (scoped: Record<string, unknown>) => void): void;
  };
  anyCtx.inject(['configEditor'], (editorScope) => {
    const editor = (editorScope.get as (k: string) => ConfigEditorLike | undefined)?.(
      'configEditor',
    );
    if (!editor || typeof editor.configuration !== 'function' || typeof editor.edit !== 'function')
      return;
    const injectInner = editorScope.inject as (
      deps: string[],
      callback: (scoped: Record<string, unknown>) => void,
    ) => void;
    injectInner.call(editorScope, ['connection', 'webServer'], (scoped) => {
      const webServer = (scoped.get as (k: string) => unknown)?.('webServer');
      const extended = (
        scoped.extend as (props: Record<string, unknown>) => { connection?: ConnectionLike }
      )?.({ webServer });
      const connection = extended?.connection;
      if (!connection?.rpc?.handle) return;

      const handler = async (
        endpoint: string,
        payload: unknown,
        signal: AbortSignal,
        peer?: ConnectionPeerLike,
      ) => {
        try {
          if (!peer || peer !== connection.browserPeer || peer.principal?.kind !== 'owner') {
            return {
              ok: false,
              error: {
                code: 'FORBIDDEN',
                message: '仅宿主所有者的浏览器可以管理 Antigravity ACP 设置',
                details: {},
              },
            };
          }
          if (signal.aborted || peer.signal?.aborted) {
            throw Object.assign(new Error('请求已取消'), { code: 'ABORTED' });
          }

          if (endpoint === 'read') {
            const row = findPluginRow(editor);
            const rawCfg = row.entry.fiber?.config ?? { ...row.inherited, ...row.override };
            const resolved = resolveConfig(rawCfg as Partial<Config>);
            const subRow = findSubagentPolicyRow(editor);
            const subVal = subRow
              ? (subRow.entry.fiber?.config ?? { ...subRow.inherited, ...subRow.override })
              : undefined;
            const [availableModels, detectedBinary] = await Promise.all([
              listAvailableSubagentModels(ctx, resolved.provider),
              detectLocalBinary(resolved, runtime, signal),
            ]);
            return {
              ok: true,
              value: {
                config: pickManagedConfig(resolved),
                revision: fingerprintRevision(row),
                defaultProtocolTemplate: DEFAULT_COMMANDER_PROTOCOL,
                diagnostics: {
                  ...adapter.diagnostics(),
                  provider: resolved.provider,
                  detectedBinary,
                },
                availableModels,
                subagentPolicy: subRow
                  ? {
                      available: true,
                      enabled: Boolean(subVal?.enabled),
                      allowedModels: Array.isArray(subVal?.allowedModels)
                        ? subVal.allowedModels
                        : [],
                      revision: fingerprintRevision(subRow),
                    }
                  : { available: false, enabled: false, allowedModels: [], revision: 0 },
              },
            };
          }

          if (endpoint === 'save') {
            const data = asObject(payload, '保存请求');
            const revision = data.revision;
            if (typeof revision !== 'number' || !Number.isInteger(revision) || revision < 0) {
              invalid('配置 revision 无效');
            }
            const patch = validatePluginPatch(data.patch);
            const row = findPluginRow(editor);
            if (fingerprintRevision(row) !== revision) {
              throw Object.assign(new Error('设置已被其他页面修改，请重新载入'), {
                code: 'REVISION_CONFLICT',
              });
            }
            await editor.edit(row.entry, (current) => {
              const latest = findPluginRow(editor);
              if (fingerprintRevision(latest) !== revision) {
                throw Object.assign(new Error('设置已被其他页面修改，请重新载入'), {
                  code: 'REVISION_CONFLICT',
                });
              }
              return { ...current, ...patch };
            });

            if (data.subagentPolicy !== undefined) {
              const policy = validateSubagentPolicy(data.subagentPolicy);
              const subRow = findSubagentPolicyRow(editor);
              if (subRow) {
                await editor.edit(subRow.entry, (current) => ({
                  ...current,
                  enabled: policy.enabled,
                  allowedModels: policy.allowedModels,
                }));
              }
            }
            return { ok: true, value: { saved: true } };
          }

          invalid(`未知设置操作：${endpoint}`);
        } catch (error) {
          const detail = error as { code?: unknown; message?: unknown };
          return {
            ok: false,
            error: {
              code: typeof detail.code === 'string' ? detail.code : 'SETTINGS_ERROR',
              message: typeof detail.message === 'string' ? detail.message : '设置操作失败',
              details: {},
            },
          };
        }
      };

      const effect = scoped.effect as (fn: () => () => void, label?: string) => void;
      effect.call(
        scoped,
        () => connection.rpc.handle(SETTINGS_CHANNEL, handler),
        'dsh-antigravity-acp: settings owner RPC',
      );
    });
  });
}
