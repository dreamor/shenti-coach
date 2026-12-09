import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { normalizeQuestion, parseOptions } from '../lib/question.mjs';
import { assertRenderableText, normalizeMathText, toMermaidLabel } from '../lib/text.mjs';
import { createTempDir, runScript } from './helpers.mjs';

const optionSummary = (raw) => parseOptions(raw).options.map(({ label, text, images }) => ({ label, text, images }));

for (const [source, expected] of [
  ['x^{ab}', 'x^{ab}'],
  ['a_{ij}', 'a_{ij}'],
  ['x^{n+ab}', 'x^{n+ab}'],
  ['x^{a_{ij}}', 'x^{a_{ij}}'],
  ['x^a', 'x^{a}'],
  ['x^{n+1}+a_{12}', 'xⁿ⁺¹+a₁₂'],
  [String.raw`$\frac{x^{ab}}{a_{ij}}$`, '(x^{ab})/(a_{ij})'],
  [String.raw`$\ce{H2O + FeO4^2-}$`, 'H₂O + FeO₄²⁻'],
]) {
  test(`formula semantics and repeated normalization: ${source}`, () => {
    const normalized = normalizeMathText(source);
    assert.equal(normalized, expected);
    assert.equal(normalizeMathText(normalized), expected);
    assert.equal(normalizeMathText(normalizeMathText(normalized)), expected);
    assert.equal(toMermaidLabel(normalized), expected);
    assert.doesNotThrow(() => assertRenderableText(normalized));
  });
}

test('unknown commands stay visible and fail renderability checks', () => {
  const normalized = normalizeMathText(String.raw`x^{\unknown{a}}`);
  assert.match(normalized, /\\unknown/);
  assert.throws(() => assertRenderableText(normalized), /LaTeX/);
  assert.throws(() => assertRenderableText('$x$'), /定界符/);
});

test('labeled options keep multiline continuations inside their option', () => {
  const raw = 'A. 第一行\n续行仍属于 A\nB. 第二项\nC. 第三项\nD. 第四项';
  assert.deepEqual(optionSummary(raw), [
    { label: 'A', text: '第一行\n续行仍属于 A', images: [] },
    { label: 'B', text: '第二项', images: [] },
    { label: 'C', text: '第三项', images: [] },
    { label: 'D', text: '第四项', images: [] },
  ]);
  assert.deepEqual(optionSummary('A: 第一行\r\n续行\r\nB：第二项'), [
    { label: 'A', text: '第一行\r\n续行', images: [] },
    { label: 'B', text: '第二项', images: [] },
  ]);
  assert.equal(optionSummary('A. 唯一选项\n续行').length, 1);
});

test('adjacent labeled options split at markers without whitespace', () => {
  assert.deepEqual(optionSummary('A.甲B.乙C.丙D.丁'), [
    { label: 'A', text: '甲', images: [] },
    { label: 'B', text: '乙', images: [] },
    { label: 'C', text: '丙', images: [] },
    { label: 'D', text: '丁', images: [] },
  ]);
  assert.deepEqual(optionSummary(['A.甲B.乙', '丙']), [
    { label: 'A', text: '甲B.乙', images: [] },
    { label: 'B', text: '丙', images: [] },
  ]);
});

test('lowercase function notation is not a top-level option marker', () => {
  assert.deepEqual(optionSummary('A. 函数 f: R→R 为奇函数\nB. 函数为偶函数\nC. 函数为增函数\nD. 函数为减函数'), [
    { label: 'A', text: '函数 f: R→R 为奇函数', images: [] },
    { label: 'B', text: '函数为偶函数', images: [] },
    { label: 'C', text: '函数为增函数', images: [] },
    { label: 'D', text: '函数为减函数', images: [] },
  ]);
  assert.deepEqual(optionSummary(['a. 第一项', 'b. 第二项']), [
    { label: 'A', text: '第一项', images: [] },
    { label: 'B', text: '第二项', images: [] },
  ]);
});

test('bare top-level line options and inline labeled options remain compatible', () => {
  assert.deepEqual(optionSummary('第一项\n第二项'), [
    { label: 'A', text: '第一项', images: [] },
    { label: 'B', text: '第二项', images: [] },
  ]);
  assert.deepEqual(optionSummary('A．第一项 B、第二项 C: 第三项'), [
    { label: 'A', text: '第一项', images: [] },
    { label: 'B', text: '第二项', images: [] },
    { label: 'C', text: '第三项', images: [] },
  ]);
});

test('array elements are individual options and do not reset fallback labels', () => {
  const raw = ['第一项', '第二项\n第二项续行', 'C. 第三项\n第三项续行', '第四项'];
  const expected = [
    { label: 'A', text: '第一项', images: [] },
    { label: 'B', text: '第二项\n第二项续行', images: [] },
    { label: 'C', text: '第三项\n第三项续行', images: [] },
    { label: 'D', text: '第四项', images: [] },
  ];
  assert.deepEqual(optionSummary(raw), expected);
  assert.deepEqual(optionSummary(JSON.stringify(raw)), expected);
  assert.equal(parseOptions(raw).format, 'list');
});

test('option object arrays, dictionaries, images and input shapes are preserved', () => {
  const items = [{ key: 'A:', content: '甲\n续行', image: '/a.png' }, { letter: 'b', value: '乙', images: ['b.png'] }, '丙'];
  const expected = [
    { label: 'A', text: '甲\n续行', images: ['/a.png'] },
    { label: 'B', text: '乙', images: ['b.png'] },
    { label: 'C', text: '丙', images: [] },
  ];
  for (const raw of [items, JSON.stringify(items)]) {
    assert.deepEqual(optionSummary(raw), expected);
    assert.equal(parseOptions(raw).format, 'list-object');
  }
  const dict = { A: { text: '甲', img: 'a.png' }, b: '乙', __raw__: 'ignored' };
  for (const raw of [dict, JSON.stringify(dict)]) {
    assert.equal(parseOptions(raw).format, 'dict');
    assert.deepEqual(optionSummary(raw), [
      { label: 'A', text: '甲', images: ['a.png'] },
      { label: 'B', text: '乙', images: [] },
    ]);
  }
  for (const raw of [null, undefined, '']) assert.deepEqual(parseOptions(raw), { format: 'none', options: [] });
  assert.deepEqual(parseOptions(42), { format: 'unknown', options: [] });
});

test('normalization preserves stem/option image ownership and continuous G numbering', (t) => {
  const dir = createTempDir(t);
  for (const name of ['stem.png', 'a.png', 'b.png']) writeFileSync(path.join(dir, name), 'fixture');
  const normalized = normalizeQuestion({
    type: '单项选择题', stem: '[图] 选择正确项', images: ['/stem.png', '/a.png', '/b.png'],
    options: [{ text: '甲\n续行', image: '/a.png' }, { text: '乙', image: '/b.png' }],
  }, { publicRoot: dir });
  assert.equal(normalized.kind, 'choice');
  assert.deepEqual(normalized.figures.map(({ id, path: imagePath, role, option }) => ({ id, imagePath, role, option })), [
    { id: 'G1', imagePath: '/stem.png', role: 'stem', option: undefined },
    { id: 'G2', imagePath: '/a.png', role: 'option', option: 'A' },
    { id: 'G3', imagePath: '/b.png', role: 'option', option: 'B' },
  ]);
  assert.deepEqual(normalized.warnings, []);
});

function auditNormalized(dir, rows) {
  const input = path.join(dir, 'normalized.jsonl');
  const output = path.join(dir, 'audit.jsonl');
  const summary = path.join(dir, 'summary.json');
  writeFileSync(input, rows.map((row) => JSON.stringify(row)).join('\n') + '\n');
  const result = runScript('preflight_question.mjs', [input, '--jsonl-out', output, '--summary-out', summary]);
  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.equal(JSON.parse(readFileSync(summary, 'utf8')).total, rows.length);
  return readFileSync(output, 'utf8').trim().split('\n').map((line) => JSON.parse(line));
}

function preflight(t, questions, files = []) {
  const dir = createTempDir(t);
  for (const file of files) writeFileSync(path.join(dir, file), 'file fixture');
  const rows = questions.map((q, i) => normalizeQuestion({
    subject: '数学', region: '测试', year: 2026, seq: i + 1, type: '解答题', ...q,
  }, { publicRoot: dir }));
  return { rows, audited: auditNormalized(dir, rows) };
}

test('a figure placeholder immediately before a subquestion preserves source text and answer ownership', (t) => {
  const stem = '（1）读数为____，见[图](2)画出关系曲线。\n（3）最远处为____。';
  const { rows: [question], audited: [audit] } = preflight(t, [{ stem }]);
  const expectedBlanks = [{ label: '1', blanks: 1 }, { label: '2', blanks: 0 }, { label: '3', blanks: 1 }];
  assert.equal(question.stem, stem);
  assert.deepEqual(question.subquestions, ['1', '2', '3']);
  assert.deepEqual(question.subquestion_details.map(({ text }) => text), ['读数为____，见[图]', '画出关系曲线。', '最远处为____。']);
  assert.deepEqual(question.blank_map, expectedBlanks);
  assert.deepEqual(audit.blank_map, expectedBlanks);
  assert.equal(audit.blanks, 2);
  assert.equal(audit.subquestions, 3);
  assert.equal(audit.answer_slots, 3);
  assert.deepEqual(audit.implicit_answer_slots.map(({ q, kind }) => [q, kind]), [['Q2', '画出']]);
});

test('only the literal figure placeholder extends the strict subquestion boundary', () => {
  for (const nonBoundary of ['[区间](2)', '![图](2)', String.raw`\[图](2)`, '$[图](2)$', '$f(2)$', 'a(2)', '参考（2）～（4）', 'Fe(Ⅱ)']) {
    const stem = `（1）核对${nonBoundary}。\n（2）说明理由。`;
    const question = normalizeQuestion({ stem });
    assert.deepEqual(question.subquestions, ['1', '2'], stem);
    assert.equal(question.subquestion_details[0].text, `核对${nonBoundary}。`, stem);
    assert.equal(question.subquestion_details[1].text, '说明理由。', stem);
  }
  const stem = '（1）观察[图]（3）作图。';
  assert.deepEqual(normalizeQuestion({ stem }).subquestions, ['1']);
});

test('preflight keeps mixed inline subquestions and leaves a panel reference in its own question', (t) => {
  const stems = [
    '电路如[图]（1）计算电流____安（2）求电压____伏。\n（3）说明理由。',
    '电路如[图]（1）计算电流____安。\n（2）求电压____伏。\n（3）说明理由。',
    '（1）见[图]（2）中的曲线，记录____。\n（2）写出结论____。',
  ];
  const { rows, audited } = preflight(t, stems.map((stem) => ({ stem, images: ['/diagram.png'] })), ['diagram.png']);
  for (const [i, row] of audited.entries()) {
    const expected = i < 2 ? [1, 1, 0] : [1, 1];
    assert.equal(rows[i].stem, stems[i]);
    assert.deepEqual(row.blank_map.map(({ label, blanks }) => [label, blanks]), expected.map((blanks, n) => [String(n + 1), blanks]));
    assert.deepEqual(row.blank_matrix.map(({ q }) => q), ['Q1', 'Q2']);
    assert.deepEqual(row.implicit_answer_slots.map(({ q }) => q), i < 2 ? ['Q3'] : []);
    assert.equal(row.answer_slots, expected.length);
  }
  assert.equal(rows[2].subquestion_details[0].text, '见[图]（2）中的曲线，记录____。');
  assert.equal(rows[2].subquestion_details[1].text, '写出结论____。');
});

for (const [stem, expectedBlanks, expectedSlots] of [
  ['（1）判断是否成立：____，并说明理由。', 1, 2],
  ['（1）a=____，b=____，并说明理由。', 2, 3],
  ['（1）a=____，b=____，并说明理由：____。', 3, 3],
  ['（1）a=____，理由是____。', 2, 2],
  ['（1）a=____。说明理由。', 1, 2],
  ['（1）a=____，证明该结果。', 1, 2],
  ['（1）a=____，说明理由：因为____。', 2, 2],
  ['（1）判断是否成立，并说明理由。', 0, 2],
  ['（1）求 a 的值。', 0, 1],
  ['（1）理由是____。', 1, 1],
  ['（1）a=____并说明理由。', 1, 2],
  ['（1）a=____，并说明理由\n____。', 2, 2],
  ['（1）a=____，并说明理由，因为____。', 2, 2],
]) {
  test(`preflight counts explicit blanks plus independent demands: ${stem}`, (t) => {
    const { audited: [row] } = preflight(t, [{ stem, answer: '核对答案' }]);
    assert.equal(row.blanks, expectedBlanks);
    assert.equal(row.answer_slots, expectedSlots);
    assert.equal(row.implicit_answer_slots.length, expectedSlots - expectedBlanks);
    assert.equal(row.subquestions, 1);
  });
}

test('unnumbered demands count only real non-choice tasks, keeping subquestions at zero', (t) => {
  const fixtures = [
    { stem: '已知 a+1=2，求 a 的值。', answer: '1', expected: 1 },
    { stem: '已知 a+1=2。', answer: '1；另一段；再一段', expected: 0 },
    { stem: '函数的定义域说明了自变量的范围。', expected: 0 },
    { stem: '该方案是否可行尚不清楚。', expected: 0 },
    { stem: '（1）求 a 的值。', type: '单项选择题', options: ['1', '2', '3', '4'], expected: 0 },
    { stem: '求 a 的值，选择正确项。', type: '单项选择题', options: ['1', '2', '3', '4'], expected: 0 },
    { stem: '求 a 的值，选择所有正确项。', type: '多项选择题', options: ['1', '2', '3', '4'], expected: 0 },
    { stem: 'a=____，b=____，并说明理由。', expected: 3 },
    { stem: 'a=____，并说明理由：____。', expected: 2 },
  ];
  const { rows, audited } = preflight(t, fixtures);
  fixtures.forEach((fixture, i) => {
    assert.equal(audited[i].answer_slots, fixture.expected, fixture.stem);
    const count = fixture.stem.startsWith('（1）') ? 1 : 0;
    assert.equal(rows[i].subquestions.length, count);
    assert.equal(audited[i].subquestions, count);
  });
});

for (const [stem, expectedBlanks, expectedSlots, expectedSubquestions] of [
  ['已知函数 f(x)=x²，画出该函数的图像。', 0, 1, 0],
  ['（1）速度为____，求物体在2s内的位移。', 1, 2, 1],
  ['求 a 的值，并证明 a>0。', 0, 2, 0],
  ['求 a 的值并证明 a>0。', 0, 2, 0],
  ['（1）求 a 的值：____并证明 a>0。', 1, 2, 1],
  ['（1）判断结果为____，并说明理由，答：____。', 2, 2, 1],
  ['（1）该方案是否可行？说明理由。', 0, 2, 1],
  ['（1）求 a 的值，结果为____。', 1, 1, 1],
  ['求a值，a=____。', 1, 1, 0],
]) {
  test(`preflight recognizes independent actions and their answer continuations: ${stem}`, (t) => {
    const { audited: [row] } = preflight(t, [{ stem }]);
    assert.equal(row.blanks, expectedBlanks);
    assert.equal(row.answer_slots, expectedSlots);
    assert.equal(row.subquestions, expectedSubquestions);
  });
}

test('preflight flags unbound top-level options on experiments without assigning them', (t) => {
  const stem = '（1）排步骤____。\nA. 第一步\nB. 第二步\n（2）读数____。\n（3）选择故障____。';
  const options = { A: '断路', B: '短路' };
  const { rows, audited } = preflight(t, [
    { stem, type: '实验题', options },
    { stem: '排序____。\nA. 第一步\nB. 第二步', type: '实验题' },
    { stem: '下列正确的是', type: '选择题', options },
  ]);
  assert.equal(rows[0].kind, 'experiment');
  assert.deepEqual(rows[0].options.map(({ text }) => text), ['断路', '短路']);
  assert.equal(rows[0].subquestion_details[0].text.includes('A. 第一步'), true);
  assert.deepEqual(audited.map(({ risks }) => risks.includes('embedded_options_ownership')), [true, false, false]);
});

test('preflight separates a pair of named outputs but not a combined expression or input condition', (t) => {
  const { audited } = preflight(t, [
    { stem: '（1）求临界值 $c$ 和误诊率 $q(c)$；\n（2）求 $f(c)$ 的解析式，并求 $f(c)$ 的最小值。' },
    { stem: '（1）求 $a$ 和 $b$ 的和。' },
    { stem: '已知质量 $m$ 和速度 $v$，求动能 $E$。' },
    { stem: '求临界值 $c$ 和误诊率 $q(c)$：____、____。' },
    { stem: '（1）请 求出临界值 $c$ 和误诊率 $q(c)$。' },
    { stem: '（1）写出关系，并求临界值 $c$ 和误诊率 $q(c)$。' },
    { stem: '（1）写出关系且请 求临界值 $c$ 和误诊率 $q(c)$。' },
    { stem: '（1）写出关系并且请计算该式，且求数值 $a$ 和数值 $b$ 的和。' },
    { stem: '（1）写出关系，并且请 求数值 $a$ 和数值 $b$ 之和。' },
  ]);
  assert.deepEqual(audited.map(({ answer_slots }) => answer_slots), [4, 1, 1, 2, 2, 3, 3, 3, 2]);
  assert.deepEqual(audited[0].implicit_answer_slots.map(({ q }) => q), ['Q1', 'Q1', 'Q2', 'Q2']);
  for (const row of audited.slice(4, 7)) {
    assert.equal(row.subquestions, 1);
    assert.deepEqual(row.implicit_answer_slots.slice(-2), [
      { q: 'Q1', hint: '求临界值 $c$', kind: '求' },
      { q: 'Q1', hint: '求误诊率 $q(c)$', kind: '求' },
    ]);
  }
  for (const row of audited.slice(7)) {
    assert.equal(row.implicit_answer_slots.filter(({ kind }) => kind === '求').length, 1);
  }
});

test('preflight counts empty cells only in a requested completion table', (t) => {
  const table = '| 对象1 | 对象2 |\n|---|---|\n| 已知 | |\n| 已知 | |\n| | 已知 |';
  const { audited } = preflight(t, [
    { stem: `（1）求速率。\n（2）写出方程；并在图2中定性画出图线。\n（3）请类比两种情境，完成下表。\n\n${table}` },
    { stem: `（1）已知下表，说明理由。\n\n${table}` },
    { stem: `（1）完成下表。\n\n${table.replace('| 已知 | |', '| 已知 | ____ |')}` },
    { stem: '（1）完成下表。\n\n| 对象1 | 对象2 |\n|---|---|\n| 已知 | | 多余 |' },
  ]);
  assert.deepEqual(audited.map(({ answer_slots }) => answer_slots), [6, 1, 3, 1]);
  assert.deepEqual(audited.map(({ blanks }) => blanks), [0, 0, 1, 0]);
  assert.deepEqual(audited[0].implicit_answer_slots.filter(({ kind }) => kind === '表格填空').map(({ q, hint }) => [q, hint]), [
    ['Q3', '表格第 1 行：对象2'], ['Q3', '表格第 2 行：对象2'], ['Q3', '表格第 3 行：对象1'],
  ]);
});

test('figure panel review is distinct from missing stem images, including option-only figures', (t) => {
  const stem = '[图]如图1所示，请在图2中画出曲线。';
  const { rows, audited } = preflight(t, [
    { stem, images: ['/combined.png'] },
    { stem: '[图]如图1所示，[图]如图2所示。', images: ['/combined.png'] },
    { stem, type: '选择题', options: [{ text: '选项', image: '/option.png' }] },
  ], ['combined.png', 'option.png']);
  assert.deepEqual(audited.map(({ risks }) => risks.includes('figure_panel_review')), [true, true, false]);
  assert.deepEqual(audited.map(({ risks }) => risks.includes('figure_mismatch')), [false, false, true]);
  assert.match(rows[0].warnings[0], /不凭数量判断缺图/);
  assert.equal(rows[1].warnings.length, 1);
});

test('preflight reports missing stem figures separately from explicit option figures', (t) => {
  const options = [
    { text: '甲', image: '/a.png' }, { text: '乙', image: '/b.png' }, '丙', '丁',
  ];
  const stems = [
    '观察[图]中的电路，选择正确的接法。',
    '选项中的图1、图2，哪一幅表示匀速运动？',
    '如图1所示，选择选项中的图1、图2所示接法。',
  ];
  const { rows, audited } = preflight(t, [
    ...stems.map((stem) => ({ stem, type: '单项选择题', options })),
    { stem: stems[2], type: '单项选择题', options, images: ['/stem.png'] },
  ], ['a.png', 'b.png', 'stem.png']);
  assert.deepEqual(audited.map(({ risks }) => risks.includes('figure_mismatch')), [true, false, true, false]);
  assert.deepEqual(rows.map(({ figures }) => figures.map(({ role }) => role)), [
    ['option', 'option'], ['option', 'option'], ['option', 'option'], ['stem', 'option', 'option'],
  ]);
});

test('preflight counts empty body cells and preserves same-line completion follow-ups', (t) => {
  const table = '| | 理论值 | 实测值 |\n|---|:---:|---:|\n| 甲 | ____ | |\n| | | |\n| 乙 | 已知 | 已知 |';
  const fixtures = [
    { request: '请完成下表并说明理由。', blanks: 1 },
    { request: '试 完成表格，且请说明理由：____。', blanks: 2 },
    { request: '说明理由并请完成下表：', blanks: 1 },
    { request: '请完成下表，说明理由，答：____。', blanks: 2 },
  ].map(({ request, blanks }) => ({ stem: `（1）${request}\n\n${table}`, blanks }));
  const { rows, audited } = preflight(t, fixtures.map(({ stem }) => ({ stem, answer: '核对答案' })));
  const cellSlots = ['表格第 1 行：实测值', '表格第 2 行：第 1 列', '表格第 2 行：理论值', '表格第 2 行：实测值'];
  for (const [i, { stem, blanks }] of fixtures.entries()) {
    const row = audited[i];
    assert.equal(rows[i].stem, stem);
    assert.equal(rows[i].subquestion_details[0].text, stem.slice(3));
    assert.equal(row.subquestions, 1);
    assert.deepEqual(row.blank_map, [{ label: '1', blanks }]);
    assert.equal(row.blanks, blanks);
    assert.equal(row.answer_slots, 6);
    assert.deepEqual(row.implicit_answer_slots.filter(({ kind }) => kind === '表格填空').map(({ hint }) => hint), cellSlots);
    assert.deepEqual(row.implicit_answer_slots.filter(({ kind }) => kind !== '表格填空').map(({ kind }) => kind), blanks === 1 ? ['理由'] : []);
    assert.ok(row.implicit_answer_slots.every(({ q }) => q === 'Q1'));
  }
});

test('preflight does not invent empty cells for unrequested or malformed tables', (t) => {
  const table = '| | 理论值 | 实测值 |\n|---|---|---|\n| 甲 | 已知 | |\n| | | |';
  const { audited } = preflight(t, [
    { stem: `（1）已知下表，说明理由。\n${table}` },
    { stem: `（1）请完成下表。\n${table.replace('| | 理论值 | 实测值 |', '| | | 实测值 |')}` },
    { stem: `（1）试完成下表。\n${table}\n| 乙 | 已知 | 已知` },
    { stem: '（1）请完成下表。\n| | 理论值 |\n|---|---|\n| 甲 | 已知 |' },
  ]);
  assert.deepEqual(audited.map(({ answer_slots }) => answer_slots), [1, 1, 1, 0]);
  assert.deepEqual(audited.map(({ implicit_answer_slots }) => implicit_answer_slots.map(({ kind }) => kind)), [['理由'], ['完成'], ['完成'], []]);
});

test('preflight classifies archived panel warnings without masking per-file warnings', (t) => {
  const legacyPanel = '题面提到图1–图2，但只解析出 1 个图件；可能是合图或数据缺失，请按图中分区核对（待核实）';
  const dir = createTempDir(t);
  const normalized = normalizeQuestion({ stem: '[图]如图1所示，请在图2中画出曲线。', images: ['/missing.png'] }, { publicRoot: dir });
  const missing = normalized.warnings.find((warning) => warning.startsWith('图片文件不存在'));
  assert.ok(missing);
  const variants = [
    [legacyPanel],
    ['题干图位 2 处，题干图 1 张，数量不一致'],
    ['有图片但题干没有 [图] 占位；请按图片内容补 G 编号'],
    [legacyPanel, missing],
    [missing],
  ];
  const audited = auditNormalized(dir, variants.map((warnings, i) => ({ ...normalized, seq: i + 1, warnings })));
  assert.deepEqual(audited.map(({ risks }) => risks.filter((risk) => risk.startsWith('figure_'))), [
    ['figure_panel_review'], ['figure_panel_review'], ['figure_panel_review'], ['figure_panel_review', 'figure_mismatch'], ['figure_mismatch'],
  ]);
  assert.deepEqual(audited.map(({ warnings }) => warnings), variants);
});

test('official answer segmentation never dictates question-side slot counts', (t) => {
  const stem = '已知 a+1=2，求 a 的值。';
  const { audited } = preflight(t, [
    { stem },
    { stem, answer: '1' },
    { stem, answer: '（1）①1；②2；③3；（2）其他' },
  ]);
  assert.deepEqual(audited.map((row) => row.answer_slots), [1, 1, 1]);
  assert.equal(audited[0].subquestions, 0);
});
