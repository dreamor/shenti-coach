import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { repoRoot } from './helpers.mjs';

// Text-structure regression only: these checks do not establish scientific
// correctness, actual teaching behavior, or learning effects.
// All inputs ship in the skill package; no checkout-only .github dependency.
const sources = ['SKILL.md', 'references/reading-checklist.md', 'references/modes-and-input.md'];
const docs = new Map(sources.map((file) => [file, readFileSync(path.join(repoRoot, file), 'utf8')]));

test('experiment conclusion prompts separate evidence from the answer across modes', () => {
  const skill = docs.get('SKILL.md');
  const isolation = readFileSync(path.join(repoRoot, 'references/answer-isolation.md'), 'utf8');
  assert.match(skill, /题面直接给出的观察.*需要读图比较的结果.*由结果推出的结论/);
  assert.match(skill, /未获完整解答授权.*哪组对照.*哪个指标.*核什么前提/);
  assert.match(skill, /不替学生读出待答的变化方向.*不把组间差异和处理因素合并/);
  assert.match(skill, /后续小问、提示或收尾.*前一空的待答推论/);
  assert.match(skill, /预期控制不等于已验证控制/);
  assert.match(isolation, /对照自然组和屏蔽组的相对传粉率.*不写两组谁高、哪类访花者有贡献/);
  assert.match(isolation, /用它定位证据，但不代做题目要求的比较或推论/);
});

test('condition checks and follow-ups stay grounded in the current visible question', () => {
  const skill = docs.get('SKILL.md');
  const checklist = docs.get('references/reading-checklist.md');
  const modes = docs.get('references/modes-and-input.md');
  assert.match(skill, /当前可见题面.*所属对象和小问.*范围、符号、单位或比较基准/);
  assert.match(skill, /不借已知题源补出学生还没发的题或图/);
  assert.match(checklist, /原词或图表位置 → 对象与小问 → 范围、符号、单位或比较基准 → 影响哪一步/);
  assert.match(checklist, /不从像素读未标数值.*不把解析措辞倒填为已知/);
  assert.match(modes, /看不到该小问.*看得到该小问但缺图.*只请求影响当前一步/);
  assert.match(modes, /补充或纠正后.*保留已确认且不受影响的条件.*不要求重发整题/);
  assert.match(modes, /补图、改读数或追问某一步时保留当前模式/);
});

test('short explanation review covers independent criteria, graph grounding and whole-hint answer isolation', () => {
  const skill = docs.get('SKILL.md');
  assert.match(skill, /整题讲解先找齐独立判据，只问一项就只处理该项/);
  assert.match(skill, /只问怎么辨别.*辨别动作就停.*不顺带讲用途/);
  assert.match(skill, /分开坐标轴的量和单位、刻度或曲线读数、由图推出的关系/);
  assert.match(skill, /写清比较的两个对象和基准.*不.*预设同向/);
  assert.match(skill, /轴标或对象看不清时，标出具体待核处，不猜/);
  assert.match(skill, /用整段提示试判一次.*只剩匹配一个选项、术语或结论.*保留要找的证据/);
});

function eachDoc(patterns) {
  for (const [file, text] of docs) {
    for (const pattern of patterns) assert.ok(pattern.test(text), `${file}: missing ${pattern}`);
  }
}

test('novices practice one fixed reading action at a time', () => {
  eachDoc([
    /找所求 → 找限制 → 把原文翻成约束 → 说明作用 → 查遗漏/,
    /每次只练一个小动作|每次回复只练当前一个小动作/,
    /完全不会/,
    /可做起点/,
    /局部二选一/,
    /assisted（辅助学习）/,
  ]);
});

test('short explanations remain direct and capable students can skip scaffolds', () => {
  eachDoc([
    /拆一下/,
    /直接短讲解|直接给短分析|直接给目标/,
    /不会.*想学.*训练/,
    /已有能力|已展示能力|已展示的能力/,
    /不强示范|跳过示范/,
    /不强填表|不强示范、不强填表|跳过示范或填表|不强行改为训练/,
  ]);
});

test('default intake coaches one action, does not auto-grade a bare result or force a final answer', () => {
  const skill = docs.get('SKILL.md');
  // Founding intent: teach reading via the stem; correctness is not the goal.
  assert.match(skill, /默认不代做、不要求交答案、不自动判题/);
  assert.match(skill, /默认进入教练模式/);
  assert.match(skill, /把一个有意义的判断交还学生/);
  assert.match(skill, /这不是批改请求/);
  assert.match(skill, /不自动判对错/);
  assert.match(skill, /能说出有依据的下一步就可以收尾/);
  assert.match(skill, /不要求算完、补齐所有空或提交最终答案/);
});

test('scaffolds teach one action and fade before independent assessment', () => {
  eachDoc([
    /示范 → 共做 → 接棒 → 独立/,
    /完整(?:演示|示范)一个(?:审题)?动作/,
    /不(?:列完|替学生列完)本题全部约束|不列完本题约束/,
    /不(?:代算|求|代入本题算|替学生代入本题完成).*最终|不代算最终答案/,
    /不泄(?:露)?(?:待填术语|术语)|不泄待填术语/,
    /(?:未被教练点名|尚未点名|未点名)的条件/,
    /复述.*(?:不能判掌握|不判掌握|不记独立掌握)/,
    /不同新题|不同题/,
  ]);
});

test('independent reading requires sources, all necessary conditions and prerequisites', () => {
  eachDoc([
    /目标准确|识别准确/,
    /主动找(?:到全部|全)必用条件/,
    /原文.*(?:图表|结构).*来源/,
    /(?:工具|公式、定理或模型).*适用前提|工具前提/,
    /不确定项/,
    /无提示/,
    /(?:算错可记|算错仍可记).*审题通过|审题完整但算错可记本次审题通过/,
    /不是学习效果指标|不.*当学习效果指标/,
  ]);
});

test('reading omissions, knowledge gaps, tool misuse and calculation errors stay distinct', () => {
  eachDoc([/漏读/, /不懂知识/, /工具错/, /计算错/, /不误诊为不会审题|不能误诊为不会审题/]);
});

test('r2 safeguards retain assumptions, equivalence checks and honest transfer repair', () => {
  eachDoc([
    /事实.*推论.*假设/,
    /同温度.*(?:不能|不是|不必然).*呼吸/,
    /(?:检验|核实).*等价|等价.*(?:须检验|先核实)/,
    /不造 H|不假造 H/,
    /所有必用条件/,
    /迁移失败.*先用一句低负担状态说明结束本次检验/,
    /回补.*(?:换|新题).*复测/,
    /帮助过的题.*不能.*(?:独立成功|无提示成功)|使用过任何支架.*不能回填独立通过/,
  ]);
});

test('four subject scaffolds are general examples rather than original-question solutions', () => {
  const checklist = docs.get('references/reading-checklist.md');
  assert.match(checklist, /四科简短支架例（一般小例，不是学生本题答案）/);
  assert.match(checklist, /数学——根号分子\/分母位置变/);
  assert.match(checklist, /物理——静\/滑状态/);
  assert.match(checklist, /合力 0 不等于每个力 0/);
  assert.match(checklist, /化学——加料顺序/);
  assert.match(checklist, /生物——净\/总量与假设/);
  assert.match(checklist, /不一开始提供全部原题约束/);
});

test('teacher retrieval chain is not a novice five-column assignment', () => {
  eachDoc([
    /题面信号 → 要检查什么 → 适用前提 → 可推\/不能推 → 对所求的用途/,
    /信号只触发候选检查/,
    /不是新手首轮五栏作业/,
    /对象、状态、范围、参数及退化情况、当前阶段和所求量/,
    /必要、充分、等价与模型近似/,
    /回到题面指出前提来源/,
  ]);
});

test('direct explanation and student premise identification are explicitly mode-specific', () => {
  eachDoc([
    /讲解模式由教练直接交代前提来源与用途，不强请学生指认或等待/,
    /训练\/明确练习时.*学生回到题面指出前提来源/,
  ]);
  // Text wording only: this does not assert a model actually followed the mode.
});

test('user pace and frustration bound the practice loop', () => {
  eachDoc([
    /用户选择的讲解、示范或练习节奏优先/,
    /示范.*不等于授权完整解答|示范请求本身不授权完整解答/,
    /连续卡住或(?:出现)?挫败.*缩小任务/,
    /暂停或停止选项/,
    /不无限(?:测评|追问)/,
    /用户要求停就停/,
  ]);
});

test('five reading actions receive separate evidence without inferring unseen mastery', () => {
  eachDoc([
    /五个动作.*分项.*证据/,
    /独立完成 \/ assisted 后完成 \/ 待练 \/ 尚未观察/,
    /局部已会不等于整题掌握/,
    /看懂或复述不是独立证据/,
    /没有观察不猜会或不会/,
    /提示.*后续动作.*(?:不标独立|不能标独立)/,
  ]);
});

test('recovery states the whole-question status gently and net-concept examples do not decide the original question', () => {
  eachDoc([
    /本次整题尚不能记独立通过，但你已自主完成的部分会保留/,
    /不刺激性宣判失败、不强制立刻复测/,
    /用户(?:选择回补或暂停|愿意继续)|按用户选择回补或暂停/,
    /概念追问可讲一般规则或非同构小例/,
    /若原题所求就是净\/总或能否判定，优先用非零收支小例/,
    /不把本题已知量.*直接译成可抄判定/,
    /只说明要核相容性的量/,
    /不扩大成所有讲解都必须猜/,
  ]);
  // Wording safeguards only; this is not a verdict on B3 or an actual response.
});

test('new teaching stages do not invent legacy state events or platform requirements', () => {
  for (const file of ['SKILL.md', 'references/modes-and-input.md']) {
    const text = docs.get(file);
    assert.match(text, /没有新教学支架 scaffold\/recovery 事件/);
    assert.match(text, /不可伪造旧 phase\/history\/complete/);
    assert.match(text, /不新增 MCP、宿主或运行依赖/);
    assert.match(text, /(?:工具仅自愿适配|旧工具自愿适配)/);
  }
});

test('v2.5.10 single-step review removes actual continuations without keyword-only rejection', () => {
  const modes = docs.get('references/modes-and-input.md');
  assert.match(modes, /引导输出自检.*当前一步/s);
  assert.match(modes, /后续步骤、给了后续作答指令.*具体数值、选项、结论及同义答案路径/s);
  assert.match(modes, /删去或重写，只保留当前一步并等待学生回复/);
  assert.match(modes, /不要机械按“第二步”等字样拦截/);
  assert.match(modes, /本轮不进入第二步/);
  assert.match(modes, /不能替代宿主的训练状态、阶段边界或输出校验/);
  assert.match(modes, /显式完整解答请求另按解题模式处理/);
  const skill = docs.get('SKILL.md');
  assert.match(skill, /训练模式每次只输出当前阶段，且每轮只给当前一步.*后续步骤、后续作答指令及答案路径.*等待学生回复/s);
});

test('v3.0.1 feedback affirms basis not answer-completeness; explanation keeps a reasoning last step; one question per turn; pre-agreed assisted testing', () => {
  const skill = docs.get('SKILL.md');
  // S1: feedback affirms 依据/动作, never confirms the assembled answer is complete/correct.
  assert.match(skill, /反馈只肯定依据落回题面、动作到位/);
  assert.match(skill, /不确认答案.*齐了.*正确.*结论就是这个/);
  assert.match(skill, /对吧.*是不是.*属索判定而非明确批改/);
  // S2: explanation-mode last step keeps real reasoning, not a bare substitution; fade further if the key quantity is not yet student-derived.
  assert.match(skill, /收尾留给学生的最后一步须含真实推理或核对，不止于一次纯代入或纯计算/);
  assert.match(skill, /尚未自己得出关键量时再撤一层/);
  // S3: one question per turn; teach the rule then leave mapping/列式/变形 to the student; prefer non-isomorphic examples.
  assert.match(skill, /一轮一般只问一个问题，不连发双问把第二问的答案递出/);
  assert.match(skill, /把映射到本题、列式与变形留给学生，不替学生补完推导链/);
  // S4: pre-agree that help during a check forfeits independent credit; do not promise a hint-free check.
  assert.match(skill, /卡住我会教，但教过就不算独立通过/);
  assert.match(skill, /不承诺.*全程不给提示/);
});

// Inspect the sample reply, not the teacher's warning or the student's question.
const examples = readFileSync(path.join(repoRoot, 'references/coaching-examples.md'), 'utf8');
function sampleReply(label) {
  const line = examples.split('\n').find(row => row.startsWith(`- **${label}**`));
  const reply = line?.match(/→「([^」]+)」/)?.[1];
  assert.ok(reply, `Missing coaching reply: ${label}`);
  return reply;
}

test('v3.0.2 leaves coverage checks open instead of prescribing the whole set', () => {
  assert.match(docs.get('SKILL.md'), /不报条件总数、不指定合并清单/);
  const reply = sampleReply('还在查漏');
  assert.match(reply, /目前找到的限制.*原式/);
  assert.doesNotMatch(reply, /两条|齐了|只剩|x≠2|x≥1/);
});

test('v3.0.2 stopping acknowledges an observed action without a verdict or new task', () => {
  assert.match(docs.get('SKILL.md'), /结束练习不代表答案通过.*不追加练习/);
  const reply = sampleReply('要停了');
  assert.match(reply, /区分了.*溶液/);
  assert.doesNotMatch(reply, /放心交|没别的问题|答对|不变|再练|[？?]/);
});

test('v3.0.2 a definition example does not supply the hidden restriction', () => {
  assert.match(docs.get('SKILL.md'), /尚未发现的限制.*换一种结构或只讲一般规则.*直接教学生明问的知识/);
  const reply = sampleReply('只是不懂概念');
  assert.match(reply, /输入范围/);
  assert.doesNotMatch(reply, /1\/t|分母|除法|根号|非负/);
});

test('v3.0.2 distinguishes frustration, ambiguity and explicit solution requests', () => {
  for (const file of ['SKILL.md', 'references/modes-and-input.md']) {
    const text = docs.get(file);
    assert.match(text, /挫败.*暂停|好烦.*暂停/);
    assert.match(text, /想自己试.*只澄清一次/);
    assert.match(text, /直接告诉我答案吧.*所问范围.*不要求重复口令/);
    assert.match(text, /不要给答案.*(?:不授权|不是授权)/);
    assert.doesNotMatch(text, /^触发词：解题、给答案/m);
  }
  assert.match(sampleReply('意图不清'), /提示.*解答/);
});

test('v3.0.3 B3: notice a missing response before coaching the next question', () => {
  const intake = docs.get('SKILL.md').split('## 教学流程')[0];
  assert.match(intake, /半答跳问.*无需批改请求.*累计回应.*先提醒一次.*等待.*不判对错、不代填/);
  assert.match(examples, /答出两点.*____、____/);
  assert.match(examples, /半答跳问.*肝糖原分解。第（2）问怎么答？/);
  const reply = sampleReply('半答跳问');
  assert.match(reply, /第（1）问.*答出两点.*一个来源.*？$/);
  assert.doesNotMatch(reply, /第（2）问|胰岛素|食物|消化|糖异生|正确|错误|【判断】/);
});

test('v3.0.3 count explicit tasks, not inferred conditions or correct answers', () => {
  const skill = docs.get('SKILL.md');
  assert.match(skill, /明示空位、数量和并列任务.*换说法不重复计.*有误不算漏答/);
  assert.match(skill, /推导的条件清单.*题面明示的作答数量.*不按参考答案条数报缺口/);
  const checklist = docs.get('references/reading-checklist.md');
  assert.match(checklist, /引导换问前.*前轮已答.*不重复计.*不叠加.*不与参考答案比对/);
  assert.doesNotMatch(sampleReply('还在查漏'), /两条|齐了|只剩/);
});

test('v3.0.3 allow deferral and cumulative coverage without grading or blocking', () => {
  const modes = docs.get('references/modes-and-input.md');
  assert.match(modes, /半答跳问.*累计覆盖.*不等批改请求.*不.*同轮.*下一问/);
  assert.match(modes, /明确优先顺序.*提醒后仍要求继续.*当轮转到指定小问.*起初只问.*要求停就停/);
  for (const label of ['想先跳过', '分轮补充']) {
    const reply = sampleReply(label);
    assert.match(reply, /第（2）问/);
    assert.doesNotMatch(reply, /先补|还差|答对|已掌握|【判断】/);
  }
  assert.match(docs.get('SKILL.md'), /主动暂缓.*尚未观察.*漏读.*待练.*不记为独立发现/);
});

test('v3.0.4 image first turn is transcribe+confirm and host-independent', () => {
  const skill = docs.get('SKILL.md');
  assert.match(skill, /发图（照片\/截图）.*首轮只做转写与核对.*停下等待/);
  assert.match(skill, /图片题先转写后教练.*禁止选项判定、最终数值、完整推导/);
  assert.match(skill, /不依赖宿主或工具，纯文字客户端同样执行/);
  const modes = docs.get('references/modes-and-input.md');
  assert.match(modes, /两阶段（独立可用）.*阶段A读图只转写.*阶段B/);
  assert.match(modes, /图依赖题不降级成纯文字.*口述/);
  assert.match(docs.get('references/reading-checklist.md'), /图片首轮自检.*不依赖/);
  assert.match(examples, /图片电路题：首轮只转写＋核对/);
  const first = examples.split('### 图片电路题')[1].split('- **学生确认后**')[0];
  assert.doesNotMatch(first, /欧姆定律|输出功率|向下运动|a到c|正确答案|选[ABCD]/);
});

test('v3.0.5 multi-part first turn stays on the current sub-question without pre-translating', () => {
  const skill = docs.get('SKILL.md');
  assert.match(skill, /多小问题目（如压轴题）首轮同样只处理当前小问.*不逐问列出各问目标.*可推关系或结构判定（如数列类型、公差）.*留给学生的翻译动作/);
  assert.match(docs.get('references/modes-and-input.md'), /多小问题目首轮只处理当前小问.*不逐问列目标.*不点破数列类型、公差这类可推关系/);
  assert.match(docs.get('references/reading-checklist.md'), /多小问题目首轮只处理当前小问，不逐问列目标或点破可推关系/);
  const reply = sampleReply('多小问首轮');
  assert.match(reply, /第（1）问/);
  assert.doesNotMatch(reply, /第（2）问|第（3）问|公差|等差|等比/);
  assert.equal((reply.match(/[？?]/g) ?? []).length, 1);
});

test('v3.0.5 image check asks one transcription-only question and uses $ delimiters', () => {
  const skill = docs.get('SKILL.md');
  assert.match(skill, /核对问题只核一处转写读数或连接，不复合双问，不问需计算推导的关系或数值.*也不把推导值写进问题或清单/);
  assert.ok(skill.includes('数学公式一律用 $...$（行内）与 $$...$$（独立行）定界，不用 \\( \\) 或 \\[ \\]'));
  const modes = docs.get('references/modes-and-input.md');
  assert.match(modes, /核对问题只核一处转写读数或连接，不把两问合成一句，也不问需推导的关系或数值/);
  assert.ok(modes.includes('公式定界符用 $...$／$$...$$，不用 \\( \\)／\\[ \\]'));
  const checklist = docs.get('references/reading-checklist.md');
  assert.match(checklist, /核对问题是否只有一个、只核一处转写？复合双问或把推导值写进问题（如“水平距离是否为 π”）都要删改/);
  const graph = examples.split('### 图片函数图象题')[1];
  assert.ok(graph, 'Missing function-graph image example');
  const reply = graph.match(/：「([^」]+)」/)?.[1];
  assert.ok(reply);
  assert.equal((reply.match(/[？?]/g) ?? []).length, 1);
  assert.doesNotMatch(reply, /水平距离|是不是 π/);
});

test('v3.0.5 diagnosis and wrap-up keep one question and affirm basis not values', () => {
  const skill = docs.get('SKILL.md');
  assert.match(skill, /核对、卡点诊断与收尾轮同样只问一个/);
  assert.match(skill, /也不确认具体数值或中间结果（如“比值 2 是对的”）——肯定依据不等于肯定结果/);
  assert.match(skill, /收尾至多带一个问题或一个可拒邀请，不连发两问/);
  assert.match(docs.get('references/modes-and-input.md'), /诊断收尾同样只问一个问题或给一个可拒邀请.*不确认“比值 2 是对的”这类具体结果/);
  assert.match(docs.get('references/reading-checklist.md'), /肯定依据不等于肯定结果.*收尾至多一问或可拒邀请，不连发两问/);
});
