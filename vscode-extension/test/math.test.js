'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { symbolFor, searchSymbols, insertionFor, inMath, SYMBOLS } = require('../math');

test('every symbol has a LaTeX command and a glyph', () => {
  assert.ok(SYMBOLS.length > 100);
  for (const symbol of SYMBOLS) {
    assert.match(symbol.insert, /^\\/u);
    assert.ok(symbol.glyph.length > 0, symbol.name);
  }
});

test('finds symbols by name or group', () => {
  assert.equal(symbolFor('alpha').glyph, 'α');
  assert.ok(searchSymbols('greek').some(symbol => symbol.name === 'Omega'));
  assert.deepEqual(searchSymbols('  ').length, SYMBOLS.length);
  assert.ok(searchSymbols('leq').every(symbol => symbol.name.includes('leq') || symbol.group.toLowerCase().includes('leq')));
});

test('detects math mode from unescaped dollar signs', () => {
  assert.equal(inMath('The value $x'), true);
  assert.equal(inMath('The value $x$ and '), false);
  assert.equal(inMath('costs \\$5 and '), false);
  assert.equal(inMath('\\[ a'), true);
});

test('inserts the bare command in math and wraps it in dollars in text', () => {
  const alpha = symbolFor('alpha');
  assert.equal(insertionFor(alpha, 'let $'), '\\alpha');
  assert.equal(insertionFor(alpha, 'let '), '$\\alpha$');
});
