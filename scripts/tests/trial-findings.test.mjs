import assert from 'node:assert/strict';
import { writeFileSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { createTempDir, runScript } from './helpers.mjs';
import { createTraining, reduceTraining } from '../training_state.mjs';
import { buildPresentation } from '../present_output.mjs';
import { noHiddenDeclaration, hasHiddenRow } from '../lib/audit.mjs';

const row = '| H1 | 分式在已给前提下有意义 | 由 C1 触发 | 非零 | 核心 | 必修代数运算 |';
function audit(hidden = row, steps = '先核对非零前提，再作同量替换。', title = '解答题') {
  return `## 〇、题目复述与题型识别
已知非零实数 a、b 满足 a=b，求 a/b。
题型：${title}。
30 秒速览：求比值；触发词为非零和等量；不要漏运算前提。

## 一、目标分析
| 小问 | 问什么 | 从哪类条件入手 |
| --- | --- | --- |
| Q1 | 求比值的数值（B1） | 由 C1、C2 入手 |

## 二、显性条件表
| 编号 | 来源 | 条件原文 | 触发词 | 对应知识点 | 考纲与教材对应 |
| --- | --- | --- | --- | --- | --- |
| C1 | 题干 | a、b为非零实数 | 非零 | 分式运算前提 | 课标要求：核对运算条件；教材：必修第一册；内容：分母非零 |
| C2 | 题干 | a=b | 等量 | 同量替换 | 必修代数运算 |

| B 编号 | 小问 | 待填类型 | 判断依据 |
| --- | --- | --- | --- |
| B1 | Q1 | 数值 | 对照 C1、C2，不预填结果 |

## 三、隐含条件表
${hidden}

## 四、大爆炸展开图
C1、C2 → B1。
| 选项 A | 表达式 A | 检查分母前提 |
| 选项 B | 表达式 B | 核对同量关系 |
| 选项 C | 表达式 C | 核对符号关系 |
| 选项 D | 表达式 D | 核对代数结构 |

## 五、收敛·路径提示
Q1（B1）：
${steps}

## 六、陷阱提醒
检查运算是否合法。

## 七、审题收获
已知的运算前提直接核对，不重复包装为新条件。
`;
}
function check(t, text, args = [], withType = true) {
  const dir = createTempDir(t);
  const file = path.join(dir, 'audit.md');
  writeFileSync(file, text);
  const result = runScript('check_output.mjs', [file, ...(withType ? ['--type', 'solution'] : []),
    '--blanks', '0', '--answer-slots', '1', '--q-count', '1', '--strict-answer', '--answer', '1', '--json', ...args]);
  return { ...result, report: result.stdout.trim() ? JSON.parse(result.stdout) : null };
}

test('步骤编号1./1)仅免除序号，正常带编号审计通过', t => {
  for (const steps of ['1. 核对 C1。\n2. 利用 C2。', '  1) 核对 C1。\n  2) 利用 C2。']) {
    const result = check(t, audit(row, steps));
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.deepEqual(result.report.answerLeaks, []);
  }
});

test('编号后的真实答案、句末数值与单独数值仍被检查', t => {
  for (const steps of ['1. 所求数值为1。', '1) 所求数值为1。', '所求数值为1.', '1.', '1', '数值（1）']) {
    const result = check(t, audit(row, steps));
    assert.equal(result.status, 1, steps);
    assert.ok(result.report.answerLeaks.some(leak => leak.section === '五'));
  }
});

test('小数答案不能因句首数字被当作列表序号', t => {
  const result = check(t, audit(row, '所求数值为1.5。'), ['--answer', '1.5']);
  assert.equal(result.status, 1);
  assert.ok(result.report.answerLeaks.some(leak => leak.term === '1.5'));
});

for (const hidden of ['无。已知完备。', '无新增隐含条件。题面已给出所有运算前提。',
  '**无新增隐含条件**。全部前提已在显性条件中给出。', '无（题面全部约束已明确给出）。']) {
  test(`明确无新增H有说明时通过且语义仍待复核：${hidden}`, t => {
    const result = check(t, audit(hidden));
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.equal(result.report.semanticReview, 'pending');
    assert.ok(result.report.warn.some(line => /语义复核/.test(line)));
  });
}

test('默认mixed可从明确非选择题型识别，不需要虚构H编号', t => {
  assert.equal(check(t, audit('无。全部前提已给出。'), [], false).status, 0);
});

test('空白、无说明、引用和代码里的无H声明均不能跳过必填', t => {
  for (const hidden of ['', '无。', '> 无。题面已给出全部前提。', '```text\n无。题面已给出全部前提。\n```']) {
    const result = check(t, audit(hidden));
    assert.equal(result.status, 1, hidden);
    assert.ok(result.report.fail.some(line => /隐含条件 H 编号/.test(line)));
  }
});

test('题干中的无H字样及其它模块的H引用不能代替第三模块', t => {
  const text = audit('', '见 H1 再处理。').replace('30 秒速览：', '无新增隐含条件。题面已给出全部前提。\n30 秒速览：');
  const result = check(t, text);
  assert.equal(result.status, 1);
  assert.ok(result.report.fail.some(line => /隐含条件 H 编号/.test(line)));
});

test('无H声明和真实H行不能并存，选择题仍需具体H策略', t => {
  for (const entry of [row, '1. H1 分母需要非零，来源 C1。', row.replace('H1', '**H1**'), row.replace('H1', '__H1__')]) {
    const contradiction = check(t, audit(`无。已知前提全部给出。\n${entry}`));
    assert.equal(contradiction.status, 1, entry);
    assert.ok(contradiction.report.fail.some(line => /无隐含声明一致/.test(line)));
  }
  assert.equal(check(t, audit(row, undefined, '选择题'), ['--type', 'choice'], false).status, 0);
  const choice = check(t, audit('无。题面已包含全部条件。', undefined, '选择题'), ['--type', 'choice'], false);
  assert.equal(choice.status, 1);
  assert.ok(choice.report.fail.some(line => /隐含条件 H 编号/.test(line)));
});

test('加粗编号仍属于真实核心H，矛盾声明不产生无H学生文案', () => {
  const heading = '| 编号 | 隐含条件 | 来源 | 触发词 | 相关度 | 考纲与教材对应 |\n| --- | --- | --- | --- | --- | --- |\n';
  const boldRow = row.replace('H1', '**H1**');
  const valid = buildPresentation(audit(heading + boldRow));
  assert.ok(valid.learner.includes('→ H1'));
  const conflicting = buildPresentation(audit('无。前提已全部给出。\n' + heading + boldRow));
  assert.ok(!conflicting.learner.includes('审计声明无新增 H'));
  assert.equal(hasHiddenRow('```\n1. H1 演示，不是本题条目\n```'), false);
});

test('无H例外不免除其它模块、作答点或答案隔离', t => {
  const hidden = '无。已给全部运算前提。';
  assert.equal(check(t, audit(hidden).replace('## 六、陷阱提醒', '陷阱提醒')).status, 1);
  assert.equal(check(t, audit(hidden).replaceAll('B1', '作答卡')).status, 1);
  assert.equal(check(t, audit(hidden, '所求数值为1。')).status, 1);
  assert.equal(check(t, audit(hidden), ['--strict-semantic']).status, 1);
  assert.equal(check(t, audit(hidden), ['--strict-semantic', '--semantic-reviewed']).status, 0);
});

test('原先无H及数字编号的完整学生页CLI能正常交付', t => {
  for (const [hidden, steps] of [[row, '1. 检查 C1。\n2. 利用 C2。'], ['无。全部前提已给出。', '- 检查 C1。\n- 利用 C2。']]) {
    const dir = createTempDir(t);
    const file = path.join(dir, 'source.md');
    const out = path.join(dir, 'learner-output');
    writeFileSync(file, audit(hidden, steps));
    const result = runScript('present_output.mjs', [file, out, '--type', 'solution', '--strict-answer', '--answer', '1', '--delivery', 'auto']);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    const learner = readFileSync(path.join(out, 'learner.md'), 'utf8');
    assert.ok(learner.includes('C1') && learner.includes('C2'));
    assert.equal(readFileSync(path.join(out, 'audit.md'), 'utf8'), audit(hidden, steps));
  }
});

test('自适应揭示可明确无H，权限阶段和答案检查不改变', t => {
  const dir = createTempDir(t);
  let state = createTraining({ student_id: 's_demo', question_id: 'q_simple' });
  state = reduceTraining(state, { id: 'r1', type: 'REQUEST_REVEAL' }, { student_id: 's_demo', actor: 'user' });
  const stateFile = path.join(dir, 'state.json');
  const reply = path.join(dir, 'reply.md');
  writeFileSync(stateFile, JSON.stringify(state));
  const args = [reply, '--mode', 'training', '--type', 'solution', '--training-state', stateFile,
    '--student', 's_demo', '--question', 'q_simple', '--strict-answer', '--answer', '1', '--json'];
  writeFileSync(reply, '无新增隐含条件。所有前提已明确给出。\n先检查 C1，再利用 C2。');
  assert.equal(runScript('check_output.mjs', args).status, 0);
  writeFileSync(reply, '无新增隐含条件。所有前提已明确给出。\n所求数值为1。');
  assert.equal(runScript('check_output.mjs', args).status, 1);
  writeFileSync(stateFile, JSON.stringify(createTraining({ student_id: 's_demo', question_id: 'q_simple' })));
  writeFileSync(reply, '路径提示：先检查 C1。');
  assert.equal(runScript('check_output.mjs', args).status, 1);
});

test('旧训练汇总可无新增H，但选择题和无说明不能借此跳过', t => {
  const legacy = `第1步 学生拆题\n先核对已知。\n第2步 提示\n本轮只给1条触发词提示\n> 检查非零前提是否完整？\n请再想一轮。\n第3步 揭示\n无新增隐含条件。全部前提已在题干明确给出。\nMEDIA:/tmp/trial.png\n第4步 盲区账本\n| 日期 | 条件类型 | 累计次数 |\n| --- | --- | --- |\n| 2026-11-30 | 运算前提 | 一次 |\n`;
  assert.equal(check(t, legacy, ['--mode', 'training']).status, 0);
  assert.equal(check(t, legacy.replace('全部前提已在题干明确给出。', ''), ['--mode', 'training']).status, 1);
  assert.equal(check(t, legacy, ['--mode', 'training', '--type', 'choice'], false).status, 1);
});

test('多题无H不能借一份声明合并过闸，必须逐题审计', t => {
  const source = audit('无。已知前提已全部给出。');
  assert.equal(check(t, source + source).status, 1);
});

test('固定训练计数不当作答案，计数后的真正答案仍检查', t => {
  const text = `第1步 学生先拆\n第2步 提示\n本轮只给1条触发词提示\n> 检查定义条件？\n请再想一轮。\n第3步 揭示\nH1：定义条件。\nMEDIA:/tmp/chart.png\n第4步 盲区账本\n| 日期 | 条件类型 | 累计次数 |\n| 2026-11-30 | 定义条件 | 一次 |\n`;
  assert.equal(check(t, text, ['--mode', 'training']).status, 0);
  const leaked = text.replace('H1：定义条件。', 'H1：定义条件。所求数值为1。');
  const result = check(t, leaked, ['--mode', 'training']);
  assert.equal(result.status, 1);
  assert.ok(result.report.answerLeaks.some(item => item.context.includes('数值为1')));
});

test('未知题型不能获得无H例外', t => {
  const text = audit('无。所有前提已明确给出。', undefined, '未知');
  assert.equal(check(t, text, [], false).status, 1);
});

test('声明分析共享且不从示例代码/引用断言无H', () => {
  assert.equal(noHiddenDeclaration('无。已知完备。').explained, true);
  assert.equal(noHiddenDeclaration('无。').explained, false);
  assert.equal(noHiddenDeclaration('> 无。全部前提已给出。').claimed, false);
  assert.equal(noHiddenDeclaration('```\n无。全部前提已给出。\n```').claimed, false);
  assert.equal(hasHiddenRow('无。全部前提已给出。 H1：另一个条件。'), true);
});
