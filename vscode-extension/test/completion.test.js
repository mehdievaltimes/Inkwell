'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { completionsAt } = require('../completion');

const state = { labels: ['sec:intro', 'eq:main'], keys: ['knuth1984', 'lamport'] };

test('offers labels after \\ref and replaces only the partial label', () => {
  const { start, items } = completionsAt('as in Section~\\ref{sec:', state);
  assert.equal(start, 'as in Section~\\ref{'.length);
  assert.deepEqual(items.map(item => item.insert), ['sec:intro', 'eq:main']);
});

test('offers keys after \\cite, including the second key of a list', () => {
  const { start, items } = completionsAt('\\cite{knuth1984, la', state);
  assert.equal(start, '\\cite{knuth1984, '.length);
  assert.deepEqual(items.map(item => item.insert), ['knuth1984', 'lamport']);
});

test('offers environment names after \\begin{', () => {
  const { items } = completionsAt('\\begin{eq', state);
  assert.ok(items.some(item => item.label === 'equation'));
});

test('offers commands after a backslash, replacing from the backslash', () => {
  const { start, items } = completionsAt('text \\fr', state);
  assert.equal(start, 'text '.length);
  const frac = items.find(item => item.label === '\\frac');
  assert.ok(frac, 'frac should be offered');
  assert.equal(frac.insert, '\\frac{$1}{$2}');
});

test('offers nothing in ordinary text', () => {
  assert.deepEqual(completionsAt('plain words', state).items, []);
});
