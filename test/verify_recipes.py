from pathlib import Path
import fitz, openpyxl, docx, zipfile, json, io
from PIL import Image
def result(n): return Path('test')/('recipe-'+n)
searched=openpyxl.load_workbook(result('Search-results.xlsx'))
hits=list(searched['Matches'].values)[1:]
assert len(hits)==5 and all('Invoice' in r[3] for r in hits)
assert len({r[0] for r in hits})==3
assert len(fitz.open(result('Combined-documents.pdf')))==6
assert len(fitz.open(result('Photo-index.pdf')))==2
photos=zipfile.ZipFile(result('Photos.zip'))
assert photos.namelist()==['Batch-001.jpg','Batch-002.jpg']
for f in photos.namelist():
    b=photos.read(f)
    assert len(b)<60*1024
    Image.open(io.BytesIO(b)).verify()
tables=zipfile.ZipFile(result('Clean-data.zip'))
assert len(tables.namelist())==8
assert len(json.loads(tables.read('daily-daily.json')))==2
assert len(openpyxl.load_workbook(io.BytesIO(tables.read('daily-clean.xlsx'))).active['A'])==3
assert 'Please upload' in result('Reading-brief.txt').read_text()
assert 'Please upload' in '\n'.join(p.text for p in docx.Document(result('Reading-brief.docx')).paragraphs)
assert openpyxl.load_workbook(result('Duplicate-review.xlsx'))['Summary']['B2'].value==1
print('Cross-file search, merged pages, contact sheet, images, tables, briefs and duplicate detection passed.')

