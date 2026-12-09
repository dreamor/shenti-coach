#!/usr/bin/env node
// 批量/单题预检：在写八模块前，把空位、小问、官方答案分段和风险点整理成机读清单。
// 用法:
//   node preflight_question.mjs <normalized.jsonl> [--jsonl-out <out.jsonl>] [--summary-out <out.json>] [--top N]
//   node preflight_question.mjs <normalized.jsonl> --id 化学-辽宁-2026-q16
import { readFile, writeFile } from 'node:fs/promises';

const [, , input, ...rest] = process.argv;
if (!input || input.startsWith('--')) {
  console.error('用法: node preflight_question.mjs <normalized.jsonl> [--jsonl-out <out.jsonl>] [--summary-out <out.json>] [--top N] [--id <id>]');
  process.exit(2);
}
const getFlag = (name, fallback = null) => {
  const i = rest.indexOf(name);
  return i >= 0 ? rest[i + 1] : fallback;
};
const jsonlOut = getFlag('--jsonl-out');
const summaryOut = getFlag('--summary-out');
const onlyId = getFlag('--id');
const topN = Number(getFlag('--top', '40'));
const rows = (await readFile(input, 'utf8')).split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l));

const SUBQ_RE = /[（(]\s*([1-9１-９]|[ⅠⅡⅢⅣ])\s*[）)]/g;
const ANSWER_MARK_RE = /[（(]\s*([1-9１-９]|[ⅠⅡⅢⅣ])\s*[）)]/g;
const CIRCLED_RE = /[①②③④⑤⑥⑦⑧⑨⑩]/g;
const OPEN_WORDS = ['原因', '理由', '目的', '作用', '优点', '措施', '方案', '设计', '解释', '说明', '判断', '评价', '分析'];
// 同一套动作边界用于有空/无空题：分句首或明确的“并/且”连接，不能只见词就加点。
const DEMAND_RE = /(?:^\s*|(?:并且|并|且)\s*)(?:(?:请|试|再)\s*)?(?:在图\s*[0-9一二三四甲乙丙丁]*\s*中\s*(?:定性|定量)?\s*(?=画|作图|作出|绘制|标出))?(说明(?!了)|解释(?!了)|分析|为什么|写出|指出|简述|阐述|判断|能否|是否|求|计算(?!结果|过程)|证明|回答|画出|画图|作图|作出|绘制|画|标出|完成|设计|提出|排序|连接|讨论|估计|推导|比较)/g;
const BLANK_RE = /_{2,}|＿{2,}/;
const CLAUSE_RE = /([，,。；;？！?!\n]+)/;
const ANSWER_CONTINUATION_RE = /^\s*(?:答(?:案)?|结果(?:为|是|[:：])|(?:\$[^$]+\$|[A-Za-z][A-Za-z0-9_{}^]*)\s*[=＝]|_{2,}|＿{2,})/;
const REASON_CONTINUATION_RE = /^\s*(?:因为|由于|理由|原因)/;
// 一个带编号小问里可能再嵌 ①②③ / a. b. 子任务；它们各自都是作答点。
// 只用于“提示人工拆分”，不直接加进 answer_slots，避免把选项 a/b/c/d 误当成子问。
const SUBITEM_MARK_RE = /(?:^|[\n。；;])\s*([①②③④⑤⑥⑦⑧⑨⑩]|[a-h])\s*[．.、:：]?\s*/g;
const SUBITEM_DEMAND_RE = /(说明|解释|分析|为什么|原因|理由|目的|作用|优点|意义|措施|建议|评价|写出|指出|简述|阐述|判断|求|证明|回答|多少|多大|多长|多高|最多|最少|最大|最小|范围|是几|为几|哪些|什么|怎样|如何|画出|作出|标出|完成|设计|提出|排序|连接|讨论|估计|推导|比较|计算|正确|错误|合理|是否|能否|方程式|反应式|结构简式|官能团|名称|化学式|离子符号|基因型|表型|现象|结论|证据)/;
const STAGE_WORDS = ['滤液', '流程', '步骤', '阶段', '蒸氨', '电解', '沉', '浸出', '转化', '还原', '氧化', '煅烧', '焙烧', '滴定'];
const ORDER_WORDS = ['顺序', '排序', '先后', '步骤', '操作', '连接', '闭合开关', '调零', '尾气', '洗涤'];
const MULTI_WORDS = ['答出两点', '答出2点', '两点即可', '两个', '分别', '至少', '各', '和', '及'];
const TYPE_HINTS = [
  [/化学式|分子式|结构简式/, '化学式/结构简式'],
  [/离子符号|离子式/, '离子符号'],
  [/化学方程式|离子方程式|方程式/, '方程式'],
  [/原因|理由|解释|说明|分析/, '原因/解释'],
  [/目的|作用|优点|措施/, '目的/作用/措施'],
  [/顺序|排序|先后/, '顺序/排序'],
  [/数值|浓度|物质的量|体积|质量|产率|速率|pH|mol/, '数值/量'],
  [/标号|字母|选填|填“/, '标号/选择'],
  [/是否|能否|判断/, '判断/是否'],
];
const NUMBERED_ROMAN = { 'Ⅰ': '1', 'Ⅱ': '2', 'Ⅲ': '3', 'Ⅳ': '4' };
const normLabel = (s) => s.translate?.('１２３４５６７８９', '123456789') ?? s;

function splitAnswer(answer) {
  const text = String(answer ?? '').trim();
  if (!text) return { groups: [], chunks: 0 };
  const marks = [...text.matchAll(ANSWER_MARK_RE)];
  const groups = [];
  if (marks.length) {
    for (let i = 0; i < marks.length; i++) {
      const end = i + 1 < marks.length ? marks[i + 1].index : text.length;
      groups.push({ label: marks[i][1], text: text.slice(marks[i].index + marks[i][0].length, end).trim() });
    }
  } else {
    groups.push({ label: '', text });
  }
  let chunks = 0;
  for (const g of groups) {
    const circled = [...g.text.matchAll(CIRCLED_RE)].length;
    if (circled >= 2) chunks += circled;
    else chunks += g.text.split(/[；;]/).filter((x) => x.trim()).length || 1;
  }
  return { groups, chunks };
}

function inferType(text) {
  for (const [re, label] of TYPE_HINTS) if (re.test(text)) return label;
  return '待核实';
}

function buildMatrix(row) {
  const details = row.subquestion_details ?? [];
  const total = Number(row.blank_count ?? 0);
  const matrix = [];
  if (details.length) {
    let cursor = 0;
    for (const d of details) {
      for (let i = 0; i < (d.blanks ?? 0); i++) {
        cursor += 1;
        matrix.push({ b: `B${cursor}`, q: `Q${normLabel(d.label)}`, hint: d.text.slice(0, 100), type: inferType(d.text) });
      }
    }
    if (cursor < total) {
      for (let i = cursor + 1; i <= total; i++) matrix.push({ b: `B${i}`, q: '题首/未归类', hint: '', type: '待核实' });
    }
  } else {
    for (let i = 1; i <= total; i++) matrix.push({ b: `B${i}`, q: '无小问编号', hint: '', type: inferType(row.stem ?? '') });
  }
  return matrix;
}

function countDemandSubItems(text) {
  const marks = [...String(text ?? '').matchAll(SUBITEM_MARK_RE)];
  if (marks.length < 2) return 0;
  let n = 0;
  for (let i = 0; i < marks.length; i++) {
    const end = i + 1 < marks.length ? marks[i + 1].index : text.length;
    const body = text.slice(marks[i].index + marks[i][0].length, end).trim();
    if (body && SUBITEM_DEMAND_RE.test(body)) n += 1;
  }
  return n;
}

function demandGroups(text) {
  const groups = [];
  let current = null;
  const clauses = String(text ?? '').split(CLAUSE_RE);
  for (let i = 0; i < clauses.length; i += 2) {
    const clause = clauses[i];
    if (!clause.trim()) continue;
    const marks = [...clause.matchAll(DEMAND_RE)].map((mark) => ({ action: mark[1], index: mark.index }));
    // 主语后的“是否/能否”只有以问号结束才补为判断动作，陈述中的提及不计点。
    if (!marks.length && /是否|能否/.test(clause) && /[？?]/.test(clauses[i + 1] ?? '')) {
      marks.push({ action: '判断', index: 0 });
    }
    if (marks.length) {
      for (let j = 0; j < marks.length; j++) {
        const end = marks[j + 1]?.index ?? clause.length;
        current = { action: marks[j].action, text: clause.slice(marks[j].index, end).trim() };
        groups.push(current);
      }
    } else if (current && (ANSWER_CONTINUATION_RE.test(clause)
      || (REASON_CONTINUATION_RE.test(clause) && /说明|解释|为什么/.test(current.action)))) {
      // “答：____”、换行空和理由续句属于前一动作，不是另一个隐式点。
      current.text += `，${clause.trim()}`;
    } else {
      current = null;
    }
  }
  return groups;
}

// Count coordinated deliverables only when each names its own math quantity.
const NAMED_QUANTITY = String.raw`[\p{Script=Han}]{1,12}\s*\$[^\n$]+\$(?:\s*的(?:值|大小))?`;
const COORDINATED_QUANTITIES_RE = new RegExp(`^求(?:出)?\\s*(${NAMED_QUANTITY})\\s*(?:和|及|与)\\s*(${NAMED_QUANTITY})\\s*$`, 'u');
const LEGACY_PANEL_WARNINGS = [
  /^题干图位 \d+ 处，题干图 \d+ 张，数量不一致$/,
  /^题面提到图1–图[1-9]\d?，但只解析出 \d+ 个图件；可能是合图或数据缺失，请按图中分区核对（待核实）$/,
  /^有图片但题干没有 \[图\] 占位；请按图片内容补 G 编号$/,
];

function completionTables(text, q) {
  const slots = [];
  const remainder = text.replace(/(^|[，,。；;？！?!\n]|并且|并|且)[^\S\n]*(?:(?:请|试)[^\S\n]*)?完成(?:下表|表格)([^\n]*)\n(?:[^\S\n]*\n)*((?:[^\S\n]*\|[^\n]*(?:\n|$))+)/g, (match, boundary, suffix, table) => {
    // 只接受独立的补表指令；同一行的后续动作及其答题空位留给 demandGroups。
    const tail = suffix.trim();
    const continuation = tail.replace(/^[，,。；;：:？！?!]+\s*/, '');
    if (continuation && ((continuation === tail && !/^[并且]/.test(tail))
      || continuation.matchAll(DEMAND_RE).next().value?.index !== 0)) return match;

    const lines = table.trim().split('\n').map((line) => line.trim());
    if (table.includes('`') || lines.some((line) => !/(?<!\\)\|$/.test(line))) return match;
    const rows = lines.map((line) => line.slice(1, -1).split(/(?<!\\)\|/).map((cell) => cell.trim()));
    const [header, separator, ...body] = rows;
    if (!separator?.every((cell) => /^:?-{3,}:?$/.test(cell)) || header.length < 2 || header.slice(1).some((cell) => !cell)
      || !body.length || rows.some((cells) => cells.length !== header.length)) return match;
    for (const [i, cells] of body.entries()) {
      for (const [j, cell] of cells.entries()) {
        // Explicit underscores were already counted in the normalized input.
        if (!cell) slots.push({ q, hint: `表格第 ${i + 1} 行：${header[j] || `第 ${j + 1} 列`}`.slice(0, 100), kind: '表格填空' });
      }
    }
    return `${/^[并且]/.test(boundary) ? '' : boundary}\n${continuation}\n`;
  });
  return { slots, remainder };
}

function audit(row) {
  const stem = String(row.stem ?? '');
  const answer = String(row.official_answer ?? row.answer ?? '');
  const { groups, chunks } = splitAnswer(answer);
  const total = Number(row.blank_count ?? 0);
  const details = row.subquestion_details ?? [];
  const mapped = details.reduce((n, d) => n + (d.blanks ?? 0), 0);
  const isChoice = ['choice', 'multi_choice'].includes(row.kind);
  // 无编号非选择题可以有真实设问，但不制造 subquestion_details/小问编号。
  const tasks = details.length ? details : [{ label: '', text: stem, blanks: total }];
  const implicitSlots = isChoice ? [] : tasks.flatMap((d) => {
    const text = String(d.text ?? '');
    if (!text.trim()) return [];
    const q = d.label ? `Q${normLabel(d.label)}` : '无小问编号';
    const { slots, remainder } = completionTables(text, q);
    const demands = demandGroups(remainder);
    if (demands.length || remainder !== text) {
      // 已有显式空覆盖该动作/答案续句时不再补点。
      return slots.concat(demands.filter((demand) => !BLANK_RE.test(demand.text)).flatMap((demand) => {
        // demandGroups 已识别动作边界；跳过连接词和礼貌词，仍严格匹配整个所求。
        const pair = demand.action === '求' && COORDINATED_QUANTITIES_RE.exec(demand.text.slice(demand.text.indexOf('求')));
        if (pair) return pair.slice(1).map((quantity) => ({ q, hint: `求${quantity}`.slice(0, 100), kind: '求' }));
        return [{ q, hint: demand.text.slice(0, 100), kind: /理由|原因|为什么/.test(demand.text) ? '理由' : demand.action }];
      }));
    }
    // 没有动作词的带编号小问仍保留原来的一个作答点；无编号陈述不虚构。
    return (d.blanks ?? 0) === 0 && details.length
      ? [{ q, hint: text.slice(0, 100), kind: '作答' }] : [];
  });
  const answerSlots = total + implicitSlots.length;
  const risks = [];
  if (total >= 7) risks.push('high_blank_count');
  if (details.length >= 5) risks.push('high_multipart');
  if (total && chunks < total) risks.push('answer_segmentation_short');
  if (total >= 2 && !details.length) risks.push('multi_blank_no_subq_marker');
  if (total && details.length && mapped < total) risks.push('unmapped_blank');
  if (total && OPEN_WORDS.some((w) => stem.includes(w))) risks.push('open_answer_blank');
  if (total && STAGE_WORDS.some((w) => stem.includes(w))) risks.push('stage_boundary');
  if (total && ORDER_WORDS.some((w) => stem.includes(w))) risks.push('order_boundary');
  if (total && MULTI_WORDS.some((w) => stem.includes(w))) risks.push('multi_point_blank');
  const panelReview = (warning) => warning.startsWith('待核对图中面板与占位：')
    || LEGACY_PANEL_WARNINGS.some((pattern) => pattern.test(warning));
  if ((row.warnings ?? []).some(panelReview)) risks.push('figure_panel_review');
  if ((row.warnings ?? []).some((w) => !panelReview(w) && /图片文件不存在|图片路径未获|未找到.*图.*路径/.test(w))) risks.push('figure_mismatch');
  if ((row.warnings ?? []).some((w) => /残留空位/.test(w))) risks.push('stray_blank_marker');
  if (implicitSlots.length) risks.push('implicit_answer_slot');
  if (details.some((d) => (d.blanks ?? 0) === 0 && countDemandSubItems(d.text ?? '') >= 2)) {
    risks.push('implicit_multi_item');
  }
  if (!isChoice && (row.kind === 'free_with_embedded_options' || row.options?.length)) risks.push('embedded_options_ownership');
  if (row.warnings?.length) risks.push('input_warning');
  if (!answer.trim()) risks.push('missing_official_answer');
  const score = answerSlots * 3 + details.length * 2 + risks.length * 2 + (risks.includes('stage_boundary') ? 8 : 0) + (risks.includes('open_answer_blank') ? 5 : 0);
  return {
    id: `${row.subject}-${row.region}-${row.year}-q${row.seq}`,
    subject: row.subject,
    region: row.region,
    year: row.year,
    seq: row.seq,
    kind: row.kind,
    type: row.type,
    blanks: total,
    answer_slots: answerSlots,
    implicit_answer_slots: implicitSlots,
    subquestions: details.length,
    blank_map: row.blank_map ?? [],
    answer_groups: groups.map((g) => ({ label: g.label, text: g.text })),
    answer_chunks_estimate: chunks,
    blank_matrix: buildMatrix(row),
    risks,
    warnings: row.warnings ?? [],
    risk_score: score,
    stem_head: stem.replace(/\s+/g, ' ').slice(0, 120),
  };
}

const audited = rows.map(audit).filter((x) => !onlyId || x.id === onlyId);
if (jsonlOut) await writeFile(jsonlOut, audited.map((x) => JSON.stringify(x)).join('\n') + '\n');
const riskCounts = {};
for (const item of audited) for (const r of item.risks) riskCounts[r] = (riskCounts[r] ?? 0) + 1;
const top = [...audited].sort((a, b) => b.risk_score - a.risk_score || a.id.localeCompare(b.id)).slice(0, topN);
const summary = {
  ok: true,
  total: audited.length,
  with_blanks: audited.filter((x) => x.blanks).length,
  total_blanks: audited.reduce((n, x) => n + x.blanks, 0),
  risk_counts: riskCounts,
  top: top.map((x) => ({ id: x.id, blanks: x.blanks, subquestions: x.subquestions, risks: x.risks, score: x.risk_score })),
};
if (summaryOut) await writeFile(summaryOut, JSON.stringify(summary, null, 2) + '\n');
console.log(JSON.stringify(summary, null, 2));
