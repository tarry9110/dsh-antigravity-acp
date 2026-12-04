/* Plain JS: React is supplied by the DSH module loader; no bundled second React. */
window.__ModuleLoader__.load({
  id: 'dsh-antigravity-acp',
  factory(require) {
    const React = require('react');
    const { createElement: h, useState, useEffect, useRef } = React;
    const channel = '/dsh-antigravity-acp-settings';

    const styles = `
      .agy-settings { --agy-line: var(--dsw-alias-border-l1, color-mix(in srgb, currentColor 13%, transparent)); --agy-soft: var(--dsw-alias-bg-layer-1, color-mix(in srgb, currentColor 4%, transparent)); --agy-muted: var(--dsw-alias-label-secondary, color-mix(in srgb, currentColor 62%, transparent)); width:100%; max-width:900px; margin:0 auto; padding:24px 20px 56px; color:inherit; font-size:14px; line-height:1.6; }
      .agy-settings, .agy-settings * { box-sizing:border-box; }
      .agy-settings h2,.agy-settings h3,.agy-settings p { margin:0; }
      .agy-settings h2 { font-size:26px; font-weight:700; letter-spacing:-.5px; }
      .agy-settings h3 { font-size:17px; font-weight:650; }
      .agy-settings .agy-subtitle,.agy-settings .agy-hint { color:var(--agy-muted); font-size:12px; }
      .agy-settings .agy-subtitle { margin-top:6px; font-size:13px; }
      .agy-settings .agy-card { border:1px solid var(--agy-line); border-radius:20px; margin-top:22px; padding:22px 24px; background:var(--agy-soft); }
      .agy-settings .agy-heading,.agy-settings .agy-row,.agy-settings .agy-actions { display:flex; align-items:center; gap:10px; flex-wrap:wrap; }
      .agy-settings .agy-heading { justify-content:space-between; margin-bottom:16px; }
      .agy-settings .agy-field { display:flex; justify-content:space-between; align-items:center; gap:20px; padding:12px 0; border-bottom:1px solid var(--agy-line); }
      .agy-settings .agy-field:last-child { border-bottom:0; }
      .agy-settings .agy-field-label { display:flex; flex-direction:column; gap:2px; flex:1; min-width:180px; }
      .agy-settings .agy-field-title { font-weight:550; }
      .agy-settings .agy-stacked { display:flex; flex-direction:column; gap:8px; margin-top:14px; }
      .agy-settings fieldset { min-width:0; border:0; padding:0; margin:0; }
      .agy-settings button,.agy-settings input,.agy-settings textarea,.agy-settings select { font:inherit; color:inherit; }
      .agy-settings .agy-button { appearance:none; display:inline-flex; align-items:center; justify-content:center; gap:6px; border:1px solid var(--agy-line); border-radius:11px; background:transparent; padding:7px 14px; min-height:36px; cursor:pointer; font-size:12px; font-weight:550; transition:background .15s,border-color .15s; }
      .agy-settings .agy-button:hover:not(:disabled) { background:color-mix(in srgb,currentColor 9%,transparent); border-color:color-mix(in srgb,currentColor 28%,transparent); }
      .agy-settings .agy-primary { background:color-mix(in srgb,currentColor 13%,transparent); border-color:color-mix(in srgb,currentColor 26%,transparent); }
      .agy-settings .agy-danger { color:var(--dsw-alias-state-error-primary, light-dark(#ab3131,#ffaaaa)); }
      .agy-settings :disabled { opacity:.48; cursor:not-allowed; }
      .agy-settings :is(button,input,textarea,select):focus-visible { outline:2px solid currentColor; outline-offset:3px; }
      .agy-settings .agy-input { appearance:none; min-width:0; max-width:100%; border:1px solid var(--agy-line); border-radius:11px; padding:8px 12px; background:transparent; }
      .agy-settings input.agy-text { width:340px; }
      .agy-settings input.agy-num { width:130px; text-align:right; }
      .agy-settings select.agy-input { min-width:200px; padding-right:30px; background-image:linear-gradient(45deg,transparent 50%,currentColor 50%),linear-gradient(135deg,currentColor 50%,transparent 50%); background-position:calc(100% - 16px) 50%,calc(100% - 12px) 50%; background-size:4px 4px; background-repeat:no-repeat; }
      .agy-settings select option { background:Canvas; color:CanvasText; }
      .agy-settings textarea.agy-input { width:100%; resize:vertical; font-family:ui-monospace,SFMono-Regular,Consolas,monospace; font-size:12.5px; line-height:1.55; }
      .agy-settings .agy-switch { appearance:none; flex-shrink:0; width:38px; height:22px; border:1px solid var(--agy-line); border-radius:999px; background:color-mix(in srgb,currentColor 10%,transparent); position:relative; cursor:pointer; margin:0; }
      .agy-settings .agy-switch:before { content:''; position:absolute; width:14px; height:14px; left:3px; top:3px; border-radius:50%; background:currentColor; opacity:.5; transition:transform .15s; }
      .agy-settings .agy-switch:checked { background:color-mix(in srgb,currentColor 23%,transparent); }
      .agy-settings .agy-switch:checked:before { transform:translateX(16px); opacity:1; }
      .agy-settings .agy-pills { display:flex; flex-wrap:wrap; gap:8px; margin-top:10px; }
      .agy-settings .agy-pill { display:inline-flex; align-items:center; gap:6px; border:1px solid var(--agy-line); border-radius:999px; padding:4px 10px; font-size:12px; background:color-mix(in srgb,currentColor 5%,transparent); }
      .agy-settings .agy-pill button { border:0; background:transparent; cursor:pointer; padding:0 2px; font-size:14px; line-height:1; opacity:.75; }
      .agy-settings .agy-pill button:hover { opacity:1; }
      .agy-settings .agy-stats { display:grid; grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); gap:10px; margin-top:12px; }
      .agy-settings .agy-stat { border:1px solid var(--agy-line); border-radius:12px; padding:10px 12px; }
      .agy-settings .agy-stat-val { font-size:15px; font-weight:650; margin-top:2px; overflow-wrap:anywhere; }
      .agy-settings .agy-feedback { margin-top:12px; border:1px solid var(--agy-line); border-radius:12px; padding:12px 14px; background:var(--agy-soft); font-size:12px; display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; }
      .agy-settings .agy-status { min-height:22px; margin-top:8px; color:var(--agy-muted); font-size:12px; }
      .agy-settings .agy-footer { position:sticky; bottom:12px; margin-top:24px; padding:14px 18px; border:1px solid var(--agy-line); border-radius:16px; background:var(--dsw-alias-bg-layer-0, Canvas); display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; }
      @media(max-width:640px) { .agy-settings input.agy-text { width:100%; } .agy-settings .agy-field { flex-direction:column; align-items:stretch; gap:8px; } }
    `;

    async function rpc(connection, endpoint, payload, signal) {
      const result = await connection.rpc.call(channel, endpoint, payload, signal);
      if (!result.ok) {
        throw Object.assign(new Error(result.error.message), { code: result.error.code });
      }
      return result.value;
    }

    function SettingsPage({ connection }) {
      const [snapshot, setSnapshot] = useState(null);
      const [config, setConfig] = useState(null);
      const [subPolicy, setSubPolicy] = useState(null);
      const [addModelKey, setAddModelKey] = useState('');
      const [busy, setBusy] = useState(false);
      const [error, setError] = useState(null);
      const [notice, setNotice] = useState('');
      const [refresh, setRefresh] = useState(0);
      const mounted = useRef(true);

      useEffect(() => {
        mounted.current = true;
        return () => {
          mounted.current = false;
        };
      }, []);

      useEffect(() => {
        const abort = new AbortController();
        setError(null);
        rpc(connection, 'read', {}, abort.signal)
          .then((value) => {
            if (abort.signal.aborted || !mounted.current) return;
            setSnapshot(value);
            setConfig(value.config);
            setSubPolicy(value.subagentPolicy);
          })
          .catch((e) => {
            if (!abort.signal.aborted && mounted.current) setError(e);
          });
        return () => abort.abort();
      }, [connection, refresh]);

      async function handleSave(e) {
        e.preventDefault();
        if (!snapshot || !config || busy) return;
        setBusy(true);
        setError(null);
        setNotice('');
        try {
          const payload = {
            revision: snapshot.revision,
            patch: {
              command: config.command ?? '',
              args: Array.isArray(config.args) ? config.args : [],
              autoInstall: Boolean(config.autoInstall),
              defaultModel: config.defaultModel ?? '',
              toolPolicy: config.toolPolicy ?? 'bridge',
              maxBridgeTools: Number(config.maxBridgeTools) || 1024,
              maxMcpCatalogBytes: Number(config.maxMcpCatalogBytes) || 48000,
              contextWindow: Number(config.contextWindow) || 1000000,
              maxActiveToolSessions: Number(config.maxActiveToolSessions) || 1,
              idleProcessTimeoutMs: Number(config.idleProcessTimeoutMs) || 180000,
              timeoutMs: Number(config.timeoutMs) || 600000,
              toolTimeoutMs: Number(config.toolTimeoutMs) || 900000,
              enforceSubagentRoute: Boolean(config.enforceSubagentRoute),
              defaultSubagentRoute: {
                provider: config.defaultSubagentRoute?.provider ?? '',
                model: config.defaultSubagentRoute?.model ?? '',
                reasoningEffort: config.defaultSubagentRoute?.reasoningEffort ?? '',
              },
              commanderProtocolEnabled: Boolean(config.commanderProtocolEnabled),
              commanderProtocolText: config.commanderProtocolText ?? '',
            },
          };
          if (subPolicy?.available) {
            payload.subagentPolicy = {
              enabled: Boolean(subPolicy.enabled),
              allowedModels: subPolicy.allowedModels ?? [],
            };
          }
          await rpc(connection, 'save', payload);
          const fresh = await rpc(connection, 'read', {});
          if (mounted.current) {
            setSnapshot(fresh);
            setConfig(fresh.config);
            setSubPolicy(fresh.subagentPolicy);
            setNotice('配置已保存并立即生效（跨会话自动持久化到当前 Profile）。');
          }
        } catch (err) {
          if (mounted.current) setError(err);
        } finally {
          if (mounted.current) setBusy(false);
        }
      }

      const route = config?.defaultSubagentRoute ?? {
        provider: '',
        model: '',
        reasoningEffort: '',
      };
      const routeKey = route.provider && route.model ? `${route.provider}::${route.model}` : '';
      const availableModels = snapshot?.availableModels ?? [];
      const diag = snapshot?.diagnostics;

      function setRouteField(field, val) {
        setConfig((prev) => ({
          ...prev,
          defaultSubagentRoute: {
            ...(prev.defaultSubagentRoute ?? { provider: '', model: '', reasoningEffort: '' }),
            [field]: val,
          },
        }));
      }

      function addAllowedModel(provider, model) {
        if (!provider || !model || !subPolicy) return;
        setSubPolicy((prev) => {
          const exists = (prev.allowedModels ?? []).some(
            (m) => m.provider === provider && m.model === model,
          );
          if (exists) return prev;
          return {
            ...prev,
            allowedModels: [...(prev.allowedModels ?? []), { provider, model }],
          };
        });
      }

      function lockToExecutorModel() {
        if (!route.provider || !route.model || !subPolicy) return;
        setSubPolicy((prev) => ({
          ...prev,
          enabled: true,
          allowedModels: [{ provider: route.provider, model: route.model }],
        }));
      }

      return h(
        'section',
        { className: 'agy-settings', 'aria-label': 'Antigravity ACP 设置', 'aria-busy': busy },
        h('style', null, styles),
        h(
          'div',
          { className: 'agy-heading' },
          h(
            'div',
            null,
            h('h2', null, 'Antigravity ACP'),
            h(
              'p',
              { className: 'agy-subtitle' },
              '通过本机官方 agy ACP 复用 Google Antigravity 订阅额度作为主规划模型，并将子代理执行稳定路由到指定模型（零 Token 提取，开箱即用）。',
            ),
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'agy-button',
              disabled: busy,
              onClick: () => {
                setNotice('');
                setRefresh((n) => n + 1);
              },
            },
            '刷新状态',
          ),
        ),
        error &&
          h(
            'div',
            { className: 'agy-feedback', role: 'alert' },
            h(
              'span',
              { className: 'agy-danger' },
              `${error.code === 'REVISION_CONFLICT' ? '保存冲突：' : '操作失败：'}${error.message}`,
            ),
            h(
              'button',
              {
                type: 'button',
                className: 'agy-button',
                onClick: () => {
                  setError(null);
                  setRefresh((n) => n + 1);
                },
              },
              '重新载入',
            ),
          ),
        h('div', { className: 'agy-status', role: 'status' }, busy ? '正在保存…' : notice),
        !config
          ? h(
              'div',
              { className: 'agy-card' },
              h('p', { className: 'agy-hint' }, error ? '读取失败，请点击重新载入。' : '正在读取配置与可用模型…'),
            )
          : h(
              'form',
              { onSubmit: handleSave },
              // Card 1: Status & Runtime Profile
              h(
                'div',
                { className: 'agy-card' },
                h(
                  'div',
                  { className: 'agy-heading' },
                  h(
                    'div',
                    null,
                    h('h3', null, '运行状态与 Profile 配置'),
                    h('p', { className: 'agy-hint' }, '跨机自动发现本机 agy CLI，同时支持频控、工具预算与上下文窗口调优'),
                  ),
                ),
                diag &&
                  h(
                    'div',
                    { className: 'agy-stats' },
                    h(
                      'div',
                      { className: 'agy-stat' },
                      h('div', { className: 'agy-hint' }, '检测到的官方二进制'),
                      h(
                        'div',
                        { className: 'agy-stat-val', style: { fontSize: 12 } },
                        diag.detectedBinary?.found
                          ? diag.detectedBinary.path
                          : '未发现本地 agy（首次发消息将按设置自动处理）',
                      ),
                    ),
                    h(
                      'div',
                      { className: 'agy-stat' },
                      h('div', { className: 'agy-hint' }, '活跃 / 空闲会话'),
                      h(
                        'div',
                        { className: 'agy-stat-val' },
                        `${diag.activeToolSessions ?? 0} / ${diag.idleToolProcesses ?? 0}`,
                      ),
                    ),
                    h(
                      'div',
                      { className: 'agy-stat' },
                      h('div', { className: 'agy-hint' }, '本次启动调用次数'),
                      h('div', { className: 'agy-stat-val' }, String(diag.generations ?? 0)),
                    ),
                  ),
                h(
                  'fieldset',
                  { disabled: busy, style: { marginTop: 12 } },
                  h(
                    'label',
                    { className: 'agy-field' },
                    h(
                      'span',
                      { className: 'agy-field-label' },
                      h('span', { className: 'agy-field-title' }, '可执行文件路径（留空 = 自动发现）'),
                      h('span', { className: 'agy-hint' }, '留空时自动按顺序查找本机 agy.exe / agy 及官方 ACP 服务端，换电脑无需修改'),
                    ),
                    h('input', {
                      className: 'agy-input agy-text',
                      type: 'text',
                      placeholder: '留空自动发现本机 agy',
                      value: config.command ?? '',
                      onChange: (e) => setConfig((v) => ({ ...v, command: e.target.value })),
                    }),
                  ),
                  h(
                    'label',
                    { className: 'agy-field' },
                    h(
                      'span',
                      { className: 'agy-field-label' },
                      h('span', { className: 'agy-field-title' }, '本地缺失时自动下载官方 ACP 服务端'),
                      h('span', { className: 'agy-hint' }, '仅在未找到本地 agy 且未填路径时触发'),
                    ),
                    h('input', {
                      className: 'agy-switch',
                      type: 'checkbox',
                      role: 'switch',
                      checked: Boolean(config.autoInstall),
                      onChange: (e) => setConfig((v) => ({ ...v, autoInstall: e.target.checked })),
                    }),
                  ),
                  h(
                    'label',
                    { className: 'agy-field' },
                    h(
                      'span',
                      { className: 'agy-field-label' },
                      h('span', { className: 'agy-field-title' }, '工具桥接策略（toolPolicy）'),
                      h('span', { className: 'agy-hint' }, '推荐保持 bridge，将 DSH 原生工具与子代理透传给 Antigravity'),
                    ),
                    h(
                      'select',
                      {
                        className: 'agy-input',
                        value: config.toolPolicy ?? 'bridge',
                        onChange: (e) => setConfig((v) => ({ ...v, toolPolicy: e.target.value })),
                      },
                      h('option', { value: 'bridge' }, 'bridge（完整 DSH 工具桥接，推荐）'),
                      h('option', { value: 'text-only' }, 'text-only（仅纯文本对话）'),
                      h('option', { value: 'reject' }, 'reject（拒绝带工具请求）'),
                    ),
                  ),
                  h(
                    'label',
                    { className: 'agy-field' },
                    h(
                      'span',
                      { className: 'agy-field-label' },
                      h('span', { className: 'agy-field-title' }, '最大并发会话数（轻量频控）'),
                      h('span', { className: 'agy-hint' }, '建议设为 1，防止并发多开或子代理逃逸同时消耗订阅额度'),
                    ),
                    h('input', {
                      className: 'agy-input agy-num',
                      type: 'number',
                      min: 1,
                      max: 32,
                      value: config.maxActiveToolSessions ?? 1,
                      onChange: (e) =>
                        setConfig((v) => ({ ...v, maxActiveToolSessions: Number(e.target.value) })),
                    }),
                  ),
                  h(
                    'label',
                    { className: 'agy-field' },
                    h(
                      'span',
                      { className: 'agy-field-label' },
                      h('span', { className: 'agy-field-title' }, '声明上下文窗口（contextWindow）'),
                      h('span', { className: 'agy-hint' }, 'Gemini 4 / Claude 5.5 建议设为 1000000，避免多插件时触发 DSH 误压缩'),
                    ),
                    h('input', {
                      className: 'agy-input agy-num',
                      type: 'number',
                      min: 32768,
                      step: 10000,
                      value: config.contextWindow ?? 1000000,
                      onChange: (e) =>
                        setConfig((v) => ({ ...v, contextWindow: Number(e.target.value) })),
                    }),
                  ),
                  h(
                    'label',
                    { className: 'agy-field' },
                    h(
                      'span',
                      { className: 'agy-field-label' },
                      h('span', { className: 'agy-field-title' }, 'MCP 工具列表预算（字节）'),
                      h('span', { className: 'agy-hint' }, '默认 48000（低于 agy 64KB 淘汰线）；超出部分自动收纳至 dsh_tool_search/call 网关'),
                    ),
                    h('input', {
                      className: 'agy-input agy-num',
                      type: 'number',
                      min: 8192,
                      max: 200000,
                      step: 2000,
                      value: config.maxMcpCatalogBytes ?? 48000,
                      onChange: (e) =>
                        setConfig((v) => ({ ...v, maxMcpCatalogBytes: Number(e.target.value) })),
                    }),
                  ),
                  h(
                    'label',
                    { className: 'agy-field' },
                    h(
                      'span',
                      { className: 'agy-field-label' },
                      h('span', { className: 'agy-field-title' }, '最大工具数上限 / 空闲进程回收（ms）'),
                      h('span', { className: 'agy-hint' }, '支持大量插件并发挂载，空闲超时自动释放子进程'),
                    ),
                    h(
                      'div',
                      { className: 'agy-row' },
                      h('input', {
                        className: 'agy-input agy-num',
                        type: 'number',
                        min: 64,
                        max: 4096,
                        title: '最大工具数上限',
                        value: config.maxBridgeTools ?? 1024,
                        onChange: (e) =>
                          setConfig((v) => ({ ...v, maxBridgeTools: Number(e.target.value) })),
                      }),
                      h('input', {
                        className: 'agy-input agy-num',
                        type: 'number',
                        min: 10000,
                        step: 10000,
                        title: '空闲进程回收毫秒数',
                        value: config.idleProcessTimeoutMs ?? 180000,
                        onChange: (e) =>
                          setConfig((v) => ({ ...v, idleProcessTimeoutMs: Number(e.target.value) })),
                      }),
                    ),
                  ),
                ),
              ),

              // Card 2: Subagent Routing & Allowlist Constraint
              h(
                'div',
                { className: 'agy-card' },
                h(
                  'div',
                  { className: 'agy-heading' },
                  h(
                    'div',
                    null,
                    h('h3', null, '子代理执行模型与白名单约束'),
                    h(
                      'p',
                      { className: 'agy-hint' },
                      '主模型调用 subagent / subagent_fork 时自动路由到指定执行器，彻底避免子代理误耗 Antigravity 额度',
                    ),
                  ),
                ),
                h(
                  'fieldset',
                  { disabled: busy },
                  h(
                    'label',
                    { className: 'agy-field' },
                    h(
                      'span',
                      { className: 'agy-field-label' },
                      h('span', { className: 'agy-field-title' }, '开启子代理默认路由硬兜底'),
                      h('span', { className: 'agy-hint' }, '当主模型调用 subagent 未显式传模型参数时，桥接层自动注入下方执行器模型'),
                    ),
                    h('input', {
                      className: 'agy-switch',
                      type: 'checkbox',
                      role: 'switch',
                      checked: Boolean(config.enforceSubagentRoute),
                      onChange: (e) =>
                        setConfig((v) => ({ ...v, enforceSubagentRoute: e.target.checked })),
                    }),
                  ),
                  availableModels.length > 0 &&
                    h(
                      'label',
                      { className: 'agy-field' },
                      h(
                        'span',
                        { className: 'agy-field-label' },
                        h('span', { className: 'agy-field-title' }, '快速选择已配置的子代理执行模型'),
                        h('span', { className: 'agy-hint' }, '自动读取 DSH 当前已接入的非 Antigravity 模型'),
                      ),
                      h(
                        'select',
                        {
                          className: 'agy-input',
                          value: availableModels.some(
                            (m) => `${m.provider}::${m.model}` === routeKey,
                          )
                            ? routeKey
                            : '',
                          onChange: (e) => {
                            const [p, m] = e.target.value.split('::');
                            if (p && m) {
                              setConfig((prev) => ({
                                ...prev,
                                defaultSubagentRoute: {
                                  ...(prev.defaultSubagentRoute ?? { reasoningEffort: 'high' }),
                                  provider: p,
                                  model: m,
                                },
                              }));
                            }
                          },
                        },
                        h('option', { value: '' }, '自定义 / 选择下方模型…'),
                        availableModels.map((m) =>
                          h(
                            'option',
                            { key: `${m.provider}::${m.model}`, value: `${m.provider}::${m.model}` },
                            `${m.provider} / ${m.model} (${m.modelName})`,
                          ),
                        ),
                      ),
                    ),
                  h(
                    'label',
                    { className: 'agy-field' },
                    h(
                      'span',
                      { className: 'agy-field-label' },
                      h('span', { className: 'agy-field-title' }, '执行器 Provider / Model / 推理强度'),
                      h('span', { className: 'agy-hint' }, '默认 deepseek-account / deepseek-flash / high；两项留空可关闭自动注入'),
                    ),
                    h(
                      'div',
                      { className: 'agy-row' },
                      h('input', {
                        className: 'agy-input',
                        style: { width: 165 },
                        placeholder: 'provider',
                        value: route.provider,
                        onChange: (e) => setRouteField('provider', e.target.value),
                      }),
                      h('input', {
                        className: 'agy-input',
                        style: { width: 165 },
                        placeholder: 'model',
                        value: route.model,
                        onChange: (e) => setRouteField('model', e.target.value),
                      }),
                      h(
                        'select',
                        {
                          className: 'agy-input',
                          style: { minWidth: 110 },
                          value: route.reasoningEffort ?? '',
                          onChange: (e) => setRouteField('reasoningEffort', e.target.value),
                        },
                        h('option', { value: '' }, '默认'),
                        h('option', { value: 'low' }, 'low'),
                        h('option', { value: 'medium' }, 'medium'),
                        h('option', { value: 'high' }, 'high'),
                        h('option', { value: 'max' }, 'max'),
                      ),
                    ),
                  ),
                  subPolicy?.available &&
                    h(
                      'div',
                      { style: { marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--agy-line)' } },
                      h(
                        'label',
                        { className: 'agy-field', style: { paddingTop: 0 } },
                        h(
                          'span',
                          { className: 'agy-field-label' },
                          h('span', { className: 'agy-field-title' }, '启用 DSH 子代理模型白名单约束'),
                          h(
                            'span',
                            { className: 'agy-hint' },
                            '同步写入宿主 subagent-model-selection-settings，仅允许白名单内的模型作为子代理运行',
                          ),
                        ),
                        h('input', {
                          className: 'agy-switch',
                          type: 'checkbox',
                          role: 'switch',
                          checked: Boolean(subPolicy.enabled),
                          onChange: (e) =>
                            setSubPolicy((prev) => ({ ...prev, enabled: e.target.checked })),
                        }),
                      ),
                      h(
                        'div',
                        { className: 'agy-row', style: { marginTop: 10 } },
                        h(
                          'button',
                          {
                            type: 'button',
                            className: 'agy-button',
                            disabled: !route.provider || !route.model,
                            onClick: lockToExecutorModel,
                          },
                          '一键锁定为当前执行器模型',
                        ),
                        availableModels.length > 0 &&
                          h(
                            'select',
                            {
                              className: 'agy-input',
                              value: addModelKey,
                              onChange: (e) => setAddModelKey(e.target.value),
                            },
                            h('option', { value: '' }, '选择模型加入白名单…'),
                            availableModels.map((m) =>
                              h(
                                'option',
                                { key: `${m.provider}::${m.model}`, value: `${m.provider}::${m.model}` },
                                `${m.provider} / ${m.model}`,
                              ),
                            ),
                          ),
                        availableModels.length > 0 &&
                          h(
                            'button',
                            {
                              type: 'button',
                              className: 'agy-button',
                              disabled: !addModelKey,
                              onClick: () => {
                                const [p, m] = addModelKey.split('::');
                                addAllowedModel(p, m);
                                setAddModelKey('');
                              },
                            },
                            '加入白名单',
                          ),
                      ),
                      h(
                        'div',
                        { className: 'agy-pills' },
                        (subPolicy.allowedModels ?? []).length === 0
                          ? h('span', { className: 'agy-hint' }, '当前白名单为空（保存前建议至少加入执行器模型）。')
                          : (subPolicy.allowedModels ?? []).map((item) =>
                              h(
                                'span',
                                { key: `${item.provider}/${item.model}`, className: 'agy-pill' },
                                `${item.provider} / ${item.model}`,
                                h(
                                  'button',
                                  {
                                    type: 'button',
                                    title: '移除',
                                    onClick: () =>
                                      setSubPolicy((prev) => ({
                                        ...prev,
                                        allowedModels: (prev.allowedModels ?? []).filter(
                                          (x) =>
                                            !(x.provider === item.provider && x.model === item.model),
                                        ),
                                      })),
                                  },
                                  '×',
                                ),
                              ),
                            ),
                      ),
                    ),
                ),
              ),

              // Card 3: Built-in Commander Protocol (replaces manual global AGENTS.md)
              h(
                'div',
                { className: 'agy-card' },
                h(
                  'div',
                  { className: 'agy-heading' },
                  h(
                    'div',
                    null,
                    h('h3', null, '内置总指挥协作规范（免配置全局 AGENTS.md）'),
                    h(
                      'p',
                      { className: 'agy-hint' },
                      '仅注入给 Antigravity 主会话，不污染 DeepSeek 子代理或普通对话。支持变量：{{provider}}、{{model}}、{{reasoningEffort}}',
                    ),
                  ),
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'agy-button',
                      disabled: busy,
                      onClick: () =>
                        setConfig((v) => ({
                          ...v,
                          commanderProtocolText: snapshot.defaultProtocolTemplate ?? '',
                        })),
                    },
                    '恢复默认模板',
                  ),
                ),
                h(
                  'fieldset',
                  { disabled: busy },
                  h(
                    'label',
                    { className: 'agy-field' },
                    h(
                      'span',
                      { className: 'agy-field-label' },
                      h('span', { className: 'agy-field-title' }, '启用内置总指挥协作规范'),
                      h('span', { className: 'agy-hint' }, '开启后在新电脑装完插件即可自动按“总指挥规划 + 子代理执行 + 证据验收”模式工作'),
                    ),
                    h('input', {
                      className: 'agy-switch',
                      type: 'checkbox',
                      role: 'switch',
                      checked: Boolean(config.commanderProtocolEnabled),
                      onChange: (e) =>
                        setConfig((v) => ({ ...v, commanderProtocolEnabled: e.target.checked })),
                    }),
                  ),
                  h(
                    'label',
                    { className: 'agy-stacked' },
                    h('span', { className: 'agy-field-title' }, '协作规范内容'),
                    h('textarea', {
                      className: 'agy-input',
                      rows: 12,
                      value: config.commanderProtocolText ?? '',
                      onChange: (e) =>
                        setConfig((v) => ({ ...v, commanderProtocolText: e.target.value })),
                    }),
                  ),
                ),
              ),

              // Sticky Save Footer
              h(
                'div',
                { className: 'agy-footer' },
                h(
                  'span',
                  { className: 'agy-hint' },
                  '所有修改自动持久化至当前 Profile，保存后无需重启 DSH 即可生效。',
                ),
                h(
                  'button',
                  { type: 'submit', className: 'agy-button agy-primary', disabled: busy },
                  busy ? '正在保存…' : '保存设置并立即生效',
                ),
              ),
            ),
      );
    }

    function apply(ctx) {
      ctx.slots.inject('settings.section', () =>
        ctx.slots.register(
          {
            name: 'settings.section',
            id: 'antigravity-acp',
            label: 'Antigravity ACP',
            order: 25,
            inject: () => ({ connection: ctx.connection }),
          },
          SettingsPage,
        ),
      );
    }

    return { inject: ['slots', 'connection'], apply };
  },
});
