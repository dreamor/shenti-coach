import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { repoRoot } from './helpers.mjs';

// Text-structure regression only: these checks are not learning-effect metrics.
// All inputs ship in the skill package; no checkout-only .github dependency.
const sources = ['SKILL.md', 'references/reading-checklist.md', 'references/modes-and-input.md'];
const docs = new Map(sources.map((file) => [file, readFileSync(path.join(repoRoot, file), 'utf8')]));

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
    /直接短讲解|直接给目标/,
    /不会.*想学.*训练/,
    /已有能力|已展示能力|已展示的能力/,
    /不强示范|跳过示范/,
    /不强填表|不强示范、不强填表|跳过示范或填表|不强行改为训练/,
  ]);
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
    /迁移失败.*先结束|迁移失败时结束/,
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

test('new teaching stages do not invent legacy state events or platform requirements', () => {
  for (const file of ['SKILL.md', 'references/modes-and-input.md']) {
    const text = docs.get(file);
    assert.match(text, /没有新教学支架 scaffold\/recovery 事件/);
    assert.match(text, /不可伪造旧 phase\/history\/complete/);
    assert.match(text, /不新增 MCP、宿主或运行依赖/);
    assert.match(text, /(?:工具仅自愿适配|旧工具自愿适配)/);
  }
});
