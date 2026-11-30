// Shared structural declarations, not proof of the question's semantic completeness.
function proseLines(body, includeQuotes = false) {
  const lines = [];
  let fence = null;
  for (const line of String(body).split('\n')) {
    const code = line.match(/^ {0,3}(`{3,}|~{3,})/);
    if (code) {
      if (!fence) fence = code[1];
      else if (code[1][0] === fence[0] && code[1].length >= fence.length) fence = null;
      continue;
    }
    if (!fence && (includeQuotes || !/^\s*>/.test(line))) lines.push(line);
  }
  return fence ? [] : lines;
}

export function noHiddenDeclaration(body) {
  const prose = proseLines(body).filter((line) => line.trim()
    && !/^\s*[|>#]/.test(line) && !/^\s*第\s*[1-4]\s*步/.test(line)
    && !/^\s*(?:MEDIA:|!\[|https?:\/\/|file:\/\/|\/|[A-Za-z]:[\\/])/.test(line)
    && !/^\s*\[[^\]]*\]\([^)]*\)\s*$/.test(line))
    .join('\n').replace(/\*\*|__/g, '').trim();
  const marker = prose.match(/^[（(]?(?:本题)?(?:无(?:新增)?(?:隐含条件|[ \t]*H)|没有命中专项隐含条件|无|None)(?=[\s。.;；:：,，、（）()]|$)/i);
  const reason = marker ? prose.slice(marker[0].length).replace(/[\s。.;；:：,，、（）()]/g, '') : '';
  return { claimed: Boolean(marker), explained: /[\p{L}\p{N}]/u.test(reason) };
}

export function hasHiddenRow(body) {
  const prose = proseLines(body, true).join('\n').replace(/\*\*|__/g, '');
  return /^\s*(?:>\s*)?(?:\|\s*|[-*]\s*|\d+[.)]\s*)?H\d+\b/m.test(prose)
    || /\bH\d+\s*[:：]/.test(prose);
}
