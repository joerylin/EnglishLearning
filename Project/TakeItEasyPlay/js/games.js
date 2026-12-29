import { speak, supported } from './speech.js';
import { h, progress, record, shuffle, speakButton } from './util.js';

const ROUNDS = 10;

/** 先出答錯過的字（最多一半），其餘隨機。 */
function draw(pool, key) {
  const wrong = progress().wrong;
  const all = shuffle(pool);
  const missed = all.filter((x) => wrong[x[key]]).slice(0, ROUNDS / 2);
  return shuffle([...missed, ...all.filter((x) => !missed.includes(x))].slice(0, ROUNDS));
}

/** 出題框架：ask(item, done) 回傳畫面元素，作答後呼叫 done(對錯, 正解說明)。 */
function quiz(root, items, key, ask, restart) {
  let index = 0;
  let score = 0;
  const show = () => {
    if (index >= items.length) {
      root.replaceChildren(h('div', { class: 'card result' },
        h('h2', {}, `答對 ${score} / ${items.length}`),
        h('p', { class: 'stars' }, '⭐'.repeat(score) || '再試一次！'),
        h('button', { type: 'button', onclick: restart }, '再玩一次')));
      return;
    }
    const item = items[index];
    const feedback = h('div', { class: 'feedback', role: 'status' });
    let answered = false;
    const done = (correct, answer) => {
      if (answered) return;
      answered = true;
      if (correct) score++;
      record(item[key], correct);
      const next = h('button', { type: 'button', onclick: () => { index++; show(); } }, '下一題');
      feedback.replaceChildren(h('p', { class: correct ? 'ok' : 'no' }, correct ? '✅ 答對了！' : '❌ 再記一次'), h('p', {}, answer), next);
      next.focus();
    };
    root.replaceChildren(h('p', { class: 'muted' }, `第 ${index + 1} / ${items.length} 題`),
      h('div', { class: 'card question' }, ask(item, done), feedback));
  };
  show();
}

const describe = (w) => [w.emoji, w.word, w.kk, w.zh].filter(Boolean).join('　');

/** 四選一。label 相同的選項不重複出現，避免兩個都算對。 */
function options(pool, item, label, done) {
  const used = new Set([label(item)]);
  const others = [];
  for (const w of shuffle(pool)) {
    if (others.length === 3) break;
    if (!used.has(label(w))) { used.add(label(w)); others.push(w); }
  }
  const box = h('div', { class: 'choices' });
  for (const w of shuffle([item, ...others])) {
    box.append(h('button', { type: 'button', class: 'choice', onclick: (e) => {
      for (const b of box.children) {
        b.disabled = true;
        if (b.textContent === label(item)) b.classList.add('right');
      }
      if (w !== item) e.currentTarget.classList.add('wrong');
      done(w === item, describe(item));
    } }, label(w)));
  }
  return box;
}

function listen({ root, words, restart }) {
  quiz(root, draw(words, 'word'), 'word', (item, done) => {
    speak(item.word);
    return [h('h2', {}, '聽聽看，是哪個字？'), speakButton(item.word, '再聽一次'), options(words, item, (w) => w.word, done)];
  }, restart);
}

function meaning({ root, words, restart }) {
  quiz(root, draw(words, 'word'), 'word', (item, done) => {
    const toChinese = Math.random() < 0.5;
    return [
      h('h2', {}, toChinese ? item.word : item.zh),
      toChinese && speakButton(item.word, '聽發音'),
      h('p', { class: 'muted' }, toChinese ? '選出中文意思' : '選出英文單字'),
      options(words, item, (w) => (toChinese ? w.zh : w.word), done),
    ];
  }, restart);
}

function spell({ root, words, restart }) {
  const simple = words.filter((w) => /^[A-Za-z][A-Za-z -]{1,14}$/.test(w.word));
  quiz(root, draw(simple, 'word'), 'word', (item, done) => {
    const input = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': '輸入英文單字' });
    const submit = (e) => {
      e.preventDefault();
      if (!input.value.trim()) return;
      input.disabled = true;
      done(input.value.trim().toLowerCase() === item.word.toLowerCase(), describe(item));
    };
    speak(item.word);
    setTimeout(() => input.focus());
    return [
      h('h2', {}, `${item.emoji || ''} ${item.zh}`),
      h('p', { class: 'muted' }, `第一個字母是 ${item.word[0]}，共 ${item.word.length} 個字元`),
      speakButton(item.word, '再聽一次'),
      h('form', { onsubmit: submit }, input, h('button', { type: 'submit' }, '確定')),
    ];
  }, restart);
}

function order({ root, sentences, restart }) {
  const usable = sentences.filter((s) => {
    const n = s.en.split(/\s+/).length;
    return n >= 3 && n <= 14;
  });
  quiz(root, draw(usable, 'en'), 'en', (item, done) => {
    const answer = item.en.split(/\s+/);
    const picked = [];
    const line = h('div', { class: 'answer-line' });
    const bank = h('div', { class: 'bank' });
    const check = () => {
      if (picked.length !== answer.length) return;
      const correct = picked.map((p) => p.word).join(' ') === item.en.split(/\s+/).join(' ');
      for (const b of line.children) b.disabled = true;
      done(correct, `${item.en}　${item.zh}`);
    };
    for (const word of shuffle(answer)) {
      const tile = h('button', { type: 'button', class: 'tile' }, word);
      const entry = { word, tile };
      tile.addEventListener('click', () => {
        const at = picked.indexOf(entry);
        if (at < 0) { picked.push(entry); line.append(tile); } else { picked.splice(at, 1); bank.append(tile); }
        check();
      });
      bank.append(tile);
    }
    return [h('h2', {}, '把單字排成句子'), h('p', {}, item.zh), speakButton(item.en, '聽句子'), line, bank];
  }, restart);
}

function match({ root, words, restart }) {
  const seen = new Set();
  const pairs = shuffle(words).filter((w) => !seen.has(w.zh) && seen.add(w.zh)).slice(0, 6);
  const cards = shuffle(pairs.flatMap((w) => [
    { w, face: `${w.emoji || ''} ${w.word}`.trim(), en: true },
    { w, face: w.zh, en: false },
  ]));
  let open = [];
  let left = pairs.length;
  let tries = 0;
  const status = h('p', { class: 'muted', role: 'status' }, '翻兩張牌，找出英文和中文的配對');
  const board = h('div', { class: 'board' }, cards.map((card) => {
    const el = h('button', { type: 'button', class: 'flip', 'aria-label': '蓋著的牌' }, '❓');
    el.addEventListener('click', () => {
      if (open.length === 2 || el.classList.contains('up')) return;
      el.classList.add('up');
      el.textContent = card.face;
      el.setAttribute('aria-label', card.face);
      if (card.en && supported) speak(card.w.word);
      open.push({ card, el });
      if (open.length < 2) return;
      tries++;
      const [a, b] = open;
      if (a.card.w === b.card.w) {
        a.el.classList.add('right');
        b.el.classList.add('right');
        record(a.card.w.word, true);
        open = [];
        if (--left === 0) {
          status.replaceChildren(`🎉 全部配對成功！共翻了 ${tries} 次。`, h('button', { type: 'button', onclick: restart }, '再玩一次'));
        }
      } else {
        setTimeout(() => {
          for (const x of open) {
            x.el.classList.remove('up');
            x.el.textContent = '❓';
            x.el.setAttribute('aria-label', '蓋著的牌');
          }
          open = [];
        }, 1100);
      }
    });
    return el;
  }));
  root.replaceChildren(status, board);
}

export const games = {
  listen: { name: '聽音選字', icon: '👂', run: listen, needsSpeech: true },
  meaning: { name: '中英選擇', icon: '🔤', run: meaning },
  spell: { name: '聽寫拼字', icon: '✏️', run: spell },
  order: { name: '句子重組', icon: '🧩', run: order },
  match: { name: '翻牌配對', icon: '🃏', run: match, kidOnly: true },
};
