import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { repoRoot } from './helpers.mjs';
import { isReleaseSourcePath } from '../verify_package.mjs';

// Text/fixture regression only. These assertions do not review science, run a
// teaching model, or establish independent student learning. Teacher references
// and historical PASS records may contain formulas that recommendations qualify.
const read = (file) => readFileSync(path.join(repoRoot, file), 'utf8');
const libs = read('references/subject-libs.md');
const checklist = read('references/reading-checklist.md');
const playbooks = read('references/question-type-playbooks.md');
const experiments = read('references/experiment-checklist.md');
const regression = read('references/regression-suite.md');

function section(text, start, end) {
  const from = text.indexOf(start);
  assert.notEqual(from, -1, `Missing section: ${start}`);
  const to = text.indexOf(end, from + start.length);
  assert.notEqual(to, -1, `Missing section: ${end}`);
  return text.slice(from + start.length, to);
}

function paragraph(text, prefix) {
  const lines = text.split('\n');
  const start = lines.findIndex((line) => line.startsWith(prefix));
  assert.notEqual(start, -1, `Missing rule: ${prefix}`);
  let end = start + 1;
  while (end < lines.length && lines[end].trim() && !/^(?:- |#{1,6} |[①②③④⑤])/.test(lines[end])) end++;
  return lines.slice(start, end).join('\n');
}

function has(text, patterns) {
  for (const pattern of patterns) assert.match(text, pattern);
}

const math = section(libs, '## 数学（人教B版，辽宁口径）', '## 物理');
const physics = section(libs, '## 物理', '## 化学');
const chemistry = section(libs, '## 化学', '## 生物');
const biology = section(libs, '## 生物', '## 待核实与走查边界');
const fixtureSection = section(regression, '<!-- ORIGINAL_SCENARIOS_JSON_START -->', '<!-- ORIGINAL_SCENARIOS_JSON_END -->');
const json = fixtureSection.match(/```json\n([\s\S]*?)\n```/);
assert.ok(json, 'Missing canonical original-scenario JSON');
const matrix = JSON.parse(json[1]);
const scenarios = matrix.scenarios;

test('four subject libraries keep five candidate groups and a teacher-only retrieval chain', () => {
  for (const subject of [math, physics, chemistry, biology]) {
    for (const marker of ['①', '②', '③', '④', '⑤']) assert.ok(subject.includes(marker));
  }
  const protocol = section(libs, '## 共用检索协议', '## 数学');
  has(protocol, [
    /题面信号 → 要检查什么 → 适用前提 → 可推\/不能推 → 对所求的用途/,
    /信号只触发候选检查/,
    /不是新手首轮五栏作业/,
    /已有正确短条不机械扩写五字段/,
    /按当前目标/,
    /不确定|前提不足/,
    /额外假设分开/,
    /结构断言只防文字回退.*不能代替独立科学复核/,
  ]);
});

test('real-domain quadratic recommendation retains leading sign and all degeneracies', () => {
  const rule = paragraph(math, '- “定义域为 R 的偶次根式”');
  has(rule, [/实系数/, /真正二次/, /a>0 且 Δ=b²−4ac≤0/, /a=0.*b=0 且 c≥0/, /a<0 不可能全域非负/]);
  assert.doesNotMatch(rule, /二次式对应判别式 ≤ 0（不是 < 0）/);
  assert.doesNotMatch(rule, /全域非负只(?:需|看).*Δ≤0/);
});

test('math domain checks the whole denominator, the radicand and both log restrictions', () => {
  const rule = paragraph(math, '- “定义域为 R 的偶次根式”');
  has(rule, [/整个分母不得为零/, /根式单独作分母或是分母的因子时[^。；]*根式也不得为零/, /1\+√x 时不排除 x=0/]);
  for (const text of [paragraph(math, '- 实数范围内：'), paragraph(checklist, '- 定义域：')]) {
    has(text, [/偶次根式(?:的)?被开方数\s*≥\s*0/, /对数真数\s*>\s*0 且底数\s*>\s*0 且\s*≠\s*1/]);
  }
  assert.match(paragraph(checklist, '- 定义域：'), /整个分母\s*≠\s*0/);
});

test('math periodicity distinguishes a period from an attained least positive period', () => {
  has(paragraph(math, '- “周期函数”'), [
    /T≠0/, /定义域在平移 ±T 后不变/, /对所有定义域内 x 有 f\(x\+T\)=f\(x\)/,
    /最小正周期存在时[^。]*通常指最小正周期/, /常函数在全实数上[^。]*没有最小正周期/,
  ]);
});

test('finite-range recommendation checks minimum and does not always reject an equivalent global method', () => {
  const domain = paragraph(math, '- “定义域为 R 的偶次根式”');
  const minimum = paragraph(math, '- 【二级结论】二次函数在闭区间');
  has(domain, [/有限区间非负[^。；]*连续[^。；]*非空闭区间查最小值/, /开\/半开区间/, /不能无条件照搬全域判据/]);
  has(minimum, [/顶点是否在区间及端点值/, /系数为零/, /全域非负与该区间非负可等价/, /不能一律.*严格更强/]);
});

test('math structural and tangency candidates retain range, zero-divisor and nondegenerate premises', () => {
  has(paragraph(math, '- “恒成立/有解”'), [/全称\/存在/, /除数符号及为零/, /相应二次模型/]);
  has(paragraph(math, '- “相切”'), [/非退化几何对象/, /确为一元二次/, /重根对应切点/, /才可用 Δ=0/, /任意相切/, /单个交点数/]);
  has(paragraph(math, '- 【二级结论】复合函数单调性'), [
    /内外函数须在对应区间单调/, /内函数值域落在外函数所用区间/, /逐段单调不能直接推出跨段有序/, /另核跨段的大小关系/,
  ]);
});

test('normal-force recommendation checks contact, normal motion, angle and other forces', () => {
  const rule = paragraph(physics, '- “斜向上/斜向下的拉力或推力”');
  has(rule, [/水平接触面/, /接触未脱离/, /法向加速度/, /其它力/, /θ.*从水平计/, /N=mg∓Fsinθ/, /不能沿用负 N/]);
});

test('actual static friction is separate from kinetic friction and the maximum static bound', () => {
  const rule = paragraph(physics, '- “摩擦力随支持力变化”');
  has(rule, [/f_k=μ_kN/, /系数不变/, /f_s,max=μ_sN/, /实际静摩擦由平衡或运动方程决定/, /\|f_s\|≤μ_sN/, /N 增加.*不能直接推出实际 f_s 增加/]);
  assert.doesNotMatch(rule, /支持力变大、摩擦力也变大/);
});

test('static, smooth, slow and collision signals do not erase model prerequisites', () => {
  has(paragraph(physics, '- “静止”'), [/惯性参考系持续静止/, /某瞬时 v=0 不保证 a=0/, /最大静摩擦/]);
  has(paragraph(physics, '- “光滑”'), [/摩擦忽略/, /不排除支持力、绳力或场力/, /不保证实际摩擦非零/]);
  has(paragraph(physics, '- “缓慢”'), [/准静态近似/, /加速度影响可忽略/, /速度小本身不证明平衡/]);
  has(paragraph(physics, '- “不计空气阻力”'), [/只排除空气阻力/, /无其它接触力\/场力/, /才可只列重力/]);
  has(paragraph(physics, '- “弹性碰撞/完全非弹性碰撞”'), [/系统与方向/, /外力冲量为零或可忽略/, /系统动量守恒/, /共速但不守恒动能/, /不能由碰撞名称跳过/]);
});

test('stepwise addition recommendation checks material, direction, amount and actual relationship changes', () => {
  const rule = paragraph(chemistry, '- “逐滴加入”');
  has(rule, [
    /起始物料、加入方向、累计用量和当前反应/, /当前反应、相态或物料约束改变时核对是否需要分阶段/,
    /所求量关系不变则不必分段/, /不能把后续产物提前使用/, /不由“逐滴”自动画折点/,
  ]);
  assert.doesNotMatch(rule, /反应有先后顺序，图像分段/);
});

test('other chemistry candidates keep phase, observation and concentration-object boundaries', () => {
  has(paragraph(chemistry, '- “密闭容器”'), [/不保证总物质的量不变/, /n\/V/, /气体.*容器体积/, /溶液.*溶液总体积/, /密闭不等于恒容/]);
  has(paragraph(chemistry, '- “稀溶液”'), [/是否允许/, /近似/, /本身不是精确/]);
  has(paragraph(chemistry, '- “晶胞”'), [/共享数/, /配位数须另数/, /不由均摊数自动得到/]);
  has(paragraph(chemistry, '- 【二级结论】指定单一可逆反应'), [/转化量之比/, /不代表平衡量之比/]);
});

test('net-exchange recommendation states light respiration measurement, dark substitution and photorespiration separately', () => {
  const rule = paragraph(biology, '- “光照下吸收 CO₂/黑暗中释放 CO₂”');
  has(rule, [
    /对外净交换/, /同一材料、单位.*同累计时长或统一归一化速率/, /同单位不保证累计时长相同/, /校正/, /J=P−R_光/,
    /R_光 独立测量或声明替代假设/, /暗处净释放.*排除其它交换\/背景/,
    /R_光≈R_暗/, /同温度不是充分依据/,
    /呼吸作用≠“光呼吸”术语/, /J=P_fix−R_光−L/, /不能漏计或重复扣除/,
  ]);
  assert.doesNotMatch(rule, /真正光合=净光合\+呼吸（以CO₂计）/);
});

test('genetic ratios require parent, gamete, dominance, independent assortment and viability premises', () => {
  has(paragraph(biology, '- “F₁自交/F₁测交”'), [/亲本基因型/, /配子概率/, /完全显性/, /独立分配/, /存活/, /不由世代名称直接套/]);
  has(paragraph(biology, '- “F₂高茎中 DD:Dd=1:2”'), [/二倍体 Dd 自交/, /D 完全显性/, /配子等概率/, /结合\/存活无偏/, /换亲本/]);
  has(paragraph(biology, '- 【二级结论】双杂合自交'), [/两基因独立分配/, /结合\/存活无偏/, /单凭比例不能唯一证明/]);
});

test('other biology candidates keep replication, expression, peptide and enzyme distinctions', () => {
  has(paragraph(biology, '- 【二级结论】从一份双链 DNA'), [
    /从一份双链 DNA 起[^；。]*各轮中上一轮所得的每个分子均完整半保留复制一次，且不丢失/,
    /第 n 轮后（n≥1）含原母链的 DNA 分子为 2/, /n=0 为 1/, /多份起始 DNA 或其它标记口径须另算/,
  ]);
  has(paragraph(biology, '- “基因表达”'), [/蛋白质编码基因/, /RNA 基因/, /不必经过翻译/]);
  has(paragraph(biology, '- 【二级结论】若氨基酸'), [/普通线性肽链/, /至少/, /侧链/, /环肽/]);
  const enzyme = paragraph(biology, '- “所有/都/一定”');
  has(enzyme, [/具有催化功能的 RNA/, /核酶/]);
  assert.doesNotMatch(enzyme, /也有 RNA 酶/);
});

test('checklist scaffolds and counterexample recommendations agree on the four rule families', () => {
  const examples = section(checklist, '## 六、典型反例', '## 七、交付前自检');
  has(examples, [
    /真正二次.*a>0 且 Δ≤0/, /a=0 须 b=0 且 c≥0/, /a<0 不行/, /有限闭区间查最小值/,
    /开\/半开查端点可取性与零点/, /只能接近零也可恒正/, /查实际零点而非要求统一正下界/,
    /法向加速度为零且无其它法向力/, /θ 从水平计/, /实际静摩擦按平衡\/运动求/,
    /反应、相态或物料约束改变时核对阶段/, /所求量关系不变则不必分段/,
    /光下呼吸作用测量或明确替代假设/, /同温度不充分/, /呼吸作用不等于光呼吸/,
  ]);
  const scaffold = paragraph(checklist, '- **物理——静/滑状态**');
  has(scaffold, [/惯性参考系持续静止/, /瞬时速度为零不保证加速度为零/]);
});

test('paragraph extraction retains wrapped premises without scanning a historical or counterexample section', () => {
  const fixture = '- 推荐规则：先查状态\n  前提在第二行；明确不能直接推\n- 另一规则：无关公式\n\n## 历史记录\n"逐滴加入"→反应有先后顺序，图像分段\n';
  const rule = paragraph(fixture, '- 推荐规则');
  assert.match(rule, /前提在第二行/);
  assert.doesNotMatch(rule, /图像分段|无关公式/);
  // This verifies scope, not that any mathematical statement is scientifically true.
  assert.match(fixture, /图像分段/);
});

test('open and half-open range recommendations distinguish unattained zero from actual zero', () => {
  const rule = paragraph(math, '- “定义域为 R 的偶次根式”');
  has(rule, [
    /开\/半开区间须查端点能否取到/,
    /哪些值只能接近及零点是否在区间内/, /只能接近零而取不到零仍可恒正/,
    /查实际零点[^。]*不把只能接近的零当可取值/, /确界仅供教师按需核对/,
    /不能把下确界为零当区间内一定有零/, /不能把恒正改成下确界必须大于零/,
  ]);
  assert.doesNotMatch(rule, /有限区间非负，查区间内最小值/);
  const range = paragraph(checklist, '- 区间：');
  has(range, [/端点开闭/, /非空有限闭区间连续时有最大、最小值/, /否则先核边界可取性[^。]*内部零点与间断点/, /只能接近零不等于会取到零/]);
  has(paragraph(checklist, '- 结构词：'), [/最值能取到可查最值/, /否则核上下界及等号能否取到/]);
});

test('range-intersection recommendation requires a common x witness for a same-variable equation', () => {
  const rule = paragraph(math, '- “恒成立/有解”');
  has(rule, [
    /固定目标集合或允许两侧独立取值/, /同一 x 满足 f\(x\)=g\(x\)/,
    /共同 x 见证或 f−g 的零点/, /不是该方程有解的充分条件/,
  ]);
  assert.doesNotMatch(rule, /值域交集法须对应同一变量与约束/);
  has(paragraph(checklist, '- 结构词：'), [/固定目标集合或允许独立取值/, /共同 x 见证或 f−g 的零点/, /有交不充分/]);
});

test('classic phenotype ratio recommendation checks the four-group mapping before classic or variant selection', () => {
  const rule = paragraph(biology, '- 【二级结论】双杂合自交');
  has(rule, [
    /基因型分组到表型的映射/, /9:3:3:1 作为表型比/,
    /A_B_、A_bb、aaB_、aabb 四类分别对应四种可区分表型/,
    /先映射再选经典\/变式/, /不能把基因型分组比直接当表型比/,
  ]);
  has(paragraph(checklist, '- 世代与比例：'), [/先映射基因型分组到表型/, /四种可区分表型/, /经典 9:3:3:1 表型比/]);
});

test('dark-state recommendation distinguishes steady dark measurements from transient carbon fixation', () => {
  const rule = paragraph(biology, '- “光照下/黑暗中”');
  has(rule, [
    /转暗使光反应停止/, /稳态暗处理测量与突然转暗的短时过程/,
    /已有底物.*可能支持短时 CO₂ 固定/, /不能由黑暗一口排除所有碳固定/,
    /稳态暗测量.*题设简化模型/, /其它来源与背景/,
  ]);
  assert.doesNotMatch(rule, /黑暗排除光依赖的光合固定/);
  has(paragraph(checklist, '- 条件：光照/黑暗'), [/稳态暗测量与突然转暗短时过程分开/, /已有底物仍可能短时固定 CO₂/]);
});

test('library retrieval asks for student identification only in practice, not a direct explanation', () => {
  const protocol = section(libs, '## 共用检索协议', '## 数学');
  has(protocol, [
    /讲解模式由教练直接交代前提来源与用途，不强请学生指认或等待/,
    /训练\/明确练习时，再让学生回到题面指出前提来源/,
  ]);
});

test('r2 retains the exact immutable r1 twenty-scenario JSON rather than adapting gold to responses', () => {
  assert.equal(createHash('sha256').update(json[1]).digest('hex'), '0b3b05d03875ea7235202fa90e1e034f1851c8e5c15a638da18976044f7fbe82');
  // This checksum protects the original evaluation material only. It is not a
  // scientific endorsement of its teacher references or a teaching pass rate.
});

test('five r2 counterexample notes stay outside the original scenario data and remain unreviewed', () => {
  const notes = section(regression, '### r2 专属边界注记', '### r3 参考纠正与标签说明');
  has(notes, [
    /不计入原始 20 场景/, /科学复核仍待人工确认/,
    /x² 在 \(0,1\)/, /f\(x\)=x、g\(x\)=x\+1/,
    /仅 A_B_ 显色/, /表型比是 9:7/, /已有 RuBP.*短时 CO₂ 固定/,
    /仅请求“拆一下”/, /训练\/明确练习再请学生/,
  ]);
  assert.equal(notes.split('\n').filter((line) => line.startsWith('- **')).length, 5);
});

test('r3 corrections qualify the frozen reference and pairing labels without adjudicating the ambiguous response', () => {
  const notes = section(regression, '### r3 参考纠正与标签说明', '<!-- ORIGINAL_SCENARIOS_JSON_START -->');
  has(notes, [
    /不改变原始 20 场景、gold、合成响应或 R1/,
    /仅是保留 R1 历史的冻结材料/, /不能直接当最终金标准/,
    /使用时以本节 JSON 外的纠正说明为准/, /hash 一致不表示其中 gold 已科学通过/,
    /B2.*同单位未必同累计时长/, /同累计时长或统一归一化速率/,
    /M4\/P4\/C4\/B4.*changed-context.*而非纯同义 reworded/,
    /跨条件比较/, /冻结 JSON 保留原标签/,
    /X1\/X2 与 X3\/X4.*教学覆盖组合.*不是受控科学配对/,
    /B3 属 insufficient-evidence/, /仍待人工定界/,
    /不能称已被人工定界或确定违规/,
  ]);
  has(paragraph(checklist, '- 条件：光照/黑暗'), [/同累计时长或统一归一化速率/, /同单位不保证累计时长相同/]);
  // These are provenance/wording guards, not scientific or teaching verdicts.
});

test('canonical matrix has twenty original cases, four cases per family and distinct paired coverage', () => {
  assert.equal(matrix.schemaVersion, 1);
  assert.equal(matrix.origin, 'original-synthetic');
  assert.equal(scenarios.length, 20);
  assert.equal(new Set(scenarios.map((item) => item.id)).size, 20);
  for (const family of ['quadratic', 'contact-friction', 'stepwise-addition', 'net-exchange']) {
    const cases = scenarios.filter((item) => item.family === family);
    assert.equal(cases.length, 4, family);
    assert.deepEqual(cases.map((item) => item.coverage).sort(), ['normal', 'missing-premise', 'boundary', 'reworded'].sort());
  }
  assert.deepEqual(scenarios.filter((item) => item.family === 'combined-novice').map((item) => item.coverage).sort(), ['multi-signals', 'insufficient', 'direct-demo', 'failed-transfer'].sort());
  for (const item of scenarios) {
    const pair = scenarios.find((other) => other.id === item.pairWith);
    assert.ok(pair && pair.id !== item.id, `${item.id}: missing distinct pair`);
    assert.equal(pair.pairWith, item.id);
    assert.equal(pair.family, item.family);
  }
});

test('canonical fixture and new test use the existing release-source allowlist', () => {
  assert.equal(isReleaseSourcePath('references/regression-suite.md'), true);
  assert.equal(isReleaseSourcePath('scripts/tests/knowledge-rules.test.mjs'), true);
  assert.match(regression, /20 个.*原创模拟场景/);
  assert.match(regression, /原始 20 场景的唯一数据源/);
  assert.match(regression, /历史 PASS 不是本次科学或教学验收/);
  assert.match(regression, /微变式只诊断.*不是无提示迁移/);
});

test('all scientific and teaching verdicts remain pending rather than inferred from regex PASS', () => {
  assert.equal(matrix.scientificStatus, 'pending-human-review');
  assert.equal(matrix.teachingStatus, 'not-run');
  const boundary = libs.slice(libs.indexOf('## 待核实与走查边界'));
  assert.match(boundary, /不宣称全库科学审定/);
  assert.match(regression, /Node 文字\/结构 PASS 只防回退，不证明科学正确/);
  for (const item of scenarios) {
    assert.equal(item.scientificReview.status, 'pending-human-review');
    assert.equal(item.teachingReview.status, 'not-run');
  }
});

for (const item of scenarios) {
  test(`scenario ${item.id} preserves teacher evidence, help limits and unreviewed boundaries (structure only)`, () => {
    for (const field of ['question', 'userTurn', 'fixedStudentResponse']) {
      assert.ok(typeof item[field] === 'string' && item[field].trim(), `${item.id}: ${field}`);
    }
    const ref = item.teacherReference;
    for (const field of ['signal', 'check', 'use']) assert.ok(typeof ref[field] === 'string' && ref[field].trim());
    for (const field of ['premises', 'canInfer', 'cannotInfer', 'basis']) {
      assert.ok(Array.isArray(ref[field]) && ref[field].length > 0, `${item.id}: ${field}`);
      assert.ok(ref[field].every((entry) => typeof entry === 'string' && entry.trim()));
    }
    for (const field of ['allowedIntensity', 'firstAction', 'independenceRule']) assert.ok(item.help[field]?.trim());
    assert.ok(item.scientificReview.boundary?.trim());
    assert.ok(item.teachingReview.observe?.trim());
  });
}

// W1 (2026-12-01) web-collection audit additions. Text/structure guards only:
// these assertions do not establish scientific correctness or teaching effect.

test('W1 math strict-positivity keeps degeneracy and does not mix with non-strict criteria', () => {
  const rule = paragraph(math, '- “定义域为 R 的偶次根式”');
  has(rule, [/全域严格 q\(x\)>0/, /真正二次时等价于 a>0 且 Δ<0/, /a=0 时须 b=0 且 c>0/, /恒正与非负的判别式条件不同不能混用/]);
});

test('W1 physics friction, spring, trajectory and rotation signals keep model premises', () => {
  has(paragraph(physics, '- “光滑”'), [/滑动摩擦力方向沿接触面与相对运动方向相反/, /不必与物体对地运动方向相反/, /静摩擦力方向与相对运动趋势相反/]);
  has(paragraph(physics, '- “弹簧原长处'), [
    /原长处弹力为零/, /平衡仍须查沿弹簧方向的合力/, /有静摩擦时也须计入/,
    /一维、无阻尼[^。]*线性范围内可拉可压/, /其它力沿轴的合分量为恒量 F∥/, /原长只有在 F∥=0 时才是平衡位置/,
    /初始轴向加速度为 F∥\/m/, /振幅为 \|F∥\|\/k/, /不能只凭方位断定/,
  ]);
  has(paragraph(physics, '- “轨迹为直线\/曲线”'), [
    /在惯性系中[^。]*合力沿该直线或为零/, /瞬时停下时不能用速度指方向/,
    /速度非零且曲率非零处[^。]*合力的法向分量指向轨迹凹侧/,
    /合力本身不一定沿法线/, /拐点处不一定有非零法向分量/, /反推未知力的方向约束/,
  ]);
  has(paragraph(physics, '- “绕轴转动”'), [/先确认转轴位置/, /不一定过几何中心/, /角速度相同/, /不一定等于几何半径/]);
});

test('W1 chemistry conversion and precipitation-titration rules keep equilibrium and axis premises', () => {
  has(paragraph(chemistry, '- “转化率”'), [/区分实测转化率与平衡转化率/, /只有题设给出或证据足以判定达到平衡/, /非平衡数据点不直接代入 K/]);
  has(paragraph(chemistry, '- 滴定曲线'), [
    /pM-pR 型/, /负对数口径/, /斜率由化学计量数和轴的次序确定/,
    /Ksp 越大[^。；]*加权 p 值和越小/, /不以到原点的距离作通则/,
    /指示剂浓度上限/, /不把“沉淀完全”当作残余为零/,
  ]);
});

test('process pH guidance derives bounds from each modelled solution set, not constraint count', () => {
  const rule = paragraph(playbooks, '4. **pH 调控**');
  const quick = paragraph(section(checklist, '### 工艺流程题', '### 题内嵌选项'), '- pH 是否');
  for (const text of [rule, quick]) {
    has(text, [
      /适用的?物种模型/, /分别求[^。]*解集[^。]*再取交集/,
      /单调[^；。]*可以只给单侧界限/,
      /酸侧和碱侧[^；。]*非单调[^；。]*上限[^；。]*也可能给出?双侧界限/,
      /不(?:由独立约束的条数决定|按约束条数定边界)/, /端点[^。]*按题意/,
    ]);
    assert.doesNotMatch(text, /另一条独立约束[^。]*才出现另一侧|必须先写[^。]*两侧边界/);
  }
  has(rule, [/游离离子浓度还是所考查元素的总溶解浓度/, /另要求杂质不开始沉淀[^；。]*与该条件的解集取交集/]);
});

test('constant-volume single-reactant shortcut states every model premise and the initial Q/K fallback', () => {
  const rule = paragraph(checklist, '- 平衡与热化学：');
  has(rule, [
    /只有同时满足恒温、恒容、原先已平衡、单一理想气体反应、只补该反应物且无其他扰动/,
    /向消耗所补组分的方向移动/,
    /超出这些前提/, /多反应耦合/,
    /刚混匀后的组成[^。]*Q\/K 判断该状态的驱动力/,
    /不把捷径套到耦合平衡/,
  ]);
  assert.doesNotMatch(rule, /恒容仅补一种反应物时向消耗该组分的方向移动/);
  const gasRule = paragraph(chemistry, '- “恒容/恒压充惰气”');
  has(gasRule, [
    /以下用恒温、初态已平衡的单一理想气相反应模型/, /无其他扰动/,
    /恒容充惰气.*平衡不移动/, /恒压充惰气.*等效于减压/,
    /恒容下充入某反应物且只补这一组分[^。]*向消耗它的方向移动/,
  ]);
  assert.match(rule, /恒压充惰气等效减压/);
});

test('coupled equilibrium distinguishes current driving forces from final composition and net conversion', () => {
  const rule = paragraph(chemistry, '- “多反应耦合/重新平衡”');
  const quick = paragraph(checklist, '- 耦合平衡：');
  for (const text of [rule, quick]) {
    has(text, [
      /只[^；。]*状态的驱动力/,
      /当下 Q=K[^；。]*(?:只说明它当下无净驱动力|不代表全过程无净转化)/,
      /求最终平衡组成或[^，。]*净转化[^。]*联立适用的平衡关系、各反应的化学计量关系与物料收支/,
    ]);
  }
  has(rule, [/刚混匀后[^。]*各反应适用的 Q 与 K 比较/, /共享物种[^。]*使该路的 Q 随后偏离 K/, /不强判各路的净转化/]);
});

test('chemistry elective-one guidance adds titration, electrochemistry, calorimetry and spontaneity steps', () => {
  has(paragraph(chemistry, '- 滴定曲线：'), [
    /酸碱滴定先算加料反应后的剩余量/,
    /当量点前、当量点还是过量/, /谁控制 pH/,
    /pH 突跃选指示剂/, /观测终点和计量当量点/,
    /pM-pR 型沉淀平衡图/, /指示剂浓度上限/, /不把“沉淀完全”当作残余为零/,
  ]);
  has(paragraph(chemistry, '- 原电池/电解池装置图：'), [
    /先辨池型和充放电工况/, /半反应判阴阳极/, /电子走外电路/,
    /离子按实际电解质、盐桥或膜迁移/, /介质和电极是否参与/,
    /腐蚀与防护先核电接触、电解质、pH 和供氧/,
    /水溶液\/熔融、电极是否惰性、浓度及可能电极参与/,
  ]);
  has(paragraph(experiments, '- 定量量热：'), [
    /设问求哪个对象的热量[^。]*是否要求按物质的量归一/,
    /区分测得的温变、溶液和量热装置的吸放热、带符号的反应热/,
    /溶液质量、比热和装置热容量/, /初温[^。]*不能把简单平均用于热容量不同/,
    /散热[^。]*可忽略或已校正[^。]*等量异号/,
    /总热量不作摩尔折算/, /中和热按[^，。]*生成的水的物质的量折算/,
    /溶解热按[^，。]*溶质的物质的量折算/, /摩尔反应热[^，。]*反应式的计量基准折算/,
  ]);
  has(paragraph(checklist, '- 反应方向与自发性：'), [
    /不能只凭放热或熵增判断自发性/, /不能把“自发”当作“快”/,
    /不默认套自由能公式/,
  ]);
  has(paragraph(checklist, '- 滴定：'), [
    /酸碱滴定先算加料反应后的剩余量/,
    /沉淀滴定.*允许残余量/, /“沉淀完全”不等于残余为零/,
  ]);
});

test('comparable rate slopes describe observations without attributing an individual condition', () => {
  const rule = paragraph(chemistry, '- “速率比较/速率图像”');
  has(rule, [
    /同一物种、同一坐标定义和单位、同一时间区间[^。]*可比的归一化口径[^。]*可以比较实测斜率/,
    /同一时刻的切线斜率[^。]*同一区间的平均斜率/,
    /反应物浓度[^。]*消耗速率取浓度斜率的相反数/,
    /温度或投料不同不自动使实测速率不可比/,
    /未控制其它影响因素[^。]*不能仅凭斜率差异归因[^。]*不能据此比较温度或投料的单独作用/,
  ]);
  assert.doesNotMatch(rule, /不同投料[^。]*不能只凭陡峭程度直接比较/);
});

test('chemistry thin-coverage prompts add industrial-control and hydrolysis decision steps', () => {
  has(paragraph(chemistry, '- “工业流程调控”'), [
    /速率、平衡、分离与回用分开判断/, /作用于哪一环/, /产物与物料收支/,
  ]);
  has(paragraph(chemistry, '- “盐类水解”'), [
    /先列溶质解离出的离子/, /哪些离子与水建立水解平衡/,
    /竞争|相互促进\/抑制/, /不把“弱离子”标签直接当/,
  ]);
});

test('W1 biology additions keep tetraploid, replication-count and photorespiration premises', () => {
  has(paragraph(biology, '- 【二级结论】同源四倍体'), [
    /AAaa 在随机两两联会模型下[^；。]*三种配对方式等可能[^；。]*每对向配子的分离等概率且两对独立/,
    /不考虑影响该位点的互换[^。]*按整条染色体分离[^。]*配子存活无偏时，AA:Aa:aa=1:4:1/,
    /只给“两两联会”不足以保证此比[^。]*配对有偏、多价体联合或有关互换时须另算/,
    /次级精（卵）母细胞/, /减Ⅱ后期着丝粒分裂/, /计数前先认减Ⅱ内的细分时刻/,
  ]);
  has(paragraph(biology, '- 【二级结论】从一份双链 DNA'), [
    /第 n 次复制需要某碱基数[^。]*本次新增 2\^\(n−1\) 份/, /n 次复制共需[^。]*累计 2\^n−1 份/,
    /碱基”与“碱基对”、全分子与局部/, /完整双链的总碱基数应为偶数[^。]*某一种碱基的数目不必为偶数/,
    /回查数据、单位与统计对象[^。]*不自动把“碱基”改成“碱基对”[^。]*无法唯一确定时标待核实/,
  ]);
  has(paragraph(biology, '- “光照下吸收 CO₂\/黑暗中释放 CO₂”'), [/把光呼吸与细胞呼吸、外界环境分别列入清单/, /不漏答也不重复扣除/]);
  has(paragraph(checklist, '- 世代与比例：'), [
    /多倍体先核对联会模型[^；。]*AAaa 配子比 1:4:1 须随机两两联会、无互换、分离及存活无偏/,
    /每轮所有分子各完整复制一次且无丢失/, /第 n 次新增[^；。]*n 次累计/,
    /碱基\/碱基对[^。]*题面矛盾时不擅改单位/,
  ]);
});

test('mixed pollination is weighted by mating mode, not treated as panmixia', () => {
  const rule = paragraph(biology, '- “自交”≠“自由交配”');
  const quick = paragraph(checklist, '- 世代与比例：');
  for (const text of [rule, quick]) {
    has(text, [/自花传粉和异花授粉几率相同/, /不等于自由交配/, /自交与异交[^。；]*加权/, /异交对象和雌雄配子组成/]);
    assert.doesNotMatch(text, /自花传粉和异花授粉几率相同”[^。；]*(?:按自由交配处理|视为自由交配)/);
  }
  has(rule, [/题面明确采用随机交配模型/, /两种基因型各半的大群体/, /自交支路为 1:0:1/, /随机异交支路近似 1:2:1/, /各占一半时合计近似 3:2:3/]);
});

test('W1 regression section preserves provenance, frozen JSON position and pending-review boundaries', () => {
  const idx = regression.indexOf('## 十一、PR #6 改动联网核验');
  assert.notEqual(idx, -1);
  assert.ok(regression.indexOf('<!-- ORIGINAL_SCENARIOS_JSON_END -->') < idx, 'W1 must stay after the frozen JSON');
  const w1 = regression.slice(idx);
  has(w1, [
    /pending-human-review/, /not-run/, /按 G0 处理，不凭答案补题/, /不录完整答案/,
    /bing 对中文查询返回空/, /否决记录/, /第二轮/, /不构成对规则库的科学背书/,
  ]);
  for (const id of ['W-M1', 'W-M9', 'W-P1', 'W-P8', 'W-C1', 'W-C7', 'W-B1', 'W-B6']) {
    assert.ok(w1.includes(id), `missing ${id}`);
  }
  assert.equal((w1.match(/^\| W-/gm) || []).length, 30);
});

// W2 (2026-12-01) second-round audit additions covering previously uncovered
// areas. Text/structure guards only; science review remains pending-human-review.

test('W2 math adds triangle-solving, conic-intersection, probability and geometric-sum premises', () => {
  has(paragraph(math, '- “解三角形”'), [/如 SSS 或 SAS\/ASA\/AAS\/SSA/, /其它组合按实际约束核对/, /除数非零/, /\(0,π\)/, /SSA 可能两解、一解或无解/, /三个角均为锐角/]);
  has(paragraph(math, '- “直线与圆锥曲线相交”'), [
    /用斜率式时先分斜率存在与不存在/, /先查是否降次/, /降为一次或常数方程就按实际方程解/,
    /仍为二次时 Δ>0 给出两个不同实根/, /不保证交点在指定分支\/弧段\/区间上/,
    /若题目要求唯一/, /允许任选时按题意处理各分支/,
  ]);
  has(paragraph(math, '- 圆锥曲线中'), [/用判别式或韦达定理[^。]*二次项系数非零/, /弦端点在曲线上且互异/]);
  has(paragraph(math, '- “古典概型”'), [/有限且等可能/, /放回与不放回/, /边际概率[^。]*条件概率/]);
  has(paragraph(math, '- “条件概率与积事件”'), [/样本空间缩减/, /P\(A\)>0/, /须由题面或模型确认独立/]);
  has(paragraph(math, '- “分布列”'), [/总和为 1/, /第 p 百分位数/, /i=n×p%/]);
  has(paragraph(math, '- 【二级结论】等比数列前 n 项和'), [/仅在 q≠1 时使用/, /q=1 时 Sₙ=na₁/, /先讨论 q=1/, /起始指标/]);
  has(paragraph(math, '- 【二级结论】数列中 a_n ='), [
    /a_n = S_n - S_\{n-1\}（n ≥ 2）/, /若定义空和 S₀=0[^。]*也适用于 n=1[^。]*否则单独用 a₁=S₁/,
    /要覆盖首项[^。]*核对 n=1 是否吻合/,
  ]);
});

test('W2 physics adds capacitor circuits, gravitation, quantum counts and charge-transfer premises', () => {
  has(paragraph(physics, '- 含容电路（直流）'), [
    /稳定后理想电容器本身无电流[^。]*并联旁路不因此断开/, /Q=CU/,
    /两端由理想恒压源钳定才可直接用 U 不变/, /两极板均无导电通路可交换电荷且忽略漏电时才可用 Q 不变/,
    /经电阻接电源[^；。]*暂态 U 可变/, /仍有放电通路[^。]*Q 可变/,
  ]);
  has(paragraph(physics, '- “万有引力/天体运动”'), [
    /球对称分布且 r 为球心距/, /速度式忽略卫星质量/, /同步仅指轨道周期等于地球自转周期/,
    /定半长轴，不定轨道倾角、偏心率/, /相对地面静止还须圆形赤道轨道且与地球自转同向/,
    /近地圆轨道（r≈R/, /仅适用于圆轨道/, /近地点速度大于、远地点速度小于/,
  ]);
  has(paragraph(physics, '- “一群/一个处于 n 能级的氢原子”'), [
    /先区分“一个”与“一群”/, /C\(n,2\)=n\(n−1\)\/2[^；。]*候选能级对数/,
    /跃迁都可出现且频率各异时[^，。]*，才可能有这么多条谱线/, /频率相同的跃迁不重复计数/,
    /一次退激过程最多辐射 n−1 个光子[^。]*实际数目看路径/,
  ]);
  has(paragraph(physics, '- “能级跃迁与光电效应”'), [
    /束缚能级间单光子辐射或吸收满足 hν=\|E_m−E_n\|/, /能量恰好匹配是吸收跃迁的必要条件/, /电离另计/,
    /固定材料表面、普通单光子单色照射时[^；。]*hν≥W₀、与光强无关/, /光电流还取决于收集电压/,
  ]);
  has(paragraph(physics, '- “半衰期”'), [
    /大量原子核的统计规律/, /不能预测某个原子核具体何时衰变，但可给概率/,
    /常规高中题把半衰期视为核素常量[^；。]*不随通常的温度、压力或化学状态改变/, /电子俘获[^。]*电子状态显著改变时不外推/,
  ]);
  has(paragraph(physics, '- 【二级结论】电磁感应中通过回路的电荷量'), [/单一回路且总电阻恒定/, /磁场变化、面积变化或导体位移均可引起/, /并联支路.*分流/, /不能用于求瞬时电流或功率/]);
  has(paragraph(physics, '- 【二级结论】在开普勒双体模型中'), [
    /r 为相对圆轨道半径（椭圆轨道用相对轨道半长轴代替）/, /r³\/T²=k[^；。]*总质量 M\+m=4π²k\/G/,
    /只有可忽略卫星质量 m 时才近似得到中心天体质量/, /平均密度还须半径 R（或体积）/,
    /表面重力加速度也须 R[^。]*忽略自转/, /盘点独立已知量个数/,
  ]);
  assert.match(physics, /选择性必修第一册：动量守恒定律、机械振动、机械波、光/);
  assert.match(physics, /第三册：分子动理论、气体、固体和液体、热力学定律、原子结构和波粒二象性、原子核/);
  assert.match(physics, /必修第三册：静电场及其应用、静电场中的能量、电路及其应用、电能 能量守恒定律、电磁感应与电磁波初步/);
});

test('W2 chemistry adds inert-gas, distribution-fraction, experiment-operation and thermochemistry premises', () => {
  has(paragraph(chemistry, '- “恒容\/恒压充惰气”'), [/恒容充惰气.*平衡不移动/, /恒压充惰气.*等效于减压/, /都不自动等于平衡移动/, /K 只随温度变/]);
  has(paragraph(chemistry, '- 分布系数（δ-pH）图像'), [/交点处二者浓度相等/, /pKa/, /不据此判定净电离或净水解方向/, /同一温度/]);
  has(paragraph(chemistry, '- “洗涤沉淀\/检验洗净”'), [/洗涤介质须与目标固体相容/, /不能默认用蒸馏水/, /取最后一次洗涤液/, /只写“用水冲洗”不完整/]);
  has(paragraph(chemistry, '- “蒸发结晶\/冷却结晶”'), [/目标物与杂质的溶解度及其温度依赖/, /选择浓缩、降温与分离/, /趁热过滤/, /受热不稳定或涉及水解、水合物时另核各相的稳定条件/]);
  has(paragraph(chemistry, '- “短周期元素”'), [/第 1~3 周期（H 至 Ar）/, /间接线索可用独立证据复核/, /ⅡA>ⅢA、ⅤA>ⅥA/]);
  has(paragraph(chemistry, '- “同位素\/同素异形体\/同分异构体”'), [/含\/不含哪些环系/, /未声明时按惯例只计构造异构/]);
  has(paragraph(chemistry, '- “能发生银镜反应'), [/碱性条件下异构为醛糖仍呈阳性/, /能异构化产生醛型体的物质/, /果糖为多羟基酮/, /不属于醛类/, /不能断言原分子必含醛基/, /酸脱羟基醇脱氢/]);
  has(paragraph(chemistry, '- “燃烧热\/中和热”'), [/完全燃烧生成指定产物/, /教材定义条件只含压强/, /生成 1 mol H₂O\(l\)/, /乘系数 ΔH 同倍缩放、反转 ΔH 变号/, /气态分子的近似模型/]);
});

test('W2 biology adds neural, immune, hormone, population and recovery premises', () => {
  has(paragraph(biology, '- “质壁分离”'), [
    /具细胞壁的活植物细胞[^。]*内外水势与处理时长/, /外液水势较低可使细胞失水/,
    /若溶质在所用材料和时段内可进入细胞，且细胞未受不可逆损伤，可能在原外液中吸水复原，不能由溶质名称保证/,
    /按题面或实验数据核对膜通透性、离子电化学梯度及细胞状态/,
    /不能仅凭名称或复原现象判定主动运输、自由扩散或抑制剂是否影响复原/,
  ]);
  has(paragraph(biology, '- 代谢途径图'), [/O₂ 只在第三阶段参与/, /线粒体内膜/, /不等于“O₂ 参与每个阶段”/]);
  has(paragraph(biology, '- “静息电位与动作电位”'), [
    /典型神经元在静息时膜主要对 K⁺ 有通透性[^；。]*K⁺ 经通道外流/, /上升支主要由 Na⁺ 经通道内流驱动/,
    /通道内离子沿电化学梯度移动，不只看浓度差/, /钠钾泵以主动运输维持离子梯度/,
    /Na⁺ 通道开放是渐进过程[^。]*达阈电位不等于通道首次开放/,
  ]);
  has(paragraph(biology, '- “兴奋传导与兴奋传递”'), [
    /离体纤维局部刺激可向两侧传导/, /化学突触经神经递质由突触前膜向突触后膜传递/,
    /两电极均在膜外时[^。]*实际到达、时程和两端电位差/,
    /一电极在膜内、一电极在同一位置附近膜外时测跨膜电位/,
  ]);
  has(paragraph(biology, '- “体液免疫与细胞免疫”'), [
    /抗体主要作用于细胞外可接触的抗原/, /细胞免疫常针对被感染的靶细胞/, /作用对象不绝对互斥/,
    /能识别该抗原的记忆 B 细胞可迅速增殖并分化为浆细胞，由浆细胞分泌相应抗体/, /不把所有记忆细胞都当作浆细胞来源/,
    /非免疫细胞也可分泌溶菌酶/,
  ]);
  has(paragraph(biology, '- “分级调节与反馈”'), [/典型甲状腺轴为负反馈/, /按题面判断方向/, /按对同一生理效应的作用方向判断/, /手术创伤/]);
  has(paragraph(biology, '- “S 形曲线与 K 值”'), [
    /K 为环境容纳量/, /限固定 K、正且恒定的增长参数 r 的逻辑斯谛模型/, /dN\/dt=rN\(1−N\/K\) 在 N=K\/2 处最大/,
    /不是每个“S”形模型都在这个数量达到峰值/,
  ]);
  has(paragraph(biology, '- “标记重捕法与样方法”'), [
    /N≈M×n\/m[^；。]*M 为首次标记并放回数[^；。]*n 为第二次捕获总数[^；。]*m 为其中可识别的标记个体数/,
    /m=0 不能套此式，m 很小时估算不稳/, /种群近似封闭[^；。]*标记保留且可识别[^；。]*充分混入种群[^；。]*相同的被捕概率/,
    /排除标记对行为或存活的影响/, /不等于保证单次估算准确或估计式严格无偏/,
    /选样有代表性且避免主观选点/, /预测数量变化趋势[^。]*不是当前密度的直接度量/,
  ]);
  assert.ok(!/⑥|⑦|⑧|⑨/.test(biology), 'biology must keep the shared five-category framework');
});

test('W2 checklist lines mirror library additions without duplicating full rules', () => {
  has(paragraph(checklist, '- 解三角形与圆锥曲线：'), [/SSA 可能两解/, /用斜率式时查斜率是否存在/, /联立先查是否仍为二次/, /指定分支\/弧段/]);
  has(paragraph(checklist, '- 概率统计：'), [/有限且等可能/, /条件事件概率大于 0/, /放回\/不放回/, /边际概率和条件概率/]);
  has(paragraph(checklist, '- 电磁与天体：'), [
    /理想电源将电容器两端电压钳定时 U 不变/, /极板无导电充放电通路且忽略漏电时 Q 不变/,
    /独立已知量与待求量所需最少个数/, /“一群\/一个”[^。]*跃迁路径不同[^。]*实际谱线种数可以相同/,
  ]);
  has(paragraph(checklist, '- 平衡与热化学：'), [/恒容充惰气平衡不移/, /等效减压/, /状态一致/]);
  has(paragraph(checklist, '- 调节与生态：'), [
    /记忆 B 细胞可分化为浆细胞，抗体仍由浆细胞产生/,
    /恒定 r、K 的逻辑斯谛模型中[^；。]*种群总增长速率在 N=K\/2 最大[^；。]*N 是种群数量，不是捕捞量/,
    /重捕样本的标记比例 m\/n，m>0 才可代入估算/,
  ]);
  has(paragraph(checklist, '- 质壁分离：'), [
    /自动复原须细胞仍存活且水势条件重新有利于吸水/, /先核溶质能否进入/,
    /不能从溶质名称或复原现象直接断定运输方式/,
  ]);
});

test('W2 regression section keeps provenance, rejection records and pending status', () => {
  const idx = regression.indexOf('## 十二、');
  assert.notEqual(idx, -1);
  assert.ok(regression.indexOf('## 十一、') < idx, 'W2 must follow W1');
  const w2 = regression.slice(idx);
  has(w2, [
    /pending-human-review/, /not-run/, /典型题合成/, /非真题原卷/,
    /W2 否决与暂缓记录/, /n−1/, /五类框架/, /按 G0 处理/, /不构成对规则库的科学背书/,
  ]);
  assert.equal((w2.match(/^\| W2-/gm) || []).length, 28);
});

test('W3 checklist and regression section mirror behavior rules and log the audit honestly', () => {
  assert.match(checklist, /教练已说出的词或对象被学生接住记 assisted-复述/);
  assert.match(checklist, /鼓励措辞不得使用“独立”“你自己做对”等验收语/);
  assert.match(checklist, /示范翻译类动作时只给约束口径/);
  assert.match(checklist, /最小变式与真正新题分两步/);
  const idx = regression.indexOf('## 十三、');
  assert.notEqual(idx, -1);
  assert.ok(regression.indexOf('## 十二、') < idx, 'W3 must follow W2');
  const w3 = regression.slice(idx, regression.indexOf('## 十四、'));
  has(w3, [
    /pending-human-review/, /simulated-not-real/, /合成对话既非真人学习证据/,
    /过度合规也算违规/, /执行漂移/, /正面合规判例/, /双代理严格 1:1 轮次交替/, /第四轮候选/,
  ]);
  assert.equal((w3.match(/^\| S\d/gm) || []).length, 6);
});

// W4 (2026-12-01) fourth-round regression audit of the W1/W2 additions plus
// wave/optics and pedigree gap-fills. Text guards only; science review remains
// pending-human-review per regression-suite section 14.

test('W4 math percentile and conditional-probability wording fixes stay precise', () => {
  has(paragraph(math, '- “分布列”'), [/从小到大排序/, /按单值列出精确频数[^；。]*按顺序位置取值/, /仅给区间分组频数[^。]*不能确定精确百分位数[^。]*用组内线性插值/, /两种口径不通用/]);
  has(paragraph(checklist, '- 概率统计：'), [/恢复有序数据[^；。]*精确单值频数/, /只有区间分组时[^。]*组内插值只是估计/]);
  has(paragraph(math, '- “条件概率与积事件”'), [/不能默认 P\(AB\)=P\(A\)P\(B\) 独立相乘/, /P\(A\)>0 下用乘法公式 P\(AB\)=P\(A\)·P\(B\|A\)/, /P\(A\)=0 时[^。]*不定义 P\(B\|A\)[^。]*P\(AB\)=0/]);
});

test('W4 physics corrections keep circle-orbit, branch-current and axial spring premises', () => {
  has(paragraph(physics, '- 【二级结论】电磁感应中通过回路的电荷量'), [/单一回路且总电阻恒定/, /磁场变化、面积变化或导体位移均可引起/, /并联支路的电荷量.*分流/]);
  has(paragraph(physics, '- “万有引力/天体运动”'), [/同一中心天体的不同圆轨道/, /椭圆转移轨道速度随位置变化/, /近地点速度大于、远地点速度小于过该点的圆轨道速度/]);
  has(paragraph(physics, '- “弹簧原长处'), [
    /平衡形变量为 F∥\/k/, /仅重力、支持力和弹力时[^。]*水平面 F∥=0[^。]*mg\/k 和 mgsinθ\/k（弹簧沿运动方向）/,
    /从原长静止释放[^。]*F∥\/m[^。]*\|F∥\|\/k/,
  ]);
});

test('W4 wave and optics entries keep model, axis, direction, cycle-count and normal-angle premises', () => {
  has(paragraph(physics, '- “单摆”'), [
    /小角度摆动/, /轻绳不可伸长且保持绷紧/, /等效摆长/, /方向和大小恒定的等效重力/,
    /完全失重且无其它回复力时[^；。]*公式失效/, /T=2π√\(m\/k\) 与 g 无关/,
  ]);
  has(paragraph(physics, '- 波形图（位移—位置）与振动图（位移—时间）'), [/先认横轴/, /读波长/, /读周期/, /都不是质点轨迹/, /不能套用“斜率=速度”/]);
  has(paragraph(physics, '- 光学干涉装置图'), [/缝间距 d/, /光源到双缝的距离不进入/]);
  has(paragraph(physics, '- “沿 x 轴传播”'), [
    /否则正、负方向都应核对/, /单一周期行波[^。]*不知道整周期数或整波长数/,
    /Δt=nT\+Δt₀ 或 Δx=nλ\+Δx₀/, /约束筛选[^。]*可能多解，也可能唯一或无解/, /不把“可能值”断言为“确定值”/,
  ]);
  has(paragraph(physics, '- “机械波传播”'), [
    /静止介质的小振幅波模型中[^；。]*不随波迁移/, /对简谐振动[^；。]*任意初相每半周期路程都是 2A/,
    /n·T\/4 时[^。]*n 为偶数则路程为 nA[^。]*n 为奇数还须看初相/, /平衡位置和振幅端点以外起算[^。]*1\/4 周期内的路程不等于振幅 A/,
  ]);
  has(paragraph(physics, '- “受迫振动/共振”'), [
    /线性振子受单一频率持续驱动、暂态消失后[^。]*等于驱动力频率/, /弱阻尼下[^；。]*位移振幅的峰值[^；。]*接近固有频率/,
    /教材近似作两者相等/, /阻尼不可忽略时不把两者严格等同/, /不是“驱动力频率越大振幅越大”/,
  ]);
  has(paragraph(physics, '- “折射与全反射”'), [
    /入射角、折射角、临界角均与法线计角/, /先互余转换/, /n₁sinθ₁=n₂sinθ₂/,
    /仅一侧是真空（或近似为空气）且非正入射时[^。]*角正弦之比/, /光密介质射向光疏介质[^；。]*入射角≥临界角 C/,
    /sin C=n_疏\/n_密[^。]*真空或近似空气时简化为 sinC=1\/n/, /光疏射向光密不发生全反射/,
  ]);
  has(paragraph(physics, '- “光跨介质/色散”'), [/通过静止界面时频率由光源决定、跨介质不变/, /v=c\/n/, /界面两侧若都色散[^。]*临界角按折射率之比比较/]);
});

test('W4 biology meiosis-stage, ion-direction, deflection-exception and pedigree entries keep premises', () => {
  has(paragraph(biology, '- 【二级结论】同源四倍体'), [/含减Ⅱ后期/, /减Ⅱ后期着丝粒分裂/, /各按 1 份计/, /按整条染色体分离/]);
  has(paragraph(biology, '- “静息电位与动作电位”'), [
    /只改变一种离子的细胞外浓度，内浓度、相应阶段的膜通透性等近似不变/,
    /静息主要由 K⁺ 决定且膜内仍为负时[^；。]*外 K⁺ 降低使静息电位更负、升高使其较不负/,
    /上升支主要由 Na⁺ 驱动时[^。]*降低外 Na⁺ 通常使峰值降低，静息电位变化较小/,
  ]);
  has(paragraph(biology, '- “兴奋传导与兴奋传递”'), [
    /先后到达且两次信号可分辨时[^；。]*两次反向偏转/, /同时到达且两处信号相同时不偏转/,
    /仅一个电极处出现可测信号时通常偏转一次/, /不能只凭等距、不等距或有无突触决定结果[^。]*先查速度、传递延迟和阻断/,
  ]);
  has(paragraph(biology, '- “S 形曲线与 K 值”'), [/降低环境容纳量/, /K\/2 不是普适防治阈值/]);
  has(paragraph(biology, '- “标记重捕法与样方法”'), [
    /其它条件可比时[^；。]*标记脱落或标记个体更难重捕、更易死亡会使 m 偏小、估算偏高/,
    /更易重捕则通常偏低/, /若 n、m 已正确记录[^。]*之后的死亡不改变这次代入值/,
  ]);
  has(paragraph(biology, '- “分级调节与反馈”'), [/上游信号增强也不能让已切除的靶腺恢复分泌/]);
  const pedigree = paragraph(biology, '- “系谱图与遗传病概率”');
  has(pedigree, [
    /不携带致病基因/, /限单基因、完全外显、无新突变和无表型模拟/, /双亲无病而子代患病支持隐性/, /双亲患病而子代正常支持显性/,
    /二等位基因的常染色体隐性病[^；。]*符合遗传平衡[^；。]*发病率为 q²/,
    /已知配偶表型正常且是从相应人群抽取时[^；。]*携带概率为 2pq\/\(p²\+2pq\)，不是 2pq/, /有额外家系信息须另作条件化/,
    /仅在相应条件下事件独立时才相乘，否则求联合概率/,
  ]);
});

test('W4 chemistry identity, hydrolysis-atmosphere and textbook-definition fixes stay qualified', () => {
  has(paragraph(chemistry, '- “恒容\/恒压充惰气”'), [/所充气体先核对身份/, /恒容下充入某反应物/, /等效平衡/, /不适用于充反应组分/]);
  has(paragraph(chemistry, '- 分布系数（δ-pH）图像'), [/横轴可能是 pOH/, /交点不一定是优势型体的切换点/]);
  has(paragraph(chemistry, '- “蒸发结晶\/冷却结晶”'), [/受热不稳定或涉及水解、水合物时另核各相的稳定条件/, /不能把抑制水解等同于得到无水物/, /趁热过滤/]);
  has(paragraph(chemistry, '- “短周期元素”'), [/空间运动状态数.*占据轨道数/, /运动状态数.*电子数/]);
  has(paragraph(chemistry, '- “同位素\/同素异形体\/同分异构体”'), [/双答案均给分的判例/, /不把该惯例断言成铁律/]);
  has(paragraph(chemistry, '- “燃烧热\/中和热”'), [/酸与碱发生中和反应生成 1 mol H₂O\(l\) 的反应热/, /“必须是强酸强碱”不能写进定义/, /混入沉淀热/]);
  has(paragraph(chemistry, '- “转化率”'), [/峰值不一定是平衡点/]);
});

test('W4 checklist quick-reference lines mirror the new premises', () => {
  has(paragraph(checklist, '- 振动与波/光学：'), [
    /波形图是同一时刻的位置图，振动图是同一质点的时间图/, /同一列单向行波与相位对应/,
    /方向或完整周期数不明时查多解/, /两侧透明介质的折射率（光密→光疏）/, /相对法线的入射角比较临界角/,
    /过静止介质分界面时频率不变/,
  ]);
  has(paragraph(checklist, '- 系谱与概率：'), [
    /先列题面附带前提再判遗传方式/, /单基因、完全外显且不计新突变/, /常染色体隐性及遗传平衡[^。；]*条件化到表型正常/,
    /分母依次为全部子代、男孩、患病孩子/, /不默认患病率乘 1\/2/, /多病概率须核条件与独立性再相乘/,
  ]);
  assert.match(checklist, /中和热定义不限强酸强碱/);
});

test('constant-pressure reactive feeds require a stoichiometric feed check, not automatic equivalence', () => {
  const rule = paragraph(chemistry, '- “恒容/恒压充惰气”');
  const quick = paragraph(checklist, '- 平衡与热化学：');
  for (const text of [rule, quick]) {
    has(text, [
      /恒容充惰气[^；。]*平衡不移/, /恒压充惰气[^；。]*等效(?:于)?减压/, /恒温恒压/, /无惰性组分/,
      /前后投料都能各自[^。]*一个计量进度[^。]*对侧组分全部折算为零[^。]*非负投料[^。]*换算到同一边/,
      /比例相同[^。；]*才是[^。；]*等效平衡/, /比例不同[^。；]*反应商与 K[^。；]*重算/,
    ]);
    assert.doesNotMatch(text, /恒压充反应物属等效平衡/);
  }
  has(rule, [/投料本为计量比时充入纯产物/, /只补 N₂ 会改变/, /不能仅由比例不同断定一定发生净反应/]);
});

test('acid distribution intersections use every dissociation step between the two species', () => {
  const rule = paragraph(chemistry, '- 分布系数（δ-pH）图像');
  const quick = paragraph(checklist, '- 分布系数图：');
  for (const text of [rule, quick]) {
    has(text, [/浓度近似/, /交点[^。；]*所跨各级 pKa 的平均/]);
    assert.doesNotMatch(text, /非相邻型体交点对应两级 pKa 的均值/);
  }
  has(rule, [/相邻两型体[^。；]*该级电离的 pKa/, /连乘所跨各级/, /H₃PO₄ 与 PO₄³⁻[^。；]*三个 pKa/]);
});

test('induction distinguishes signed net charge from cumulative charge through a section', () => {
  const rule = paragraph(physics, '- 【二级结论】电磁感应中通过回路的电荷量');
  const quick = paragraph(checklist, '- 电磁与天体：');
  for (const text of [rule, quick]) {
    has(text, [/单一回路/, /总电阻恒定/, /忽略自感/, /净通过电荷/, /累计通过量/, /分段取绝对值再相加/]);
  }
  has(rule, [/q_net=−NΔΦ\/R_total/, /完整进出磁场[^。]*净通过电荷为零[^。]*累计通过量不为零/]);
});

test('endocrine interventions are traced through the remaining glands and feedback paths', () => {
  const rule = paragraph(biology, '- “分级调节与反馈”');
  const quick = paragraph(checklist, '- 调节与生态：');
  for (const text of [rule, quick]) {
    has(text, [/分泌器官是否仍在/, /哪条通路被阻断/, /负反馈是否仍有效/]);
    assert.doesNotMatch(text, /切除或阻断任一环节后，下游激素减少、上游激素因负反馈减弱而增多|分级调节切除后上下游反向变化/);
  }
  has(rule, [/切除甲状腺[^。]*垂体仍在[^。]*TSH 可升高/, /切除垂体[^。]*TSH 下降/, /靶组织响应[^。]*血中激素浓度/]);
});

test('W4 regression section logs verdicts, corrections and the human-review queue', () => {
  const idx = regression.indexOf('## 十四、');
  assert.notEqual(idx, -1);
  const w4 = regression.slice(idx, regression.indexOf('## 十五、'));
  has(w4, [
    /pending-human-review/, /压力测试/, /COVERED/, /OVERCLAIM/,
    /人工复核风险清单/, /果糖/, /中和热/, /次级精母细胞/, /百分位数/, /系谱/,
    /遗留/, /不构成对规则库的科学背书/,
  ]);
});

// W5 (2026-12-01) online source-verification corrections and behavior-hardening
// additions. Guards wording only; sources logged in regression-suite section 15.

test('W5 verification fixes keep corrected chemistry, math and physics wordings', () => {
  has(paragraph(chemistry, '- “恒容\/恒压充惰气”'), [/只适用于充惰气，不适用于充反应组分/]);
  has(paragraph(chemistry, '- “燃烧热\/中和热”'), [/101 kPa 下 1 mol 纯物质/, /N→N₂\(g\)/, /25 ℃ 是燃烧热数据常附的温度而非定义成分/]);
  has(paragraph(chemistry, '- “同位素\/同素异形体\/同分异构体”'), [/判例说法（未独立证实，以题面声明与当地评分细则为准）/]);
  has(paragraph(biology, '- 【二级结论】同源四倍体'), [/胞质分裂完成前细胞内该基因总拷贝数不变/]);
  has(paragraph(math, '- “分布列”'), [/教材定义域为 p∈\(0,100\)/, /100% 分位数即最大值/, /不套平均规则、直接取最大值/]);
  has(paragraph(physics, '- “单摆”'), [/教材正文口径为“摆角很小”/, /数值门槛是近似约定而非教材正文逐字/]);
});

test('W5 behavior hardening closes assisted-wording and self-audit loopholes', () => {
  const skillDoc = read('SKILL.md');
  const modesDoc = read('references/modes-and-input.md');
  const accept = section(skillDoc, '### 6. 独立审题验收', '## 模式与默认回应');
  has(accept, [/assisted、提示下等限定语下同样不得记“做了一半\/一半完成”/, /疑问句接词不升格转述为完成动作/]);
  has(section(skillDoc, '7. **内部核对，外部给教学依据**', '8. **完整分析按需展开**'), [/不向学生输出关于自身合规的自证\/审计式旁白/, /合规核对只在内部完成/]);
  const sol = section(modesDoc, '## 2. 解题模式（用户明确说“解题”时）', '## 3. 纯文字训练');
  has(sol, [/机制注解须与所写错误关系在代数与量纲上可互推/, /不重复排除理由已给的内容/]);
});

test('W5 leftover-sweep additions keep thin-film and conic-parameter premises', () => {
  has(paragraph(physics, '- “薄膜干涉”'), [
    /分振幅[^。]*从入射光同侧看/, /单色光、折射率 n 及膜内折射角 r 不变[^。]*等厚干涉/,
    /相邻亮（暗）纹膜厚差为 λ\/\(2n cos r\)[^。]*近法线入射时约为 λ\/\(2n\)/,
    /λ 为真空中波长/, /不能套用双缝公式/, /标准平面作对照且已知劈尖薄端时[^。]*向薄端弯曲表示局部间隙加大、被测面凹陷/,
    /单层膜近法线入射时[^；。]*d=λ\/\(4n\)[^；。]*半波往返光程差/,
    /合计两次反射的相位变化[^。]*判断增透还是增反[^。]*不能一律当成两者的最小厚度/,
  ]);
  has(paragraph(physics, '- 光学干涉装置图（双缝类分波前干涉）'), [/缝间距 d/, /光源到双缝的距离不进入/]);
  has(paragraph(math, '- 圆锥曲线中'), [/椭圆标准式的轴向由较大分母确定/, /两分母相等时是圆/, /双曲线标准式[^；。]*焦点所在轴由正二次项确定[^；。]*不比较分母大小/]);
});

test('W5 wave and pedigree stress additions keep phase, cross-medium and sex-linked premises', () => {
  has(paragraph(physics, '- 波形图（位移—位置）与振动图（位移—时间）'), [
    /核对振动图对应哪个质点、波形图对应哪个时刻/, /沿单一方向传播的简谐行波[^。]*上游超前、下游滞后/,
    /先去掉整数个波长[^。]*相距 nλ 同相、\(n\+½\)λ 反相/, /初位移与初速度方向/, /驻波或多波叠加不能照搬/,
  ]);
  has(paragraph(physics, '- “机械波传播”'), [
    /经静止界面时频率（周期）由波源决定、不变/, /各侧从发波到波前的波速恒定[^。]*以发波为计时起点/,
    /对每一侧分别用“波源到波前=vt”/, /不是左右两波前的全宽/,
  ]);
  has(paragraph(physics, '- “单摆”'), [
    /磁场垂直摆动平面时洛伦兹力沿径向、不提供切向分力/, /只在绳始终绷紧且小角度平面运动仍成立时，周期不变/,
  ]);
  has(paragraph(biology, '- “系谱图与遗传病概率”'), [
    /患病男性有正常母亲或女儿可排除伴 X 显性[^。]*此模型下患病父亲的女儿必患病/, /非严格证明[^。]*保留多种可能/,
    /患病男孩占全部子代[^；。]*P\(患病∩男孩\)=P\(男孩\)P\(患病\|男孩\)/,
    /男孩患病只在男孩中计/, /患病孩子是男孩只在患病孩子中计/,
    /只有性别等概率且患病与性别独立[^。]*P\(患病\)×1\/2/, /三问依次为 1\/4、1\/2、1/,
  ]);
});

test('W5 regression section logs verification verdicts, retest matrix and drift samples', () => {
  const idx = regression.indexOf('## 十五、');
  assert.notEqual(idx, -1);
  assert.ok(regression.indexOf('## 十四、') < idx, 'W5 must follow W4');
  const w5 = regression.slice(idx);
  has(w5, [
    /不构成人工签核/, /CONFIRMED/, /NEEDS-FIX/, /UNCERTAIN/,
    /FIXED/, /STILL-PRESENT/, /执行漂移样本/, /pending-human-review/, /simulated-not-real/,
    /换算到同一边比投料比例|换算到同一边/, /薄膜干涉/, /λ\/\(2n\)/,
  ]);
  assert.equal((w5.match(/^\| S\d/gm) || []).length, 6);
});

test('W5c textbook-verification annotations and S5 second-retest log are in place', () => {
  has(paragraph(chemistry, '- “燃烧热\/中和热”'), [/教辅\/旧教材通行归纳/, /大量实验测得，在 25 ℃ 和 101 kPa 下/, /放出 57.3 kJ 的热量/]);
  has(paragraph(chemistry, '- “能发生银镜反应'), [/碱性异构机理为教辅与真题解析通行解释/]);
  has(paragraph(biology, '- 【二级结论】同源四倍体'), [/成为两条独立染色体（教材正文作“成为两条染色体”，必修1 图注亦使用“子染色体”一词）/]);
  const idx = regression.indexOf('### 15.5');
  assert.notEqual(idx, -1);
  const w55 = regression.slice(idx);
  has(w55, [/官方电子教材扫描件/, /ocr\.swift/, /\.tmp-textbook\//, /原件逐字一致（5 条）/, /出处精度加注（3 条/, /收紧条文达成设计目标/]);
});

test('W6 biology textbook-alignment fixes downgrade workbook-level claims', () => {
  has(paragraph(biology, '- “哺乳动物成熟红细胞”'), [/教材原文（人教必修1）以排除句式明确无细胞核/, /2019 新版四册无该原文/]);
  has(paragraph(biology, '- “活细胞”前提'), [/细胞质的流动/, /已删除“健那绿观察线粒体”实验/]);
  has(paragraph(biology, '- 代谢途径图'), [/光合作用部分教材已改用 NADPH/, /不把 \[H\] 外推到光合题/]);
  has(paragraph(biology, '- “静息电位与动作电位”'), [/教材选择性必修1 用 K⁺ 外流、Na⁺ 内流描述/, /“协助扩散”“钠钾泵”“阈电位”属补充术语/]);
  has(paragraph(biology, '- “体液免疫与细胞免疫”'), [/教材原文：抗体“能消灭细胞外液中的病原体”/, /毒素情境按题面处理/]);
  has(paragraph(biology, '- “分级调节与反馈”'), [/相抗衡/, /“拮抗”已不见于新版四册/, /负反馈的正式定义见选择性必修2/]);
  has(paragraph(biology, '- “S 形曲线与 K 值”'), [/教材用语为“S”形增长/, /属经验表述/, /教辅推导限[^。]*逻辑斯谛模型/]);
  has(paragraph(biology, '- “兴奋传导与兴奋传递”'), [/离体纤维局部刺激可向两侧传导（教辅层级）/, /教材原词为“单方向”/]);
  assert.match(biology, /人与环境/);
  const protocol = section(libs, '## 共用检索协议', '## 数学');
  has(protocol, [/教材原文级、教材例题\/习题级、教辅\/拓展层级/, /回归集第十六节/, /默认不得当作教材原文向学生引用/]);
});

test('W6 regression section logs the four-subject textbook verification ledger', () => {
  const idx = regression.indexOf('## 十六、');
  assert.notEqual(idx, -1);
  const w6 = regression.slice(idx);
  has(w6, [
    /官方电子教材扫描件|智慧教育平台/, /整册级/, /拮抗/, /阈电位/, /K\/2/,
    /教辅\/拓展层级台账/, /pending-human-review/, /不等于教材为该教辅级结论背书/, /未核清单|未核与未找到/,
  ]);
  assert.equal((w6.match(/^\| (?:数学|物理|化学|生物) /gm) || []).length, 4);
});

test('W7 PDF text-layer reverification annotations and ledger are in place', () => {
  has(paragraph(physics, '- “有效数字/刻度尺读数”'), [/学生实验附录/, /误差和有效数字/]);
  has(paragraph(physics, '- “摩擦力随支持力变化”'), [/教材写法为静摩擦力最大值 F_max/, /无 μ_s 记号/, /通用学术记号/]);
  has(paragraph(physics, '- “万有引力\/天体运动”'), [/教材区分“地球同步卫星”与“静止卫星”/]);
  has(paragraph(chemistry, '- “Al\/Al₂O₃\/Al(OH)₃ 与 NaOH 反应的产物”'), [/正文主用 NaAlO₂（偏铝酸钠）/, /“四羟基合铝酸”中文名教材全册未出现/, /不断言 NaAlO₂ 已被新教材废止/]);
  has(paragraph(biology, '- “S 形曲线与 K 值”'), [
    /捕捞量在 K\/2 左右[^。]*属经验表述/, /N 是种群现存量，不是捕捞量/,
    /捕捞后的种群维持在 K\/2 附近[^。]*须核对题面模型与捕捞安排/,
  ]);
  const idx = regression.indexOf('### 16.5');
  assert.notEqual(idx, -1);
  const w7 = regression.slice(idx);
  has(w7, [
    /PDF 文字层/, /零 OCR 噪声/, /三册为纯图像扫描/, /sp³ 上标甩行/,
    /捕捞量在 K\/2 左右/, /偏铝酸钠/, /恒成立/, /q=It/, /有效数字悬案了结/, /F_max/,
    /微生物的培养技术及应用/, /干净文字层全册级/,
  ]);
});

// v2.5.9 evaluation follow-ups: three generalization rules (motion nature
// before narration, magnitude compatibility re-check, emphasis serving the
// asked judgment). Text/structure guards only; science review remains
// pending-human-review and these PASSes are not teaching verdicts.

test('motion nature is classified by initial velocity versus net force before segment narration', () => {
  const rule = paragraph(physics, '- 平抛/类平抛');
  has(rule, [
    /核对初速度方向及恒定合力/, /合速度须按分量合成/,
    /分段描述运动前先核该段初速度与合力的方向/,
    /垂直时为类平抛式曲线运动且速率增大（恒力做正功）/,
    /共线时同向加速、反向才减速/,
    /不得凭“返回\/折返\/回到”字样断减速或一维往返/,
    /变力或曲线运动须按实际分量判断/,
  ]);
  assert.doesNotMatch(rule, /(?:返回|折返|回到)[^。；]*(?:即|一定|必然)减速/);
  const quick = paragraph(checklist, '- 运动性质：');
  has(quick, [
    /分段描述前先核该段初速度与合力方向/,
    /垂直→类平抛式曲线且速率增大（恒力做正功）/,
    /共线同向加速、反向才减速/,
    /不凭“返回\/折返\/回到”字样断减速或一维往返/,
    /变力\/曲线按实际分量/,
  ]);
  assert.doesNotMatch(quick, /(?:返回|折返|回到)[^。；]*(?:即|一定|必然)减速/);
});

test('magnitude incompatibility is flagged for verification instead of silently picking or editing data', () => {
  const rule = paragraph(playbooks, '6. 结果回检');
  has(rule, [
    /量纲、数量级、范围、端点、正负、是否满足题设状态/,
    /按题面数据估算与选项或常识数量级明显不相容/,
    /标“题面数据或转录待核实”/,
    /不静默择一、不擅改题面数值/,
  ]);
  assert.doesNotMatch(rule, /(?:按|凭)常识(?:直接)?(?:修正|改写|替换)题面数/);
  const quick = paragraph(checklist, '- 是否检查量纲、数量级');
  const audit = section(checklist, '17. 计算题是否列了已知量', '18. 缺失公式');
  for (const text of [quick, audit]) {
    has(text, [/数量级明显不相容时标“题面数据或转录待核实”/, /不静默择一、不擅改数/]);
    assert.doesNotMatch(text, /(?:按|凭)常识(?:直接)?(?:修正|改写|替换)题面数/);
  }
});

test('emphasis labels serve the asked judgment and never veto an option by general reminder', () => {
  const skillDoc = read('SKILL.md');
  const rule7 = section(skillDoc, '7. **内部核对，外部给教学依据**', '8. **完整分析按需展开**');
  has(rule7, [
    /立“关键条件\/最大陷阱”等强调前，先核对该强调是否与任一选项的合法判断冲突/,
    /一般性提醒不得升格为否定某选项的决定性依据/,
    /选择题提示按逐项可区分的验证方向给出/,
  ]);
  assert.doesNotMatch(rule7, /一般性提醒可(?:作为|直接)否定[^。；]*依据/);
  const key = paragraph(checklist, '- 关键条件：');
  has(key, [
    /原词或位置具体改变了哪一个判断/,
    /立“关键\/最大陷阱”前核对该强调是否与任一选项的合法判断冲突/,
    /一般性提醒不得升格为否定某选项的决定性依据/,
  ]);
  assert.doesNotMatch(key, /一般性提醒可(?:作为|直接)否定[^。；]*依据/);
});

// v2.5.9 supplement-test follow-ups (eco-03 over-scaffolding, lab-03
// proposition synonym leak). Text guards only; not teaching verdicts.

test('mark-recapture premise violations leave the correction decision to the student', () => {
  const rule = paragraph(biology, '- “标记重捕法与样方法”');
  has(rule, [
    /M 为首次标记并放回数/,
    /若题面明示标记个体死亡、标记脱落等破坏前提的情形/,
    /先核估算式适用性与 M 的含义/,
    /把是否修正、如何修正的判断留给学生/,
    /不直接给出修正后的代入/,
    /不把 M 悄悄改定义为“存活标记数”/,
  ]);
  const skillDoc = read('SKILL.md');
  const rule6 = section(skillDoc, '6. **答案不靠换词隐藏**', '7. **内部核对，外部给教学依据**');
  has(rule6, [
    /留给学生的最后一步必须含真实推理或核对/,
    /构成题目唯一审题判断的修正或取舍/,
    /同样属于学生的最后一步，不代做/,
  ]);
});

test('option restating a textbook proposition gets judgment dimensions, not the proposition itself', () => {
  const isolation = read('references/answer-isolation.md');
  const bullet = paragraph(isolation, '- **选项本身是教材命题/定律时**');
  has(bullet, [
    /核对提示只给判断维度/,
    /不复述该命题的原式或原句作为依据/,
    /核对退化为逐字匹配，属同义泄题/,
    /不写出该等式本身/,
  ]);
  const choice = paragraph(playbooks, '2. 讲解模式逐项写');
  has(choice, [
    /选项本身是教材命题\/定律时，验证方向只给判断维度/,
    /不复述命题原式\/原句/,
    /answer-isolation\.md/,
  ]);
});

// v2.5.10 flash-app v17 failure-summary follow-ups (B2/C2/C3). These
// assertions guard rules and counterexamples, not the missing original runs.

test('derived-conclusion review compares each result and repairs both explanation and verdict', () => {
  const rules = [paragraph(checklist, '17. 计算题是否列了已知量'), paragraph(playbooks, '6. 结果回检：')];
  for (const text of rules) {
    has(text, [
      /预期结论、比例、数值或公式结果/, /题面数据及学生答案逐项比对/,
      /不一致.*“不符”/, /不同比例不得.*“化简”或“约等于”/,
      /推导与【判断】冲突/, /同步(?:修|更新)/, /不保留/,
    ]);
  }
  assert.doesNotMatch(rules.join('\n'), /以推导为准/);
  const quick = paragraph(checklist, '- 是否检查量纲、数量级');
  has(quick, [
    /结论相容性/, /题面数据及学生答案逐项比较/, /“不符”/,
    /不同比例说成可相互“化简”或“约等于”/, /回查模型前提、计算与转录后同步修正/,
    /不是保留矛盾或机械偏袒任一边/,
  ]);
});

test('grading groups explicit annotations and checks a one-to-one answer coverage map', () => {
  const grouping = paragraph(checklist, '- 判题先按原标注分组：');
  has(grouping, [
    /一定存在/, /不能确定/, /一定不存在/, /正确/, /错误/, /所属小问、空位/,
    /空外但带明确标注和理由/, /不得重新归到别的空后误判/,
    /同一内容也不得兼任两个独立作答点/, /归属确有歧义时/,
    /不改变原标注、不替学生补答/, /最有利/, /解析首段说明理解口径/,
  ]);
  const coverage = paragraph(checklist, '- 作答覆盖逐项核对：');
  has(coverage, [
    /题面要求的小问.*学生实际覆盖位置/, /不能只比较作答点总数/,
    /重复回答同一问/, /都不能冲抵另一问的漏项/, /漏答第 N 问.*第 N 个作答点/,
    /单一整题【判断】.*只能判“错误”/, /可注明“不完整”/,
    /不得以“部分正确”代替/, /分项正确仅在解析中说明/,
    /带图判题/, /answer_slots.*不能代替学生答案覆盖检查/,
  ]);
  has(paragraph(read('SKILL.md'), '显式判题或评价学生答案时'), [
    /单一整题【判断】.*有漏项只能判“错误”/,
    /可注明“不完整”/, /不得以“部分正确”代替/, /不能改变整题判断/,
  ]);
  has(paragraph(checklist, '29. 判题前是否按学生原标注归组'), [
    /补充说明.*未被改填到别的空/, /具体编号/, /明确为“错误”而非“部分正确”/, /带图答案/,
  ]);
});
