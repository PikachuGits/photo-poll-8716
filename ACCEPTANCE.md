# 合照征集投票 · 交付核查

> 1. 一道完整的「社区论坛·Visual Coding 网站开发·中等」题：原始需求、输入素材、参考成品、rubric 四部分齐全，放一个目录/仓库。

brief/ 原始委托和 inputs/ 的 cases.json、rules.json、场景 SVG、两版布局标注可独立发放。reference/ 含源文件、可操作成品和说明，rubric/ 留给评测方。

> 2. 参考成品能在干净环境启动运行，与原始需求逐条对应，达可交付水准。

解压后打开 dist/index.html，或在题包根运行 node verify.mjs --static 核查归档。把同意票数从 9 调到 10，议题状态由 继续征集 变为 通过。再选择 15，应显示 通过。 逐步对照 rubric/evidence/normal/ 中的两组截图和 JSON。

> 3. rubric 对视觉、功能、定量结果各有可判定（是/否）的达标条件。

rubric/acceptance.md 分列视觉、功能、定量与 T1–T8。另测十五格投票条、同意与不同意票数、门槛差额，并用旧结果、键盘漏响应、复位残留及缺证反例检查验收逻辑。

> 4. 附素材来源与授权说明（覆盖训练并允许改写）。

SOURCES.md 列出逐文件来源。自拟委托、合成样本、原创 SVG 和代码采用 AI 辅助。原创材料授权本单客户、平台及其授权的使用者用于训练、评测、改写加工及必要再分发。许可详见 LICENSE.md 与 licenses/。

> 5. 属指定场景与题型，不与其他单重复。

rubric/uniqueness.md 对照同场景选题的业务输入、算法、布局、操作与可判错样例。本题关注用整数票数核对三分之二门槛。10 票正好达标。若把整数 67% 当作门槛，10 票会被误判。

## 实测范围

归档证据使用 ego lite（ego-browser 2.3.1）。在干净目录安装、重建，桌面和手机模拟视口各走八步，另测旧结果、键盘漏响应及复位残留。共 8 组运行、106 项附加检查、48 张截图。双端另测 0 至 15 的全部样例、放大合照与冷启动输入替换。预览服务以静态子路径测试 9 个宽度。

[本机交互复核程序](rubric/ego.mjs)与[构建变体](rubric/validate-build.mjs)记录了实测方式。解压后运行 node verify.mjs --static 可复验安装、构建、输入错误、归档逐步数据、文件完整性和缺证拒绝，不启动浏览器。

按委托附独立的[买方 Playwright 脚本](rubric/test.mjs)。node verify.mjs 的默认模式会启动 Playwright，供买方完整复跑。本次本机未运行该模式，浏览器证据均来自 ego lite。

## 核查明细

- [干净副本构建、双端复跑与三类预置故障](rubric/evidence/clean.log) · [全量实测及修改输入后的结果](rubric/evidence/report.json)
- [桌面八步](rubric/evidence/normal/1280/steps.json) · [手机八步](rubric/evidence/normal/390/steps.json) · [桌面改选](rubric/evidence/normal/1280/T2.jpg) · [手机改选](rubric/evidence/normal/390/T2.jpg)
- [旧结果](rubric/evidence/stale/1280/first-difference.json) · [漏响应](rubric/evidence/key/390/first-difference.json) · [复位残留](rubric/evidence/reset/390/first-difference.json)
- [针对本包复核](verify.mjs) · [交付文件摘要](rubric/files.json) · [同场景选题差异](rubric/uniqueness.md) · [使用许可](LICENSE.md)

干净副本记录在归档前采集，加入实测记录后重新生成文件摘要。

## 对照入口

- R1、R7 对应 [构建](reference/tools/build.mjs)、[输入](inputs/README.md)、[全量测试](rubric/test.mjs) 与 [材料核查](rubric/audit.mjs)。
- R2–R5 对应 [交互源码](reference/src/page.js)、[独立判定](rubric/expected.json) 及 [两端实测](rubric/evidence/report.json)。
- R6 对应 [样式](reference/src/page.css)、[桌面标注](inputs/desktop.svg)、[手机标注](inputs/phone.svg) 及 [逐步截图索引](rubric/acceptance.md)。
- [同场景对照](rubric/uniqueness.md)与[来源清单](SOURCES.md)一并核查。只在模拟视口复验，无真实提交与第三方业务接口。
