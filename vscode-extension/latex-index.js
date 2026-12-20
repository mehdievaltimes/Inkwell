'use strict';

// A plain-text index of a LaTeX document: structure, labels, references, citations, environments and braces.
// It is deliberately approximate. It reads what authors write, ignores comments, and never runs TeX.

const SECTION = /\\(part|chapter|section|subsection|subsubsection|paragraph)\*?\s*(?:\[[^\]]*\])?\s*\{/gu;
const LABEL = /\\label\s*\{([^}]*)\}/gu;
const REF = /\\(ref|eqref|pageref|autoref|cref|Cref|nameref)\s*\{([^}]*)\}/gu;
const CITE = /\\(cite[a-zA-Z]*|autocite|textcite|parencite|footcite|nocite)\*?\s*(?:\[[^\]]*\]\s*){0,2}\{([^}]*)\}/gu;
const ENV = /\\(begin|end)\s*\{([^}]+)\}/gu;
const INCLUDE = /\\(input|include|subfile)\s*\{([^}]+)\}/gu;
const BIB = /\\(bibliography|addbibresource)\s*\{([^}]+)\}/gu;

// Removes comments but keeps line numbers and escaped percent signs.
function stripComments(text) {
  return text.split('\n').map(line => {
    let out = '';
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '\\' && i + 1 < line.length) { out += ch + line[i + 1]; i += 1; continue; }
      if (ch === '%') break;
      out += ch;
    }
    return out;
  }).join('\n');
}

function lineAt(text, offset) {
  let line = 1;
  for (let i = 0; i < offset; i += 1) if (text.charCodeAt(i) === 10) line += 1;
  return line;
}

function all(regex, text, visit) {
  regex.lastIndex = 0;
  let match;
  while ((match = regex.exec(text))) visit(match, lineAt(text, match.index));
}

// Counts braces that are not escaped. Unbalanced braces make most of the rest unreliable.
function braceBalance(text) {
  let depth = 0;
  let firstNegative = 0;
  let line = 1;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '\n') line += 1;
    if (ch === '\\') { i += 1; continue; }
    if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth < 0 && !firstNegative) firstNegative = line;
      if (depth < 0) depth = 0;
    }
  }
  return { open: depth, extraCloseLine: firstNegative || undefined };
}

/** Indexes one `.tex` file. */
function indexTex(source) {
  const text = stripComments(source);
  const index = {
    sections: [], labels: [], refs: [], cites: [], environments: [], problems: [], includes: [], bibliographies: [],
  };
  all(INCLUDE, text, (match, line) => index.includes.push({ file: match[2].trim(), line }));
  all(BIB, text, (match, line) => {
    for (const name of match[2].split(',')) if (name.trim()) index.bibliographies.push({ file: name.trim(), line });
  });
  all(SECTION, text, (match, line) => {
    const level = match[1];
    const title = readBraced(text, match.index + match[0].length);
    index.sections.push({ level, title, line });
  });
  all(LABEL, text, (match, line) => index.labels.push({ name: match[1].trim(), line }));
  all(REF, text, (match, line) => index.refs.push({ command: match[1], name: match[2].trim(), line }));
  all(CITE, text, (match, line) => {
    const keys = match[2].split(',').map(key => key.trim()).filter(Boolean);
    index.cites.push({ command: match[1], keys, line });
  });
  const open = [];
  all(ENV, text, (match, line) => {
    const name = match[2].trim();
    if (match[1] === 'begin') open.push({ name, line });
    else {
      const last = open.pop();
      if (!last) index.problems.push({ line, message: `\\end{${name}} has no matching \\begin{${name}}.` });
      else if (last.name !== name) {
        index.problems.push({ line, message: `\\end{${name}} closes \\begin{${last.name}} from line ${last.line}.` });
      } else index.environments.push({ name, line: last.line, endLine: line });
    }
  });
  for (const item of open) {
    index.problems.push({ line: item.line, message: `\\begin{${item.name}} is never closed.` });
  }
  index.environments.sort((a, b) => a.line - b.line);
  const braces = braceBalance(text);
  if (braces.extraCloseLine) index.problems.push({ line: braces.extraCloseLine, message: 'Unmatched closing brace.' });
  if (braces.open > 0) index.problems.push({ line: 1, message: `${braces.open} opening brace(s) are never closed.` });
  return index;
}

// Reads the text between the braces that start at `start` (just after the opening brace).
function readBraced(text, start) {
  let depth = 1;
  let out = '';
  for (let i = start; i < text.length && i < start + 300; i += 1) {
    const ch = text[i];
    if (ch === '{') depth += 1;
    else if (ch === '}') { depth -= 1; if (depth === 0) break; }
    out += ch;
  }
  return out.trim();
}

/** Reads the keys of a BibTeX file: `@article{key,`. */
function bibKeys(source) {
  const keys = [];
  const entry = /@([a-zA-Z]+)\s*[{(]\s*([^,\s}]+)\s*,/gu;
  let match;
  while ((match = entry.exec(source))) {
    if (!/^(comment|preamble|string)$/iu.test(match[1])) keys.push(match[2]);
  }
  return keys;
}

/**
 * Checks a document set against each other: references to missing labels, citations to missing keys,
 * labels defined twice, and the structural problems each file reports.
 * `files` maps a file name to its index; `bib` is the list of known citation keys.
 */
function lint(files, bib) {
  const labels = new Map();
  for (const [file, index] of files) {
    for (const label of index.labels) {
      if (!labels.has(label.name)) labels.set(label.name, []);
      labels.get(label.name).push({ file, line: label.line });
    }
  }
  const found = [];
  for (const [file, index] of files) {
    for (const problem of index.problems) found.push({ file, ...problem });
    for (const ref of index.refs) {
      if (!labels.has(ref.name)) found.push({ file, line: ref.line, message: `Undefined reference: ${ref.name}.` });
    }
    for (const cite of index.cites) {
      if (cite.command === 'nocite') continue;
      for (const key of cite.keys) {
        if (key !== '*' && !bib.has(key)) found.push({ file, line: cite.line, message: `Unknown citation key: ${key}.` });
      }
    }
  }
  for (const [name, places] of labels) {
    if (places.length > 1) {
      for (const place of places) found.push({ file: place.file, line: place.line, message: `Label ${name} is defined more than once.` });
    }
  }
  return found;
}

const MAX_FILES = 200;

/**
 * Follows \input, \include and \subfile from the root document, the way TeX finds them: names are relative to the
 * project root, and `.tex` is optional. `read(name)` returns the file's text, or undefined when it is missing.
 * Returns the indexed files, keyed by the name used to reach them, and the citation keys of every .bib file read.
 */
async function gatherProject(rootName, read) {
  const files = new Map();
  const bib = new Set();
  const queue = [rootName];
  const seen = new Set();
  while (queue.length && files.size < MAX_FILES) {
    const name = queue.shift();
    if (seen.has(name)) continue;
    seen.add(name);
    const text = await read(name);
    if (text === undefined) continue;
    const index = indexTex(text);
    files.set(name, index);
    for (const item of index.includes) queue.push(item.file.endsWith('.tex') ? item.file : `${item.file}.tex`);
    for (const item of index.bibliographies) {
      const bibName = item.file.endsWith('.bib') ? item.file : `${item.file}.bib`;
      const source = await read(bibName);
      if (source !== undefined) for (const key of bibKeys(source)) bib.add(key);
    }
  }
  return { files, bib };
}

/**
 * The document's sections in reading order, with included files expanded where they are \input. Each entry
 * names the file and line it is on, and its depth for nesting.
 */
function outlineFor(files, rootName) {
  const out = [];
  const visit = (name, depthGuard) => {
    const index = files.get(name);
    if (!index || depthGuard > 8) return;
    const events = [
      ...index.sections.map(section => ({ line: section.line, section })),
      ...index.includes.map(item => ({ line: item.line, include: item.file })),
    ].sort((a, b) => a.line - b.line);
    for (const event of events) {
      if (event.section) out.push({ file: name, line: event.line, level: event.section.level, title: event.section.title });
      else visit(event.include.endsWith('.tex') ? event.include : `${event.include}.tex`, depthGuard + 1);
    }
  };
  visit(rootName, 0);
  return out;
}

// Heading depth, so an outline can nest sections under chapters.
const DEPTH = { part: 0, chapter: 1, section: 2, subsection: 3, subsubsection: 4, paragraph: 5 };

module.exports = { indexTex, bibKeys, lint, stripComments, gatherProject, outlineFor, DEPTH };
