'use strict';
// M6: CI ska installera Playwright och Chromium före npm test, annars hoppas alla
// Playwright-tester över i CI.

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ci = fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', 'ci.yml'), 'utf8');
// Bara test-jobbet (före befordra-jobbet).
const testJobb = ci.slice(ci.indexOf('\n  test:'), ci.indexOf('\n  befordra:'));

test('M6: ci.yml installerar Playwright globalt', () => {
  assert.match(testJobb, /npm i(nstall)? -g playwright/);
});

test('M6: ci.yml installerar Chromium med beroenden', () => {
  assert.match(testJobb, /npx playwright install --with-deps chromium/);
});

test('M6: installationsstegen ligger före npm test', () => {
  const global = testJobb.search(/npm i(nstall)? -g playwright/);
  const chromium = testJobb.search(/npx playwright install --with-deps chromium/);
  const npmTest = testJobb.search(/run:\s*npm test\b/);
  assert.ok(global >= 0 && chromium >= 0 && npmTest >= 0, 'steg saknas');
  assert.ok(global < chromium, 'npm i -g ska komma före playwright install');
  assert.ok(chromium < npmTest, 'Chromium ska installeras före npm test');
});

test('M6: package.json beror inte på playwright (global installation)', () => {
  const pkg = fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8');
  assert.doesNotMatch(pkg, /playwright/);
});
