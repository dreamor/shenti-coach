# 开发与贡献

本文档面向维护者，记录质量闸门细节、打包边界与发布流程；使用者请先阅读 [README](../README.md)。

## 本地自检

```bash
npm run lint      # 仓库严格检查：元数据、JSON、JS、路径、示例、结构闸门
npm test          # 仅 Node 原生行为回归；解压包也能运行，不依赖 .github / .git
npm run package   # 全新 dist/skill.zip + SHA-256；需 zip / unzip
npm run verify    # lint + test + package（完整仓库中运行）
```

无 zip / Chrome 的本地环境只跳过相应工具相关测试，不冒充完成归档或图片验证；CI 提供这些工具并实际跑归档、重打包防残留与生图。版本 / layout / runtime 排除验证只使用 Node，不调用模型。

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

- **CI**（`.github/workflows/ci.yml`）：push/main 与 PR 运行 `npm run lint && npm test`，实际渲染示例 PNG，再构建、校验 SHA-256 / layout / 三处版本，并从无 `.github/.git` 的解压包运行 `npm test`；中间产物仅写入 `dist/`。
- **Release**（`.github/workflows/release.yml`）：只接受版本匹配的 `v*` 标签，标签指向的来源 SHA 必须已在 `ci.yml` 的 **push/main** 运行中成功，PR、tag 或 reusable CI 不能替代。发布 job 独立重建自己的 ZIP，重新校验 SHA-256、解压版本 / layout 并运行包内 `npm test`，只创建 Release，绝不覆盖同 tag 的已有 Release 或附件；API 鉴权 / 网络失败直接终止。

## 发布顺序

1. 同步 `package.json`、`SKILL.md` 与 `references/changelog.md` 的版本。
2. 合并 main，确认该精确 SHA 的 push/main CI 成功。
3. 把新标签创建在该 SHA 并推送；标签或 Release 已存在时停止核查，不 force、不删除重建旧标签、不改写旧附件。

发布 workflow 使用 `github.token`，其发布事件不会自动级联触发徽章 workflow，因此发布 job 在创建 Release 后会显式 dispatch `badges.yml`（`workflow_dispatch` 不受该级联限制）。若自动 dispatch 失败，维护者可手动运行 `gh workflow run badges.yml --ref main` 兜底，无需新增 PAT secret。徽章提交带 `Co-Authored-By: Claude Code <noreply@anthropic.com>` footer，普通 push；保护分支或并发冲突会明确失败，不强推。
