<p align="center">
  <a href="https://resume.lazychen.space/">
    <img src="./docs/images/cover.webp" width="100%" alt="纸上见 · 资料填一次，简历按岗写。同一份经历，分别投递 Java 后端与测试开发。">
  </a>
</p>

<p align="center">
  <strong><a href="https://resume.lazychen.space/">在线体验</a></strong>　·　<a href="https://resume.lazychen.space/#templates">模板库</a>　·　<a href="https://resume.lazychen.space/#agent">AI 工作台</a>　·　<a href="#本地运行">本地运行</a>
</p>

**纸上见**是一款开源中文简历编辑器，无需注册。把经历填进个人中心，粘贴招聘要求，让 AI 为每个岗位起草一份简历。你也可以直接挑模板、改内容、导出 A4 PDF。

## 同一个项目，投两个岗位

假设你做过一个校园二手书市集，既写了下单接口，也测试过多人抢购最后一本书的场景。**Java 后端**简历可以写如何用库存版本号避免重复下单。**测试开发**简历则可以写如何模拟并发、复现库存重复扣减问题，再验证修复效果。

[![岗位定制示意图。接口测试、并发下单和自动化回归三条招聘要求，分别对应简历中的用例设计、库存问题复现和回归耗时。](./docs/images/job-match.webp)](https://resume.lazychen.space/#agent)

*图中为虚构经历，演示如何把岗位要求和已有成果对应起来。*

1. **填一次资料。** 在[个人中心](https://resume.lazychen.space/#profile)逐条录入工作、实习和项目经历，也可以添加作品集、证书、论文或自定义模块。
2. **选一个或多个岗位。** 在 [AI 工作台](https://resume.lazychen.space/#agent)开启内置 AI，填好[模型配置](#配置内置-ai)。有具体职位时，把招聘信息贴进「生成要求或岗位描述」。想一次做多份时，选择「个人中心 · 我的资料」，勾选多个方向或输入自定义岗位。
3. **边生成，边预览。** 每写完一个模块，右侧预览就会更新。核对事实、数字和分页后，逐份点「保存副本」。之后可以在[我的简历](https://resume.lazychen.space/#resumes)分别修改，原稿会保留。

> **提示**　每个方向会单独调用模型。某一份标为「待重试」时，可只重试这一份。AI 和 MCP 草稿是临时的，刷新或离开工作台前请先保存。

## 用自己的内容试排 24 套模板

在[模板库](https://resume.lazychen.space/#templates)点「我的内容」，就能拿自己的经历对比不同版式。第一次使用也可以直接在这里填资料。选好后点「用我的内容新建」，手动编辑和导出都无需配置 AI。

![纸上见编辑器。左侧调整简历模块，中间预览 A4 纸面，右侧编辑项目经历和样式。](./docs/images/editor.webp)

| 想做什么 | 在哪里操作 |
| --- | --- |
| 看岗位示例 | 按实习、校招、社招或岗位筛选，选「用示例新建」。投递前请替换虚构内容。 |
| 保留文字和照片换模板 | 从编辑器进入模板库，选「只换版式」。想复用空白结构和样式，可「保存为个人版式」。 |
| 第二页只多了几行 | 点「适配一页」，对比间距、页边距和字号的调整效果，再决定是否应用。 |
| 找回上一稿 | 点编辑器顶部的简历名称，打开「历史版本」。每份简历保留最近 12 个自动版本，也可给投递稿命名保存。 |

## 配置内置 AI

内置 AI 和外部 Agent（MCP）默认关闭，可以独立开启。只想用已有的 Agent 时，直接跳到 [MCP 接入](#接入外部-agent)。

选择支持**流式输出和工具调用**的 OpenAI Chat Completions 兼容模型，填入模型 ID 和自己的 API Key。

- **在线版**从预设服务商中选择。生成时，网站服务器会将 API Key 和所选资料转发给模型服务商。
- **本地版**由本机服务发起请求，可自填 Base URL，例如 `https://api.openai.com/v1`。更换地址后需要重新填写密钥。

可以把这段要求和岗位描述一起粘贴到工作台。

> 请用我的项目经历写一份测试开发校招简历，优先展示接口测试和并发问题排查。尽量控制在一页。只使用我提供的数据，缺少的证据请单独列出来。

<details>
<summary><strong>AI 会读取哪些资料？如何继续改稿？</strong></summary>

- 开始生成后，模型可以读取所选资料的求职意向、经历、技能、链接和本次补充内容。基本信息中的姓名、联系方式和照片由浏览器填入。写在经历正文和输入框里的个人信息会随内容发送。
- 使用远程模型时建议选择 HTTPS。关闭内置 AI 或离开工作台会清除页面中的密钥。
- 可以指定「参考青蓝书签的结构」或「保留原版式」。工作台可参考岗位示例的结构与篇幅，并检查新稿与原稿或其他方向的正文是否完全相同。投递前仍需核对每项成果。
- 同一资料来源下可以继续修改本次草稿。每次调用会启动独立的 Pi 会话，历史对话不会自动传给模型，追问时请保留必要的上下文。

</details>

### 接入外部 Agent

1. 在 AI 工作台选择**已有简历**或**从空白开始**。个人中心资料仅供内置 AI 使用。
2. 开启「外部 Agent · MCP」，点击「复制 MCP 配置」，粘贴到支持 Streamable HTTP 的客户端。无需填写内置 AI 的密钥。
3. 保持工作台打开，让 Agent 创建草稿、修改模块并检查排版。确认后在网页中保存副本。

<details>
<summary><strong>手动连接与临时令牌</strong></summary>

以面板显示的地址为准。本地默认地址为 `http://127.0.0.1:5173/mcp`，请求头使用 `Authorization: Bearer <临时令牌>`。

连接期间，客户端可以读取所选简历的求职意向、可见模块、补充经历和本次连接的草稿。只把令牌交给受信任的客户端。关闭开关或离开工作台后令牌失效，重新连接时需更新配置。

</details>

## 本地运行

安装 [Node.js](https://nodejs.org/) 22.19 或更高版本和 Git。建议安装 Google Chrome，方便本机直接导出 PDF。

```sh
git clone https://github.com/Lazychen-dev/zhishangjian-resume.git
cd zhishangjian-resume
npm ci
npm run dev
```

打开 [http://127.0.0.1:5173/](http://127.0.0.1:5173/)，保持终端开启，按 `Ctrl+C` 停止。macOS 用户首次安装依赖后，也可以双击 `启动纸上见.command`。

<details>
<summary><strong>更换端口或离线使用</strong></summary>

macOS 或 Linux 上，如果默认端口被占用，运行 `PORT=5174 npm run dev`，再打开 [http://127.0.0.1:5174/](http://127.0.0.1:5174/)。

离线使用时，先运行 `npm ci` 和 `npm run build`，再用浏览器打开根目录的 `index.html`。移动时请保留 `dist/app.js` 和根目录的 CSS、SVG 文件。离线文件版支持手动编辑和打印，使用 AI 或 MCP 需要运行服务。

</details>

## 保存、备份与导出

**个人资料、已保存的简历和历史版本保存在当前浏览器。** 在线站点、`localhost`、`127.0.0.1` 和不同端口的存储彼此独立。找不到草稿时，请先确认浏览器、用户配置和访问地址。

- **换设备或清理浏览器前**，逐份选择「备份简历文件」，或按 `Ctrl+S`（macOS 用 `⌘S`）。在新环境选择「导入简历文件」会新建一份简历。JSON 包含当前简历的内容、照片和样式，不含个人中心和历史版本。
- **投递时发送 PDF**。在线版和离线文件版通过浏览器打印，选「另存为 PDF」、A4 纸张，关闭页眉和页脚，需要保留色块时开启背景图形。本机服务可通过 Chrome 或 Chromium 直接生成 PDF，失败时也可改用打印。

## 参与开发

前端使用 Vue 3 和 Vite，编辑器预览与 PDF 导出共用 A4 排版逻辑。内置 AI 基于 Pi SDK，通过[简历技能](./agent/skills/resume-tailor/SKILL.md)和 [Pi 扩展](./agent/pi.js)组织写作流程，与 [MCP](./agent/mcp.js) 共用[七个简历工具](./agent/tools.js)。

| 命令 | 用途 |
| --- | --- |
| `npm run dev` | 启动本机服务，监听 Vue 和 JavaScript 变化。构建后刷新页面。 |
| `npm start` | 构建一次并启动服务。服务端代码变更后需重启。 |
| `npm run build` | 生成离线入口所需的 `dist/app.js`。 |
| `npm test` | 运行浏览器冒烟测试和 AI 工作台测试，需本机 Chrome 或可用的 Chromium。 |
| `npm run test:agent` | 单独验证 Pi 工具调用、资料隔离、MCP 和草稿保存。使用本地模拟模型，无需密钥。 |

<details>
<summary><strong>源码导航与工具清单</strong></summary>

| 模块 | 入口 |
| --- | --- |
| 页面与导航 | [main.js](./src/main.js) · [App.vue](./src/App.vue) · [Vue 组件](./src/) |
| 个人中心与多岗位生成 | [ProfilePage.vue](./src/ProfilePage.vue) · [AgentWorkspace.vue](./src/AgentWorkspace.vue) · [agentDirections.js](./src/agentDirections.js) |
| 编辑与历史版本 | [useWorkspace.js](./src/useWorkspace.js) · [ResumeEditor.vue](./src/ResumeEditor.vue) |
| 模板与简历库 | [TemplateGallery.vue](./src/TemplateGallery.vue) · [ResumeLibrary.vue](./src/ResumeLibrary.vue) |
| 岗位示例、数据结构与本地存储 | [model.js](./model.js) · [profile.js](./src/profile.js) |
| 界面与图标 | [style.css](./style.css) · [icons.js](./icons.js) |
| A4 分页与打印 | [paper.js](./paper.js) · [paper.css](./paper.css) |
| 本地 HTTP 服务与 PDF 导出 | [server.js](./server.js) |

Pi 和 MCP 按需加载。浏览器处理 `get_profile`、`list_templates`、`list_resumes`、`create_resume`、`get_resume`、`update_section` 和 `check_layout`。模型没有通用文件或终端工具。

</details>

欢迎提交 [Issue](https://github.com/Lazychen-dev/zhishangjian-resume/issues) 或 Pull Request。反馈排版问题时，请注明操作系统、浏览器、模板和复现步骤，并用虚构数据制作截图。修改排版后，建议对照检查一页和多页简历的预览与 PDF。

---

<p align="center">
  <a href="./LICENSE">MIT 许可证</a>　·　<a href="#参与开发">参与开发</a>　·　<a href="https://resume.lazychen.space/#profile">填写我的资料</a>
</p>
