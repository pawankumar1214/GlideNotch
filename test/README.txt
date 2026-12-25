Optional developer checks. The app does not depend on these packages.
Use a temporary copy of the extracted GlideNotch folder. From that folder,
use Node.js with Playwright and Chromium. Python checks use PyMuPDF, Pillow,
openpyxl and python-docx. The synthetic input fixtures are included.

node test/check.cjs
python3 test/independent.py
node test/recipes.cjs
python3 test/verify_recipes.py
node test/palette.cjs
node test/flows.cjs
node test/ui.cjs

The scripts read Source/Resources/index.html and write test output under test/.
ui.cjs simulates the Mac bridge for one size. It does not run AppKit, Vision,
AirDrop or the macOS permission dialogs.
