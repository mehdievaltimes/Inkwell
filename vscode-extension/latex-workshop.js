'use strict';

// Sets a project up for LaTeX Workshop, which supplies autocomplete and linting. Inkwell writes only
// its own keys into the project's .vscode/settings.json and keeps everything else the author set.

const fsp = require('node:fs/promises');
const path = require('node:path');
const { findTectonic } = require('./environment');

const TOOL_ARGS = ['--synctex', '--keep-logs', '--chatter', 'minimal', '--outdir', 'build', '%DOC_EXT%'];

async function readSettings(file) {
  try { return JSON.parse(await fsp.readFile(file, 'utf8')); }
  catch (error) {
    if (error.code === 'ENOENT') return {};
    throw new Error(`Could not read ${file}: fix its JSON or remove it, then open the project again.`);
  }
}

/** Writes the LaTeX Workshop keys for one project. Returns the file it wrote, or undefined if Tectonic is missing. */
async function ensureLatexWorkshop(root) {
  const tectonic = await findTectonic();
  if (!tectonic) return undefined;
  const directory = path.dirname(tectonic);
  const file = path.join(root, '.vscode', 'settings.json');
  const settings = await readSettings(file);
  Object.assign(settings, {
    'latex-workshop.latex.outDir': 'build',
    'latex-workshop.latex.recipe.default': 'Tectonic',
    'latex-workshop.latex.recipes': [{ name: 'Tectonic', tools: ['tectonic'] }],
    'latex-workshop.latex.tools': [{
      name: 'tectonic',
      command: tectonic,
      args: TOOL_ARGS,
      // VS Code launched from the Dock has a minimal PATH, so the compiler's folder is added here.
      env: { PATH: `${directory}${path.delimiter}${process.env.PATH || ''}` },
    }],
    'latex-workshop.linting.run': 'onSave',
    'latex-workshop.linting.chktex.enabled': true,
  });
  await fsp.mkdir(path.dirname(file), { recursive: true });
  await fsp.writeFile(file, `${JSON.stringify(settings, null, 2)}\n`);
  return file;
}

module.exports = { ensureLatexWorkshop };
