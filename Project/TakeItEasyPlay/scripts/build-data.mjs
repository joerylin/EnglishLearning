// 讀取整個專案的教材，輸出可部署的網站到 dist/。
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mergeWords, parseAdultLesson, parseKidLesson, parseNote, parseWordFile } from './parse.mjs';

const project = resolve(fileURLToPath(import.meta.url), '../..');
const repo = resolve(project, '../..');
const dist = join(project, 'dist');
const warnings = [];

function walk(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]);
}
const rel = (f) => relative(repo, f).replaceAll('\\', '/');
const markdown = (folder) => walk(join(repo, folder))
  .filter((f) => f.endsWith('.md') && basename(f).toLowerCase() !== 'readme.md')
  .sort();

/** 只收 {年}/{季} 底下的檔案，本機尚未整理的草稿不會重複收錄。 */
function lessons(folder, parse, contentKey) {
  return markdown(folder)
    .filter((f) => /\/\d{4}\/Q[1-4]\/\d{8}_/.test(rel(f)))
    .map((f) => {
      const lesson = parse(readFileSync(f, 'utf8'), basename(f, '.md'));
      if (!lesson || !lesson[contentKey].length || !lesson.vocab.length) {
        warnings.push(`內容不完整：${rel(f)}`);
      }
      return lesson;
    })
    .filter(Boolean)
    .reverse();
}

const adultLessons = lessons('TakeItEasy', parseAdultLesson, 'paragraphs');
const kidLessons = lessons('TakeItEasyKid', parseKidLesson, 'sentences');
const notes = [...markdown('EngHelpHelpMe'), ...markdown('EnglishLearning')]
  .map((f) => parseNote(readFileSync(f, 'utf8'), basename(f, '.md')));

const wordbook = [];
for (const f of walk(join(repo, 'wordbook'))) {
  if (!/\.(png|jpe?g)$/i.test(f)) continue;
  const word = parseWordFile(basename(f));
  if (word) wordbook.push(word);
  else warnings.push(`無法辨識的檔名：${rel(f)}`);
}

rmSync(dist, { recursive: true, force: true });
mkdirSync(join(dist, 'data'), { recursive: true });
for (const item of ['index.html', 'css', 'js']) cpSync(join(project, item), join(dist, item), { recursive: true });

const adult = { lessons: adultLessons, notes, wordbook: mergeWords(wordbook) };
const kid = { lessons: kidLessons };
writeFileSync(join(dist, 'data/adult.json'), JSON.stringify(adult));
writeFileSync(join(dist, 'data/kid.json'), JSON.stringify(kid));

console.log(`一般版：${adultLessons.length} 課、${notes.length} 篇筆記、${adult.wordbook.length} 個 wordbook 單字`);
console.log(`兒童版：${kidLessons.length} 課`);
if (warnings.length) console.log(`\n略過或需留意（${warnings.length}）：\n  ${warnings.join('\n  ')}`);
