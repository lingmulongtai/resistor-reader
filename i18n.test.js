'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const i18n = require('./i18n.js');
const decode = require('./decode.js');

function collectLeaves(obj, prefix = '') {
  const out = new Map();
  if (Array.isArray(obj)) {
    obj.forEach((item, idx) => {
      const key = `${prefix}[${idx}]`;
      if (item && typeof item === 'object') {
        for (const [k, v] of collectLeaves(item, key)) {
          out.set(k, v);
        }
      } else {
        out.set(key, item);
      }
    });
    return out;
  }
  for (const [k, v] of Object.entries(obj)) {
    const nextKey = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object') {
      for (const [subK, subV] of collectLeaves(v, nextKey)) {
        out.set(subK, subV);
      }
    } else {
      out.set(nextKey, v);
    }
  }
  return out;
}

test('both ja and en dictionaries exist with identical keys and non-empty values', () => {
  assert.deepEqual(i18n.SUPPORTED_LANGS, ['ja', 'en']);
  const jaLeaves = collectLeaves(i18n.MESSAGES.ja);
  const enLeaves = collectLeaves(i18n.MESSAGES.en);

  assert.ok(jaLeaves.size > 0, 'ja dictionary must not be empty');

  for (const [key, val] of jaLeaves) {
    assert.ok(enLeaves.has(key), `Missing en translation for key: ${key}`);
    assert.equal(typeof val, 'string', `ja.${key} must be a string`);
    assert.ok(val.trim().length > 0, `ja.${key} must not be empty`);
  }

  for (const [key, val] of enLeaves) {
    assert.ok(jaLeaves.has(key), `Extra en translation not present in ja: ${key}`);
    assert.equal(typeof val, 'string', `en.${key} must be a string`);
    assert.ok(val.trim().length > 0, `en.${key} must not be empty`);
  }
});

test('all 12 resistor colors and all band roles exist in both languages', () => {
  for (const lang of i18n.SUPPORTED_LANGS) {
    for (const color of decode.COLORS) {
      const name = i18n.t(lang, `colors.${color.id}`);
      assert.equal(typeof name, 'string', `Missing ${lang} name for color ${color.id}`);
      assert.ok(name.trim().length > 0, `Empty ${lang} name for color ${color.id}`);
    }
    for (const role of ['digit1', 'digit2', 'digit3', 'multiplier', 'tolerance', 'tempco']) {
      const label = i18n.t(lang, `roles.${role}`);
      assert.equal(typeof label, 'string', `Missing ${lang} label for role ${role}`);
      assert.ok(label.trim().length > 0, `Empty ${lang} label for role ${role}`);
    }
  }
});

test('idle jokes contain at least 8 setup/punchline pairs in both languages', () => {
  for (const lang of i18n.SUPPORTED_LANGS) {
    const jokes = i18n.t(lang, 'idleJokes');
    assert.ok(Array.isArray(jokes), `${lang}.idleJokes must be an array`);
    assert.ok(jokes.length >= 8, `${lang}.idleJokes must have at least 8 entries`);
    for (const [idx, joke] of jokes.entries()) {
      assert.equal(typeof joke.setup, 'string', `${lang}.idleJokes[${idx}].setup must be string`);
      assert.equal(typeof joke.punch, 'string', `${lang}.idleJokes[${idx}].punch must be string`);
      assert.ok(joke.setup.trim().length > 0, `${lang}.idleJokes[${idx}].setup must not be empty`);
      assert.ok(joke.punch.trim().length > 0, `${lang}.idleJokes[${idx}].punch must not be empty`);
    }
  }
});

test('detectInitialLang respects saved preference then navigator.languages', () => {
  assert.equal(i18n.detectInitialLang('en', ['ja-JP', 'en-US'], 'ja-JP'), 'en');
  assert.equal(i18n.detectInitialLang('ja', ['en-US'], 'en-US'), 'ja');
  assert.equal(i18n.detectInitialLang(null, ['ja-JP', 'en-US'], 'ja-JP'), 'ja');
  assert.equal(i18n.detectInitialLang(null, ['ja'], 'ja'), 'ja');
  assert.equal(i18n.detectInitialLang(null, ['en-US', 'ja-JP'], 'en-US'), 'en');
  assert.equal(i18n.detectInitialLang(null, ['fr-FR', 'de-DE'], 'fr-FR'), 'en');
  assert.equal(i18n.detectInitialLang(null, [], 'ja-JP'), 'ja');
  assert.equal(i18n.detectInitialLang(null, [], 'en-GB'), 'en');
  assert.equal(i18n.detectInitialLang(null, [], ''), 'en');
});

test('placeholder interpolation works in t()', () => {
  assert.equal(
    i18n.t('ja', 'status.detectedBands', { count: 4 }),
    '4本の帯を検出（端点ドラッグで微調整可）'
  );
  assert.equal(
    i18n.t('en', 'status.detectedBands', { count: 4 }),
    '4 bands detected (drag ends to fine-tune)'
  );
});

test('app.js contains no hard-coded Japanese UI strings', () => {
  const src = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  const jpMatch = src.match(/[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]/);
  assert.equal(jpMatch, null, `Found unexpected Japanese character in app.js: ${jpMatch}`);
});
