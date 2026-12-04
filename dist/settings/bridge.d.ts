import type { Context } from '@deepseek-ai/cordis';
import type { SubprocessRuntime } from '@deepseek-ai/dsh-subprocess';
import type { AntigravityAcpAdapter } from '../adapter.js';
import { type Config } from '../config.js';
export declare const SETTINGS_CHANNEL = "/dsh-antigravity-acp-settings";
interface AllowedModelEntry {
    provider: string;
    model: string;
}
export declare function validatePluginPatch(raw: unknown): Partial<Config>;
export declare function validateSubagentPolicy(raw: unknown): {
    enabled: boolean;
    allowedModels: AllowedModelEntry[];
};
export declare function installSettingsBridge(ctx: Context, adapter: AntigravityAcpAdapter, runtime: SubprocessRuntime): void;
export {};
