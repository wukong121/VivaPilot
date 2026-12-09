# 让你的 agent 安装 VivaPilot

将官方 Release ZIP 交给可以操作本机文件的 agent，并发送：

> 请读取这个 VivaPilot 压缩包里的 INSTALL.md 和 skills/vivapilot-install/SKILL.md，帮我安装到 Edge。校验并准备文件后，带我完成浏览器加载和模型配置；以浏览器显示的版本和测试结果为准。

也可以将 Edge 换成 Chrome。ZIP 已包含编译后的扩展，不需要安装 Node.js 或自行构建。Windows ARM64 和 x64 使用同一份脚本；公司浏览器策略必须允许侧载扩展。

## 使用标准 skill

已有 Node.js 和 skills CLI 的同事可选择从仓库安装 skill：

```text
npx skills add wukong121/VivaPilot --skill vivapilot-install
```

按 CLI 提示选择 agent，然后说“使用 vivapilot-install 帮我安装 VivaPilot”。CLI 安装的是安装技能，扩展本体仍来自 GitHub Releases。直接交 ZIP 的方式无需这个 CLI。

## 安装步骤

1. 从 `wukong121/VivaPilot` 的 GitHub Releases 下载 `vivapilot-<版本>.zip` 和 `SHA256SUMS`。不要选 GitHub 自动生成的 Source code ZIP。
2. 校验 ZIP 的 SHA-256 后，解压到临时目录供 agent 阅读说明。对已信任的安装脚本，可以运行以下命令；实际 ZIP 和 skill 路径由 agent 按下载位置填写。

```powershell
powershell.exe -NoProfile -NonInteractive -File "<解压目录>\skills\vivapilot-install\scripts\install.ps1" -PackagePath "<下载的ZIP>" -Browser Edge
```

3. 脚本返回 JSON，默认将文件准备到 `%LOCALAPPDATA%\VivaPilot\extension`。它不会自动在浏览器里注册扩展。`-CheckOnly` 仅校验；`-Browser Chrome` 返回 Chrome 的后续入口。
4. 打开 `edge://extensions/` 或 `chrome://extensions/`，开启开发者模式，点击“加载已解压的扩展”，选择返回的 `loadPath`。确认 VivaPilot 已启用、版本正确且没有错误。能操作浏览器设置的 agent 可辅助点击，否则由你完成这几步。
5. 打开 VivaPilot → 设置 → 模型。按自己的服务填写 provider、Base URL、完整模型名及 API key，再运行 **Test models**。公开发行包没有公司地址、模型预设或共享密钥。已有浏览器配置会保留。
6. 用已登录的浏览器打开课程，让插件先读取当前页面，确认模型与页面访问正常。

## 更新

停止正在运行的任务，再让 agent 用新版 Release ZIP 运行同一脚本。使用相同的 InstallRoot；脚本会保留固定加载路径，并将旧目录保存在输出的 backupPath。随后在扩展管理页点“重新加载”，必要时刷新课程页。不要删除扩展后重装，否则可能丢失浏览器中的配置和记录。

如果此前从另一个目录（例如源码仓库的 dist）加载，保持原来的加载目录更新，或先明确迁移方案。这个脚本不会读取浏览器 profile，也不会自动迁移另一扩展 ID 下的数据。

## 没有 agent 或脚本被阻止

校验并解压 ZIP 到一个固定、不会清理的位置，然后按上述浏览器步骤加载包含 manifest.json 的目录。以后仍在同一位置更新并重载。脚本被执行策略拦截时，不修改机器策略；按公司的许可方式运行或使用手动解压。开发者模式或扩展加载被管理策略禁用时，需要组织管理员处理。

文件准备成功不等于浏览器已安装。验收顺序是：浏览器显示启用和正确版本 → 模型测试通过 → 能读取课程页面。播放器和后台运行能力仍依赖具体课程与浏览器环境。
