import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseAdultLesson, parseKidLesson, parsePhrases, parseWordFile, splitBilingual } from '../scripts/parse.mjs';

test('wordbook 檔名的各種格式', () => {
  const cases = {
    'evaluation-[n]評估,估價.png': ['evaluation', 'n', '評估,估價'],
    'accelerate-[vt]使增速-[vi]加快.png': ['accelerate', 'vt / vi', '使增速；加快'],
    'grand[a]雄偉的-盛大的.png': ['grand', 'a', '雄偉的；盛大的'],
    'bow-n]弓,弓狀物.png': ['bow', 'n', '弓,弓狀物'],
    'due-應支付的-到期的_2.jpg': ['due', '', '應支付的；到期的'],
    'call for...需要,接人.png': ['call for', '', '需要,接人'],
    'confide in-向......吐露祕密.png': ['confide in', '', '向......吐露祕密'],
  };
  for (const [file, [word, pos, zh]] of Object.entries(cases)) {
    assert.deepEqual(parseWordFile(file), { word, pos, zh }, file);
  }
  for (const file of ['Thumbs.db', 'KFSL(六、日).png', '-acity- 後綴字,字尾詞.png']) {
    assert.equal(parseWordFile(file), null, file);
  }
});

test('中英文拆分', () => {
  assert.deepEqual(splitBilingual('I have a dog.<br>我有一隻狗。'), { en: 'I have a dog.', zh: '我有一隻狗。' });
  assert.deepEqual(splitBilingual('I like banana. 我喜歡香蕉。'), { en: 'I like banana.', zh: '我喜歡香蕉。' });
  assert.deepEqual(splitBilingual('Ask Amy.（Amy 會處理。）'), { en: 'Ask Amy.', zh: 'Amy 會處理。' });
});

test('成人課程：中譯寫在段落後面', () => {
  const lesson = parseAdultLesson(`# T
> 今日主題：會議
## Part 1：短文
### Subject: Hello
**1.**
Hi Karen,
I'm writing to you.

> Karen 您好：
> 寫信給您。

### 重點單字
| 單字 | 詞性 | KK 音標 | 中文 | 文中例句 |
|---|---|---|---|---|
| write | vt | [raɪt] | 寫 | I'm writing. |
`, 'x');
  assert.equal(lesson.title, 'Hello');
  assert.deepEqual(lesson.paragraphs, [{ en: "Hi Karen,\nI'm writing to you.", zh: 'Karen 您好：\n寫信給您。' }]);
  assert.equal(lesson.vocab[0].word, 'write');
});

test('成人課程：中譯集中在「英中對照」', () => {
  const lesson = parseAdultLesson(`## Part 1
### Title
Dear Mr. Chen,

Thank you for your email.

### 英中對照
> 陳先生您好，
>
> 感謝您的來信。
`, 'x');
  assert.deepEqual(lesson.paragraphs.map((p) => p.zh), ['陳先生您好，', '感謝您的來信。']);
});

test('片語的不同寫法', () => {
  const [a, b] = parsePhrases(`1. **on track**：進度正常。例句：It is on track.（進度正常。）
2. **right away**：立刻
   - Send it right away.
   - 馬上寄。`);
  assert.deepEqual(a.examples, [{ en: 'It is on track.', zh: '進度正常。' }]);
  assert.deepEqual(b.examples, [{ en: 'Send it right away.', zh: '馬上寄。' }]);
});

test('兒童課程：欄位順序不同也能讀', () => {
  const lesson = parseKidLesson(`# t
## 📖 Part 1：小故事｜Bath Time
🐶 **This is Max.**\\
這是 Max。

## Part 2：單字小卡
| 單字 | 發音 | 例句 |
| --- | --- | --- |
| 🐶 **dog**<br>狗 | [dɔg]<br>多格 | I have a dog.<br>我有一隻狗。 |
`, 'x');
  assert.equal(lesson.title, 'Bath Time');
  assert.deepEqual(lesson.sentences, [{ en: 'This is Max.', zh: '這是 Max。', emoji: '🐶' }]);
  assert.deepEqual(lesson.vocab[0], {
    word: 'dog', zh: '狗', kk: '[dɔg]', hint: '多格', emoji: '🐶', example: 'I have a dog.', exampleZh: '我有一隻狗。',
  });
});
