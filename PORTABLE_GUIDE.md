# `dsh-antigravity-acp` 一体化便携插件使用说明（v0.4.0）

本插件已将 **官方 `agy` 自动发现、Profile 默认参数、64 字符防截断 + 48KB 分层 MCP 桥接、Gemini Schema 清洗、子代理默认路由硬兜底、内置总指挥协作规范、以及 DSH 前端图形化设置面板** 全部打包进单个 `.tgz` 文件中。

**在新电脑上无需手动编辑 `cordis.patch.yml` 或 `AGENTS.md`，装完这一个插件即可开箱即用。**

---

## 一、在新电脑上安装（3 步到位）

### 1. 前置条件
- 已安装 DeepSeek Harness（Desktop 或 CLI，`>= 0.2.2-rc.1`）且已配置 DeepSeek 模型（作为子代理执行器）；
- 已安装官方 Google Antigravity CLI（`agy`）并执行过一次 `agy` 完成 Google 订阅登录（若未安装 `agy`，插件也会在首次对话时按 `autoInstall` 自动下载官方 ACP 服务端并打开浏览器登录）。

### 2. 安装单个插件包
把打包好的 `dsh-antigravity-acp-0.4.0.tgz` 拷到新电脑任意目录：

- **方式 A（推荐，Desktop 图形界面）**：
  打开 DeepSeek Harness → `Plugins`（插件管理）→ 添加本地插件包，选择 `dsh-antigravity-acp-0.4.0.tgz` → 安装完成后**从系统托盘彻底退出并重开 DSH**。
- **方式 B（命令行安装，Desktop 需先从系统托盘彻底退出）**：
  ```powershell
  # Windows Desktop 内置 CLI 示例（替换为你的实际安装路径与 tgz 路径）
  D:\deepseekHarness\resources\runtime\cli\bin\dsh.cmd plugin --profile desktop add C:\path\to\dsh-antigravity-acp-0.4.0.tgz
  ```
  *(Web / CLI 用户把 `--profile desktop` 改为 `--profile web` 即可)*
- **方式 C（GitHub Release 预构建包 / 插件市场）**：
  直接下载 [v0.4.0 Release](https://github.com/tarry9110/dsh-antigravity-acp/releases/tag/v0.4.0) 中的 `dsh-antigravity-acp-0.4.0.tgz`，再按方式 A 或方式 B 安装；也可在插件管理器/插件市场中按仓库地址 `https://github.com/tarry9110/dsh-antigravity-acp` 安装。

### 3. 直接在前端页面灵活修改所有配置
重启 DeepSeek Harness 后：
1. 进入 **`Settings（设置）→ Antigravity ACP`** 即可看到独立图形化面板，支持随时热修改并实时持久化到当前 Profile（无需重启、无需手改 YAML）：
   - **运行状态与 Profile 配置**：自动发现的 `agy` 路径查看与覆盖、`autoInstall`、工具桥接策略、最大并发数（默认 `1`）、上下文窗口（默认 `1000000`）、MCP 预算字节数（默认 `48000`）、最大工具数（默认 `1024`）、空闲回收时间。
   - **子代理模型路由与白名单约束**：自动读取当前 DSH 可用的非 Antigravity 模型下拉选择，一键设置执行器（默认 `deepseek-account / deepseek-flash / high`），开启桥接层硬兜底，并可一键同步/锁定宿主 `subagent-model-selection-settings` 白名单。
   - **内置总指挥协作规范**：一键开关、在线编辑（支持 `{{provider}}`、`{{model}}`、`{{reasoningEffort}}` 动态占位符）与一键恢复默认模板；仅对 Antigravity 主会话生效，不污染 DeepSeek 子代理或普通对话。
2. 在主对话窗口左下角/顶部模型选择器中选中 **`Antigravity (official ACP)`** 下的 Gemini 4 / Claude 5.5 模型即可开始使用。

---

## 二、安全与账号校验说明
- **零凭据存储**：插件不读取、不复制、不保存任何 Google OAuth Token 或账号密码。
- **官方鉴权**：全程调用本机未修改的官方 `agy acp` / `agy_acp_server`，由官方进程自行从系统密钥环（Keyring）校验登录态与订阅额度。
