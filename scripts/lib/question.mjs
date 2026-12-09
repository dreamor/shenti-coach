// 题库输入规范化：把不同年份/地区的 options/images 形态整理成技能可消费的统一结构。
// 保留旧归档字段；讲解输入必须使用无答案/路径的 allowlist 投影。仅在宿主 publicRoot 内探测图件。

import fs from 'node:fs';
import path from 'node:path';
import { assertInputData, buildInputViews, renderInputPrompt } from './input-boundary.mjs';

export { buildInputViews } from './input-boundary.mjs';

const LABELS = 'ABCDEFGH';

function asArray(value) {
  if (value == null || value === '') return [];
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    const s = value.trim();
    if (!s) return [];
    try {
      const parsed = JSON.parse(s);
      assertInputData(parsed);
      return Array.isArray(parsed) ? parsed : [parsed];
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      return [s];
    }
  }
  return [value];
}

function splitOptionString(text) {
  const raw = String(text ?? '').trim();
  if (!raw) return [];
  const matches = [...raw.matchAll(/([A-H])\s*[.．、:：]\s*/g)];
  if (matches.length && !raw.slice(0, matches[0].index).trim()) {
    return matches.map((m, i) => {
      const start = m.index + m[0].length;
      const end = i + 1 < matches.length ? matches[i + 1].index : raw.length;
      return `${m[1]}. ${raw.slice(start, end).trim()}`;
    });
  }
  // 仅顶层无标记字符串保留“每行一个选项”的旧输入兼容。
  return raw.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
}

function parseOptionItem(item, index) {
  const fallbackLabel = LABELS[index] ?? String(index + 1);
  if (item && typeof item === 'object') {
    const label = String(item.label ?? item.key ?? item.letter ?? fallbackLabel).replace(/[.．、:：\s]/g, '').toUpperCase();
    const text = item.text ?? item.content ?? item.value ?? '';
    const images = asArray(item.image ?? item.images ?? item.img).filter(Boolean);
    const option = { label: label || fallbackLabel, text: String(text), images, raw: item };
    if (Object.hasOwn(item, 'textAfter') && typeof item.textAfter === 'string') option.textAfter = item.textAfter;
    return option;
  }
  const raw = String(item ?? '').trim();
  const m = /^([A-Ha-h])\s*[.．、:：]\s*(.*)$/s.exec(raw);
  if (m) return { label: m[1].toUpperCase(), text: m[2].trim(), images: [], raw: item };
  return { label: fallbackLabel, text: raw, images: [], raw: item };
}

export function parseOptions(raw) {
  assertInputData(raw);
  if (raw == null || raw === '') return { format: 'none', options: [] };
  let value = raw;
  if (typeof raw === 'string') {
    try { value = JSON.parse(raw); } catch { value = splitOptionString(raw); }
  }
  assertInputData(value);
  if (Array.isArray(value)) {
    // 数组元素本身就是选项；换行是续行，不能再拆分或重置后续编号。
    const options = value.map((item, i) => parseOptionItem(item, i));
    return { format: value.every((x) => typeof x === 'string') ? 'list' : 'list-object', options };
  }
  if (value && typeof value === 'object') {
    const entries = Object.entries(value).filter(([k]) => k !== '__raw__');
    return {
      format: 'dict',
      options: entries.map(([label, item], i) => {
        if (item && typeof item === 'object') {
          return parseOptionItem({ ...item, label }, i);
        }
        return { label: String(label).toUpperCase(), text: String(item ?? ''), images: [], raw: item };
      }),
    };
  }
  return { format: 'unknown', options: [] };
}

export function classifyType(type, stem = '', options = []) {
  const t = String(type ?? '');
  if (/非选择/.test(t)) {
    if (options.length) return 'free_with_embedded_options';
    return /实验/.test(t) ? 'experiment' : /计算|解答|证明/.test(t) ? 'solution' : 'free';
  }
  if (/多选|多项选择/.test(t)) return 'multi_choice';
  if (/单选|单项选择/.test(t)) return 'choice';
  if (/选择/.test(t)) return 'choice';
  if (/填空/.test(t)) return 'fill';
  if (/实验/.test(t)) return 'experiment';
  if (/计算|解答|证明/.test(t)) return 'solution';
  if (options.length) return 'free_with_embedded_options';
  return 'free';
}

function collectTopImages(q) {
  return asArray(q.images ?? q.image ?? q.figures)
    .map((x) => (x && typeof x === 'object' ? x.path ?? x.src ?? x.url : x))
    .filter(Boolean)
    .map(String);
}

function toAbsoluteImage(p, publicRoot) {
  // Source paths are references, not authority to access URLs or files outside
  // the caller-owned public root. Keep the original only in the private view.
  if (typeof p !== 'string' || !p || /[\u0000-\u001f\\]/.test(p) || /^[a-z][a-z\d+.-]*:/i.test(p) || p.startsWith('//')) return null;
  const root = path.resolve(publicRoot);
  const absolutePath = path.resolve(root, p.replace(/^\//, ''));
  const relative = path.relative(root, absolutePath);
  return relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative) ? null : absolutePath;
}

function publicImageExists(absolutePath, publicRoot) {
  if (!absolutePath) return false;
  const root = path.resolve(publicRoot);
  const parts = path.relative(root, absolutePath).split(path.sep).filter(Boolean);
  let current = root;
  try {
    // Never follow a source-selected symlink to escape the host root.
    for (let i = 0; i < parts.length; i += 1) {
      current = path.join(current, parts[i]);
      const stat = fs.lstatSync(current);
      if (stat.isSymbolicLink() || (i < parts.length - 1 ? !stat.isDirectory() : !stat.isFile())) return false;
    }
    return parts.length > 0;
  } catch {
    return false;
  }
}

function countBlanks(text) {
  return [...String(text ?? '').matchAll(/_{2,}|＿{2,}/g)].length;
}

function asciiDigits(label) {
  return label.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
}

function labelNumber(label) {
  const roman = { 'Ⅰ': 1, 'Ⅱ': 2, 'Ⅲ': 3, 'Ⅳ': 4 };
  return roman[label] ?? Number(label);
}

// 数学公式里的 $f(1)$、$a_n(2)$ 不能当小问编号。
function mathRanges(text) {
  const ranges = [];
  let start = -1;
  let delimiter = '';
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === '\\') { i += 1; continue; }
    if (text[i] !== '$') continue;
    const marker = text[i + 1] === '$' ? '$$' : '$';
    if (start < 0) { start = i; delimiter = marker; }
    else if (marker === delimiter) { ranges.push([start, i]); start = -1; }
    i += marker.length - 1;
  }
  return ranges;
}

function outsideMath(text, pattern, ranges) {
  let range = 0;
  return [...text.matchAll(pattern)].filter(({ index }) => {
    while (ranges[range]?.[1] < index) range += 1;
    return !ranges[range] || index < ranges[range][0];
  });
}

const SUBQUESTION_ACTION = /(?:^|[，,：:])\s*(?:(?:请|试|再|据图|根据[上下]?图|结合[上下]?图|由图|定性|定量)\s*)*(?:求|计算(?!结果|过程)|证明|分析|判断|写出|指出|给出|说明(?!了)|解释|简述|画出|画图|作图|作出|绘制|标出|完成|设计|比较|选择|回答|填(?:写|入|出))/;

function findSubquestionMatches(text, ranges, placeholders) {
  const figureEnds = new Set(placeholders.map((m) => m.index + m[0].length));
  const raw = outsideMath(text, /[（(]\s*([1-9１-９ⅠⅡⅢⅣ])\s*[）)]/g, ranges);
  const candidates = raw.flatMap((m, i) => {
    const before = text.slice(i ? raw[i - 1].index + raw[i - 1][0].length : 0, m.index);
    const leading = before.trimEnd();
    const end = m.index + m[0].length;
    const right = text.slice(end, raw[i + 1]?.index).trimStart();
    const strong = (!i && !leading) || /(?:[\r\n。；;：:？！?!]|\\n)[^\S\r\n]*$/.test(before);
    const followsFigure = !strong && figureEnds.has(m.index - (before.length - leading.length));
    // 函数、公式下标或转义括号不是小问；紧排编号可跟在作答空位后。
    if (!strong && !before.endsWith('__') && /[A-Za-z0-9_$\\]$/.test(before)) return [];
    // “见（2）中”“回答（1）～（4）题”“[图]（2）所示”都只是引用。
    if (/^(?:的|所示|中的|中所|中[，,。；;：:]|[～~—–-]|题(?:$|[，,。；;：:\s]))/.test(right)) return [];
    if (!strong && /(?:图|见|参考|参照|对照|根据|第|[～~—–-])$/.test(leading)) return [];
    if (followsFigure && /^(?:[，,、]|中(?!和|点|心|间|线|央|性))/.test(right)) return [];
    if (!strong && !followsFigure && /[\]】]$/.test(leading)) return [];
    const label = asciiDigits(m[1]);
    return [{ index: m.index, end, label, number: labelNumber(label), rank: strong ? 2 : followsFigure ? 1 : 0 }];
  });

  const matches = [];
  let pending;
  for (const [i, candidate] of candidates.entries()) {
    // 只看紧跟编号的本问起始句，不能用下一问的作答动作或空位作证。
    const opening = text.slice(candidate.end, candidates[i + 1]?.index).trimStart().split(/[。；;？！?!\r\n]/, 1)[0];
    if (candidate.rank < 2 && !countBlanks(opening) && !SUBQUESTION_ACTION.test(opening)) continue;
    if (pending && candidate.number === matches.length + 2) { matches.push(pending); pending = undefined; }
    if (candidate.number !== matches.length + 1) continue;
    // 同一序号优先信更强的边界，但不能越过下一连续小问去抢它的正文。
    if (candidate.rank === 2) { matches.push(candidate); pending = undefined; }
    else if (!pending || candidate.rank > pending.rank) pending = candidate;
  }
  if (pending) matches.push(pending);
  return matches;
}

function extractSubquestionDetails(text, matches) {
  if (!matches.length) return [];
  // 小问编号之前的导语/步骤里也可能有下划线（如“步骤①……______端”，随后 Q1 追问“步骤①应置于哪端”）。
  // 这类前置空位默认归入 Q1，并单独记录 preamble_blanks，供输出时人工核对，避免出现“未归类 B 号”。
  const preamble = text.slice(0, matches[0].index);
  const preambleBlanks = countBlanks(preamble);
  return matches.map((m, i) => {
    const end = i + 1 < matches.length ? matches[i + 1].index : text.length;
    const body = text.slice(m.end, end).trim();
    return {
      label: m.label,
      text: body,
      blanks: countBlanks(body) + (i === 0 ? preambleBlanks : 0),
      preamble_blanks: i === 0 ? preambleBlanks : 0,
      ...(m.rank === 0 ? { loose_boundary: true } : {}),
    };
  });
}

const FIGURE_CLAUSE_BREAK = /[，,。；;？！?!\r\n]/;
const OPTION_REF_BEFORE = /(?:选项(?:[A-H](?:[、和及与][A-H])*)?|[A-H](?:项|选项))(?:分别)?(?:对应的?|所示的?|中的?|的|见|如|为|是)?$/i;
const OPTION_REF_AFTER = /^(?:所示的?)?(?:分别)?(?:为|是|对应(?:于)?)?(?:各选项|备选项|选项|[A-H](?:项|选项))/i;

function namedFigureReferences(text, ranges) {
  const refs = outsideMath(text, /(?<!\\)图[^\S\r\n]*(?:([1-9１-９][0-9０-９]?)(?![0-9０-９])|[（(]\s*([1-9１-９][0-9０-９]?)\s*[）)])/g, ranges);
  const groups = [];
  let previousEnd = 0;
  for (let i = 0; i < refs.length;) {
    const start = refs[i].index;
    let number = 0;
    let end;
    // 只在纯图号列表内共享限定语。每一处引用独立判断，不按相同图号全题消重。
    do {
      const m = refs[i++];
      number = Math.max(number, Number(asciiDigits(m[1] ?? m[2])));
      end = m.index + m[0].length;
    } while (refs[i] && /^\s*(?:[、和及与或至~～—–-]|以及)\s*$/.test(text.slice(end, refs[i].index)));
    const before = text.slice(previousEnd, start).split(FIGURE_CLAUSE_BREAK).at(-1).replace(/\s/g, '');
    const after = text.slice(end, refs[i]?.index).split(FIGURE_CLAUSE_BREAK, 1)[0].replace(/\s/g, '');
    previousEnd = end;
    const option = OPTION_REF_BEFORE.test(before) || OPTION_REF_AFTER.test(after);
    const stem = /(?:题干|题面|题设)(?:中的?|给出的?|的)?$/.test(before) || /^(?:所示的|为|是)(?:题干|题面|题设)/.test(after);
    const given = /(?:如|由|据|根据)$/.test(before) && /^(?:所示|可知|中)/.test(after);
    groups.push({ number, role: option && stem ? 'unknown' : option ? 'option' : stem || given ? 'stem' : 'unknown' });
  }
  return groups;
}

function figureWarnings(stem, ranges, placeholderCount, stemCount, optionCount) {
  const refs = namedFigureReferences(stem, ranges);
  const stemRef = refs.reduce((n, ref) => ref.role === 'stem' || (ref.role === 'unknown' && !optionCount) ? Math.max(n, ref.number) : n, 0);
  const optionRef = refs.some(({ role }) => role === 'option');
  const missingStem = !stemCount && (placeholderCount || stemRef);
  const warnings = [];
  if (missingStem) {
    warnings.push(placeholderCount
      ? `题干有 ${placeholderCount} 处图位，但未找到题干图片路径`
      : `题面提到图${stemRef}，但未找到独立的题干图路径；请核对题源（待核实）`);
  }
  if (optionRef && !optionCount && !stemCount) warnings.push('题面引用选项图，但未找到选项图片路径；请核对题源（待核实）');

  // 数量差异只能提示核对面板，不证明图件缺失或归属正确。
  let review;
  if (stemCount && placeholderCount && stemCount !== placeholderCount) {
    review = `题干有 ${placeholderCount} 处图位，引用 ${stemCount} 个文件；先按图内标注核对，不凭数量判断缺图`;
  } else if (stemCount && stemRef > stemCount) {
    review = `题面引用到图${stemRef}，题干引用 ${stemCount} 个文件；先按图内标注核对，不凭数量判断缺图`;
  } else if (optionRef && !optionCount && stemCount) {
    review = '题面引用选项图，但只有顶层图件；请核对归属，不按图号分配';
  } else if (!missingStem && optionCount && (refs.some(({ role }) => role === 'unknown') || (optionRef && stemRef))) {
    review = '题面图号可能涉及题干与选项；请按图内标注核对面板和归属，不按图号分配';
  } else if (stemCount && !placeholderCount) {
    review = '题干有图件但没有 [图] 占位；请按图内标注核对位置和归属';
  }
  if (review) warnings.push(`待核对图中面板与占位：${review}`);
  return warnings;
}

export function normalizeQuestion(q, options = {}) {
  assertInputData(q);
  assertInputData(options);
  if (!q || typeof q !== 'object' || Array.isArray(q) || !options || typeof options !== 'object' || Array.isArray(options)) throw new TypeError('Question and host options must be records');
  const publicRoot = options.publicRoot ?? 'public';
  const warnings = [];
  const notes = [];
  const stem = String(q.stem ?? '').trim();
  const ranges = mathRanges(stem);
  const placeholders = outsideMath(stem, /(?<![!\\])(?:\[图\]|【图】|\[image\]|\[img\])/gi, ranges);
  const type = String(q.type ?? '').trim();
  const parsed = parseOptions(q.options);
  const kind = classifyType(type, stem, parsed.options);
  const isChoice = ['choice', 'multi_choice'].includes(kind);
  const topImagesRaw = collectTopImages(q);
  const optionImagePaths = parsed.options.flatMap((o) => o.images).filter(Boolean);
  const optionImageSet = new Set(optionImagePaths);

  // 顶层 images 可能同时包含题干图与选项图。按选项图路径扣除，其余归到题干。
  const stemImagesRaw = topImagesRaw.filter((p) => !optionImageSet.has(p));
  const figures = [];
  for (const p of stemImagesRaw) {
    figures.push({ id: `G${figures.length + 1}`, path: p, absolutePath: toAbsoluteImage(p, publicRoot), role: 'stem' });
  }
  for (const o of parsed.options) {
    for (const p of o.images) {
      figures.push({ id: `G${figures.length + 1}`, path: p, absolutePath: toAbsoluteImage(p, publicRoot), role: 'option', option: o.label });
    }
  }
  // 顶层 images 里未被归入题干/选项的图片，补成题干图（有些旧数据把选项图放顶层）。
  for (const p of topImagesRaw) {
    if (!figures.some((f) => f.path === p)) {
      figures.push({ id: `G${figures.length + 1}`, path: p, absolutePath: toAbsoluteImage(p, publicRoot), role: 'stem' });
    }
  }

  if (!stem) warnings.push('题干为空');
  if (isChoice && !parsed.options.length) warnings.push('题型为选择题，但未解析出选项');
  if (!isChoice && parsed.options.length) warnings.push('非选择题含 options 字段；多为某一小问的选项，不能当作整题选项');
  if (parsed.format === 'unknown') warnings.push('options 字段格式无法识别');
  if (parsed.options.length > 8) warnings.push(`选项 ${parsed.options.length} 个，超过常规 4 个；请确认是否为多小问选项`);
  warnings.push(...figureWarnings(stem, ranges, placeholders.length, stemImagesRaw.length, optionImagePaths.length));
  // 末尾“已含空位的完整句 + 又一个孤立下划线”：多为题库残留标记，不是新作答点。
  if (/_{2,}[^。\n]{0,16}。\s*_{2,}\s*[。；;]?\s*$/.test(stem)) {
    warnings.push('疑似残留空位：最后一个下划线前是已含空位的完整句，且其后无设问；请核对是否应删除（待核实）');
  }
  for (const f of figures) {
    if (!f.absolutePath) warnings.push(`图片路径未获宿主 publicRoot 范围授权（待核实）：${f.id}`);
    else if (!publicImageExists(f.absolutePath, publicRoot)) warnings.push(`图片文件不存在或为未授权符号链接：${f.absolutePath}`);
  }
  const matches = findSubquestionMatches(stem, ranges, placeholders);
  const subquestions = matches.map(({ label }) => label);
  const subquestionDetails = extractSubquestionDetails(stem, matches);
  // 残留空位不计入作答点：最后一个孤立下划线前已是含空位的完整句。
  const strayBlankDetected = /_{2,}[^。\n]{0,16}。\s*_{2,}\s*[。；;]?\s*$/.test(stem);
  if (strayBlankDetected) {
    const last = subquestionDetails[subquestionDetails.length - 1];
    if (last && Number(last.blanks) > 0) {
      last.blanks = Number(last.blanks) - 1;
      last.stray_blank_removed = true;
    }
  }
  const blankCount = Math.max(0, countBlanks(stem) - (strayBlankDetected ? 1 : 0));
  const mappedBlanks = subquestionDetails.reduce((n, s) => n + s.blanks, 0);
  if (subquestions.length) notes.push(`含 ${subquestions.length} 个小问：${subquestions.join('、')}`);
  if (subquestionDetails.some((s) => s.loose_boundary)) {
    notes.push('小问编号未落在句首/换行处，已按“1→2→3 连续递增”宽松识别；请人工核对小问边界（待核实）');
  }
  if (blankCount) notes.push(`题面共 ${blankCount} 个空位${subquestions.length ? `；按小问分布为 ${subquestionDetails.map((s) => `Q${s.label}:${s.blanks}`).join('，')}` : ''}`);
  if (blankCount >= 2 && !subquestions.length) {
    notes.push('题面有多个空但无小问编号；按题面从左到右顺序编 B1…Bn，不得合并。');
  }
  const preambleBlanks = subquestionDetails[0]?.preamble_blanks || 0;
  if (preambleBlanks > 0) {
    warnings.push(`小问编号前有 ${preambleBlanks} 个空位，已暂归 Q1（常见于“步骤①……____”再由 Q1 追问）；请按原文核对空位归属`);
  }
  if (blankCount && subquestions.length && mappedBlanks < blankCount) {
    warnings.push(`题面 ${blankCount} 个空位，但小问分段只统计到 ${mappedBlanks} 个；可能有空位在小问编号之前，或题面换行异常，需按原文逐空核对`);
  }

  const kps = asArray(q.knowledge_points ?? q.knowledgePoints ?? q.kps ?? [])
    .map((k) => (k && typeof k === 'object' ? [k.code, k.name].filter(Boolean).join(' ') : String(k)))
    .filter(Boolean);

  const normalized = {
    id: q.id,
    subject: q.subject,
    region: q.region,
    year: q.year,
    seq: q.seq,
    type,
    kind,
    stem,
    options: parsed.options,
    options_format: parsed.format,
    figures,
    subquestions,
    subquestion_details: subquestionDetails,
    blank_count: blankCount,
    blank_map: subquestionDetails.map((s) => ({ label: s.label, blanks: s.blanks })),
    knowledge_points: kps,
    official_answer: String(q.answer ?? ''),
    solution: String(q.solution ?? q.analysis ?? ''),
    warnings,
    notes,
    // Retain source OCR/web/image metadata privately; never infer controls from it.
    input_sources: Object.fromEntries(['ocr', 'ocr_text', 'rawweb', 'raw_web', 'web', 'images', 'image', 'figures'].filter((key) => Object.hasOwn(q, key)).map((key) => [key, structuredClone(q[key])])),
  };
  const views = buildInputViews(normalized, { mode: options.mode ?? 'explain' });
  normalized.input_boundary = views.boundary;
  normalized.prompt_markdown = renderInputPrompt(views, { includeAnswer: options.includeAnswer, includeSolution: options.includeSolution, analysis: String(q.analysis ?? '') });
  assertInputData(normalized); // Also bound encoded output; every returned record can be safely re-projected.
  return normalized;
}

export function normalizeMany(questions, options = {}) {
  // Apply limits per question, not to a legitimate full-library batch.
  if (!Array.isArray(questions)) throw new TypeError('Questions must be an input data list');
  return questions.map((q) => normalizeQuestion(q, options));
}
