# Inkwell editor roadmap

Goal: one VS Code extension that builds, edits and lints LaTeX, self-contained, for research papers first. LaTeX Workshop is no longer a dependency as of 1.5.0.

Agent compatibility: the project stays plain `.tex`/`.bib` files, so any agent working in VS Code can edit them directly. No separate agent API is planned.

Licensing: every feature is reimplemented here. Ideas from LaTeX Workshop are fine; its code is not copied.

## Phases

1. **Shared index** (`vscode-extension/latex-index.js`): parses sections, labels, references, citations, environments and braces from `.tex`, and keys from `.bib`. Pure functions, no VS Code dependency, unit tested. Everything below reads from it.
2. **Outline and navigation**: a document-structure tree in the Inkwell sidebar; click to jump.
3. **Live lint**: undefined `\ref` and `\cite`, duplicate labels, unmatched `\begin`/`\end` and braces, shown as diagnostics while typing (reusing the build-error hold-off).
4. **Completion and snippets**: commands, environments, labels after `\ref`, keys after `\cite`, and a built-in snippet set (figure, table, equation, theorem).
5. **Math**: a symbol palette, and hover rendering of the math under the cursor with KaTeX (MIT).
6. **Remove the LaTeX Workshop dependency** (done in 1.5.0).

## Status

- Phase 1 (done): `latex-index.js` parses sections, labels, references, citations, environments, braces, includes, bibliographies and BibTeX keys; `lint` and `outlineFor` work across files. Tests in `test/latex-index.test.js`.
- Phase 2 (wired, not yet verified in the editor): `editor.js` adds an **Outline** view in the Inkwell sidebar and jumps to headings. Included files are expanded in reading order.
- Phase 3 (wired, not yet verified in the editor): lint warnings appear as diagnostics on the project's files, source **Inkwell**.
- Phase 4 (wired, not yet verified in the editor): `completion.js` offers commands after `\`, environments after `\begin{`, labels after `\ref`, and bibliography keys after `\cite`. `snippets/latex.json` adds 14 block snippets (figure, table, equation, align, theorem, proof, lists, sections, cite, ref). Tests in `test/completion.test.js`.
- Phase 5 (wired, not yet verified in the editor): `math.js` holds about 150 symbols with their glyphs. **Insert Math Symbol** (command palette) opens a searchable list and inserts the LaTeX command, adding `$…$` when the cursor is in text. Hovering a command such as `\alpha` shows its glyph. Tests in `test/math.test.js`.
- Phase 5 decision: VS Code hovers cannot display KaTeX's HTML, so hovers show Unicode glyphs rather than full typeset math. Full rendering would need a webview preview, which is not built yet.
- Phase 6 (done in 1.5.0, not yet verified in the editor): LaTeX Workshop is removed as a dependency and its settings writer is deleted. Inkwell now ships its own LaTeX grammar (`syntaxes/latex.tmLanguage.json`, checked by tokenizing sample lines with vscode-textmate) and language configuration (`language-configuration.json`).
