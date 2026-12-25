# GlideNotch

A compact macOS utility for working with files, notes and timers under the menu bar. Drop two sales reports on the panel to compare bill IDs, inspect total changes, and save an Excel workbook with an editable email draft.

![GlideNotch file actions](docs/files.png)

## Get started

On an Apple silicon Mac running macOS 14 or newer, install Apple's Command Line Tools if needed. From the project folder, run the local build.

```sh
/bin/zsh ./Build.command
```

The script builds with Apple's SDK, signs the app locally, verifies it and opens it from your personal Applications folder. It preserves any existing copy. The project is a preview. The browser workflows have been tested and the native macOS controls still need hardware verification.

**Try the demo** in Files → Try a sales comparison with sample data → Compare. Look for a +10.00 change and two column changes. Open Draft email to edit the accompanying note.

## Browser edition

Open [Source/Resources/index.html](Source/Resources/index.html) from a local checkout in a modern desktop browser. To generate a portable, single-file edition with only Python 3, run the following command from the project folder.

```sh
python3 scripts/standalone.py
```

Open the generated `GlideNotch-Offline.html` locally. Browser storage and Mac preferences are separate. OCR, AirDrop, window controls, media keys and workspace launchers use the native Mac host.

## Workflows

![Eight workflows in the browser edition](docs/workflows.png)

- **Find** matching text across PDF, Word, plain text and spreadsheet files. Save the matches and their sources in Excel.
- **Prepare** documents for sharing. Merge mixed document types, create photo contact sheets, cover screenshot details, or batch-resize and rename images.
- **Process** structured data. Compare two reports, clean repeated rows and export XLSX, CSV, TSV and JSON.
- **Focus** with a countdown, tasks, quick notes, meeting cards and reusable text clips.

With the panel focused, press **⌘K**. Try `25m`, `task Review sales`, `note Call at 2`, or `18% × 1250`. The [user guide](START-HERE.txt) covers all tabs and conversion limits.

## Privacy and accuracy

- File processing runs locally. Sharing via AirDrop and opening an external link require an explicit action.
- Saved notes, pinned clips, tasks, preferences and meeting links use plain text. Avoid storing passwords or other secrets.
- Accessibility is optional for media keys and window management.
- Editable PDF exports can change layout. Page-image Word exports preserve a visual copy. Spreadsheet exports use cell values and may lose formatting or formulas. Review the results before using them.

## Development

The native host lives in `Source/Main.m` and `Source/Controls.h`. The web interface and conversion code live in `Source/Resources`. See [the test instructions](test/README.txt) for the optional browser and independent document checks. The included fixtures are synthetic.

Original code is covered by the [license](LICENSE.txt). Bundled dependencies have their own [notices](Source/Resources/Notices.txt).

