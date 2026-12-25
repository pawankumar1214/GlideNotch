import fitz,openpyxl
from pathlib import Path
from PIL import Image
p=Path('test')
pdf=fitz.open()
for i in range(2):
 pg=pdf.new_page()
 pg.insert_text((45,70),"Monthly report "+str(i+1),fontsize=18)
 pg.insert_text((45,110),"Invoice   4001      Account      2500",fontsize=11)
 pg.draw_rect(fitz.Rect(40,146,200,180),color=(0,0.2,0.3),fill=(.2,.6,.9))
pdf.save(p/'report.pdf')
for i in [0,1]:
 book=openpyxl.Workbook();ws=book.active;ws.title='Sales'
 ws.append(['Bill ID','Amount','MRP' if i==0 else 'Outlet ID'])
 ws.append(['001',200+i*10,'XX']);ws.append(['002' if i==0 else '003',300.5,'YY']);ws.append(['002',250,'DD'])
 ws=book.create_sheet('Summary');ws.append(['Other','Columns']);ws.append(['Hello "there",\nnext line',25])
 book.save(p/('sales'+str(i)+'.xlsx'))
Image.new('RGB',(520,330),(100,120,200)).save(p/'pic.png')
