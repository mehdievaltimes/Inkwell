'use strict';

// Math symbols for the palette and for hovers. Each entry is a LaTeX command and the Unicode character that
// approximates it. The Unicode is for display only; the inserted text is always the LaTeX command.

const GROUPS = {
  'Greek': [
    ['alpha', 'α'], ['beta', 'β'], ['gamma', 'γ'], ['delta', 'δ'], ['epsilon', 'ε'], ['varepsilon', 'ε'],
    ['zeta', 'ζ'], ['eta', 'η'], ['theta', 'θ'], ['iota', 'ι'], ['kappa', 'κ'], ['lambda', 'λ'],
    ['mu', 'μ'], ['nu', 'ν'], ['xi', 'ξ'], ['pi', 'π'], ['rho', 'ρ'], ['sigma', 'σ'], ['tau', 'τ'],
    ['upsilon', 'υ'], ['phi', 'φ'], ['varphi', 'ϕ'], ['chi', 'χ'], ['psi', 'ψ'], ['omega', 'ω'],
    ['Gamma', 'Γ'], ['Delta', 'Δ'], ['Theta', 'Θ'], ['Lambda', 'Λ'], ['Xi', 'Ξ'], ['Pi', 'Π'],
    ['Sigma', 'Σ'], ['Phi', 'Φ'], ['Psi', 'Ψ'], ['Omega', 'Ω'],
  ],
  'Operators': [
    ['sum', '∑'], ['prod', '∏'], ['coprod', '∐'], ['int', '∫'], ['iint', '∬'], ['oint', '∮'],
    ['bigcup', '⋃'], ['bigcap', '⋂'], ['times', '×'], ['cdot', '⋅'], ['div', '÷'], ['pm', '±'],
    ['mp', '∓'], ['ast', '∗'], ['circ', '∘'], ['oplus', '⊕'], ['otimes', '⊗'], ['wedge', '∧'], ['vee', '∨'],
    ['cap', '∩'], ['cup', '∪'], ['setminus', '∖'],
  ],
  'Relations': [
    ['leq', '≤'], ['geq', '≥'], ['neq', '≠'], ['approx', '≈'], ['equiv', '≡'], ['sim', '∼'],
    ['simeq', '≃'], ['cong', '≅'], ['propto', '∝'], ['ll', '≪'], ['gg', '≫'], ['prec', '≺'], ['succ', '≻'],
    ['in', '∈'], ['notin', '∉'], ['ni', '∋'], ['subset', '⊂'], ['supset', '⊃'], ['subseteq', '⊆'],
    ['supseteq', '⊇'], ['perp', '⊥'], ['parallel', '∥'], ['mid', '∣'],
  ],
  'Arrows': [
    ['rightarrow', '→'], ['leftarrow', '←'], ['leftrightarrow', '↔'], ['Rightarrow', '⇒'],
    ['Leftarrow', '⇐'], ['Leftrightarrow', '⇔'], ['mapsto', '↦'], ['to', '→'], ['uparrow', '↑'],
    ['downarrow', '↓'], ['longrightarrow', '⟶'], ['hookrightarrow', '↪'], ['iff', '⟺'], ['implies', '⟹'],
  ],
  'Logic and sets': [
    ['forall', '∀'], ['exists', '∃'], ['nexists', '∄'], ['neg', '¬'], ['emptyset', '∅'],
    ['varnothing', '∅'], ['mathbb{N}', 'ℕ'], ['mathbb{Z}', 'ℤ'], ['mathbb{Q}', 'ℚ'], ['mathbb{R}', 'ℝ'],
    ['mathbb{C}', 'ℂ'], ['top', '⊤'], ['bot', '⊥'], ['vdash', '⊢'], ['models', '⊨'],
  ],
  'Calculus and misc': [
    ['infty', '∞'], ['partial', '∂'], ['nabla', '∇'], ['prime', '′'], ['ell', 'ℓ'], ['hbar', 'ℏ'],
    ['aleph', 'ℵ'], ['Re', 'ℜ'], ['Im', 'ℑ'], ['angle', '∠'], ['triangle', '△'], ['square', '□'],
    ['dots', '…'], ['cdots', '⋯'], ['vdots', '⋮'], ['ddots', '⋱'], ['lim', 'lim'], ['log', 'log'],
    ['exp', 'exp'], ['sin', 'sin'], ['cos', 'cos'], ['max', 'max'], ['min', 'min'], ['sup', 'sup'], ['inf', 'inf'],
  ],
  'Delimiters': [
    ['langle', '⟨'], ['rangle', '⟩'], ['lfloor', '⌊'], ['rfloor', '⌋'], ['lceil', '⌈'], ['rceil', '⌉'],
    ['|', '‖'], ['lVert', '‖'], ['rVert', '‖'],
  ],
};

const SYMBOLS = Object.entries(GROUPS).flatMap(([group, items]) => items.map(([name, glyph]) => ({
  name, glyph, group, insert: `\\${name}`,
})));

// Commands with a fixed form that is not a plain name, such as \mathbb{N}, are listed by their command part.
const BY_NAME = new Map(SYMBOLS.map(symbol => [symbol.name, symbol]));

/** The symbol for a command name such as `alpha`, or undefined. */
function symbolFor(name) {
  return BY_NAME.get(name);
}

/** Symbols whose name or group contains the query. An empty query returns everything. */
function searchSymbols(query) {
  const needle = query.trim().toLowerCase();
  if (!needle) return SYMBOLS;
  return SYMBOLS.filter(symbol => symbol.name.toLowerCase().includes(needle) || symbol.group.toLowerCase().includes(needle));
}

/**
 * Whether the cursor is in math mode, judged from the text of the line before it: an odd number of unescaped `$`
 * means it is inside inline math. Display math written with `\[` is counted too. Approximate, and sufficient for
 * choosing whether to add dollar signs around an inserted symbol.
 */
function inMath(before) {
  const dollars = before.replace(/\\\\/gu, '').replace(/\\\$/gu, '').match(/\$/gu);
  const opened = dollars ? dollars.length % 2 === 1 : false;
  const display = (before.match(/\\\[/gu) || []).length > (before.match(/\\\]/gu) || []).length;
  return opened || display;
}

/** Text to insert for a symbol at a cursor: the bare command in math, or wrapped in dollar signs in text. */
function insertionFor(symbol, before) {
  return inMath(before) ? symbol.insert : `$${symbol.insert}$`;
}

module.exports = { SYMBOLS, GROUPS, symbolFor, searchSymbols, insertionFor, inMath };
