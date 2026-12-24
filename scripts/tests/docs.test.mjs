import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { createTempDir, repoRoot, runScript } from './helpers.mjs';

// Only guard the approved reliability contracts and the bundled example.
// This is not a general Markdown linter or a semantic review of generated answers.
const read = (file) => readFileSync(path.join(repoRoot, file), 'utf8');
const skill = read('SKILL.md');
const libs = read('references/subject-libs.md');
const isolation = read('references/answer-isolation.md');
const playbooks = read('references/question-type-playbooks.md');
const modes = read('references/modes-and-input.md');
const example = read('references/example.md');
const textbookMap = read('references/liaoning-textbook-map.md');
const spec = JSON.parse(read('examples/demo-spec.json'));

function between(text, start, end) {
  const from = text.indexOf(start);
  assert.notEqual(from, -1, `Missing section: ${start}`);
  const to = text.indexOf(end, from + start.length);
  assert.notEqual(to, -1, `Missing section: ${end}`);
  return text.slice(from + start.length, to);
}

function ruleParagraph(text, prefix) {
  const lines = text.split('\n');
  const start = lines.findIndex((line) => line.startsWith(prefix));
  assert.notEqual(start, -1, `Missing rule: ${prefix}`);
  let end = start + 1;
  while (end < lines.length && lines[end].trim() && !/^(?:- |#{1,6} |[①②③④⑤])/.test(lines[end])) end++;
  return lines.slice(start, end).join('\n');
}

function tableRows(text) {
  return text.split('\n')
    .filter((line) => line.startsWith('|'))
    .map((line) => line.split('|').slice(1, -1).map((cell) => cell.trim()));
}

test('the derivative criterion for strict monotonicity excludes every constant segment', () => {
  const rule = ruleParagraph(libs, '- “单调递增”');
  assert.ok(rule);
  assert.match(rule, /区间内部可导/);
  assert.match(rule, /端点连续/);
  assert.match(rule, /f′ ≥ 0/);
  assert.match(rule, /任意非退化子区间上不恒为 0/);
  assert.match(rule, /排除常值段/);
  assert.match(rule, /整个区间上“不恒为 0”不够/);
  assert.match(rule, /f′ > 0.*充分条件.*不是必要条件/);
  assert.doesNotMatch(rule, /或导数 ≥ 0 且不恒为 0/);
});

test('motion signals distinguish inertial straight-line motion, endpoints and acceleration components', () => {
  const uniform = ruleParagraph(libs, '- "匀速"');
  const maximum = ruleParagraph(libs, '- "速度最大/速率最大"');
  assert.ok(uniform);
  assert.ok(maximum);
  assert.match(uniform, /惯性参考系中的匀速直线运动.*合力为零/);
  assert.match(uniform, /匀速曲线运动.*法向加速度/);
  assert.match(maximum, /速度分量与速率/);
  assert.match(maximum, /内部.*可导极值/);
  assert.match(maximum, /仅能推切向加速度为零/);
  assert.match(maximum, /不能直接推总加速度或合力为零/);
  assert.match(maximum, /端点最大值不保证导数为零/);
  assert.doesNotMatch(maximum, /"速度最大"→加速度为零/);
});

test('terminology hints use condition anchors, not complete definitions that identify the answer', () => {
  const rule = isolation.split('\n').find((line) => line.startsWith('- **答案本身是教材术语时**'));
  assert.ok(rule);
  assert.match(rule, /判断维度与条件锚点/);
  assert.match(rule, /不能用完整定义或唯一可识别的过程描述/);
  assert.match(rule, /逆转录.*由 Cn 的模板与产物信息核对遗传信息传递方向/);
  assert.match(rule, /感受态.*由 Cn 的受体处理条件核对外源 DNA 导入所需的细胞状态/);
  assert.match(rule, /Cn 必须替换为题面实际条件编号/);
  assert.match(rule, /不补出题干未给的信息/);
  assert.doesNotMatch(rule, /以 RNA 为模板合成 DNA 的信息流/);
  assert.doesNotMatch(rule, /Ca²⁺ 处理后易于吸收外源 DNA 的生理状态/);
});

test('answer isolation covers all eight modules, including the teaching takeaway', () => {
  assert.doesNotMatch(isolation, /`〇`–`六`/);
  assert.doesNotMatch(playbooks, /`〇`–`六`/);
  const checklist = read('references/reading-checklist.md');
  assert.doesNotMatch(checklist, /`〇`–`六`/);
  assert.match(checklist, /指纹反查过 `〇`–`七`/);
  assert.match(isolation, /八模块讲解区（`〇`–`七`）/);
  assert.match(isolation, /`七、审题收获`.*同样不得写答案，没有整块豁免/);
  assert.match(isolation, /指纹检查不代替人工语义复核/);
});

test('experiment guidance distinguishes circuit and measurement models and leaves outcomes open', () => {
  const experiments = read('references/experiment-checklist.md');
  const design = between(experiments, '## 一、通用九项', '## 二、物理实验');
  const physics = between(experiments, '## 二、物理实验', '## 三、化学实验');
  const biology = between(experiments, '## 四、生物实验', '## 五、实验空白题');
  assert.match(design, /按设计选.*单纯观察不硬设对照组/);
  assert.match(design, /重复读数不算独立重复/);
  assert.match(physics, /模拟刻度.*估读规则.*数字仪表.*不另估一位/);
  assert.match(physics, /串联限流.*阻值最大.*分压.*输出电压最小/);
  assert.match(physics, /只有用悬挂物重力近似绳张力时.*直接测张力时不套此质量比/);
  assert.match(biology, /验证检验已有假说或预期，不预设结论/);
});

test('three-question self-check rejects identifying descriptions and keeps the yes/yes/no failure polarity', () => {
  const rule = playbooks.split('\n').find((line) => line.includes('自检三问：'));
  assert.ok(rule);
  assert.match(rule, /①[^？]*待填词\/答案名词/);
  assert.match(rule, /②[^？]*完整因果链、完整定义或足以唯一识别答案的描述/);
  assert.match(rule, /③[^？]*不泄题的判断依据或要点/);
  assert.match(rule, /失败条件是 \*\*①是或②是或③否\*\*/);
  assert.match(rule, /只有①否、②否、③是才通过/);
  assert.doesNotMatch(rule, /任一为是就改写/);
});

test('both playbook fill-in hints point to existing evidence, not answer-equivalent reactions', () => {
  const fills = between(playbooks, '## 2. 填空题', '## 3. 解答题');
  assert.match(fills, /术语空只回指题面位置[^；]*比较哪些已给证据[^；]*不泄本题答案的一般小例/);
  assert.match(fills, /不补题面未给的反应物或产物/);
  const hints = [...fills.matchAll(/“(B1：[^”]+)”/g)].map((match) => match[1]);
  assert.equal(hints.length, 2);
  assert.match(hints[0], /回看题干.*返回大气.*若有过程图.*对照指向大气的箭头两端已给出的标注/);
  assert.match(hints[1], /回看图中反应①的箭头[^；]*对照题面已标出的起点与终点/);
  for (const hint of hints) {
    assert.doesNotMatch(hint, /呼吸作用|分解有机物|有机物分解|CO₂|C3/);
  }
  const checklist = read('references/reading-checklist.md');
  const example = tableRows(between(checklist, '## 六、典型反例', '## 七、交付前自检'))
    .find(([subject]) => subject === '填空题');
  assert.ok(example);
  assert.match(example[2], /对照题面已标出的起点与终点.*用实际 G 编号/);
  assert.doesNotMatch(example[2], /CO₂|C3/);
});

test('image-option teaching examples do not decide slope signs or conformity in advance', () => {
  const section = between(playbooks, '## 5.2 题内嵌选项与图像选项', '## 5.3 作图题');
  assert.match(section, /先由题干关系判断斜率符号.*与 G2 的图线变化方向对照/);
  assert.match(section, /不得提前给出应有的正负斜率/);
  assert.match(section, /仅在独立完整解答区给出逐项判定与理由/);
  assert.doesNotMatch(section, /斜率应为负，图线却向上/);
  assert.match(playbooks, /独立“完整解答”区允许答案、选项判定与完整推导，不豁免前置讲解/);
});

test('platform-neutral teaching keeps optional audit and answer safeguards', () => {
  const rule8 = skill.split('\n').find((line) => line.startsWith('8. **'));
  const rule11 = skill.split('\n').find((line) => line.includes('**默认不解题**'));
  assert.match(rule8, /讲解区每题完整八模块/);
  assert.match(rule8, /解题模式的前置讲解/);
  assert.match(rule8, /训练模式每次只输出当前阶段/);
  assert.match(rule11, /独立“完整解答”标题.*允许答案、选项判定与完整推导/);
  assert.match(rule11, /不豁免前置八模块或图的答案隔离/);
  assert.match(modes, /独立标题 `## 完整解答`.*单独占一行/);
  assert.match(modes, /`--solution`.*不代替用户的“解题”请求/);
  assert.match(modes, /不豁免前八模块的完整性或答案隔离/);
  assert.match(modes, /每次回复只输出当前阶段/);
  assert.match(modes, /对汇总训练记录只检查/);
  assert.match(modes, /单次回复不为满足该闸门而补写未到的阶段/);
});

test('teaching protocol is text-first and optional tools do not block a reply', () => {
  assert.match(skill, /核心教学只依赖题面和对话/);
  assert.match(skill, /不以文件、图片、Node、浏览器、状态机或账本可用为前提/);
  assert.match(skill, /讲解模式.*直接给短分析，不默认追问并等待/);
  assert.match(skill, /出处按需/);
  assert.match(modes, /不是新教学协议的必需条件/);
});

test('direct explanations give premise sources without requiring a student identification round', () => {
  const link = between(skill, '### 2. 把关键条件连接成判断', '### 3. 从目标筛方法');
  assert.match(link, /讲解模式由教练直接交代前提来源与用途，不强请学生指认或等待/);
  assert.match(link, /训练\/明确练习时，再请学生回到题面指出前提来源/);
  const choice = between(modes, '## 1. 模式选择', '## 2. 解题模式');
  assert.match(choice, /讲解模式由教练直接交代前提来源与用途，不强请学生指认或等待/);
  assert.match(choice, /训练\/明确练习时才让学生/);
  // The conditional practice instruction is allowed; do not ban student
  // identification across the entire teaching document.
});

test('teaching links clues to judgments, premises and bounded recovery', () => {
  assert.match(skill, /题面事实、由事实和规则推出的关系、额外模型假设/);
  assert.match(skill, /检查范围更大不必然表示条件严格更强/);
  assert.match(skill, /不要迎合.*预设标签/);
  assert.match(skill, /引用学生出错的具体判断/);
  assert.match(skill, /帮助过的题不能补记为无提示成功/);
  const recovery = between(skill, '### 5. 对照、迁移与修复循环', '### 6. 独立审题验收');
  assert.match(recovery, /低负担状态说明结束本次检验/);
  assert.match(recovery, /本次整题尚不能记独立通过，但你已自主完成的部分会保留/);
  assert.match(recovery, /不刺激性宣判失败、不强制立刻复测/);
  const isolationRule = between(skill, '6. **答案不靠换词隐藏**', '7. **内部核对');
  assert.match(isolationRule, /概念追问可讲一般规则或非同构小例/);
  assert.match(isolationRule, /若原题所求就是净\/总或能否判定，优先用非零收支小例/);
  assert.match(isolationRule, /不把本题已知量.*直接译成可抄判定/);
  assert.match(isolationRule, /不扩大成所有讲解都必须猜/);
  assert.match(modes, /脚本接口未在本轮改动/);
  assert.match(modes, /不修改.*历史|不修改历史|不.*伪造|不要擅改 phase\/history/);
});

test('example keeps navigation, condition sources and an implicit Q1/B1 goal', () => {
  assert.match(example, /30 秒速览：\n①这题在问什么：.+\n②最关键的触发词：.+\n③最容易踩的坑：/);
  const goals = tableRows(between(example, '\n一、目标分析', '\n二、显性条件表'));
  const goal = goals.find((row) => row[0] === 'Q1');
  assert.ok(goal);
  assert.match(goal[1], /定义域.*B1/);
  assert.match(goal[2], /C1.*H1/);

  const explicit = between(example, '\n二、显性条件表', '\n三、隐含条件表');
  const rows = tableRows(explicit);
  assert.deepEqual(rows[0], ['编号', '来源', '条件原文', '类型', '触发词', '对应知识点/定理', '考纲与教材对应']);
  assert.deepEqual(rows.filter((row) => /^C\d+$/.test(row[0])).map((row) => row[0]), ['C1']);
  assert.deepEqual(rows.filter((row) => /^B\d+$/.test(row[0])).map((row) => row.slice(0, 2)), [['B1', 'Q1']]);
  assert.doesNotMatch(explicit, /\| C\d+ \|[^\n]*\| (?:目标|设问) \|/);

  const hidden = tableRows(between(example, '\n三、隐含条件表', '\n四、大爆炸展开图'));
  assert.deepEqual(hidden[0], ['编号', '隐含条件', '来源', '类型', '触发词', '相关度', '对应知识点', '考纲与教材对应']);
  const h1 = hidden.find((row) => row[0] === 'H1');
  assert.ok(h1);
  assert.match(h1[2], /C1.*lg/);
  assert.equal(h1[4], '“lg”');
  assert.equal(h1[5], '核心');

  const paths = between(example, '\n五、收敛·路径提示', '\n六、陷阱提醒');
  const steps = paths.split('\n').filter((line) => /^\d+\./.test(line));
  assert.ok(steps.length >= 1 && steps.length <= 3);
  assert.deepEqual(steps.map((line) => line.match(/^\d+/)[0]), ['1', '2', '3']);
  assert.ok(steps.every((line) => /^\d+\. (?:写出|用|核对)/.test(line)));
});

test('example reuses the unchanged domain diagram and explains its textbook edition', () => {
  assert.match(spec.nodes.find((node) => node.id === 'ROOT').text, /定义域/);
  assert.match(spec.subtitle, /人教A版必修一/);
  assert.match(example, /本示例改用 `examples\/demo-spec.json` 的同一道定义域题/);
  assert.match(example, /未重新渲染/);
  assert.match(example, /人教A版必修一作教学映射/);
  assert.match(example, /人教B版（2019 课标版）.*必修第二册第四章 4\.2/);
  assert.match(textbookMap, /### 必修第二册\n- 第四章[^\n]*4\.2 对数与对数函数/);
  assert.doesNotMatch(example, /原目录待复核/);
  assert.match(example, /!\[[^\]]+\]\(\.\.\/examples\/demo-bigbang\.png\)/);
  assert.ok(readFileSync(path.join(repoRoot, 'examples/demo-bigbang.png')).length > 0);
  const tree = between(example, '\n四、大爆炸展开图', '\n五、收敛·路径提示');
  for (const node of spec.nodes) {
    assert.match(tree, new RegExp(`\\b${node.id}\\b`), `Missing diagram node ${node.id}`);
  }
  const treeIds = [...tree.matchAll(/\b(?:C|H|B|D|K)\d+\b/g)].map((match) => match[0]);
  assert.deepEqual([...new Set(treeIds)].sort(), spec.nodes.filter((node) => node.id !== 'ROOT').map((node) => node.id).sort());
  assert.doesNotMatch(example, /(?:−∞|[−-]1)[^\n]*∪[^\n]*\+∞/);
});

test('B2019 fourth chapter belongs to volume two, without moving volume-one inequalities', () => {
  const math = between(textbookMap, '## 数学（人教B版）', '## 物理（人教版）');
  const volumeOne = between(math, '### 必修第一册', '### 必修第二册');
  const volumeTwo = between(math, '### 必修第二册', '### 必修第三册');
  assert.match(volumeOne, /第二章 等式与不等式/);
  assert.match(volumeOne, /第三章 函数/);
  assert.doesNotMatch(volumeOne, /第四章|指数函数、对数函数与幂函数/);
  assert.match(volumeTwo, /第四章 指数函数、对数函数与幂函数/);
  assert.match(volumeTwo, /第五章 统计与概率/);
  assert.match(volumeTwo, /第六章 平面向量初步/);
  const quick = tableRows(textbookMap).find((row) => row[0] === '指数、对数、幂函数');
  assert.ok(quick);
  assert.match(quick[1], /2019 课标版.*必修第二册 第四章/);
  assert.match(math, /http:\/\/www\.dzkbw\.com\/books\/rjb\/shuxue\/gzbbx2\//);
  assert.match(math, /https:\/\/m\.zxxk\.com\/soft\/51238240\.html/);
  assert.match(math, /官方电子教材扫描件逐册核对/);
  assert.match(math, /slide=印刷页\+7/);
  assert.doesNotMatch(math, /不声称已核验官方原页/);
});

test('bundled example passes the structural gate with one implicit answer slot', (t) => {
  const dir = createTempDir(t);
  const output = path.join(dir, 'example.md');
  // Resolve the documented MEDIA placeholder only in a temporary fixture.
  writeFileSync(output, example.replace(/^MEDIA:.*$/m, `MEDIA:${path.join(repoRoot, 'examples/demo-bigbang.png')}`));
  const result = runScript('check_output.mjs', [
    output, '--type', 'solution', '--blanks', '0', '--answer-slots', '1',
    '--q-count', '1', '--require-blank-map', '--require-media', '--json',
  ]);
  assert.equal(result.status, 0, result.stderr || result.stdout);
  const report = JSON.parse(result.stdout);
  assert.equal(report.pass, true);
  assert.equal(report.answerSlots, 1);
  assert.deepEqual(report.fail, []);
});

// W3 (2026-12-01) teaching-behavior simulation audit additions. Text guards
// only: synthetic transcripts are not real learners or production behavior.

test('W3 verdict-request handling stays in explanation mode without task gates', () => {
  const choice = between(modes, '## 1. 模式选择', '## 2. 解题模式');
  assert.match(choice, /问选项对错、“到底移不移动”等判定但未请求批改自己的作答或让教练解题.*索判定处理/);
  assert.match(choice, /不以学生先完成填空、归类等任务作为继续讲解的条件/);
  const modeSection = between(skill, '## 模式与默认回应', '## 可选工具与兼容边界');
  assert.match(modeSection, /索判定处理/);
  assert.match(modeSection, /不发明讲解内容加训练闸门的第三形态/);
  assert.match(modeSection, /不把该追问当成解题授权/);
});

test('W3 leak boundaries cover structure features, usage labels, option subsets and closing lists', () => {
  const rule6 = between(skill, '6. **答案不靠换词隐藏**', '7. **内部核对');
  assert.match(rule6, /只处理学生所问的选项或空/);
  assert.match(rule6, /用途标签/);
  assert.match(rule6, /其余各选项/);
  assert.match(rule6, /收尾或留意清单每条只写核对动作与题面原词依据/);
  assert.match(rule6, /解集形态、端点开闭、正负号/);
  const isolation3 = between(isolation, '## 3. 答案指纹隔离的边界', '## 4. 空白作答卡');
  assert.match(isolation3, /答案的结构特征（解集形态、端点开闭、正负号、区间或解的个数等）/);
  assert.match(isolation3, /对判定方向的条件句暗示/);
  assert.match(isolation3, /未问选项的用途标签/);
  assert.match(isolation3, /中性双分支表述/);
});

test('W3 demo and scaffold keep facts back, label assistance honestly and invite refusal', () => {
  assert.match(modes, /示范讲解判据时不同时交足该小问的全部条件事实/);
  assert.match(modes, /只剩口头结论.*非同构一般小例/);
  assert.match(modes, /如实标注本轮支架级别/);
  assert.match(modes, /不宣称“不给框架”却又给提示/);
  assert.match(modes, /中性双分支/);
  assert.match(skill, /不叠加与默认路线冲突的免责承诺/);
  assert.match(skill, /示范收尾用可拒邀请/);
  assert.match(skill, /不用反复追问代替教知识/);
});

test('W3 recovery separates minimal variants from fresh questions and keeps fill-ins with the student', () => {
  const recovery = between(skill, '### 5. 对照、迁移与修复循环', '### 6. 独立审题验收');
  assert.match(recovery, /最小变式与真正新题分两步/);
  assert.match(recovery, /近迁移诊断一次只改一项/);
  assert.match(recovery, /检验轮不给“对照原题找不同”一类框架/);
  assert.match(recovery, /回补一轮只对照一处差异/);
  assert.match(recovery, /不复述待填对照内容、不代指定检验见证值/);
});

test('W3 independence bookkeeping forbids crediting echoed, tentative or corrected answers', () => {
  const accept = between(skill, '### 6. 独立审题验收', '## 模式与默认回应');
  assert.match(accept, /assisted-复述/);
  assert.match(accept, /不得使用“独立”“你自己做对”一类验收语/);
  assert.match(accept, /疑问句试探.*不记“做对了一半”/);
});

test('W3 solution-mode exclusion reasons cite the real wrong step and stay self-consistent', () => {
  const sol = between(modes, '## 2. 解题模式', '## 3. 纯文字训练');
  assert.match(sol, /排除理由插在“检验”之后作为第 4 条，“易错点”顺延为第 5 条/);
  assert.match(sol, /真实的错误关系或错误步骤/);
  assert.match(sol, /不得把正确恒等式或正确步骤标为错误/);
  assert.match(sol, /检验陈述须自洽，试错痕迹在内部验算阶段清除/);
  assert.match(skill, /示例、小例与检验陈述同样先在内部核对设定与结论自洽/);
});

test('W5b verdict-request checklist rounds carry assisted labels and neutral phrasing', () => {
  const modeSection = between(skill, '## 模式与默认回应', '## 可选工具与兼容边界');
  assert.match(modeSection, /清单轮属于 assisted 级帮助，如实标注、不记独立识别/);
  assert.match(modeSection, /核对项同样用中性措辞/);
  assert.match(modeSection, /不预设单边答案/);
  const rule7 = between(skill, '7. **内部核对，外部给教学依据**', '8. **完整分析按需展开**');
  assert.match(rule7, /本清单没有代填结果、没有合并成结论/);
  assert.match(rule7, /支架级别标注（assisted）属学习记录，不在此列/);
  const choice = between(modes, '## 1. 模式选择', '## 2. 解题模式');
  assert.match(choice, /清单轮属 assisted 帮助，如实标注、不记独立识别/);
  assert.match(choice, /不预设单边答案/);
});
