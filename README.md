# 高中审题教练 · shenti-coach

一个面向高中数学、物理、化学、生物的 **Agent Skill**：不急着替学生做题，而是把题目拆成「显性条件 → 隐含条件 → 知识点/定理 → 解题路径」，训练学生“看到某个词，能想到对应知识”的审题能力。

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
| 短页 + 完整八模块审计 | 默认学生短页；完整题目复述、目标分析、条件、路径、陷阱与收获另存 `audit.md` |
| 四科覆盖 | 数学、物理、化学、生物；自动识别学科，无法判断时默认高一数学 |
| 条件编号 | `C` 显性条件、`H` 隐含条件、`G` 图形/表格、`Q` 小问、`B` 作答点、`D` 干扰项 |
| 考纲 + 教材映射 | 每个条件写清“课标要求 + 教材章节 + 知识点内容” |
| 大爆炸图 | 自动生成 PNG；多小问按 Q 分组，禁止星形放射图 |
| 答案隔离 | 讲解模式不输出最终答案；填空题一空一 B，开放题三问自检 |
| 三种模式 | 讲解（默认）、训练（分步提示）、解题（用户明确要求时才完整解答） |
| 结构闸门 | `check_output.mjs` 检查八模块、编号、空位、图片与泄题风险 |

## 安装

### 从 Release 安装

从 [Releases](https://github.com/dreamor/shenti-coach/releases/latest) 下载 `skill.zip` 与 `skill.zip.sha256`，校验后解压到客户端的 skills 目录：

```bash
shasum -a 256 -c skill.zip.sha256
unzip skill.zip
mv shenti-coach ~/.codex/skills/
```

`skill.zip` 解压即可使用，已包含 `SKILL.md`、`references/`、`scripts/`、`assets/`、`examples/` 与版本信息；不含 `.git/`、`.github/`、`dist/` 或学生运行账本。

### 从源码安装

```bash
# Codex
git clone https://github.com/dreamor/shenti-coach.git ~/.codex/skills/shenti-coach

# Claude Code
git clone https://github.com/dreamor/shenti-coach.git ~/.claude/skills/shenti-coach
```

更新已有安装：`git -C <skills 目录>/shenti-coach pull`。开发时也可直接软链接本仓库。其他兼容客户端把整个仓库放入 skills 目录即可；入口是根目录 `SKILL.md`，`references/` 与 `scripts/` 必须一起保留。

## 怎么用

在支持技能的环境中直接贴题目，例如：

> 用审题教练拆一下这道题：已知函数 f(x)=lg(x²−2x−3)，求其定义域。

常用说法：

- **默认**：讲解模式，只拆条件与路径，不给最终答案；完整八模块 audit 独立留存。
- **“训练模式”**：学生先独立尝试，按状态逐条提示，每轮停下等待回复，最后验证独立换题迁移。
- **“解题”**：可信用户明确要求后才进入完整解答，仍不豁免前置审计与图的答案隔离。
- **“批改 / 审题训练”**：按匿名学生 ID 隔离盲区账本；默认只在本地内存处理，明确同意后才保存。

## 依赖

- **Node.js ≥ 22**：运行校验与生图脚本；截图链路依赖 Node 内置 WebSocket。
- **Chrome / Chromium / Edge**：把 HTML 截图成 PNG；可用 `CHROME_PATH` 指定浏览器路径。
- **无第三方 npm 依赖**：Mermaid 已内置于 `scripts/vendor/mermaid.min.js`，离线可用。
- **可选 OCR**：`node scripts/ocr.mjs <图片...>`。macOS 优先使用系统 Vision；Windows / Linux 或 Vision 不可用时回退 `tesseract`（中文需 `chi_sim` 语言包）。两个引擎都不可用时脚本非零退出并给出安装提示，不会伪造识别结果。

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

严格模式会额外拦截答案泄露，必须同时提供至少一个非空 `--answer` 指纹；计数参数必须是非负安全整数。结构 PASS ≠ 语义 PASS，条件解释仍需人工复核。训练模式、解题模式豁免与渲染退出码见 [开发与贡献](.github/CONTRIBUTING.md)。

## 开发与发布

```bash
npm run lint      # 仓库严格检查
npm test          # Node 原生行为回归，解压包也能运行
npm run package   # 生成 dist/skill.zip + SHA-256
npm run verify    # lint + test + package
```

打包来源边界、CI / Release 流程与发布顺序见 [开发与贡献](.github/CONTRIBUTING.md)。

## 适用范围与声明

- 教材章节映射默认按辽宁地区高中教材口径整理；其他地区使用前请核对本地教材。
- 本技能用于审题训练与教学辅助，不替代教师讲解，也不保证覆盖所有题型变体。
- 题目中的公式、装置图或表格缺失时，技能会标 `G0 题面缺失：……待核实`，不会自行补条件。

## 版本记录

当前版本 **2.3.2**。完整版本变更见 [references/changelog.md](references/changelog.md)。

## License

[MIT](LICENSE)
