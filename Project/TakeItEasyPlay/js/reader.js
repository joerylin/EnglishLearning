import { h, speakButton } from './util.js';

const translation = (zh) => zh && h('details', { class: 'zh', open: true }, h('summary', {}, '中譯'), h('p', {}, zh));

const wordTable = (title, words) => words.length > 0 && h('section', {},
  h('h2', {}, title),
  h('ul', { class: 'words' }, words.map((w) => h('li', { class: 'card' },
    h('div', { class: 'word-head' },
      w.emoji && h('span', { class: 'emoji' }, w.emoji),
      h('strong', {}, w.word), speakButton(w.word, ''),
      h('span', { class: 'muted' }, [w.pos, w.kk, w.hint].filter(Boolean).join('　'))),
    h('div', {}, w.zh),
    w.example && h('div', { class: 'example' }, w.example, ' ', speakButton(w.example, '')),
    w.exampleZh && h('div', { class: 'muted' }, w.exampleZh)))));

export function adultLesson(l) {
  return [
    h('p', { class: 'muted' }, [l.id.replace('_', ' '), l.topic].filter(Boolean).join('｜')),
    h('h1', {}, l.title),
    speakButton(l.paragraphs.map((p) => p.en).join('\n'), '全文朗讀'),
    l.paragraphs.map((p) => h('article', { class: 'card para' },
      h('p', { class: 'en' }, p.en), speakButton(p.en, '本段'), translation(p.zh))),
    wordTable('重點單字', l.vocab),
    l.phrases.length > 0 && h('section', {}, h('h2', {}, '實用片語'),
      l.phrases.map((ph) => h('div', { class: 'card' },
        h('strong', {}, ph.phrase), '　', ph.zh,
        ph.examples.map((e) => h('div', { class: 'example' }, e.en, ' ', speakButton(e.en, ''), e.zh && h('div', { class: 'muted' }, e.zh)))))),
    wordTable('複習單字', l.review),
  ];
}

export function kidLesson(l) {
  return [
    h('h1', {}, `${l.emoji} ${l.title}`),
    speakButton(l.sentences.map((s) => s.en).join('\n'), '聽整個故事'),
    l.sentences.map((s) => h('article', { class: 'card para' },
      h('span', { class: 'emoji' }, s.emoji),
      h('p', { class: 'en' }, s.en), speakButton(s.en, '聽'), translation(s.zh))),
    wordTable('單字小卡', l.vocab),
  ];
}

/** 筆記頁：只處理標題、清單、粗體，其餘照原文顯示；英文清單項目可朗讀。 */
export function note(n) {
  return n.markdown.split('\n').map((line) => {
    const text = line.replace(/\*\*/g, '').trim();
    if (!text || /^-{3,}$/.test(text)) return null;
    const head = text.match(/^(#{1,4})\s+(.*)$/);
    if (head) return h(`h${head[1].length}`, {}, head[2]);
    const item = text.match(/^[-*]\s+(.*)$/);
    const body = item ? item[1] : text;
    const english = body.split(/[：:（(]/)[0].trim();
    const speakable = /^["“A-Za-z][^\u3400-\u9fff]{2,}$/.test(english);
    return h('p', { class: item ? 'item' : '' }, body, speakable && ' ', speakable && speakButton(english, ''));
  });
}
