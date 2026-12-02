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
  has(rule, [/实系数/, /真正二次/, /a>0 且 Δ=b²−4ac≤0/, /a=0.*b=0 且 c≥0/, /a<0 不可能全域非负/, /分母.*不得为零/]);
  assert.doesNotMatch(rule, /二次式对应判别式 ≤ 0（不是 < 0）/);
  assert.doesNotMatch(rule, /全域非负只(?:需|看).*Δ≤0/);
});

test('finite-range recommendation checks minimum and does not always reject an equivalent global method', () => {
  const domain = paragraph(math, '- “定义域为 R 的偶次根式”');
  const minimum = paragraph(math, '- 【二级结论】二次函数在闭区间');
  has(domain, [/有限区间非负/, /非空闭区间查最小值/, /开\/半开区间/, /不能无条件照搬全域判据/]);
  has(minimum, [/顶点是否在区间及端点值/, /系数为零/, /全域非负与该区间非负可等价/, /不能一律.*严格更强/]);
});

test('math structural and tangency candidates retain range, zero-divisor and nondegenerate premises', () => {
  has(paragraph(math, '- “恒成立/有解”'), [/全称\/存在/, /除数符号及为零/, /相应二次模型/]);
  has(paragraph(math, '- “相切”'), [/非退化几何对象/, /确为一元二次/, /重根对应切点/, /才可用 Δ=0/, /任意相切/, /单个交点数/]);
  has(paragraph(math, '- 【二级结论】复合函数单调性'), [/对应区间/, /内函数值域/, /不能跨/]);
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
  has(rule, [/起始物料、加入方向、累计用量和当前反应/, /确有反应关系或路径变化时才分阶段/, /图像是否分段.*所画量/, /关系不变.*不必分段/, /不能把后续产物提前使用/]);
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
  has(paragraph(biology, '- 【二级结论】从一份双链 DNA'), [/一份双链 DNA/, /n≥1/, /n=0 为 1/, /多份起始 DNA/]);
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
    /关系或路径有变才分阶段/, /所画量无改变时不必分段/,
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
    /非空闭区间查最小值/, /开\/半开区间须查端点能否取到/,
    /哪些值只能接近及零点是否在区间内/, /只能接近零而取不到零仍可恒正/,
    /分母根式.*查实际零点/, /确界仅供教师按需核对/,
    /不能把下确界为零当区间内一定有零/, /不能把恒正改成下确界必须大于零/,
  ]);
  assert.doesNotMatch(rule, /有限区间非负，查区间内最小值/);
  const range = paragraph(checklist, '- 区间：');
  has(range, [/开\/半开/, /端点能否取到/, /只能接近零不等于会取到零/]);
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
  has(paragraph(physics, '- “弹簧原长处'), [/原长处弹力为零/, /水平弹簧振子原长处即平衡位置/, /竖直\/斜面情形不是/, /mg\/k/, /初始加速度等于该恒力分量产生的加速度/, /振幅等于静平衡形变量/, /先按实际方位与受力核对/]);
  has(paragraph(physics, '- “轨迹为直线\/曲线”'), [/合力与速度共线或合力为零/, /指向轨迹凹侧/, /反推未知力的方向约束/, /瞬时速度方向与合力方向一般不共线/]);
  has(paragraph(physics, '- “绕轴转动”'), [/先确认转轴位置/, /不一定过几何中心/, /角速度相同/, /不一定等于几何半径/]);
});

test('W1 chemistry conversion and precipitation-titration rules keep equilibrium and axis premises', () => {
  has(paragraph(chemistry, '- “转化率”'), [/平衡转化率与实际（未达平衡）转化率/, /只有题面声明处于平衡或可近似为平衡/, /非平衡数据点不直接代入 K/]);
  has(paragraph(chemistry, '- 滴定曲线'), [/pM-pR 型/, /负对数含义/, /按化学计量比核对直线斜率/, /Ksp 越大曲线越靠近原点/, /指示剂浓度上限/, /不是任意取值/]);
});

test('W1 biology additions keep tetraploid, replication-count and photorespiration premises', () => {
  has(paragraph(biology, '- 【二级结论】同源四倍体'), [/两两联会/, /AA:Aa:aa=1:4:1/, /整条染色体为分离单元/, /配子存活无偏/, /多价体联合或互换须另算/, /次级精（卵）母细胞/, /减Ⅱ后期着丝粒分裂/, /计数前先认减Ⅱ内的细分时刻/]);
  has(paragraph(biology, '- 【二级结论】从一份双链 DNA'), [/第 n 次复制需要某碱基数.*2\^\(n−1\) 份/, /n 次复制共需.*2\^n−1 份/, /两者不可混/, /碱基.*碱基对.*口径/, /注明题面表述瑕疵/]);
  has(paragraph(biology, '- “光照下吸收 CO₂\/黑暗中释放 CO₂”'), [/把光呼吸与细胞呼吸、外界环境分别列入清单/, /不漏答也不重复扣除/]);
  has(paragraph(checklist, '- 世代与比例：'), [/多倍体先核对联会模型/, /第 n 次新增.*n 次累计/, /碱基\/碱基对/]);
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
  has(paragraph(math, '- “解三角形”'), [/SAS\/ASA\/AAS\/SSA/, /除数非零/, /\(0,π\)/, /SSA 可能两解/, /三个角均为锐角/]);
  has(paragraph(math, '- “直线与圆锥曲线相交”'), [/先分斜率存在与不存在讨论/, /不保证交点在指定分支\/弧段\/区间上/, /可行性与唯一性是隐含前提/]);
  has(paragraph(math, '- 圆锥曲线中'), [/二次项系数非零/, /弦端点在曲线上且互异/]);
  has(paragraph(math, '- “古典概型”'), [/等可能/, /放回与不放回/]);
  has(paragraph(math, '- “条件概率与积事件”'), [/样本空间缩减/, /未声明独立/]);
  has(paragraph(math, '- “分布列”'), [/总和为 1/, /第 p 百分位数/, /i=n×p%/]);
  has(paragraph(math, '- 【二级结论】等比数列前 n 项和'), [/仅在 q≠1 时使用/, /q=1 时 Sₙ=na₁/, /先讨论 q=1/, /起始指标/]);
});

test('W2 physics adds capacitor circuits, gravitation, quantum counts and charge-transfer premises', () => {
  has(paragraph(physics, '- 含容电路（直流）'), [/稳定后电容器所在支路无电流/, /始终接电源 → 电压 U 不变/, /充电后断开 → 电荷量 Q 不变/, /两类情形不可混用/]);
  has(paragraph(physics, '- “万有引力\/天体运动”'), [/球对称分布且 r 为球心距/, /同步卫星.*赤道平面/, /近地圆轨道（r≈R）/, /仅适用于圆轨道/, /近地点速度大于、远地点速度小于/]);
  has(paragraph(physics, '- “一群\/一个处于 n 能级的氢原子”'), [/C\(n,2\)=n\(n−1\)\/2/, /最多辐射 n−1 个光子/, /先区分“一个”与“一群”/]);
  has(paragraph(physics, '- “能级跃迁与光电效应”'), [/hν=\|E_m−E_n\|/, /恰好匹配能级差/, /hν≥W₀/, /与光强无关/]);
  has(paragraph(physics, '- “半衰期”'), [/统计规律/, /单个或少量原子核不可预测/]);
  has(paragraph(physics, '- 【二级结论】电磁感应中通过回路的电荷量'), [/q=NΔΦ\/R_total/, /单一回路且总电阻恒定/, /由磁场变化、面积变化或导体位移引起均可/, /并联支路.*分流/, /不能用于求瞬时电流或功率/]);
  has(paragraph(physics, '- 【二级结论】仅由 r³\/T²=k'), [/只能求中心天体质量/, /求密度还须天体半径 R/, /盘点独立已知量个数/]);
  assert.match(physics, /选择性必修第一册：动量守恒定律、机械振动、机械波、光/);
  assert.match(physics, /第三册：分子动理论、气体、固体和液体、热力学定律、原子结构和波粒二象性、原子核/);
  assert.match(physics, /必修第三册：静电场及其应用、静电场中的能量、电路及其应用、电能 能量守恒定律、电磁感应与电磁波初步/);
});

test('W2 chemistry adds inert-gas, distribution-fraction, experiment-operation and thermochemistry premises', () => {
  has(paragraph(chemistry, '- “恒容\/恒压充惰气”'), [/恒容充惰气.*平衡不移动/, /恒压充惰气.*等效于减压/, /都不自动等于平衡移动/, /K 只随温度变/]);
  has(paragraph(chemistry, '- 分布系数（δ-pH）图像'), [/交点处二者浓度相等/, /pKa/, /判断主导过程/, /同一温度/]);
  has(paragraph(chemistry, '- “洗涤沉淀\/检验洗净”'), [/加蒸馏水至没过沉淀/, /取最后一次洗涤液/, /只写“用水冲洗”不完整/]);
  has(paragraph(chemistry, '- “蒸发结晶\/冷却结晶”'), [/溶解度随温度的敏感性/, /蒸发浓缩→冷却结晶→过滤/, /低温\/减压蒸发/]);
  has(paragraph(chemistry, '- “短周期元素”'), [/第 1~3 周期（H 至 Ar）/, /至少两条独立证据交叉验证/, /ⅡA>ⅢA、ⅤA>ⅥA/]);
  has(paragraph(chemistry, '- “同位素\/同素异形体\/同分异构体”'), [/含\/不含哪些环系/, /未声明时按惯例只计构造异构/]);
  has(paragraph(chemistry, '- “能发生银镜反应'), [/碱性反应条件下存在可被氧化的醛基/, /能异构化产生醛基的结构/, /果糖为多羟基酮/, /不属于醛类/, /不能断言原分子必含醛基/, /酸脱羟基醇脱氢/]);
  has(paragraph(chemistry, '- “燃烧热\/中和热”'), [/完全燃烧生成指定产物/, /教材定义条件只含压强/, /生成 1 mol H₂O\(l\)/, /乘系数 ΔH 同倍缩放、反转 ΔH 变号/, /气态分子的近似模型/]);
});

test('W2 biology adds neural, immune, hormone, population and recovery premises', () => {
  has(paragraph(biology, '- “质壁分离”'), [/K⁺、NO₃⁻ 经主动运输/, /甘油、尿素等小分子经自由扩散/, /蔗糖等不透膜溶质只分离不自动复原/, /失水死亡时也不能复原/]);
  has(paragraph(biology, '- 代谢途径图'), [/O₂ 只在第三阶段参与/, /线粒体内膜/, /不等于“O₂ 参与每个阶段”/]);
  has(paragraph(biology, '- “静息电位与动作电位”'), [/K⁺ 经通道外流（协助扩散）/, /Na⁺ 经通道内流/, /阈电位是触发大量开放的临界膜电位/, /钠钾泵.*主动运输/, /静息电位绝对值增大/]);
  has(paragraph(biology, '- “兴奋传导与兴奋传递”'), [/离体纤维上可双向/, /突触前膜到后膜/, /偏转两次且方向相反/, /跨膜电位/]);
  has(paragraph(biology, '- “体液免疫与细胞免疫”'), [/对象不互换/, /记忆细胞本身不分泌抗体/, /溶菌酶可由唾液腺、泪腺等非免疫细胞分泌/]);
  has(paragraph(biology, '- “分级调节与反馈”'), [/上游激素因负反馈减弱而增多/, /默认负反馈/, /按对同一生理效应的作用方向判断/, /手术创伤/]);
  has(paragraph(biology, '- “S 形曲线与 K 值”'), [/资源空间有限/, /N=K\/2 处最大/, /J 形增长无此性质/]);
  has(paragraph(biology, '- “标记重捕法与样方法”'), [/N=M×n\/m/, /估算值偏高/, /随机取样/, /预测数量变化趋势/]);
  assert.ok(!/⑥|⑦|⑧|⑨/.test(biology), 'biology must keep the shared five-category framework');
});

test('W2 checklist lines mirror library additions without duplicating full rules', () => {
  has(paragraph(checklist, '- 解三角形与圆锥曲线：'), [/SSA 可能两解/, /斜率是否存在/, /指定分支\/弧段/]);
  has(paragraph(checklist, '- 概率统计：'), [/等可能前提/, /条件概率/, /放回\/不放回/]);
  has(paragraph(checklist, '- 电磁与天体：'), [/接电源 U 不变\/断开后 Q 不变/, /q=NΔΦ\/R/, /最少个数/, /一群\/一个/]);
  has(paragraph(checklist, '- 平衡与热化学：'), [/恒容充惰气平衡不移/, /等效减压/, /状态一致/]);
  has(paragraph(checklist, '- 调节与生态：'), [/上下游反向变化/, /浆细胞/, /K\/2/, /重捕数/, /自动复原/]);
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
  has(paragraph(math, '- “分布列”'), [/仅适用于逐个列出的原始数据/, /累计频率加组内线性插值/, /两种口径不通用/]);
  has(paragraph(math, '- “条件概率与积事件”'), [/不能默认 P\(AB\)=P\(A\)P\(B\) 独立相乘/, /通用乘法公式 P\(AB\)=P\(A\)·P\(B\|A\)/]);
});

test('W4 physics corrections keep circle-orbit, branch-current and horizontal-spring premises', () => {
  has(paragraph(physics, '- 【二级结论】电磁感应中通过回路的电荷量'), [/单一回路且总电阻恒定/, /由磁场变化、面积变化或导体位移引起均可/, /并联支路的电荷量.*分流/]);
  has(paragraph(physics, '- “万有引力\/天体运动”'), [/仅适用于圆轨道/, /近地点速度大于、远地点速度小于/]);
  has(paragraph(physics, '- “弹簧原长处'), [/水平弹簧振子原长处即平衡位置/, /竖直\/斜面情形不是/, /静平衡形变量由该恒力分量与 k 确定/, /不一概当非平衡/]);
});

test('W4 wave and optics entries keep axis, direction, multi-solution and normal-angle premises', () => {
  has(paragraph(physics, '- “单摆”'), [/小角度摆动/, /等效摆长/, /完全失重.*公式失效/, /T=2π√\(m\/k\) 与 g 无关/]);
  has(paragraph(physics, '- 波形图（位移—位置）与振动图（位移—时间）'), [/先认横轴/, /读波长/, /读周期/, /都不是质点轨迹/, /不能套用“斜率=速度”/]);
  has(paragraph(physics, '- 光学干涉装置图'), [/缝间距 d/, /光源到双缝的距离不进入/]);
  has(paragraph(physics, '- “沿 x 轴传播”'), [/两种可能/, /天然多解/, /“可能值”断言为“确定值”/]);
  has(paragraph(physics, '- “机械波传播”'), [/不随波迁移/, /1\/4 周期内的路程不等于振幅 A/]);
  has(paragraph(physics, '- “受迫振动\/共振”'), [/等于驱动力频率/, /驱动力频率等于固有频率/, /不是“驱动力频率越大振幅越大”/]);
  has(paragraph(physics, '- “折射与全反射”'), [/光线与法线的夹角/, /先互余转换/, /光密介质射向光疏介质/, /sinC=1\/n/, /不可能全反射/]);
  has(paragraph(physics, '- “光跨介质\/色散”'), [/频率由光源决定、跨介质不变/, /v=c\/n/]);
});

test('W4 biology meiosis-stage, ion-direction, deflection-exception and pedigree entries keep premises', () => {
  has(paragraph(biology, '- 【二级结论】同源四倍体'), [/含减Ⅱ后期/, /减Ⅱ后期着丝粒分裂/, /各按 1 份计/, /整条染色体为分离单元/]);
  has(paragraph(biology, '- “静息电位与动作电位”'), [/升高时绝对值减小/, /动作电位峰值主要由膜内外 Na⁺ 浓度差决定/, /峰值减小而静息电位基本不变/]);
  has(paragraph(biology, '- “兴奋传导与兴奋传递”'), [/刺激点与两电极不等距/, /等距时兴奋同时到达、不偏转/, /突触、切断处或传导阻滞/, /只偏转一次/]);
  has(paragraph(biology, '- “S 形曲线与 K 值”'), [/远低于 K\/2.*尽早防治/, /降低环境容纳量/]);
  has(paragraph(biology, '- “标记重捕法与样方法”'), [/易被人为重捕→偏低、易被天敌捕食→偏高/, /不改变估算/]);
  has(paragraph(biology, '- “分级调节与反馈”'), [/靶腺已切除时下游激素无法回升/]);
  has(paragraph(biology, '- “系谱图与遗传病概率”'), [/不携带致病基因/, /双亲无病生出患病孩子→隐性/, /2pq\/\(p²\+2pq\)/, /分母不同/]);
});

test('W4 chemistry identity, hydrolysis-atmosphere and textbook-definition fixes stay qualified', () => {
  has(paragraph(chemistry, '- “恒容\/恒压充惰气”'), [/所充气体先核对身份/, /恒容下充入某反应物/, /等效平衡/, /不能按“等效减压、逆向移动”处理/]);
  has(paragraph(chemistry, '- 分布系数（δ-pH）图像'), [/非相邻型体交点对应两级 pKa 的均值/, /横轴可能是 pOH/]);
  has(paragraph(chemistry, '- “蒸发结晶\/冷却结晶”'), [/HCl 气氛中蒸发浓缩/, /HCl 气流中加热脱水/, /趁热过滤/]);
  has(paragraph(chemistry, '- “短周期元素”'), [/空间运动状态数.*占据轨道数/, /运动状态数.*电子数/]);
  has(paragraph(chemistry, '- “同位素\/同素异形体\/同分异构体”'), [/双答案均给分的判例/, /不把该惯例断言成铁律/]);
  has(paragraph(chemistry, '- “燃烧热\/中和热”'), [/酸与碱发生中和反应生成 1 mol H₂O\(l\) 的反应热/, /“必须是强酸强碱”不能写进定义/, /混入沉淀热/]);
  has(paragraph(chemistry, '- “转化率”'), [/峰值不一定是平衡点/]);
});

test('W4 checklist quick-reference lines mirror the new premises', () => {
  assert.match(checklist, /波形图认横轴是位置、振动图只对应一个质点/);
  assert.match(checklist, /先列题面附带前提再判遗传方式/);
  assert.match(checklist, /百分位数先认原始数据还是分组数据/);
  assert.match(checklist, /中和热定义不限强酸强碱/);
});

test('constant-pressure reactive feeds require a stoichiometric feed check, not automatic equivalence', () => {
  const rule = paragraph(chemistry, '- “恒容/恒压充惰气”');
  const quick = paragraph(checklist, '- 平衡与热化学：');
  for (const text of [rule, quick]) {
    has(text, [/恒容充惰气[^；。]*平衡不移/, /恒压充惰气[^；。]*等效(?:于)?减压/, /恒温恒压/, /无惰性组分/, /换算到同一边/, /比例相同[^。；]*才是等效平衡/, /比例不同[^。；]*反应商与 K[^。；]*重算/]);
    assert.doesNotMatch(text, /恒压充反应物属等效平衡/);
  }
  has(rule, [/投料本为计量比时充入纯产物/, /只补 N₂ 会改变/, /不能仅由比例不同断定一定发生净反应/]);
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
  has(paragraph(physics, '- “薄膜干涉”'), [/分振幅/, /入射光同侧观察/, /等厚干涉/, /λ\/\(2n\)/, /不能套用双缝公式/, /向劈尖（薄端）弯曲处被测面凹陷/, /d=λ\/\(4n\)/]);
  has(paragraph(physics, '- 光学干涉装置图（双缝类分波前干涉）'), [/缝间距 d/, /光源到双缝的距离不进入/]);
  has(paragraph(math, '- 圆锥曲线中'), [/椭圆两分母同正且不等、相等退化为圆/, /双曲线两分母异号/]);
});

test('W5 wave and pedigree stress additions keep phase, cross-medium and sex-linked premises', () => {
  has(paragraph(physics, '- 波形图（位移—位置）与振动图（位移—时间）'), [/上游超前、下游滞后/, /先去掉整数个波长/, /初位移与初速度方向/]);
  has(paragraph(physics, '- “机械波传播”'), [/频率（周期）由波源决定、不变/, /波源到波前=vt/, /不是左右两波前的全宽/]);
  has(paragraph(physics, '- “单摆”'), [/磁场垂直摆动平面时洛伦兹力恒沿摆线方向/, /周期不变/]);
  has(paragraph(biology, '- “系谱图与遗传病概率”'), [/患病父亲的女儿必患病/, /非严格证明/, /三种问法分母不同/, /病名在前/]);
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
  has(paragraph(biology, '- “静息电位与动作电位”'), [/“协助扩散”“钠钾泵”“阈电位”均不见于教材选择性必修1/]);
  has(paragraph(biology, '- “体液免疫与细胞免疫”'), [/细胞外液中的病原体/, /“毒素”不见于选必1 正文、仅见于职业栏目与习题/]);
  has(paragraph(biology, '- “分级调节与反馈”'), [/相抗衡/, /“拮抗”已不见于新版四册/, /负反馈的正式定义见选择性必修2/]);
  has(paragraph(biology, '- “S 形曲线与 K 值”'), [/教材用语为“S”形增长/, /属经验结论/, /属教辅推导/]);
  has(paragraph(biology, '- “兴奋传导与兴奋传递”'), [/“离体纤维上可双向”教材无原文/, /教材原词为“单方向”/]);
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
  has(paragraph(biology, '- “S 形曲线与 K 值”'), [/捕捞量在 K\/2 左右/, /捕捞量 vs 捕捞后剩余量/]);
  const idx = regression.indexOf('### 16.5');
  assert.notEqual(idx, -1);
  const w7 = regression.slice(idx);
  has(w7, [
    /PDF 文字层/, /零 OCR 噪声/, /三册为纯图像扫描/, /sp³ 上标甩行/,
    /捕捞量在 K\/2 左右/, /偏铝酸钠/, /恒成立/, /q=It/, /有效数字悬案了结/, /F_max/,
    /微生物的培养技术及应用/, /干净文字层全册级/,
  ]);
});
