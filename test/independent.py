from pathlib import Path
import openpyxl,docx,fitz,json,zipfile,csv
from PIL import Image
p=Path('test')
get=lambda n: next(p.glob(f'{n:02}-0-*'))
def word(n):
 x=docx.Document(get(n));return '\n'.join(r.text for r in x.paragraphs)
assert 'Monthly report 1' in word(0) and 'Monthly report 2' in word(0)
assert len(docx.Document(get(1)).inline_shapes)==2
assert 'हिन्दी' in word(20)
assert 'Monthly report 2' in get(2).read_text()
for n,num in [(5,2),(6,2),(7,1),(8,2),(9,4),(16,1),(18,2)]:
 x=fitz.open(get(n));assert len(x)==num
 if n==8:assert 'report 2' in x[0].get_text()
 if n==6:assert x[0].rotation==90
 for page in x:page.get_pixmap(matrix=fitz.Matrix(.3,.3))
for i in [3,4,17,23]:
 img=Image.open(get(i));img.load();assert img.width>40
assert json.loads(get(11).read_text())[0]['Bill ID']=='001'
assert list(csv.reader(get(10).read_text(encoding='utf-8-sig').splitlines()))[1][0]=='001'
for n,rows in [(13,3),(14,7),(15,2)]:
 w=openpyxl.load_workbook(get(n));assert w.active.max_row==rows
w=openpyxl.load_workbook(get(12));assert len(w.sheetnames)==3
for s in w:print(s.title,list(s.values))
assert next(row[1:] for row in w.active.values if row[0]=='Total on keyed numeric rows')==(750.5,760.5)
assert w.worksheets[2]['E2'].value==10
assert zipfile.ZipFile(get(19)).testzip() is None
print('Office XML, CSV/JSON, PDF content, rotation, images and zip verified')
