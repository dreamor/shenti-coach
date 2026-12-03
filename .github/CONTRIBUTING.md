# 开发与贡献

本文档面向维护者，记录质量闸门细节、打包边界与发布流程；使用者请先阅读 [README](../README.md)。

## 开发环境

- **Node.js ≥ 22**：运行校验、测试、生图和打包脚本；Node 内置 WebSocket 是截图链路的前提。
- **zip / unzip**：仅 `npm run package` 需要；仓库本身不依赖第三方 npm 包，无需 `npm install`。
- **Chrome / Chromium / Edge**：仅生图 / 截图需要；未自动发现时用 `CHROME_PATH` 指定。
- **OCR（可选）**：macOS 使用系统 Vision；其他平台或 Vision 不可用时使用 `tesseract`，中文需 `chi_sim` 语言包。

## 本地自检

<!-- AUTO-GENERATED: package.json#scripts -->
| 命令 | 用途 |
| --- | --- |
| `npm run lint` | 仓库严格检查：元数据、JSON/JS 语法、绝对路径、示例规格与结构闸门 |
| `npm test` | Node 原生行为回归；不依赖 `.git` / `.github`，解压包也能运行 |
| `npm run demo:render` | 从 `examples/demo-spec.json` 重新生成示例大爆炸 PNG |
| `npm run package` | 生成全新的 `dist/skill.zip` 与 SHA-256；需 zip / unzip |
| `npm run verify` | 依次运行 `lint`、`test` 与 `package` |
<!-- /AUTO-GENERATED -->

无 zip / Chrome 的本地环境只跳过相应工具相关测试，不冒充完成归档或图片验证；CI 提供这些工具并实际跑归档、重打包防残留与生图。版本 / layout / runtime 排除验证只使用 Node，不调用模型。

## 可选环境变量

<!-- AUTO-GENERATED: scripts/build_bigbang.mjs, scripts/render_bigbang.mjs, scripts/screenshot_html.mjs, scripts/check_mermaid_batch.mjs -->
| 变量 | 必填 | 默认行为 | 用途 |
| --- | --- | --- | --- |
| `CHROME_PATH` | 否 | 自动探测常见 Chrome / Chromium / Edge 路径 | 指定截图与批量 Mermaid 检查使用的浏览器可执行文件 |
| `SHENTI_MERMAID_SRC` | 否 | 使用 `scripts/vendor/mermaid.min.js` | 覆盖 HTML 生图时加载的 Mermaid 资源地址 |
<!-- /AUTO-GENERATED -->

仓库没有 `.env` 文件；上述变量仅在对应可选脚本运行时读取。

## 测试与代码风格

- 新行为优先在 `scripts/tests/*.test.mjs` 增加回归测试；测试只使用 Node 内置模块，不引入 npm 依赖。
- 提交前至少运行 `npm run lint && npm test`；涉及打包或发布时运行 `npm run verify`。
- 源码使用 ESM（`.mjs`）与 Node 内置 API；新增发布文件必须同步维护 `scripts/verify_package.mjs` 的固定源码白名单。
- 不要把本机绝对路径、学生资料、运行输出或缓存写入源码与文档。

## 质量闸门细节

结构 / 泄题检查：

```bash
node scripts/check_output.mjs output.md \
  --type fill \
  --blanks 1 \
  --answer-slots 1 \
  --q-count 1 \
  --require-blank-map \
  --require-media \
  --answer "答案指纹"
```

严格模式会额外拦截答案泄露，必须同时提供至少一个非空 `--answer` 指纹。计数参数必须是非负安全整数；缺值或非法参数以退出码 2 拒绝，不会显示 PASS。数字指纹不会命中 `C1`、`H1` 等编号或其他数值内部；仍需人工检查同义改写与语义泄题。

解题模式使用 `--solution` 时，只有独立“完整解答”标题之后允许答案，前置八模块与配图仍须隔离答案；训练模式不接受完整解答区豁免。

```bash
# 严格答案隔离
node scripts/check_output.mjs output.md --strict-answer --answer "答案指纹" ...

# 训练模式
node scripts/check_output.mjs training.md --mode training --answer "答案指纹"
```

生图闸门：

```bash
node scripts/render_bigbang.mjs spec.json bigbang.png \
  --width 1600 --scale 2 --forbid "答案指纹"
```

| 退出码 | 含义 |
| ---: | --- |
| 0 | 渲染成功，输出 JSON 中 `ok:true` 且 `status:"ok"` |
| 2 | 规格 / 公式 / 答案指纹校验失败 |
| 3 | Mermaid 渲染失败或超时 |
| 4 | 未找到 Chrome，可用 `CHROME_PATH` 指定 |
| 5 | Node.js < 22，缺少内置 WebSocket |

重新生成示例图：`npm run demo:render`。

## 打包来源边界

有 `.git` 时只复制 Git 已跟踪且位于固定发布源码白名单的文件；未跟踪的学生数据、输出和新源码都不入包（新源码需先纳入 Git）。无 `.git` 的已解压源码包仅按固定文档名、脚本后缀、tests/vendor/OCR 与示例文件白名单重打包；新目录、文档名和资源格式需人工审查并扩展白名单，不递归复制任意运行数据。

白名单不替代对允许源码文件本身的隐私审查；不要把学生信息写入源码。输出目录可用相对路径，旧 ZIP 会整体替换而不是追加更新，避免保留旧条目。

## CI 与 Release

- **CI**（`.github/workflows/ci.yml`）：push/main 与 PR 运行 `npm run lint && npm test`，实际渲染示例 PNG，再构建、校验 SHA-256 / layout / 三处版本，并从无 `.github/.git` 的解压包运行 `npm run lint && npm test`；中间产物仅写入 `dist/`。
- **Release**（`.github/workflows/release.yml`）：只接受版本匹配的 `v*` 标签，标签指向的来源 SHA 必须已在 `ci.yml` 的 **push/main** 运行中成功，PR、tag 或 reusable CI 不能替代。发布 job 独立重建自己的 ZIP，重新校验 SHA-256、解压版本 / layout 并运行包内 `npm test`，只创建 Release，绝不覆盖同 tag 的已有 Release 或附件；API 鉴权 / 网络失败直接终止。

## 发布顺序

1. 同步 `package.json`、`SKILL.md`、`references/changelog.md` 与 `.github/release-notes.md` 的版本；Release notes 顶部的 `release-minor` 标记必须与包版本一致。
2. 合并 main，确认该精确 SHA 的 push/main CI 成功。
3. 把新标签创建在该 SHA 并推送；标签或 Release 已存在时停止核查，不 force、不删除重建旧标签、不改写旧附件。

发布 workflow 使用 `github.token`，其发布事件不会自动级联触发徽章 workflow，因此发布 job 在创建 Release 后会显式 dispatch `badges.yml`（`workflow_dispatch` 不受该级联限制）。若自动 dispatch 失败，维护者可手动运行 `gh workflow run badges.yml --ref main` 兜底，无需新增 PAT secret。徽章提交带 `Co-Authored-By: Claude Code <noreply@anthropic.com>` footer，普通 push；保护分支或并发冲突会明确失败，不强推。

## PR 检查清单

- [ ] `npm run verify` 通过；无 zip / Chrome 时已记录实际跳过的检查。
- [ ] 新增或修改行为有对应回归，且没有把结构 PASS 当成语义正确。
- [ ] `package.json`、`SKILL.md`、`references/changelog.md` 与 Release 版本一致，`.github/release-notes.md` 的 `release-minor` 已更新。
- [ ] 新增发布文件已纳入白名单，未把 `.tmp-textbook/`、`dist/`、账本或学生数据打包。
- [ ] 文档中的命令、环境变量与当前源码一致；生成区未被手工改乱。
