const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const babel = require('@babel/core');

function loadFlags(value) {
  const file = 'config/features.js';
  const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  const { code } = babel.transformSync(source, {
    filename: file,
    configFile: false,
    babelrc: false,
    plugins: ['@babel/plugin-transform-modules-commonjs'],
  });
  const exports = {};
  const process = { env: {} };
  if (value !== undefined) process.env.EXPO_PUBLIC_ENABLE_QUICK_SCRUM = value;
  vm.runInNewContext(code, { exports, process });
  return exports.FEATURE_FLAGS;
}

test('Quick Scrum is hidden by default', () => {
  assert.equal(loadFlags().quickScrum, false);
  assert.equal(loadFlags('').quickScrum, false);
  assert.equal(loadFlags('false').quickScrum, false);
});

test('Quick Scrum accepts explicit build-time enable values', () => {
  for (const value of ['1', 'true', 'TRUE', 'yes', 'on']) {
    assert.equal(loadFlags(value).quickScrum, true, value);
  }
});
