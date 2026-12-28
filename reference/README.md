# 合照征集投票 · 参考网页

直接打开 [dist/index.html](dist/index.html) 即可离线操作。全部脚本、样式、图形和业务输入嵌入一个文件，移动它或放到静态子目录都可以。浏览器使用系统字体。页面状态仅在本次打开期间保留。

## 归档复核说明

交付内的实测数据由 ego lite 生成。桌面 1280 × 900，手机 390 × 844，使用浏览器模拟触摸和键盘。正常流程与三类故障分开重新加载同一离线网页，检查独立答案、焦点、逐步截图与首处偏差。另对干净重建页面逐一改选全部票数，再测改变输入与恢复。两种驱动共用固定答案和相同的逐步记录格式。

- 本地静态复验可在根目录执行 node verify.mjs --static。该命令不打开浏览器。
- 若需在已配置的 ego lite 环境重做交互，先在根目录运行 npm ci、npm run build、node rubric/validate-build.mjs。按所安装 ego-browser 的使用指南，在专用于验收的空白页，用动态 import 导入 [ego.mjs](../rubric/ego.mjs)，以实际 Page 作为唯一参数执行 await evaluateBallot(page)。该脚本在 reports/ 另建 ego- 开头的记录目录，结束后按浏览器指南关闭测试页。浏览器只访问该包本地页面。
- 下方 Playwright 脚本为买方保留的独立复跑入口，本次本机进行了安装、脚本语法检查与输入构建复验，没有启动 Playwright 浏览器。

## 从源文件重建

请将整份题包解压到可写目录。采用 Node.js 22、npm 与 Chromium。任选题包根目录或本目录，依次运行以下命令。

```sh
npm ci
npx playwright install chromium
npm run build
npm test
npm run replay
npm run preview
```

首次安装需要访问 npm 和 Playwright 下载源，或有相应缓存。Linux 需具备 Chromium 运行库。预览监听 127.0.0.1 并打印本机地址，Ctrl+C 停止。PORT 可指定端口，npm run dev 先构建再预览。纯构建无运行库依赖，浏览器测试需要 Playwright。

## 从输入到页面

- [构建](tools/build.mjs) 读取 inputs 下的 cases.json、rules.json 和 scene.svg，检查字段、编号、默认项和值域，嵌入 [页面](src/page.html)、[样式](src/page.css) 和 [交互](src/page.js)。构建前清理两处 dist/，分别写出相同的 index.html，请勿把个人文件放入 dist/。
- 页面直接按 yesVotes 生成原生按钮，按键与点击通过同一事件更新。固定 15 张有效票，全部分为同意和不同意。同意票达到三分之二即通过，门槛不由四舍五入后的百分比决定。 本次业务证据为十五格投票条、同意与不同意票数、门槛差额。程序仅在一次有效选择后追加历史。
- 更换输入请另用副本。在副本先删除现有 8 票选项，再把原 10 票改为 8 票并保留该行 id。重建后 8 票继续征集，复原输入后 10 票通过，两宽度复查。 原包测试固定使用发布样本，自定义输入请先核对页面，再还原文件并重新构建。
- [测试说明](../rubric/acceptance.md)列出 T1–T8、故障注入方式和证据文件。每次运行在根目录 reports/ 下创建独立目录，原包证据不覆盖。根目录 node verify.mjs 使用一次性临时副本，结束后清理该副本。

## 预期失败命令

npm run fault 模拟旧结果，npm run fault:key 模拟 Enter 漏响应，npm run fault:reset 模拟重置残留。三者应各退出 1。npm run audit:files 对归档快照验完整性。主测试 npm test 将这些故障作为对照，只有命中预期首偏差且归档完整时才成功。
