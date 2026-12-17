const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const babel = require('@babel/core');

function load(file, mocks, globals = {}) {
  const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  const { code } = babel.transformSync(source, {
    filename: file, configFile: false, babelrc: false,
    plugins: ['@babel/plugin-transform-modules-commonjs'],
  });
  const exports = {};
  vm.runInNewContext(code, { exports, require: (name) => mocks[name], ...globals });
  return exports;
}

test('Write sends optional context and B1 guidance without a standup assumption', async () => {
  let request;
  const ai = load('lib/ai.js', { './store': {
    AI_PROVIDERS: { CLAUDE: 'claude', GEMINI: 'gemini' },
    getAiConfig: async () => ({ provider: 'claude', apiKey: 'test' }),
  } }, { fetch: async (_url, options) => {
    request = JSON.parse(options.body);
    return { ok: true, json: async () => ({ content: [{ type: 'text', text: '{"corrected":"ok"}' }] }) };
  } });
  await ai.checkSentence('Sample text', 'Message to my landlord');
  const prompt = request.messages[0].content;
  assert.match(prompt, /CEFR B1/);
  assert.match(prompt, /Optional context: "Message to my landlord"/);
  assert.match(prompt, /minimally fix/);
  assert.doesNotMatch(prompt, /standup/i);
  await ai.checkSentence('Sample text');
  assert.match(request.messages[0].content, /Optional context: ""/);
});

test('last Write context persists and can be cleared', async () => {
  const values = new Map();
  const storage = { getItem: async (key) => values.get(key) ?? null, setItem: async (key, value) => values.set(key, value) };
  const store = load('lib/store.js', { '@react-native-async-storage/async-storage': { default: storage, __esModule: true } });
  assert.equal(await store.getWriteContext(), '');
  await store.saveWriteContext('Message to my landlord');
  assert.equal(await store.getWriteContext(), 'Message to my landlord');
  await store.saveWriteContext('');
  assert.equal(await store.getWriteContext(), '');
});

test('demo URL runs all five actions without credentials or network and isolates saves', async () => {
  const values = new Map();
  const storage = { getItem: async key => values.get(key), setItem: async (k,v) => values.set(k,v) };
  const makeStore = search => load('lib/store.js', {
    '@react-native-async-storage/async-storage': { default: storage, __esModule: true }
  }, { window: { location: { search } }, URLSearchParams });
  const demo = makeStore('?demo=1');
  const normal = makeStore('');
  assert.ok(demo.demoMode);
  assert.ok(!normal.demoMode);
  const ai = load('lib/ai.js', { './store': demo }, { setTimeout: fn => fn() });
  const result = await ai.translate('test', 'de-en');
  assert.equal(result.translation, ai.sampleEnglish);
  assert.equal((await ai.translate('test', 'en-de')).translation, ai.sampleGerman);
  assert.equal((await ai.translateImage('image')).german, ai.sampleGerman);
  assert.match((await ai.checkSentence('test')).corrected, /dem Zug/);
  assert.equal((await ai.makeExercises([])).length, 5);
  assert.equal((await ai.wordMeaning('Zug')).meaning, 'train');
  await assert.rejects(ai.wordMeaning('unknown'), /demo mode/);
  await demo.saveWord(result.words[0]);
  assert.equal((await demo.getVocab()).length, 1);
  assert.equal((await normal.getVocab()).length, 0);
});
