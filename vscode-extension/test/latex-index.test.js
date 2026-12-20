'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { indexTex, bibKeys, lint } = require('../latex-index');

const paper = [
  '\\documentclass{article}',
  '\\begin{document}',
  '\\section{Introduction}\\label{sec:intro}',
  'We cite \\cite[p.~3]{knuth1984, lamport} and see Section~\\ref{sec:method}.',
  '% \\section{Commented out}',
  '100\\% sure \\cite{missing}',
  '\\subsection*{Results}',
  '\\begin{equation}\\label{eq:main}',
  'E = mc^2',
  '\\end{equation}',
  '\\label{eq:main}',
  '\\end{document}',
].join('\n');

test('indexes sections, labels, references, citations and environments', () => {
  const index = indexTex(paper);
  assert.deepEqual(index.sections.map(s => [s.level, s.title, s.line]), [
    ['section', 'Introduction', 3],
    ['subsection', 'Results', 7],
  ]);
  assert.deepEqual(index.labels.map(l => [l.name, l.line]), [['sec:intro', 3], ['eq:main', 8], ['eq:main', 11]]);
  assert.deepEqual(index.refs.map(r => [r.name, r.line]), [['sec:method', 4]]);
  assert.deepEqual(index.cites.map(c => c.keys), [['knuth1984', 'lamport'], ['missing']]);
  assert.deepEqual(index.environments.map(e => [e.name, e.line, e.endLine]), [['document', 2, 12], ['equation', 8, 10]]);
  assert.deepEqual(index.problems, []);
});

test('ignores comments, including escaped percent signs', () => {
  const index = indexTex('\\section{Real}\n% \\section{Hidden}\n\\section{Also real} 50\\% done\n');
  assert.deepEqual(index.sections.map(s => s.title), ['Real', 'Also real']);
});

test('reports unclosed and mismatched environments and unbalanced braces', () => {
  const index = indexTex('\\begin{itemize}\n\\begin{enumerate}\n\\end{itemize}\n}\n');
  const messages = index.problems.map(p => p.message);
  assert.ok(messages.some(m => m.includes('\\end{itemize} closes \\begin{enumerate}')), messages.join('\n'));
  assert.ok(messages.some(m => m.includes('Unmatched closing brace')), messages.join('\n'));
  assert.ok(messages.some(m => m.includes('\\begin{itemize} is never closed')), messages.join('\n'));
});

test('reads BibTeX keys and skips non-entries', () => {
  const keys = bibKeys('@comment{ignore me}\n@article{knuth1984,\n  title={TeX}\n}\n@book{lamport,\n title={LaTeX}}\n');
  assert.deepEqual(keys, ['knuth1984', 'lamport']);
});

test('lint finds missing references, missing citation keys and duplicate labels', () => {
  const files = new Map([
    ['paper.tex', indexTex(paper)],
    ['sections/methods.tex', indexTex('\\section{Methods}\\label{sec:method}\n\\label{eq:main}\n')],
  ]);
  const found = lint(files, new Set(['knuth1984', 'lamport']));
  const messages = found.map(item => `${item.file}:${item.line} ${item.message}`);
  assert.ok(messages.includes('paper.tex:6 Unknown citation key: missing.'), messages.join('\n'));
  assert.ok(messages.some(m => m.startsWith('paper.tex:') && m.includes('Label eq:main is defined more than once')), messages.join('\n'));
  assert.ok(!messages.some(m => m.includes('Undefined reference: sec:method')), messages.join('\n'));
});

test('follows includes from the root and collects bibliography keys', async () => {
  const { gatherProject } = require('../latex-index');
  const sources = new Map([
    ['paper.tex', '\\documentclass{article}\n\\input{sections/intro}\n\\include{methods.tex}\n\\bibliography{refs}\n'],
    ['sections/intro.tex', '\\section{Intro}\\label{sec:intro}\n'],
    ['methods.tex', '\\section{Methods}\n\\input{missing}\n'],
    ['refs.bib', '@article{knuth1984,\n title={TeX}}\n'],
  ]);
  const { files, bib } = await gatherProject('paper.tex', name => sources.get(name));
  assert.deepEqual([...files.keys()], ['paper.tex', 'sections/intro.tex', 'methods.tex']);
  assert.deepEqual([...bib], ['knuth1984']);
  assert.deepEqual(files.get('paper.tex').bibliographies.map(b => b.file), ['refs']);
});

test('outline lists sections in reading order, expanding included files in place', async () => {
  const { gatherProject, outlineFor } = require('../latex-index');
  const sources = new Map([
    ['paper.tex', '\\section{Intro}\n\\input{body}\n\\subsection{Coda}\n'],
    ['body.tex', '\\section{Body}\n\\subsection{Detail}\n'],
  ]);
  const { files } = await gatherProject('paper.tex', name => sources.get(name));
  assert.deepEqual(outlineFor(files, 'paper.tex').map(item => [item.file, item.title, item.level]), [
    ['paper.tex', 'Intro', 'section'],
    ['body.tex', 'Body', 'section'],
    ['body.tex', 'Detail', 'subsection'],
    ['paper.tex', 'Coda', 'subsection'],
  ]);
});
