import { speak, supported } from './speech.js';

/** 建立元素。教材文字一律當純文字放入，不解讀 HTML。 */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...children.flat().filter((c) => c != null && c !== false));
  return el;
}

export const speakButton = (text, label = '播放') =>
  h('button', { class: 'speak', type: 'button', title: '朗讀', 'aria-label': `朗讀 ${text.slice(0, 40)}`, disabled: !supported, onclick: () => speak(text) }, `🔊 ${label}`);

export function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// 學習紀錄只存在本機瀏覽器
const KEY = 'takeiteasy-play';
export function progress() {
  try {
    return { stars: 0, wrong: {}, ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return { stars: 0, wrong: {} };
  }
}
export function record(key, correct) {
  const p = progress();
  if (correct) {
    p.stars++;
    if (p.wrong[key] > 1) p.wrong[key]--;
    else delete p.wrong[key];
  } else p.wrong[key] = (p.wrong[key] || 0) + 1;
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* 無痕模式等情況不記錄 */ }
}
