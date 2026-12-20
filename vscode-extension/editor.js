'use strict';

// Keeps the outline and the lint diagnostics for the open project up to date.
// The parsing lives in latex-index.js; this file only talks to VS Code.

const fs = require('node:fs/promises');
const path = require('node:path');
const vscode = require('vscode');
const { gatherProject, lint, outlineFor, DEPTH } = require('./latex-index');
const { completionsAt } = require('./completion');
const { symbolFor, searchSymbols, insertionFor, SYMBOLS } = require('./math');

// A command at the cursor: \\alpha, or \\mathbb{N}.
const COMMAND_AT = /\\(mathbb\{\w\}|[a-zA-Z]+)/gu;

const KIND = {
  command: () => vscode.CompletionItemKind.Function,
  environment: () => vscode.CompletionItemKind.Class,
  label: () => vscode.CompletionItemKind.Reference,
  key: () => vscode.CompletionItemKind.Reference,
};

const DELAY_MS = 400;
const TEXT = /\.(tex|bib)$/iu;

class OutlineProvider {
  constructor() {
    this.emitter = new vscode.EventEmitter();
    this.onDidChangeTreeData = this.emitter.event;
    this.roots = [];
  }

  // Nests each heading under the nearest shallower one, so chapters hold sections and so on.
  set(entries) {
    const roots = [];
    const stack = [];
    for (const entry of entries) {
      const node = { ...entry, children: [] };
      while (stack.length && DEPTH[stack[stack.length - 1].level] >= DEPTH[entry.level]) stack.pop();
      (stack.length ? stack[stack.length - 1].children : roots).push(node);
      stack.push(node);
    }
    this.roots = roots;
    this.emitter.fire();
  }

  getTreeItem(node) {
    const item = new vscode.TreeItem(node.title || '(untitled)', node.children.length
      ? vscode.TreeItemCollapsibleState.Expanded : vscode.TreeItemCollapsibleState.None);
    item.description = node.level;
    item.tooltip = `${node.file}:${node.line}`;
    item.command = { command: 'inkwell.revealLine', title: 'Go to heading', arguments: [node.uri, node.line] };
    return item;
  }

  getChildren(node) {
    return node ? node.children : this.roots;
  }

  dispose() {
    this.emitter.dispose();
  }
}

class LatexEditor {
  constructor(output) {
    this.output = output;
    this.project = undefined;
    this.timer = undefined;
    this.lintDiagnostics = vscode.languages.createDiagnosticCollection('inkwell.lint');
    this.outline = new OutlineProvider();
    // Labels and bibliography keys of the last refresh, for completion.
    this.state = { labels: [], keys: [] };
    this.disposables = [
      this.lintDiagnostics,
      this.outline,
      vscode.languages.registerCompletionItemProvider({ language: 'latex' }, {
        provideCompletionItems: (document, position) => this.complete(document, position),
      }, '\\', '{', ','),
      vscode.window.registerTreeDataProvider('inkwell.outline', this.outline),
      vscode.commands.registerCommand('inkwell.revealLine', (uri, line) => this.reveal(uri, line)),
      vscode.languages.registerHoverProvider({ language: 'latex' }, {
        provideHover: (document, position) => this.hover(document, position),
      }),
      vscode.commands.registerCommand('inkwell.mathPalette', () => this.mathPalette()),
      vscode.workspace.onDidChangeTextDocument(event => this.changed(event.document)),
      vscode.workspace.onDidSaveTextDocument(document => this.changed(document)),
    ];
  }

  /** Points the outline and lint at a project, or clears them. */
  setProject(project) {
    this.project = project;
    if (!project) return this.clear();
    this.schedule();
  }

  clear() {
    clearTimeout(this.timer);
    this.lintDiagnostics.clear();
    this.outline.set([]);
  }

  changed(document) {
    if (!this.project || document.uri.scheme !== 'file') return;
    const relative = path.posix.relative(this.project.root.path, document.uri.path);
    if (!relative || relative.startsWith('..') || !TEXT.test(relative)) return;
    this.schedule();
  }

  schedule() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.refresh().catch(error => {
      this.output.appendLine(`Outline and lint: ${error.message || error}`);
    }), DELAY_MS);
  }

  async read(root, name) {
    const uri = vscode.Uri.joinPath(root, name);
    if (!uri.path.startsWith(root.path.replace(/\/$/u, '') + '/')) return undefined;
    const open = vscode.workspace.textDocuments.find(document => document.uri.toString() === uri.toString());
    if (open) return open.getText();
    try { return await fs.readFile(uri.fsPath, 'utf8'); } catch { return undefined; }
  }

  async refresh() {
    const project = this.project;
    if (!project) return;
    const root = project.root;
    const rootName = path.posix.relative(root.path, project.source.path);
    const { files, bib } = await gatherProject(rootName, name => this.read(root, name));
    if (project !== this.project) return;
    const problems = lint(files, bib);
    this.state = {
      labels: [...new Set([...files.values()].flatMap(index => index.labels.map(label => label.name)))].sort(),
      keys: [...bib].sort(),
    };
    this.lintDiagnostics.clear();
    const byFile = new Map();
    for (const problem of problems) {
      const uri = vscode.Uri.joinPath(root, problem.file);
      const line = Math.max(0, (problem.line || 1) - 1);
      const diagnostic = new vscode.Diagnostic(
        new vscode.Range(line, 0, line, Number.MAX_SAFE_INTEGER), problem.message, vscode.DiagnosticSeverity.Warning);
      diagnostic.source = 'Inkwell';
      if (!byFile.has(uri.toString())) byFile.set(uri.toString(), { uri, list: [] });
      byFile.get(uri.toString()).list.push(diagnostic);
    }
    for (const { uri, list } of byFile.values()) this.lintDiagnostics.set(uri, list);
    this.outline.set(outlineFor(files, rootName).map(entry => ({
      ...entry, uri: vscode.Uri.joinPath(root, entry.file),
    })));
  }

  // Hovering a math command shows its symbol and LaTeX form.
  hover(document, position) {
    const text = document.lineAt(position.line).text;
    COMMAND_AT.lastIndex = 0;
    let match;
    while ((match = COMMAND_AT.exec(text))) {
      const start = match.index;
      const end = start + match[0].length;
      if (position.character < start || position.character > end) continue;
      const symbol = symbolFor(match[1]);
      if (!symbol) return undefined;
      const body = new vscode.MarkdownString();
      body.appendMarkdown(`**${symbol.glyph}** \`${symbol.insert}\` — ${symbol.group}`);
      return new vscode.Hover(body, new vscode.Range(position.line, start, position.line, end));
    }
    return undefined;
  }

  // Inserts a symbol at every cursor of the active LaTeX editor, adding dollar signs when the cursor is in text.
  async mathPalette() {
    const editor = vscode.window.activeTextEditor;
    if (!editor || editor.document.languageId !== 'latex') {
      void vscode.window.showInformationMessage('Open a .tex file to insert a math symbol.');
      return;
    }
    const picker = vscode.window.createQuickPick();
    picker.title = 'Insert math symbol';
    picker.placeholder = 'Type a name, such as alpha, leq, or Rightarrow';
    picker.matchOnDescription = true;
    picker.items = searchSymbols('').map(symbol => ({
      label: `${symbol.glyph}  ${symbol.insert}`, description: symbol.group, symbol,
    }));
    picker.onDidAccept(async () => {
      const choice = picker.selectedItems[0];
      picker.hide();
      if (!choice) return;
      const target = vscode.window.activeTextEditor;
      if (!target) return;
      await target.edit(builder => {
        for (const selection of target.selections) {
          const before = target.document.lineAt(selection.active.line).text.slice(0, selection.active.character);
          builder.replace(selection, insertionFor(choice.symbol, before));
        }
      });
    });
    picker.onDidHide(() => picker.dispose());
    picker.show();
  }

  complete(document, position) {
    const before = document.lineAt(position.line).text.slice(0, position.character);
    const { start, items } = completionsAt(before, this.state);
    if (!items.length) return undefined;
    const range = new vscode.Range(position.line, start, position.line, position.character);
    return items.map(item => {
      const entry = new vscode.CompletionItem(item.label, KIND[item.kind]());
      entry.detail = item.detail;
      entry.range = range;
      if (item.insert.includes('$')) {
        entry.insertText = new vscode.SnippetString(item.insert);
      } else entry.insertText = item.insert;
      return entry;
    });
  }

  async reveal(uri, line) {
    const editor = await vscode.window.showTextDocument(uri, { preview: false });
    const position = new vscode.Position(Math.max(0, (line || 1) - 1), 0);
    editor.selection = new vscode.Selection(position, position);
    editor.revealRange(new vscode.Range(position, position), vscode.TextEditorRevealType.InCenter);
  }

  dispose() {
    clearTimeout(this.timer);
    for (const disposable of this.disposables) disposable.dispose();
  }
}

module.exports = { LatexEditor };
