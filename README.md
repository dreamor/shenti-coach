# 高中审题教练 · shenti-coach

一个面向高中数学、物理、化学、生物的 **审题教学技能**：帮助不会开始的学生一步步学会找所求、找限制、解释条件、选择方法，最终在没有提示的新题上独立审题，而不只是看懂教练给的分析。

**纯文字即可使用，核心教学不依赖平台工具**。文件、图片、Node、状态机和账本只是可选审计增强；不知道怎么开始时先给一个能完成的小动作，再按“示范 → 共做 → 接棒 → 独立”逐步撤掉帮助。

遵循 [Agent Skills 规范](https://agentskills.io/specification)，可直接用于 Codex、Claude Code 及其他兼容 Agent Skills 的客户端。

[![CI](https://github.com/dreamor/shenti-coach/actions/workflows/ci.yml/badge.svg)](https://github.com/dreamor/shenti-coach/actions/workflows/ci.yml)
[![Release](assets/badges/release.svg)](https://github.com/dreamor/shenti-coach/releases/latest)
[![License: MIT](assets/badges/license.svg)](LICENSE)

![审题大爆炸展开图示例](examples/demo-bigbang.png)

## 它解决什么问题

- 学生“看得懂答案，但自己想不到”——讲清条件与知识点的触发关系。
- 条件多、隐含条件容易漏——用编号体系逐条排查，四科各有专属隐含条件库。
- 讲题容易直接报答案——内置“不泄题”铁律与答案指纹闸门。
- 需要一张结构图——内置 Mermaid + Chrome 的离线生图链路，零 npm 依赖。

## 核心能力

| 能力 | 说明 |
| --- | --- |
| 新手入门 | 找所求、找限制、翻译条件、连接目标、检查遗漏，一次练一个动作 |
| 逐步撤除帮助 | 示范、共做、接棒、独立；不一直替学生圈词和补条件 |
| 独立审题验收 | 主动找必用条件、指出题面来源、解释方法前提、在不同新题无提示完成 |
| 四科覆盖 | 数学、物理、化学、生物；按题面识别，必要时只问关键补充信息 |
| 可选完整审计 | 用户要求完整分析或文件审计才给八模块，保留 C/H/Q/B 来源与作答点对应 |
| 按需教材映射 | 备课或明确要求时写三层映射，不把教材长表放在默认学生任务前 |
| 按需关系图 | 复杂关系或明确索图时可生成真实 PNG；无工具也能正常文字教学 |
| 答案隔离 | 默认教练与讲解模式都不输出最终答案；填空题一空一 B，开放题三问自检 |
| 默认教练模式 | 贴题/“拆一下”默认文字训练，把一个判断交还学生；讲解、批改、完整解答、备课按需显式触发，不自动判对错 |
| 结构闸门 | `check_output.mjs` 检查八模块、编号、空位、图片与泄题风险 |

## 安装

### 从 Release 安装

从 [Releases](https://github.com/dreamor/shenti-coach/releases/latest) 下载 `skill.zip` 与 `skill.zip.sha256`，校验后解压到客户端的 skills 目录：

```bash
shasum -a 256 -c skill.zip.sha256
unzip skill.zip
node shenti-coach/scripts/verify_package.mjs shenti-coach --version "$(cat shenti-coach/VERSION)"
mv shenti-coach ~/.codex/skills/
```

如果浏览器无法访问 Release 下载地址，但 GitHub CLI 能访问 GitHub API 和官方资产服务器，可尝试 `gh release download --repo dreamor/shenti-coach --pattern 'skill.zip*'`，下载后仍按上面的步骤校验。Git 源码镜像不一定提供 Release 附件，不要把附件 URL 改写成 Git 镜像地址。

`skill.zip` 解压即可使用，已包含 `SKILL.md`、`references/`、`scripts/`、`assets/`、`examples/` 与版本信息；不含 `.git/`、`.github/`、`dist/` 或学生运行账本。

如果 `~/.codex/skills/shenti-coach` 已存在，先把旧目录备份并移出 skills 目录，再执行 `mv`。直接对已存在的同名目录执行 `mv` 会把新版嵌套进旧目录。

### 从源码安装

```bash
# Codex
git clone https://github.com/dreamor/shenti-coach.git ~/.codex/skills/shenti-coach

# Claude Code
git clone https://github.com/dreamor/shenti-coach.git ~/.claude/skills/shenti-coach
```

更新已有安装：Release 安装需备份并移走旧目录后重新解压、校验和安装；源码安装使用 `git -C <skills 目录>/shenti-coach pull --ff-only`。开发时也可直接软链接本仓库。其他兼容客户端把整个仓库放入 skills 目录即可；入口是根目录 `SKILL.md`，`references/` 与 `scripts/` 必须一起保留。

## 怎么用

在支持技能的环境中直接贴题目，例如：

> 用审题教练拆一下这道题：已知函数 f(x)=lg(x²−2x−3)，求其定义域。

常用说法：

- **默认拆题**：进入教练模式，选一个能做的小动作、把一个有意义的判断交还学生后停下等待，不一次铺满目标与路径，也不要求先填整张表；已有思路就从学生的依据接着诊断卡点。只报一个结果或选项不是批改请求，不自动判对错；能说出有依据的下一步即可收尾，不要求算完或交最终答案。
- **“我不会审题 / 教我怎么开始”**：从一个最小动作入门，先示范一处，再让学生补另一处，逐渐不再点名关键词。
- **“直接讲思路 / 不用问我”**：讲解模式，给短分析、不默认追问并等待。**“请批改我的答案”**才核对已提交作答，不自动给标准答案或未答项解法。
- **“训练模式”**：根据需要选择支架等级，一轮一个焦点并等待；迁移失败先结束测评，再回补和换新题，不把提示后复述算独立。
- **“带我解题”与“请直接给答案”**：前者陪你自己做，后者按你指定的范围解答，不需要特定口令。卡住时可以只看一个提示，也可以随时停下；结束练习不代表答案已经批改。
- **“完整展开 / 备课 / 保存审计”**：按需使用八模块、教材或图工具。旧 CLI 的文件格式与事件协议保持兼容，但不决定纯文字教学节奏。

## 依赖

核心审题教学只需要题面和对话能力。下列依赖只用于可选脚本、生图或 OCR，不是学生开始学习的前提。旧训练状态机尚未扩展到所有新支架/回补环节，不能伪造其阶段或历史；新文字教学先行，工具只在实际支持范围内使用。

- **Node.js ≥ 22**：运行校验与生图脚本；截图链路依赖 Node 内置 WebSocket。
- **Chrome / Chromium / Edge**：把 HTML 截图成 PNG；可用 `CHROME_PATH` 指定浏览器路径。
- **无第三方 npm 依赖**：Mermaid 已内置于 `scripts/vendor/mermaid.min.js`，离线可用。
- **可选 OCR**：`node scripts/ocr.mjs <图片...>`。macOS 优先使用系统 Vision；Windows / Linux 或 Vision 不可用时回退 `tesseract`（中文需 `chi_sim` 语言包）。两个引擎都不可用时脚本非零退出并给出安装提示，不会伪造识别结果。
- **可选环境变量**：`CHROME_PATH` 指定浏览器路径；`SHENTI_MERMAID_SRC` 覆盖默认 Mermaid 资源地址。详见 [开发与贡献](https://github.com/dreamor/shenti-coach/blob/main/.github/CONTRIBUTING.md#可选环境变量)。

## 目录结构

```text
.
├── SKILL.md                     # 技能入口：铁律、工作流、八模块模板
├── references/                  # 按需加载的规则库（模式、四科、生图、账本、版本记录等）
├── scripts/                     # 校验、生图、OCR、训练状态、打包与回归测试
├── assets/                      # 徽章
└── examples/                    # 示例 spec 与生成图
```

## 质量闸门

结构 / 泄题检查与生图：

```bash
node scripts/check_output.mjs output.md --type fill --blanks 1 --answer-slots 1 \
  --q-count 1 --require-blank-map --require-media --answer "答案指纹"

node scripts/render_bigbang.mjs spec.json bigbang.png \
  --width 1600 --scale 2 --forbid "答案指纹"
```

严格模式会额外拦截答案泄露，必须同时提供至少一个非空 `--answer` 指纹；计数参数必须是非负安全整数。结构 PASS ≠ 语义 PASS，条件解释仍需人工复核。训练模式、解题模式豁免与渲染退出码见 [开发与贡献](https://github.com/dreamor/shenti-coach/blob/main/.github/CONTRIBUTING.md)。

## 开发与发布

<!-- AUTO-GENERATED: package.json#scripts -->
| 命令 | 用途 |
| --- | --- |
| `npm run lint` | 仓库严格检查：元数据、JSON/JS 语法、绝对路径、示例规格与结构闸门 |
| `npm test` | Node 原生回归测试；不依赖 `.git` / `.github`，解压包也能运行 |
| `npm run demo:render` | 从 `examples/demo-spec.json` 重新生成示例大爆炸 PNG |
| `npm run package` | 生成全新的 `dist/skill.zip` 与 SHA-256 校验文件 |
| `npm run verify` | 依次运行 `lint`、`test` 与 `package` |
<!-- /AUTO-GENERATED -->

打包来源边界、CI / Release 流程与发布顺序见 [开发与贡献](https://github.com/dreamor/shenti-coach/blob/main/.github/CONTRIBUTING.md)。

## 适用范围与声明

- 教材章节映射默认按辽宁地区高中教材口径整理；其他地区使用前请核对本地教材。
- 本技能用于审题训练与教学辅助，不替代教师讲解，也不保证覆盖所有题型变体。
- 题目中的公式、装置图或表格缺失时，技能会标 `G0 题面缺失：……待核实`，不会自行补条件。

## 版本记录

当前版本 **2.5.10**。完整版本变更见 [references/changelog.md](references/changelog.md)。

## License

[MIT](LICENSE)
