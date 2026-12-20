# Changelog

## 1.5.0

- LaTeX Workshop is no longer required. Inkwell has its own LaTeX syntax highlighting, language settings, and completion.
- Outline view, live lint, completion with labels and citation keys, snippets, and a math symbol palette with symbol hovers.
- Inkwell no longer writes LaTeX Workshop settings into folders. Remove the `latex-workshop.*` keys from older `.vscode/settings.json` files if they are no longer wanted.
- Tested on macOS only so far.

## 1.4.2

- Plain-language hints for pdfTeX-only commands, Biber-based biblatex, and missing fonts, so the error says what to change.
- Warns when Inkwell cannot set LaTeX Workshop to build only through Inkwell, instead of failing quietly.
- Tested on macOS only so far.

## 1.4.1

- Write Together starts from a folder: create a new paper in an empty folder, or share a paper folder you already have. No repository collaborator is needed.
- Installs LaTeX Workshop alongside Inkwell for autocomplete and linting. Each project gets Tectonic set up for LaTeX Workshop, with its build-on-save turned off.
- New papers have no Git history unless `inkwell.newPaper.git` is turned on.

## 1.4.0

- Shorter README files and fewer visible controls: internal live-editing commands are off the command palette, and the port and UPnP settings use their defaults.
- The paper template uses the NeurIPS 2024 style; the application template uses the statement of purpose layout.
- Fixed the sidebar script, which stopped every button.

## 0.1.3

- Builds with Tectonic alone. Docker, the examples, and latexmk are gone.
- Shows the PDF in Inkwell's own tab, with double-click to jump to the source.
- Live editing: co-write with others directly, with no server. The author hosts, and co-authors join with an invite.
- Three templates: research paper, homework, and application.
- Build PDF and the PDF tab follow the file you are editing in a project with several documents.
- Finds Tectonic even when VS Code starts from the Dock with a minimal PATH.
- Renamed from Gatex to Inkwell.
