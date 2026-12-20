'use strict';

// Completion for LaTeX: commands, environments, labels after \ref, and citation keys after \cite.
// `completionsAt` is plain JavaScript so it can be tested; the VS Code provider lives in editor.js.

const COMMANDS = [
  ['section', 'Numbered section heading', '\\section{$1}'],
  ['subsection', 'Numbered subsection heading', '\\subsection{$1}'],
  ['subsubsection', 'Numbered subsubsection heading', '\\subsubsection{$1}'],
  ['paragraph', 'Run-in paragraph heading', '\\paragraph{$1}'],
  ['label', 'Name the nearest section, figure, table or equation', '\\label{$1}'],
  ['ref', 'Reference a label by number', '\\ref{$1}'],
  ['eqref', 'Reference an equation label, with parentheses', '\\eqref{$1}'],
  ['autoref', 'Reference a label with its type name', '\\autoref{$1}'],
  ['cite', 'Cite a bibliography key', '\\cite{$1}'],
  ['citep', 'Cite in parentheses (natbib)', '\\citep{$1}'],
  ['citet', 'Cite in running text (natbib)', '\\citet{$1}'],
  ['textbf', 'Bold text', '\\textbf{$1}'],
  ['textit', 'Italic text', '\\textit{$1}'],
  ['emph', 'Emphasised text', '\\emph{$1}'],
  ['texttt', 'Monospaced text', '\\texttt{$1}'],
  ['footnote', 'Footnote', '\\footnote{$1}'],
  ['includegraphics', 'Insert an image from the figures folder', '\\includegraphics[width=\\linewidth]{$1}'],
  ['input', 'Include another .tex file', '\\input{$1}'],
  ['include', 'Include another .tex file on its own page', '\\include{$1}'],
  ['bibliography', 'Load a .bib file', '\\bibliography{$1}'],
  ['bibliographystyle', 'Choose the bibliography style', '\\bibliographystyle{$1}'],
  ['maketitle', 'Typeset the title block', '\\maketitle'],
  ['tableofcontents', 'Typeset the table of contents', '\\tableofcontents'],
  ['frac', 'Fraction', '\\frac{$1}{$2}'],
  ['sqrt', 'Square root', '\\sqrt{$1}'],
  ['sum', 'Summation', '\\sum_{$1}^{$2}'],
  ['prod', 'Product', '\\prod_{$1}^{$2}'],
  ['int', 'Integral', '\\int_{$1}^{$2}'],
  ['lim', 'Limit', '\\lim_{$1}'],
  ['mathbb', 'Blackboard bold letters', '\\mathbb{$1}'],
  ['mathcal', 'Calligraphic letters', '\\mathcal{$1}'],
  ['mathbf', 'Bold math', '\\mathbf{$1}'],
  ['text', 'Text inside math', '\\text{$1}'],
  ['alpha', 'Greek letter alpha', '\\alpha'],
  ['beta', 'Greek letter beta', '\\beta'],
  ['gamma', 'Greek letter gamma', '\\gamma'],
  ['delta', 'Greek letter delta', '\\delta'],
  ['epsilon', 'Greek letter epsilon', '\\epsilon'],
  ['theta', 'Greek letter theta', '\\theta'],
  ['lambda', 'Greek letter lambda', '\\lambda'],
  ['mu', 'Greek letter mu', '\\mu'],
  ['sigma', 'Greek letter sigma', '\\sigma'],
  ['pi', 'Greek letter pi', '\\pi'],
  ['phi', 'Greek letter phi', '\\phi'],
  ['omega', 'Greek letter omega', '\\omega'],
  ['leq', 'Less than or equal to', '\\leq'],
  ['geq', 'Greater than or equal to', '\\geq'],
  ['neq', 'Not equal to', '\\neq'],
  ['approx', 'Approximately equal to', '\\approx'],
  ['infty', 'Infinity', '\\infty'],
  ['cdot', 'Centred dot', '\\cdot'],
  ['times', 'Multiplication sign', '\\times'],
  ['in', 'Element of', '\\in'],
  ['subset', 'Subset of', '\\subset'],
  ['forall', 'For all', '\\forall'],
  ['exists', 'There exists', '\\exists'],
  ['rightarrow', 'Right arrow', '\\rightarrow'],
  ['Rightarrow', 'Implies', '\\Rightarrow'],
  ['left', 'Auto-sized left delimiter (pair with \\right)', '\\left($1\\right)$2'],
  ['right', 'Auto-sized right delimiter', '\\right$1'],
  ['newcommand', 'Define a command', '\\newcommand{\\$1}[1]{$2}'],
  ['usepackage', 'Load a package', '\\usepackage{$1}'],
  ['item', 'List item', '\\item $1'],
];

const ENVIRONMENTS = [
  ['equation', 'Numbered display equation'],
  ['align', 'Aligned equations'],
  ['figure', 'Floating figure'],
  ['table', 'Floating table'],
  ['tabular', 'Table body'],
  ['itemize', 'Bulleted list'],
  ['enumerate', 'Numbered list'],
  ['theorem', 'Theorem'],
  ['lemma', 'Lemma'],
  ['proof', 'Proof'],
  ['abstract', 'Abstract'],
  ['center', 'Centred block'],
  ['verbatim', 'Verbatim text'],
];

// Citation commands in natbib and biblatex, after which keys belong.
const CITE = /\\(cite[a-zA-Z]*|autocite|textcite|parencite|footcite|nocite)\*?\s*(?:\[[^\]]*\]\s*){0,2}\{[^}]*$/u;
const REF = /\\(ref|eqref|pageref|autoref|cref|Cref|nameref)\{[^}]*$/u;
const BEGIN = /\\begin\{[^}]*$/u;
const COMMAND = /\\([a-zA-Z]*)$/u;

/**
 * What to offer at the cursor. `before` is the text of the line up to the cursor; `state` holds the project's
 * labels and bibliography keys. Returns `{ start, items }`: `start` is the column where the text being replaced begins.
 */
function completionsAt(before, state = {}) {
  const labels = state.labels || [];
  const keys = state.keys || [];
  let match = REF.exec(before);
  if (match) {
    const start = before.lastIndexOf('{') + 1;
    return { start, items: labels.map(label => ({ label, kind: 'label', insert: label, detail: 'Label' })) };
  }
  match = CITE.exec(before);
  if (match) {
    let start = Math.max(before.lastIndexOf('{'), before.lastIndexOf(',')) + 1;
    while (before[start] === ' ') start += 1;
    return { start, items: keys.map(key => ({ label: key, kind: 'key', insert: key, detail: 'Bibliography key' })) };
  }
  match = BEGIN.exec(before);
  if (match) {
    const start = before.lastIndexOf('{') + 1;
    return {
      start,
      items: ENVIRONMENTS.map(([name, detail]) => ({ label: name, kind: 'environment', insert: name, detail })),
    };
  }
  match = COMMAND.exec(before);
  if (match) {
    const start = before.length - match[0].length;
    return {
      start,
      items: COMMANDS.map(([name, detail, snippet]) => ({ label: `\\${name}`, kind: 'command', insert: snippet, detail })),
    };
  }
  return { start: before.length, items: [] };
}

module.exports = { completionsAt, COMMANDS, ENVIRONMENTS };
