# VivaPilot

帮助团队在 Viva Learning 中整理每月课程、阅读与操作课程页面的 Chrome／Edge 扩展，基于 Nanobrowser v0.3.0。使用你自己的模型服务和已登录浏览器；匿名统计默认关闭。公开发行包不含公司地址、模型预设或共享密钥。

## 让 agent 帮你安装

在 [Releases](https://github.com/wukong121/VivaPilot/releases) 下载 `vivapilot-<版本>.zip` 和 `SHA256SUMS`，把 ZIP 交给可操作本机文件的 agent：

> 请读取这个 VivaPilot 压缩包里的 INSTALL.md 和 skills/vivapilot-install/SKILL.md，帮我安装到 Edge。校验并准备文件后，带我完成浏览器加载和模型配置。

或者让 agent 阅读仓库中的 [INSTALL.md](INSTALL.md) 来安装。标准 skill 可通过已有的 [Vercel skills CLI](https://github.com/vercel-labs/skills) 获取：

```sh
npx skills add wukong121/VivaPilot --skill vivapilot-install
```

随后让 agent“使用 vivapilot-install 帮我安装 VivaPilot”。需要固定版本时，可使用 `wukong121/VivaPilot@v0.1.4` 作为 skill 来源。直接交 ZIP 的路径不需要 Node.js 或 npm。

安装脚本兼容 Windows PowerShell 5.1／PowerShell 7，默认将文件放在 `%LOCALAPPDATA%\VivaPilot\extension`。同一路径重复运行可检查／更新并保留旧版目录。脚本只准备文件；agent 再协助完成浏览器开发者模式和 Load unpacked，并确认版本。公司浏览器策略禁用侧载时需要组织允许。

这采用 [Agent Skills 标准](https://agentskills.io/specification) 的 `SKILL.md`＋脚本形式，并沿用 [Edge 官方侧载流程](https://learn.microsoft.com/microsoft-edge/extensions/getting-started/extension-sideloading)。没有专用 agent 运行时或常驻安装服务。

## 使用

1. 在设置 → 模型，填写自己的 provider、Base URL、完整模型名及 API key，运行 Test models。已有模型设置保留。
2. 打开已登录的课程页面及 VivaPilot 侧栏，可以直接请求阅读、导航、操作可见播放器，也可以在课程面板按月维护待学习清单。
3. 允许快进的播放器可使用现有进度控件；否则选择最高可用倍速并等待。本人声明、登录验证和明确要求独立作答的考核仍由本人完成。
4. 结束后核验平台实际状态，再记录完成。agent 结束任务不等于课程平台已经完成或 Viva 已同步。

更新、手动安装、脚本受限处理见 [INSTALL.md](INSTALL.md)；功能与限制见 [VIVAPILOT.md](VIVAPILOT.md)。保持电脑唤醒及浏览器运行，不提供睡眠期间执行或月度定时。

## 开发

Node.js 24.11+、package.json 固定版本的 pnpm：

```sh
corepack pnpm install --frozen-lockfile
corepack pnpm test
corepack pnpm type-check
corepack pnpm lint
corepack pnpm zip
```

ZIP 输出到 `dist-zip/`。WXT 在压缩前加入安装说明、skill 和逐文件 SHA-256 清单；无需另一个打包工具。安装脚本测试在 Windows 运行，纯打包测试可跨平台运行。真实模型探测默认跳过，需显式提供测试 endpoint、model 和 key。

## 来源与许可证

基于 [Nanobrowser](https://github.com/nanobrowser/nanobrowser) v0.3.0（`f1e912d7c9e859eec6638702be920c78a8eff0ea`），保留 [Apache-2.0 LICENSE](LICENSE) 和第三方声明。浏览器控制、模型连接、权限与大部分 UI 沿用上游。下方为上游介绍，其商店链接指向 Nanobrowser。

---

<h1 align="center">
    <img src="https://github.com/user-attachments/assets/294f9cdc-38ba-4cdc-beff-82fe78c9a023" width="100%" alt="Nanobrowser" /><br>
</h1>

<div align="center">

[![GitHub](https://img.shields.io/badge/GitHub-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/nanobrowser)
[![Twitter](https://img.shields.io/badge/Twitter-000000?style=for-the-badge&logo=x&logoColor=white)](https://x.com/nanobrowser_ai)
[![Discord](https://img.shields.io/badge/Discord-5865F2?style=for-the-badge&logo=discord&logoColor=white)](https://discord.gg/NN3ABHggMK)
[![DeepWiki][deepwiki-badge]](https://deepwiki.com/nanobrowser/nanobrowser)
[![Sponsor](https://img.shields.io/badge/Sponsor-ff69b4?style=for-the-badge&logo=githubsponsors&logoColor=white)](https://github.com/sponsors/alexchenzl)

</div>

<!-- The DeepWiki mark is inlined in the badge: deepwiki.com refuses requests that do not come from a browser. -->

[deepwiki-badge]: https://img.shields.io/badge/DeepWiki-1E293B?style=for-the-badge&logo=data%3Aimage%2Fpng%3Bbase64%2CiVBORw0KGgoAAAANSUhEUgAAAC8AAAAvCAMAAABE%2BWOeAAAAY1BMVEX%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2F%2BDm4mgAAAAIXRSTlMA%2FwAAL%2BkAAGbYIwAA0xpL8fgUwceTXOO2qqCKggVxOgugMgR1AAABkElEQVR42uWW2ZasIAxF5ahgyeiEs9b%2Ff2XrtRzK6xKfu%2FOIGyTJSYLn7UY5wL3H5sNmlYZ4Rguo2hBiGgHqpinSdqJnC7veuYNjkGSzPAK7xVmQJeRgSaX8u6vHJTmZTO8CE4Rn%2FhXTX8OLB3w4sjWREOdsXPCkwJIZrnNSB9%2BiuuITDS4Y4npOZNlSOPhJeKMKivVDqdmudJpW5Mq%2BNJLpXYW%2B6hLisrDo6S7%2BtDHbTbKiLq92WHwVV76sTiUGvNsLPjo67cGLJu9elnE6%2F7Bx8VNq3kXHP2v%2B%2Fxo%2F8%2FOpWwyon7l5j%2B2ZR%2BXkGfSItRBT6eAFgipJ6njRCgaHv1CFWdpJOsUT2tzygN3i8Rq0rcxd%2FAXT0qkHksUfVdO%2BMG75DD270zORg43kKkNTqIM8r%2Fhu9hqRXPrdeKywK776dxyFmtpwaSl31KPRWLPSW%2BBBPxG7DOnf6p8X82g4FV9p2f10VI05dpoUrunLx3zTYfBkZvOPVqR2DNO9ZtI2Md0bjx8QFL3%2F5DFwcMN58R%2BkZhV56KabXwAAAABJRU5ErkJggg%3D%3D

## 🌐 Nanobrowser

Nanobrowser is an open-source AI agent that works in your own browser. Tell it a task in the side panel; it reads the pages, clicks, types and moves between tabs to get it done, and it asks you before it submits, sends, deletes or uploads anything.

⬇️ Get [Nanobrowser from the Chrome Web Store](https://chromewebstore.google.com/detail/nanobrowser/imbddededgmcgfhfpcjmijokokekbkal) for free

👏 Join the community on [Discord](https://discord.gg/NN3ABHggMK) | [X](https://x.com/nanobrowser_ai)

❤️ Support the project by [sponsoring us](https://github.com/sponsors/alexchenzl). Every contribution helps keep Nanobrowser free and open source.

## 🔥 Why Nanobrowser?

- **Free.** No subscription and no hidden costs. Use your own API key or a local model, and pay only for what you use.
- **Private.** Everything runs in your browser. Your keys stay in the browser and go only to their own provider. Pages go only to the model you choose. A daily count of users and usage counts are sent without an ID and never include your pages or sites; see [PRIVACY.md](PRIVACY.md).
- **Flexible LLM.** Choose from many cloud providers, or run a model on your own computer, and switch whenever you like. No lock-in.
- **Open source.** All the code is public, so you can see exactly how it works and change it to fit your needs.

## 📊 Key Features

- **Chat in the side panel**: say what you need in plain words. The agent reads pages, clicks, types and moves between tabs to get it done.
- **Several tasks at once**: each task works in its own tab group, so you can run a few side by side and keep browsing.
- **You choose when it asks**: pick Ask or Auto mode, and set rules for each site (see below).
- **Your choice of model**: cloud or local. Pick the model, and how hard it thinks, for each chat.
- **Images and files**: attach images, text files or a screenshot of the current tab. The agent can also upload your files to a page.
- **Save results**: the agent can save its work, like a CSV table or a Markdown report, to your Downloads folder. Chrome asks you the first time.
- **Shortcuts**: save a prompt you use often and start it by typing `/`. You can give it a start page and a model.
- **Voice input**: speak instead of typing, with OpenAI's or Gemini's voice model.
- **Memory**: tell the agent what to keep in mind in every chat, like who you are or how you like your answers.
- **Long tasks**: when a chat gets long, older steps are summed up automatically so the task can go on. Your own messages are always kept in full.
- **Chat history**: go back to any chat, edit a message and run it again from there, or export the chat as Markdown.
- **Your language and theme**: English, Simplified Chinese or Traditional Chinese, in light or dark.

## 🌐 Browser Support

- **Supported:** Chrome and Edge.
- **Not supported:** Firefox, Safari, and other Chromium-based browsers (Opera, Arc, Brave and others). Nanobrowser may work in them, but they are not tested.

## 🛡️ You decide what the agent may do

| What the agent does | Ask mode (default) | Auto mode |
| --- | --- | --- |
| Read pages, click links, scroll, move between tabs | Goes ahead | Goes ahead |
| Submit, send, delete or upload | Asks you first | Goes ahead |
| Pay, enter a password or code, grant access | Hands the step to you | Hands the step to you |

You can also set a site to **Allow** (go ahead in both modes), **Ask** (ask in both modes) or **Block** (the agent may not use it), in Settings → Permissions.

> [!NOTE]
> **You are always in charge.**
>
> - The agent may not notice every step that needs you. When it does notice one, your settings always apply, and no AI model can change them.
> - The agent reads text on a web page as information, never as orders. This helps against pages that try to trick it (prompt injection), but no protection is perfect.
> - So use sites you trust, keep an eye on the agent, and press **Stop** at any time to take over.

## 🤖 Models

| Kind | Providers |
| --- | --- |
| Cloud | Anthropic, OpenAI, Google Gemini, OpenRouter, xAI Grok, DeepSeek, Mistral, and any OpenAI-compatible endpoint |
| Local | Ollama and LM Studio, and other servers (llama.cpp, vLLM and others) through the OpenAI-compatible provider |

- **A model must support tool calling.** Test models in Settings checks each model and marks the ones that cannot be used.
- **Choose the model and the reasoning effort** in the panel, per conversation. Settings holds the defaults.
- **Vision models** can also take screenshots of the page and read the images you attach.
- **Local models** work best for simple, clear tasks. We currently recommend **Qwen3.8 27B**. Give them a context window of 16k tokens or more. Ollama needs `OLLAMA_ORIGINS` to allow the extension, and LM Studio needs CORS on; the provider card shows how when a request is refused.
- **Voice input** uses OpenAI's or Gemini's voice model with your key from that provider.

## 💡 Try these

> "Summarize this page in a few bullet points."

> "Compare the three laptops I have open and put the prices and specs in a table."

> "Find a portable Bluetooth speaker on Amazon that is water-resistant, under $50, with at least 10 hours of battery."

> "Extract the top 10 headlines from TechCrunch in the last 24 hours and save them as a CSV file."

## 🚀 Quick Start

1. **Install it** from the [Chrome Web Store](https://chromewebstore.google.com/detail/nanobrowser/imbddededgmcgfhfpcjmijokokekbkal): click `Add to Chrome` and confirm. In Edge, first allow extensions from other stores when Edge asks.

2. **Set it up:** the welcome page opens and helps you connect a cloud provider or a local model. You can also do it later in Settings → Providers.

3. **Use it:** click the Nanobrowser icon in the toolbar, or press `Alt+Shift+N`, to open the side panel on the current tab.

## 🔧 Build from Source

1. **Prerequisites:** [Node.js](https://nodejs.org/) 24 LTS and [pnpm](https://pnpm.io/installation) 10 (`corepack` switches to the pinned 10.34.7).

2. **Clone and build:**

   ```bash
   git clone https://github.com/nanobrowser/nanobrowser.git
   cd nanobrowser
   corepack enable # skip if pnpm 10 is already installed
   pnpm install
   pnpm build      # builds the extension into dist/
   ```

3. **Load it in Chrome or Edge:**
   - Open `chrome://extensions` (in Edge, `edge://extensions`).
   - Turn on `Developer mode` (top right).
   - Click `Load unpacked` and choose the `dist` folder.

Then set it up and use it as in the Quick Start. To update, pull the latest source, run `pnpm build` again, and click the reload icon on the Nanobrowser card in the extensions page.

## 🛠️ Development

```bash
pnpm dev               # run in development mode, reloads on changes; load dist/ in Chrome
pnpm zip               # make a release build as a zip file in dist-zip/
pnpm type-check        # check types
pnpm lint              # check code style and import rules
pnpm test              # run the unit tests
pnpm install-chrome    # install Chrome for Testing, used by the browser tests
pnpm autorun scenarios # run the browser tests on local test pages, without a window
```

**How it works.** The agent sits on top of a **browser control layer**. The layer looks at the page, acts on it, and reports what happened. It has no AI model in it, so the same input always gives the same result. This makes the agent more reliable:

- **It clicks the right element.** Each element the agent sees gets an ID that is tied to that exact element. If the page changes, an old ID stops working instead of pointing at something else.
- **It acts like a real user.** Clicks and typing are real browser input. Before acting, the layer checks that the element is visible, not moving, enabled, and not covered by something else.
- **It tells the agent what really happened.** Each action is sent only once. The result says whether it went through, whether the page responded, and whether the page reached the expected state.

The layer talks to the page only through Chrome's `chrome.debugger` API, and uses Puppeteer to keep track of frames on the page. For developers there is a test panel to try the layer by hand: bind a key to the `open-test-panel` command in `chrome://extensions/shortcuts`.

[AGENTS.md](AGENTS.md) (also `CLAUDE.md`) explains the design rules, how the repository is laid out and how we work, for people and for AI coding assistants.

## 🤝 Contributing

Contributions of all kinds are welcome:

- **Share prompts and use cases** on our [Discord server](https://discord.gg/NN3ABHggMK).
- **Give feedback** on how Nanobrowser works for you, on [Discord](https://discord.gg/NN3ABHggMK) or in [GitHub Discussions](https://github.com/nanobrowser/nanobrowser/discussions).
- **Contribute code**: read [CONTRIBUTING.md](CONTRIBUTING.md), then open a pull request for a bug fix, a feature or the documentation.

## 🔒 Security

If you find a security vulnerability, please **do not** disclose it in public issues, pull requests or discussions. Report it through a [GitHub Security Advisory](https://github.com/nanobrowser/nanobrowser/security/advisories/new), so it can be fixed before it is made public. See [SECURITY.md](SECURITY.md).

## 💬 Community

- [Discord](https://discord.gg/NN3ABHggMK): chat with the team and the community
- [X](https://x.com/nanobrowser_ai): updates and announcements
- [GitHub Discussions](https://github.com/nanobrowser/nanobrowser/discussions): ideas and questions

## 👏 Acknowledgments

Nanobrowser builds on other great open-source projects:

- [Puppeteer](https://github.com/puppeteer/puppeteer)
- [Vercel AI SDK](https://github.com/vercel/ai)
- [WXT](https://wxt.dev)
- [Browser Use](https://github.com/browser-use/browser-use)

Thanks to their creators and contributors.

## 📄 License

Nanobrowser is licensed under the Apache License 2.0. See the [LICENSE](LICENSE) file for details.
