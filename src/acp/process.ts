import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import { acpError } from './errors.js';
import type { SubprocessHandle, SubprocessRuntime } from '@deepseek-ai/dsh-subprocess';
import type { Config } from '../config.js';
import { ensureOfficialServer } from './installer.js';

export function localBinaryCandidates(): string[] {
  const home = homedir();
  if (process.platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA || join(home, 'AppData', 'Local');
    return [
      join(localAppData, 'agy', 'bin', 'agy.exe'),
      'agy.exe',
      'agy',
      'agy_acp_server.exe',
      join(home, '.local', 'bin', 'agy_acp_server.exe'),
      join(home, '.local', 'share', 'antigravity-acp', 'agy_acp_server.exe'),
    ];
  }
  return [
    'agy',
    join(home, '.local', 'bin', 'agy'),
    '/opt/homebrew/bin/agy',
    '/usr/local/bin/agy',
    'agy_acp_server.par',
    'agy_acp_server',
    join(home, '.local', 'bin', 'agy_acp_server.par'),
    join(home, '.local', 'bin', 'agy_acp_server'),
    join(home, '.local', 'share', 'antigravity-acp', 'agy_acp_server.par'),
    join(home, '.local', 'share', 'antigravity-acp', 'agy_acp_server'),
  ];
}

export async function resolveCommand(
  config: Config,
  runtime: SubprocessRuntime,
  signal?: AbortSignal,
  notify?: (message: string) => void,
): Promise<string> {
  const explicit = config.command || process.env.AGY_ACP_BIN;
  const candidates = explicit ? [explicit] : localBinaryCandidates();
  for (const command of candidates) {
    signal?.throwIfAborted();
    try {
      return await runtime.resolveExecutable(command, undefined, signal);
    } catch {
      signal?.throwIfAborted();
    }
  }
  // An explicit override is authoritative: never hide a typo by downloading.
  if (!explicit && config.autoInstall) {
    const command = await ensureOfficialServer({
      signal,
      timeoutMs: config.installTimeoutMs,
      notify,
    });
    return runtime.resolveExecutable(command, undefined, signal);
  }
  throw acpError(
    'Official Antigravity ACP binary was not found. Install Google Antigravity CLI (`agy`), set command override, or enable automatic installation, then retry in DSH.',
    'ACP_BINARY_MISSING',
  );
}

export function serverArgs(config: Config, command: string): string[] {
  // Both Linux architectures in the official Registry require this flag.
  const name = basename(command);
  const lower = name.toLowerCase();
  const isAgyCli = lower === 'agy' || lower === 'agy.exe';
  let base =
    isAgyCli && config.args[0] !== 'acp' ? ['acp', ...config.args] : [...config.args];
  if (
    isAgyCli &&
    !base.some((a) => a === '--disable-telemetry' || a === '--disable_telemetry')
  ) {
    base = [...base, '--disable-telemetry'];
  }
  return process.platform === 'linux' &&
    ['agy_acp_server.par', 'agy_acp_server'].includes(name) &&
    !base.some((a) => a.startsWith('--uid='))
    ? ['--uid=', ...base]
    : base;
}

export async function disposeProcess(child: SubprocessHandle, graceMs: number): Promise<void> {
  child.stdin?.end();
  let exited = false;
  try {
    exited = await child.waitForExit(AbortSignal.timeout(graceMs));
  } finally {
    if (!exited) {
      child.terminate();
      await child.waitForExit();
    }
  }
}
