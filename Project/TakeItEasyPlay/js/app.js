import { games } from './games.js';
import { adultLesson, kidLesson, note } from './reader.js';
import { stop, supported } from './speech.js';
import { h, progress } from './util.js';

const app = document.querySelector('#app');
const nav = document.querySelector('#nav');
const cache = {};

async function load(mode) {
  if (!cache[mode]) {
    const res = await fetch(`data/${mode}.json`, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`讀不到資料（${res.status}）`);
    cache[mode] = await res.json();
  }
  return cache[mode];
}

/** 出題範圍：單一課、全部課文，或（一般版）wordbook。 */
function pool(data, mode, scope) {
  const lessons = data.lessons.filter((l) => scope === 'all' || scope === l.id);
  const lessonWords = lessons.flatMap((l) => [...l.vocab, ...(l.review || [])]);
  const seen = new Set();
  const words = (scope === 'wordbook' ? data.wordbook : lessonWords)
    .filter((w) => w.zh && !seen.has(w.word.toLowerCase()) && seen.add(w.word.toLowerCase()));
  const sentences = mode === 'kid'
    ? lessons.flatMap((l) => l.sentences)
    : lessons.flatMap((l) => [...l.vocab, ...l.review]
      .filter((w) => w.exampleZh)
      .map((w) => ({ en: w.example, zh: w.exampleZh })));
  return { words, sentences };
}

function home() {
  return [
    h('h1', {}, '選一個模式'),
    h('div', { class: 'grid modes' },
      h('a', { class: 'card big', href: '#/adult' }, h('span', { class: 'emoji' }, '📘'), h('h2', {}, '一般'), h('p', {}, '商業、運動、健康短文與單字庫')),
      h('a', { class: 'card big kid-card', href: '#/kid' }, h('span', { class: 'emoji' }, '🦁'), h('h2', {}, '孩童 for Kid'), h('p', {}, '聽故事、玩遊戲、集星星'))),
  ];
}

function menu(data, mode) {
  const kid = mode === 'kid';
  return [
    h('h1', {}, kid ? '🌈 今天想玩什麼？' : '練習與閱讀'),
    kid && h('p', { class: 'stars' }, `⭐ 已經收集 ${progress().stars} 顆星星`),
    h('h2', {}, '遊戲與測驗'),
    h('div', { class: 'grid' }, Object.entries(games)
      .filter(([, g]) => (kid || !g.kidOnly) && (supported || !g.needsSpeech))
      .map(([id, g]) => h('a', { class: 'card tile-link', href: `#/${mode}/play/${id}` }, h('span', { class: 'emoji' }, g.icon), g.name))),
    h('h2', {}, kid ? '故事屋' : '短文'),
    h('div', { class: 'grid lessons' }, data.lessons.map((l) => h('a', { class: 'card', href: `#/${mode}/read/${l.id}` },
      kid && h('span', { class: 'emoji' }, l.emoji), h('strong', {}, l.title),
      h('div', { class: 'muted' }, kid ? l.id.slice(0, 8) : l.topic || l.id)))),
    !kid && data.notes.length > 0 && [h('h2', {}, '單字筆記'),
      h('div', { class: 'grid lessons' }, data.notes.map((n) => h('a', { class: 'card', href: `#/adult/notes/${encodeURIComponent(n.id)}` }, n.title)))],
  ];
}

function play(data, mode, id, scope) {
  const game = games[id];
  const select = h('select', { onchange: (e) => { location.hash = `#/${mode}/play/${id}/${e.target.value}`; } },
    h('option', { value: 'all' }, mode === 'kid' ? '全部故事' : '全部課文單字'),
    mode === 'adult' && id !== 'order' && h('option', { value: 'wordbook' }, `wordbook（${data.wordbook.length} 字）`),
    data.lessons.map((l) => h('option', { value: l.id }, `${l.id.slice(0, 8)} ${l.title}`)));
  select.value = scope;
  const stage = h('div', { class: 'stage' });
  const { words, sentences } = pool(data, mode, scope);
  const start = () => {
    const enough = id === 'order' ? sentences.length > 0 : words.length >= 4;
    if (!enough) stage.replaceChildren(h('p', {}, '這個範圍的題目不夠，請換一個範圍。'));
    else game.run({ root: stage, words, sentences, restart: start });
  };
  start();
  return [h('h1', {}, `${game.icon} ${game.name}`), h('label', {}, '出題範圍 ', select), stage];
}

let renderId = 0;
async function render() {
  const current = ++renderId;
  stop();
  const [mode, view, id, scope] = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  const known = mode === 'adult' || mode === 'kid';
  document.body.className = known ? mode : '';
  nav.replaceChildren(...(known ? [h('a', { href: `#/${mode}` }, mode === 'kid' ? '🏠 遊戲屋' : '目錄')] : []));
  try {
    let content = home();
    if (known) {
      const data = await load(mode);
      if (current !== renderId) return;
      const lesson = view === 'read' && data.lessons.find((l) => l.id === id);
      if (lesson) content = mode === 'kid' ? kidLesson(lesson) : adultLesson(lesson);
      else if (view === 'notes' && data.notes?.some((n) => n.id === id)) content = note(data.notes.find((n) => n.id === id));
      else if (view === 'play' && games[id]) content = play(data, mode, id, scope || 'all');
      else content = menu(data, mode);
    }
    app.replaceChildren(...[content].flat(Infinity).filter(Boolean));
    window.scrollTo(0, 0);
  } catch (error) {
    app.replaceChildren(h('p', {}, `發生問題：${error.message}`));
  }
}

window.addEventListener('hashchange', render);
render();
