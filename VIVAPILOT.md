# VivaPilot 0.1.4

基于 Nanobrowser v0.3.0（`f1e912d7c9e859eec6638702be920c78a8eff0ea`）的课程工作区。保留上游 Apache-2.0 许可证；浏览器控制层、代理和模型连接沿用上游实现。修改集中在 `src/learning/`、`src/extension/learning.ts`、课程面板和设置入口。

## 安装与配置

1. 将官方 Release ZIP 交给 agent，按 [INSTALL.md](INSTALL.md) 和包内 `vivapilot-install` skill 准备文件，再在正常登录的 Chrome／Edge 加载并核验。也可手动解压到固定目录，启用开发者模式后选择“加载已解压的扩展程序”。公司策略必须允许加载扩展。
2. 在设置 → 模型填写自己的 provider、Base URL、完整模型名称及 API key，运行 **Test models**。Responses 兼容服务选择 **OpenAI / Responses**，Base URL 不包含末尾 `/responses`。公开发行包不包含公司地址或模型预设；升级不会清除已存配置。
3. 在能够正常访问课程的标签页打开侧边栏，展开 **VivaPilot 课程**。选择月份，通过标题和链接加入课程；“使用当前标签页”只填写表单，仍需要点“加入清单”。
4. 可以先使用“读取我的分配列表”让代理只读整理当前页面，随后把需要处理的课程加入清单。目前没有未经实测的 assigned 列表自动抓取器。
5. 选好模型及 Ask／Auto 模式后，点“运行课程”或“运行待处理课程”。每批最多 20 门，每批是一条新对话；实际运行日志、停止、人工接管和恢复使用原版面板。
6. 批次结束后检查结果和实际课程页面，再“记录核验”。平台完成与 Viva 同步分别记录；运行结束不会自动改成课程完成。“导出 JSON”只导出所选月份课程记录。

安装脚本只准备、校验和更新文件，浏览器是否加载成功由 agent／用户在 UI 核验。原版扩展使用 `chrome.storage.local` 保存用户输入的 key；只把 key 发送给所配置的模型提供方。每人配置自己的 key，不分享个人浏览器配置。课程记录和人工核验保存在当前浏览器 profile；设置中的“删除全部数据”会清除这些记录。

## 运行限制

- 首版按用户操作启动批次；不含月度定时、睡眠／关机运行或无人登录执行。
- 后台标签页能力沿用上游。实际媒体、锁屏及公司页面可见性要求需逐课验证，保持浏览器运行和电脑唤醒。
- 浏览器／worker 重启后使用原版 Resume；清单中的批次状态不代表每门课都成功。
- 为课程创建新批次或移除课程后，包含该课程的旧批次保留为只读历史，不能 Resume／Retry／Restart，避免旧批次与新批次重复执行。需要继续时从课程清单打开当前运行。
- 登录、验证码、要求本人作出的声明，以及明确要求独立作答的考核需要人工接管。Ask／Auto 由用户选择；不会默默改变权限。
- 点击“记录核验”代表用户亲自核验，不是独立平台 API 认证。工具不会写入伪造的完成记录。
- 初版接受三个已知课程域名的 HTTPS 链接；不接受带密码、token 等参数的地址。总清单最多 2,000 条，同月同地址去重，跨月独立。
- 本 fork 新安装默认关闭两项匿名统计；模型调用仍发送任务及必要页面内容给所配置模型。

## 开发与验证

Node.js >=24.11.0，pnpm 10.34.7。不增加上游之外的第三方依赖。

```powershell
corepack pnpm install --frozen-lockfile
corepack pnpm test
corepack pnpm type-check
corepack pnpm lint
corepack pnpm build
corepack pnpm zip
```

输出：`dist/`（直接加载）和 `dist-zip/vivapilot-0.1.4.zip`。ZIP 不含源码映射。

0.1.4 增加 agent 安装入口：标准 `SKILL.md`、Windows PowerShell 5.1／7 准备脚本、逐文件 SHA-256 清单、固定路径更新与旧目录备份。沿用 WXT 打包及现有模型设置，不新增运行依赖。公开发行前移除了内部网关及个人模型预设；脚本不修改浏览器 profile、注册表、执行策略或组织策略。

0.1.3 修复本地复现的嵌套播放器观察遗漏：支持 `IframePresentational` 的子控件，frame 深度上限由 5 提高到 8（总数仍为 20），截图附带无法读取内容的灰色遮罩说明。视频指引为：点击播放并验证；用户要求快进时尝试已启用的进度条；禁用、拒绝或回弹时选择播放器提供的最高倍速，然后等待播放结束或 Next 可用。定位复用 End 键或原生 range 值，不新增任意拖动／脚本，也不绕过强制观看门槛。真实 Microsoft 课程的 iframe 结构和更新后效果仍需实机确认。

0.1.2 为直接聊天和课程批次补充统一的课程辅助指引：普通阅读、章节展开、介绍页／帮助页导航、可见播放控件可继续操作；遇到本人声明或明确要求独立作答的考核，显示人工接管卡片，用户完成后重新观察并继续。指引要求模型不要仅因课程标题包含“合规”就提前结束普通浏览。仍遵守必需学习时间、按钮可用状态和原有权限；指引不能保证每次模型决策或真实课程都成功。

0.1.1 修复单选项的付款误判：原生 radio 和受支持的自定义 radio 选项中出现 `pay-as-you-go`、`buy`、`purchase` 等文字时，不再仅凭选项文字交接为付款。实际付款按钮、链接、表单提交和授权仍按原规则处理。普通按钮形态的课程选项不属于这次修复范围。

本机从 `dist/` 加载的扩展：先停止正在等待的旧任务，在扩展管理页点击 VivaPilot 的“重新加载”，再回到课程页面重新打开侧栏，从当前页面继续。模型配置保留；不要在未实际操作时点击旧付款提示的“完成”。

新增课程逻辑也可在没有 npm 依赖时独立验证：

```powershell
node --test tests/learning/*.test.mjs
```

这组测试使用 Node 原生 TypeScript 类型擦除；不能替代完整上游测试、类型检查、构建及真实浏览器验收。

本次在 Windows ARM64 主机上使用 x64 Node 24.11.1 和 x64 Chrome for Testing 完成构建与隔离浏览器验证。分发包是浏览器扩展，不含新增原生运行依赖；原生 ARM64 Chrome／Edge 及真实公司课程尚未验收。构建通过不代表已能无人值守完成公司课程。

Responses 网关探测代码位于 `src/llm/__tests__/gateway-probe.manual.test.ts`，覆盖 Low、合成图片及流式工具调用，默认跳过。显式设置 `VIVAPILOT_LIVE_PROBE=1`，并提供进程内 `VIVAPILOT_PROBE_BASE_URL`、`VIVAPILOT_PROBE_MODEL` 和 `VIVAPILOT_PROBE_API_KEY` 才会请求自己的接口。代码对已知推理模型的网关前缀使用 SDK 的 `forceReasoning` 选项，保留完整 alias；报告不保存密钥。

课程模型行为测试 `src/agent/__tests__/learning-behavior.manual.test.ts` 也默认跳过。显式设置 `VIVAPILOT_LEARNING_PROBE=1` 及上述三个配置变量后，向自己的接口发送八种合成页面场景，检查导航、人工接管和视频操作的工具选择，不执行浏览器操作。用 `VIVAPILOT_LEARNING_CASE` 筛选场景。报告写入上级工作区的 `learning-behavior-probe.json`，不包含密钥。

课程功能包括按月清单、串行持久化、批次启动及状态关联、人工核验、JSON 导出、默认关闭匿名统计和首装配置页。其他上游说明仍见 README.md。
