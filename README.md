# 借光行 / BORROWED LIGHT — Cocos Creator 3.8.8 可行性探针

> **这是投标阶段的可玩可行性探针，不是最终题包。**  
> 它只有 1 个 5×5 双色灯室，用来验证本单的关键链路：Cocos Creator 3.8.8 工程可构建、TypeScript 规则核心可在 Node 与浏览器两端复算、真实鼠标/键盘输入可驱动关卡、唯一解可由穷举器独立证明。  
> 中标后的完整题包（12 关、三色与双色灯、起始工程、参考成品、测试与 Agent 试玩 rubric 等）在最终仓库另行制作，不把本探针冒充成品。

**在线预览**：<https://laisy25.github.io/borrowed-light-cocos-probe/>

![初始状态](evidence/probe-initial.png)

![四步点亮](evidence/probe-solved.png)

## 这个探针是什么

- 一个 5×5 灯室：2 个光源（红/绿）、6 面反射镜、2 个灯塔。
- 6 面镜子分成 4 个联动组 `AB`、`C`、`DE`、`F`；点击任意一面镜子，同组镜子一起翻转。
- 目标：让绿灯到达上方灯塔、红灯到达下方灯塔；每关有步数预算。
- 本关的初始状态到唯一解的距离为 **4 步**，预算 6 步；按 `R` 可随时重置。
- 规则核心完全确定性：无随机数、无计时、无网络、无账号。
- 所有画面由 Cocos `Graphics` / `Label` 程序化绘制；没有第三方图片、字体文件、音频或数据。

## 立即运行

需要一个支持 ES 模块的现代浏览器；**运行参考构建不需要 Cocos 编辑器，也不需要 `npm install`**。

```bash
npm run serve
# 打开终端打印的地址（默认 http://127.0.0.1:4173/）
```

如果 4173 被占用：`node tools/serve.mjs cocos-probe/build/web-mobile 43817`。

操作：

| 输入 | 效果 |
| --- | --- |
| 鼠标左键点击镜子 | 翻转该镜及其同组镜子，计 1 步 |
| `R` | 重置本关（步数与镜面回到初始） |
| 解出后 | 画面显示“灯室亮起”，此时不再接受翻转 |

## 已实测的内容

测试环境：Windows 11 x64、Node v24.14.0、Cocos Creator 3.8.8、Google Chrome 159.0.8154.113（无头）。  
最近一次验证：2026-12-30（Asia/Shanghai）。原始输出见 [evidence/](evidence/)。

| 检查 | 结果 | 证据 |
| --- | --- | --- |
| Cocos Creator 3.8.8 `web-mobile` 构建 | 成功，CLI 退出码 36 | [evidence/cocos-build-stdout.txt](evidence/cocos-build-stdout.txt) |
| Node 规则测试 | **18 / 18 通过** | `node --test tools/test-core.mjs` |
| 穷举器 | 4 个联动组共 **16** 种状态，恰好 **1** 个解，最短 **4** 步 | [evidence/solver-report.json](evidence/solver-report.json) |
| 浏览器 E2E（真实鼠标 + 真实键盘） | **15 / 15 通过**；console/page error 0；无失败请求；无站外请求 | [evidence/e2e-result.json](evidence/e2e-result.json) |
| 截图 | 1280×720，初始与通关 | [evidence/probe-initial.png](evidence/probe-initial.png)、[evidence/probe-solved.png](evidence/probe-solved.png) |

E2E 覆盖：真实点击联动组、同组第二面镜子、空单元格点击被忽略、`R` 重置、四步通关、通关后冻结、六步预算耗尽与第七步被拒、页面无报错、无站外请求。

GitHub Pages 的公开版本也已用 Chrome 159 实测：4 次真实鼠标点击通关（`hits=[2,1]`），console/page error 为 0。截图见 [evidence/pages-live-solved.png](evidence/pages-live-solved.png)。

## 工程结构

```
.
├─ cocos-probe/                 Cocos Creator 3.8.8 工程
│  ├─ assets/
│  │  ├─ scenes/Main.scene      Canvas + Camera + GameRoot
│  │  └─ scripts/
│  │     ├─ GameRoot.ts         仅负责 Graphics/Label 绘制与点击/键盘输入
│  │     └─ core/lightCore.ts   纯 TS 光学内核（不 import 'cc'）
│  │     └─ core/probeLevel.ts  探针关卡数据
│  ├─ build/web-mobile/         已构建的静态包（可直接用 HTTP 服务打开）
│  └─ settings/ …               Cocos 工程设置
├─ tools/
│  ├─ test-core.mjs             Node 规则测试（18 项）
│  ├─ solve-level.mjs           穷举解与唯一性证明
│  ├─ e2e.mjs                   Chrome 真点击/真键盘 E2E（15 项）
│  ├─ serve.mjs / server-lib.mjs 零依赖静态服务器
│  ├─ build-web.ps1             Cocos CLI 构建脚本
│  └─ postbuild.mjs             给构建产物补 favicon 与页面标题
├─ evidence/                    原始构建日志、测试 JSON、截图
├─ bid-assets/favicon.svg       原创 favicon
├─ LICENSE                      MIT（代码与测试）
├─ LICENSE-CONTENT              CC BY 4.0（文档、关卡数据、视觉与截图）
├─ LICENSE-COCOS-ENGINE.md      Cocos Engine 3.8.8 的 MIT 全文
└─ THIRD_PARTY_NOTICES.md       引擎与测试工具声明
```

## 规则语义（内核）

- 坐标：`x` 向右、`y` 向下；方向 `0=N, 1=E, 2=S, 3=W`。
- 颜色位掩码：`R=1, G=2, B=4`；颜色按位累积。
- `/` 反射：N↔E、S↔W；`\` 反射：N↔W、S↔E。
- 光束遇到墙、边界或另一个光源停止；遇到镜子转弯；遇到灯塔**记录颜色后继续直行**（灯塔是透明记录器）。
- 灯塔要求收到的颜色集合**恰好等于**目标集合；多收到一种颜色也不算满足。
- 同一联动组的镜子永远同向；一次点击翻转整组，计 1 步。
- 步数达到预算后拒绝继续翻转；通关后状态冻结。
- 同一束光在同一格的同一方向重复出现时停止（防御性闭环检测）；当前规则下光束与光源/灯塔的组合会使闭环不可达，但内核仍按有限状态终止。

## 重建

需要本机安装 **Cocos Creator 3.8.8**（官方安装包；本机曾验证的 ZIP SHA-256 为 `E365030AA4F24B515F499CF093CD86FDF38A0F763B5FBCACB20E96253E0FCC0B`）。编辑器不随本仓库分发。

```powershell
# 在仓库根目录；脚本默认 CocosCreator.exe 位于 C:\tools\cocos\3.8.8\
powershell -NoProfile -ExecutionPolicy Bypass -File tools/build-web.ps1
node tools/postbuild.mjs
```

脚本调用等价于：

```text
CocosCreator.exe --project <repo>/cocos-probe --build "platform=web-mobile;debug=false;buildPath=project://build;outputName=web-mobile"
```

底层只使用 `Graphics` 与 `Label`，没有自定义 shader、物理引擎、音频资源或第三方插件。引擎模块已裁剪到本探针实际需要的 2D/UI 子集（`base`、`2d`、`ui`、`graphics`、`affine-transform`、`intersection-2d`、`profiler`、`gfx-webgl`、`gfx-webgl2`、`custom-pipeline`），未打包 Spine、DragonBones、物理、音频、视频、WebView、瓦片地图、粒子、Tween、富文本或 Mask 模块；当前 `build/web-mobile` 为 20 个文件、约 1.84 MB。

## 验证命令

```bash
npm install                  # 仅为 E2E 安装 playwright-core 1.66.1（Apache-2.0）
node --test tools/test-core.mjs
node tools/solve-level.mjs
node tools/e2e.mjs
```

`e2e.mjs` 默认寻找 `C:/Program Files/Google/Chrome/Application/chrome.exe`；可用 `CHROME_PATH` 覆盖。它只驱动本机浏览器，不下载浏览器。

## 来源、制作主体与许可

- 关卡、规则、代码、测试、文档、画面与截图均为本次从零原创；制作过程为 AI 辅助（DeepSeek Harness），未声称真人设计师/工程师署名，也没有真实客户委托。
- 这是通用游戏开发题的可玩探针，不是任何真实业务系统；“专家”是难度标签，不是对真人专家的要求。
- 未使用真实生产数据、有效凭证、个人隐私或无权对外交付的第三方内容；未打包第三方图片、音频或字体文件（中文使用系统字体）。
- 代码与测试：**MIT**，见 [LICENSE](LICENSE)。
- 文档、关卡数据、视觉与截图：**CC BY 4.0**，见 [LICENSE-CONTENT](LICENSE-CONTENT)。
- 两种许可均允许复制、改写、再分发并明确适用于 AI 模型训练、评测与基准测试；再分发时请保留许可与署名。
- 构建产物包含 Cocos Engine 运行时（MIT；全文与版权声明见 [LICENSE-COCOS-ENGINE.md](LICENSE-COCOS-ENGINE.md)）；Cocos Creator 编辑器与安装包不随仓库分发。测试依赖 `playwright-core`（Apache-2.0）只用于验收，不进入游戏运行时。详见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

## 本探针不包含什么

最终题包才需要的内容：12 个正式关卡、三色与双色灯塔、联动与交叉光路设计、起始工程（核心留 TODO）、完整参考成品、R1–R12 需求与追溯矩阵、可执行测试套件、Agent 试玩 rubric 与记录、设计改版记录、AI 开发轨迹、来源与逐文件许可清单、干净环境复跑证据。探针只用于证明这些内容在本单环境里做得出来、验得起来。
