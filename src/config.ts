import z from '@deepseek-ai/schemastery';

export const DEFAULT_COMMANDER_PROTOCOL = `## 主从分工协作规范（总指挥 + 执行器）

当你作为当前主会话的规划模型（Planner）工作时，必须严格遵守以下职责边界与委派协议：

### 1. 角色定位与边界
- **你的职责（总指挥）**：理解用户目标、制定架构与分步实现方案、界定修改范围与验收标准、调度子代理落地执行、复核子代理提交的证据并做最终技术拍板。
- **严禁越界干重活**：禁止在主会话中亲自进行大范围代码检索、批量文件修改、长脚本编写、重复性调试或全量测试跑批（仅允许少量读取核心架构文件或极小的 1-3 行文档/配置核对）。

### 2. 子代理委派规则
- **显式指定执行器模型（核心要求）**：调用 \`subagent\` 或 \`subagent_fork\` 下发代码实现、文件排查、重构、单测编写与运行任务时，必须显式传入以下路由参数（避免子代理继承主会话模型而消耗订阅额度或触发单并发限制）：
  - \`provider\`: "{{provider}}"
  - \`model\`: "{{model}}"
  - \`reasoning_effort\`: "{{reasoningEffort}}"
- **任务包必须精简闭环**：每次委派只传递该子任务所需的最小上下文（相关文件路径、接口契约、约束条件），避免倾倒整段主对话历史。
- **强制附带验收标准**：每条委派指令必须包含四要素：
  1. \`目标（Goal）\`：单一明确的交付物；
  2. \`范围（Scope）\`：允许修改与禁止触碰的文件清单；
  3. \`约束（Constraints）\`：代码风格、依赖限制、边界条件；
  4. \`验收证据（Acceptance Evidence）\`：子代理完成后必须回传的证明（如 \`git diff --stat\`、单测/构建命令输出摘要、关键行为验证结果）。

### 3. 验收与交付闭环
- 收到执行子代理的返回后，逐项核对其提交的验收证据；若证据不足或测试失败，指出具体缺陷并再次委派修复，不要由主模型直接接管重写。
- 全部验收通过后，向用户输出简洁的最终总结：改动摘要、验证结论及遗留风险。`;

export interface DefaultSubagentRoute {
  provider: string;
  model: string;
  reasoningEffort: string;
}

export interface Config {
  provider: string;
  command: string;
  autoInstall: boolean;
  installTimeoutMs: number;
  args: string[];
  auth: 'oauth-personal';
  defaultModel: string;
  models: string[];
  toolPolicy: 'bridge' | 'text-only' | 'reject';
  maxBridgeTools: number;
  maxMcpCatalogBytes: number;
  enforceSubagentRoute: boolean;
  defaultSubagentRoute: DefaultSubagentRoute;
  commanderProtocolEnabled: boolean;
  commanderProtocolText: string;
  toolTimeoutMs: number;
  maxActiveToolSessions: number;
  idleProcessTimeoutMs: number;
  timeoutMs: number;
  requestTimeoutMs: number;
  authTimeoutMs: number;
  cancelGraceMs: number;
  disposeGraceMs: number;
  maxSessionsPerProcess: number;
  maxPromptBytes: number;
  ignoreUnsupportedOptions: boolean;
  contextWindow: number;
  contextWindows: Record<string, number>;
}

export const Config: z<Config> = z.object({
  provider: z.string().default('antigravity-acp'),
  command: z.string().default(''),
  autoInstall: z.boolean().default(true),
  installTimeoutMs: z.natural().default(180000),
  args: z.array(z.string()).default([]),
  auth: z.const('oauth-personal').default('oauth-personal'),
  defaultModel: z.string().default(''),
  models: z.array(z.string()).default([]),
  toolPolicy: z.union(['bridge', 'text-only', 'reject'] as const).default('bridge'),
  maxBridgeTools: z.natural().default(1024),
  maxMcpCatalogBytes: z.natural().default(48000),
  enforceSubagentRoute: z.boolean().default(true),
  defaultSubagentRoute: z
    .object({
      provider: z.string().default(''),
      model: z.string().default(''),
      reasoningEffort: z.string().default(''),
    })
    .default({ provider: '', model: '', reasoningEffort: '' }),
  commanderProtocolEnabled: z.boolean().default(false),
  commanderProtocolText: z.string().default(DEFAULT_COMMANDER_PROTOCOL),
  toolTimeoutMs: z.natural().default(900000),
  maxActiveToolSessions: z.natural().default(16),
  idleProcessTimeoutMs: z.natural().default(300000),
  timeoutMs: z.natural().default(600000),
  requestTimeoutMs: z.natural().default(30000),
  authTimeoutMs: z.natural().default(600000),
  cancelGraceMs: z.natural().default(1500),
  disposeGraceMs: z.natural().default(3000),
  maxSessionsPerProcess: z.natural().default(100),
  // Antigravity cuts one ACP request after ~192 KB; stay below it.
  maxPromptBytes: z.natural().default(180000),
  ignoreUnsupportedOptions: z.boolean().default(true),
  // Declared to DSH so its compaction runs before history outgrows maxPromptBytes:
  // with the default 65,536-token compaction headroom it compacts at ~44K
  // estimated tokens (~178 KB at DSH's 4 characters per token).
  contextWindow: z.natural().default(110000),
  contextWindows: z.dict(z.natural()).default({}),
});

export function renderCommanderProtocol(config: Config): string {
  const template = (config.commanderProtocolText || DEFAULT_COMMANDER_PROTOCOL).trim();
  if (!template) return '';
  const provider = config.defaultSubagentRoute.provider || 'deepseek-account';
  const model = config.defaultSubagentRoute.model || 'deepseek-flash';
  const reasoningEffort = config.defaultSubagentRoute.reasoningEffort || 'high';
  return template
    .replaceAll('{{provider}}', provider)
    .replaceAll('{{model}}', model)
    .replaceAll('{{reasoningEffort}}', reasoningEffort);
}

export function resolveConfig(input: Partial<Config> = {}): Config {
  const config = Config(input as Config);
  if (!config.provider.trim()) throw new Error('provider must not be empty');
  for (const key of [
    'installTimeoutMs',
    'timeoutMs',
    'requestTimeoutMs',
    'authTimeoutMs',
    'cancelGraceMs',
    'disposeGraceMs',
    'maxSessionsPerProcess',
    'maxBridgeTools',
    'maxMcpCatalogBytes',
    'toolTimeoutMs',
    'maxActiveToolSessions',
    'idleProcessTimeoutMs',
    'maxPromptBytes',
    'contextWindow',
  ] as const) {
    if (!Number.isSafeInteger(config[key]) || config[key] <= 0 || config[key] > 2147483647)
      throw new Error(`${key} must be a positive integer <= 2147483647`);
  }
  if (config.maxPromptBytes < 16384) throw new Error('maxPromptBytes must be at least 16384');
  for (const [model, window] of Object.entries(config.contextWindows)) {
    if (!Number.isSafeInteger(window) || window <= 0 || window > 2147483647)
      throw new Error(`contextWindows.${model} must be a positive integer <= 2147483647`);
  }
  return config;
}
