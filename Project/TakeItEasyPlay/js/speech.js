// 瀏覽器內建語音朗讀
const synth = window.speechSynthesis;
let voice = null;
let run = 0;

function pickVoice() {
  const voices = synth.getVoices().filter((v) => /^en[-_]/i.test(v.lang));
  voice = voices.find((v) => /en[-_]US/i.test(v.lang) && /natural|google|samantha/i.test(v.name))
    || voices.find((v) => /en[-_]US/i.test(v.lang))
    || voices[0] || null;
}

export const supported = Boolean(synth);
if (synth) {
  pickVoice();
  synth.addEventListener('voiceschanged', pickVoice);
}

export function stop() {
  run++;
  synth?.cancel();
}

/** 長段落逐句唸，避免部分瀏覽器唸到一半中斷。 */
export function speak(text) {
  if (!synth) return;
  stop();
  const current = run;
  const parts = String(text).split(/(?<=[.?!]["”']?)\s+|\n+/).filter(Boolean);
  const next = (i) => {
    if (current !== run || i >= parts.length) return;
    const u = new SpeechSynthesisUtterance(parts[i]);
    u.lang = 'en-US';
    if (voice) u.voice = voice;
    u.rate = Number(document.querySelector('#rate').value);
    u.onend = () => next(i + 1);
    synth.speak(u);
  };
  next(0);
}
