// 把各種教材格式轉成網站用的資料。全部是純函式，方便測試。

const CJK = /[\u3400-\u9fff]/;
const EMOJI = /\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}\uFE0F?)*/gu;

export const emojisIn = (s) => (s.match(EMOJI) || []).join('');

export function clean(s) {
  return String(s ?? '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/\*\*|__|`/g, '')
    .replace(EMOJI, '')
    .replace(/[\uFE0F\u200D]/g, '')
    .replace(/\\$/gm, '')
    .replace(/[ \t\u3000]+/g, ' ')
    .trim();
}

/** 「English. 中文。」拆成 { en, zh }。 */
export function splitBilingual(s) {
  const text = clean(String(s ?? '').replace(/<br\s*\/?>/gi, '\n'));
  const lines = text.split('\n').map((x) => x.trim()).filter(Boolean);
  if (lines.length > 1 && !CJK.test(lines[0])) {
    return { en: lines[0], zh: lines.slice(1).join(' ') };
  }
  const t = lines.join(' ');
  const i = t.search(CJK);
  if (i < 0) return { en: t, zh: '' };
  let head = t.slice(0, i);
  // 中譯可能以英文人名或引號開頭，所以切在最後一個英文句尾
  const end = head.match(/^.*[.?!]["'”’)]?(?=\s*[／/（(「『\s]|$)/s);
  if (end) head = end[0];
  const en = head.replace(/[\s／/（(「『]+$/, '').trim();
  const zh = t.slice(head.length).replace(/^[\s／/（(]+/, '').replace(/[）)]$/, '').trim();
  return { en, zh };
}

/** 取某標題之後、到下一個同級或更高級標題之前的內容。 */
function section(md, pattern) {
  const lines = md.split('\n');
  const start = lines.findIndex((l) => /^#{1,6} /.test(l) && pattern.test(l));
  if (start < 0) return null;
  const level = lines[start].match(/^#+/)[0].length;
  let end = start + 1;
  while (end < lines.length) {
    const m = lines[end].match(/^(#+) /);
    if (m && m[1].length <= level) break;
    end++;
  }
  return { heading: lines[start], body: lines.slice(start + 1, end).join('\n') };
}

/** 解析第一個 Markdown 表格，回傳以欄位名稱為 key 的列。 */
export function parseTable(text) {
  const rows = [];
  for (const line of text.split('\n')) {
    if (line.trim().startsWith('|')) {
      rows.push(line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim()));
    } else if (rows.length) break;
  }
  if (rows.length < 3) return [];
  const [header, , ...body] = rows;
  return body.map((cells) => Object.fromEntries(header.map((h, i) => [h, cells[i] ?? ''])));
}

const column = (row, ...names) => {
  for (const name of names) {
    const key = Object.keys(row).find((k) => k.includes(name));
    if (key) return row[key];
  }
  return '';
};

// ---------- 成人版課程 ----------

/** 段落：以空行、只有「>」的行、或「**1.**」分隔。 */
function blocks(text) {
  const out = [];
  let cur = [];
  const flush = () => { if (cur.length) out.push(cur); cur = []; };
  for (const raw of text.split('\n')) {
    const quote = raw.startsWith('>');
    const line = raw.replace(/^>\s?/, '').trim();
    if (!line || /^-{3,}$/.test(line) || /^#/.test(line)) { flush(); continue; }
    if (/^\*\*\d+\.\*\*$/.test(line)) { flush(); continue; }
    if (cur.length && cur[0].quote !== quote) flush();
    cur.push({ quote, line: clean(line) });
  }
  flush();
  return out.map((b) => ({ quote: b[0].quote, text: b.map((x) => x.line).join('\n') }));
}

export function parseParagraphs(body) {
  const stop = body.search(/^### (重點單字)/m);
  const text = stop < 0 ? body : body.slice(0, stop);
  const split = text.search(/^### 英中對照/m);
  if (split >= 0) {
    const en = blocks(text.slice(0, split));
    const zh = blocks(text.slice(split).replace(/^### 英中對照.*$/m, ''));
    const paired = en.map((b, i) => ({ en: b.text, zh: zh[i]?.text ?? '' }));
    if (zh.length > en.length) {
      paired.at(-1).zh += '\n' + zh.slice(en.length).map((b) => b.text).join('\n');
    }
    return paired;
  }
  const out = [];
  for (const b of blocks(text)) {
    const isZh = b.quote || !/[A-Za-z]{3,}\s+[A-Za-z]+/.test(b.text) && CJK.test(b.text);
    if (isZh && out.length) out.at(-1).zh += (out.at(-1).zh ? '\n' : '') + b.text;
    else if (!isZh) out.push({ en: b.text, zh: '' });
  }
  return out;
}

export function parsePhrases(text) {
  const out = [];
  for (const raw of text.split('\n')) {
    const head = raw.match(/^\d+\.\s+\*\*(.+?)\*\*\s*(.*)$/);
    if (head) {
      const [meaning, inline] = head[2].replace(/^[：:]\s*/, '').split(/例句[：:]/);
      out.push({ phrase: clean(head[1]), zh: clean(meaning).replace(/。$/, ''), examples: [] });
      if (inline) out.at(-1).examples.push(splitBilingual(inline));
      continue;
    }
    if (/^(#|>|-{3})/.test(raw)) { if (out.length) break; continue; }
    const line = clean(raw.replace(/^\s*[-*]\s+/, '').replace(/^\s*例句?[：:]\s*/, ''));
    if (!line || !out.length) continue;
    const last = out.at(-1).examples.at(-1);
    if (CJK.test(line[0]) && last && !last.zh) last.zh = line;
    else out.at(-1).examples.push(splitBilingual(line));
  }
  return out;
}

function parseReview(body) {
  const rows = parseTable(body);
  if (rows.length) {
    return rows.map((r) => {
      const ex = splitBilingual(column(r, '例句'));
      return {
        word: clean(column(r, '單字')), pos: clean(column(r, '詞性')), zh: clean(column(r, '中文')),
        kk: clean(column(r, 'KK')), example: ex.en, exampleZh: ex.zh,
      };
    }).filter((w) => w.word);
  }
  return body.split(/^### (?=\d+\.)/m).slice(1).map((chunk) => {
    const word = clean(chunk.split('\n')[0].replace(/^\d+\.\s*/, ''));
    const field = (name) => chunk.match(new RegExp(`\\*\\*${name}[^*]*\\*\\*[：:]\\s*(.+)`))?.[1] ?? '';
    const ex = splitBilingual(field('例句'));
    return {
      word, pos: clean(field('詞性')), zh: clean(field('中文')), kk: clean(field('KK')),
      example: ex.en, exampleZh: ex.zh || clean(chunk.match(/中譯[：:]\s*(.+)/)?.[1] ?? ''),
    };
  }).filter((w) => w.word);
}

export function parseAdultLesson(md, id) {
  md = md.replace(/\r\n/g, '\n');
  const part1 = section(md, /^## Part 1/);
  if (!part1) return null;
  const title = part1.body.match(/^### (?!重點|英中|實用)(.+)$/m)?.[1] ?? id;
  const vocab = section(part1.body, /重點單字/);
  const phrases = section(part1.body, /實用片語/);
  const part2 = section(md, /^## Part 2/);
  return {
    id,
    title: clean(title).replace(/^Subject:\s*/, ''),
    topic: clean(md.match(/今日主題[：:]\s*(.+)/)?.[1] ?? ''),
    paragraphs: parseParagraphs(part1.body),
    vocab: parseTable(vocab?.body ?? '').map((r) => ({
      word: clean(column(r, '單字')), pos: clean(column(r, '詞性')), kk: clean(column(r, 'KK')),
      zh: clean(column(r, '中文')), example: clean(column(r, '例句')),
    })).filter((w) => w.word),
    phrases: parsePhrases(phrases?.body ?? ''),
    review: parseReview(part2?.body ?? ''),
  };
}

// ---------- 兒童版課程 ----------

export function parseStory(body) {
  const lines = body.split('\n');
  const out = [];
  for (let i = 0; i < lines.length - 1; i++) {
    if (!lines[i].trimEnd().endsWith('\\')) continue;
    const en = clean(lines[i]);
    const zh = clean(lines[i + 1]).replace(/^（(.*)）$/, '$1');
    if (!/[A-Za-z]/.test(en) || CJK.test(en) || !CJK.test(zh)) continue;
    out.push({ en, zh, emoji: emojisIn(lines[i] + lines[i + 1]) });
    i++;
  }
  return out;
}

export function parseKidVocab(body) {
  return parseTable(body).map((r) => {
    const wordCell = column(r, '單字');
    const [wordPart, ...rest] = wordCell.split(/<br\s*\/?>/i);
    const [kk, ...hint] = column(r, '發音', '怎麼唸').split(/<br\s*\/?>|／/i);
    const ex = splitBilingual(column(r, '例句'));
    return {
      word: clean(wordPart),
      zh: clean(column(r, '中文') || rest.join(' ')),
      kk: clean(kk),
      hint: clean(hint.join(' ')),
      emoji: emojisIn(wordCell) || emojisIn(column(r, '圖')),
      example: ex.en,
      exampleZh: ex.zh,
    };
  }).filter((w) => w.word && w.zh);
}

export function parseKidLesson(md, id) {
  md = md.replace(/\r\n/g, '\n');
  const part1 = section(md, /Part\s*1/);
  const part2 = section(md, /Part\s*2/);
  if (!part1 || !part2) return null;
  const title = part1.heading.split(/[｜|：:—]/).slice(1).join(' ').replace(/^\s*小故事[\s｜:：—]*/, '');
  return {
    id,
    title: clean(title.replace(/\s*Story$/, '') || md.match(/(?:今[天日]的?故事|今天的主題)[：:]\s*(.+)/)?.[1]) || id,
    emoji: emojisIn(part1.body.slice(0, 200)).match(EMOJI)?.[0] ?? '📖',
    sentences: parseStory(part1.body),
    vocab: parseKidVocab(part2.body),
  };
}

// ---------- wordbook 檔名 ----------

export function parseWordFile(filename) {
  const m = filename.match(/^(.*)\.(png|jpe?g)$/i);
  if (!m) return null;
  const name = m[1].replace(/_\d+$/, '').trim();
  const head = name.match(/^([A-Za-z][A-Za-z '’-]*?)\s*(?=-?\[|-(?:n|vt|vi|v|a|ad|adv)\]|-?[\u3400-\u9fff（(]|\.{2,}|-\.|$)/);
  if (!head) return null;
  let rest = name.slice(head[0].length);
  rest = rest.replace(/^-?(n|vt|vi|v|a|ad|adv)\]/, '[$1]');
  const pos = [...new Set([...rest.matchAll(/\[([A-Za-z .]+)\]/g)].map((x) => x[1].trim()))];
  const zh = rest.replace(/\[[A-Za-z .]+\]/g, '')
    .replace(/^[-.\s]+|[-.;；\s]+$/g, '')
    .replace(/[;；]?-+[;；]?/g, '；')
    .replace(/^[；;]+/, '');
  if (!CJK.test(zh) || /^[（(][^）)]*[）)]$/.test(zh)) return null;
  return { word: head[1].trim(), pos: pos.join(' / '), zh };
}

export function mergeWords(entries) {
  const map = new Map();
  for (const w of entries) {
    const key = w.word.toLowerCase();
    const old = map.get(key);
    if (!old) map.set(key, { ...w });
    else for (const [k, v] of Object.entries(w)) if (!old[k]) old[k] = v;
  }
  return [...map.values()];
}

// ---------- 一般筆記 ----------

export function parseNote(md, id) {
  md = md.replace(/\r\n/g, '\n');
  return { id, title: clean(md.match(/^# (.+)$/m)?.[1] ?? id), markdown: md };
}
