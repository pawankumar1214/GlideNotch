'use strict';
const nativeMac=!!window.webkit?.messageHandlers?.glideNotch,pending=new Map();let seq=0;
function host(cmd,arg={}){
 if(!nativeMac)return Promise.reject(Error('This feature is available in the Mac app.'));
 return new Promise((resolve,reject)=>{
  let id=++seq;pending.set(id,{resolve,reject});
  window.webkit.messageHandlers.glideNotch.postMessage({id,cmd,...arg});
 });
}
window.bridgeReply=({id,error,result})=>{
 const p=pending.get(id);if(p){pending.delete(id);error?p.reject(Error(error)):p.resolve(result)}
};
function b64(data){let s='';for(let i=0;i<data.length;i+=24576)s+=btoa(String.fromCharCode(...data.subarray(i,i+24576)));return s}
async function saveResult(o,action='save'){
 check(o?.data?.length,'This result is empty.');
 if(nativeMac){check(o.data.length<125e6,'Save files individually for results over 125 MB.');return host(action,{name:o.name,bytes:b64(o.data)})}
 const url=URL.createObjectURL(new Blob([o.data],{type:'application/octet-stream'})),a=document.createElement('a');
 a.href=url;a.download=o.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000)
}
const imgSet=['png','jpg','jpeg','heic','heif','webp','bmp','gif','tif','tiff','avif'];
const textSet=['txt','md','docx','log'],dataSet=['xlsx','csv','tsv','json'];
const isImage=f=>imgSet.includes(extension(f)),isTable=f=>dataSet.includes(extension(f));
const {PDFDocument,StandardFonts,degrees}=PDFLib;
const canvas=(w,h)=>{check(w*h<=24000000&&w<=14000&&h<=14000,'Image is too large to process.');const c=document.createElement('canvas');c.width=Math.ceil(w);c.height=Math.ceil(h);return c};
const toImageBytes=(c,kind='png',q=.86)=>new Promise((resolve,reject)=>{
 const mime='image/'+(kind==='jpg'?'jpeg':kind);
 c.toBlob(b=>{if(!b||b.type!==mime)reject(Error('Try PNG or JPG in this browser.'));else b.arrayBuffer().then(x=>resolve(new Uint8Array(x))).catch(reject)},mime,q);
});
const nativeScan=c=>host('ocr',{bytes:c.toDataURL('image/jpeg',.93).split(',')[1]});
const formats={
 docx:'Word · DOCX',visual:'Word · page images',txt:'Plain text',pdf:'PDF',md:'Markdown',html:'HTML',jpg:'JPG',png:'PNG',webp:'WebP',ocr:'Scan to Word',scan:'Scan to text',readQR:'Read QR',merge:'Merge PDFs',split:'Split pages',extract:'Extract pages',rotate:'Rotate pages',compress:'Compress PDF',csv:'CSV',xlsx:'Excel · XLSX',tsv:'TSV',json:'JSON',clean:'Clean rows',audit:'Compare reports',join:'Join tables',zip:'Create ZIP',unzip:'Extract ZIP',fit:'JPG size limit',combine:'One PDF',mask:'Cover details',rename:'Rename + ZIP',copy:'Keep a copy'
};
function optionsFor(files){
 if(!files.length)return [];
 const ext=extension(files[0]),multi=files.length>1,allPDF=files.every(f=>extension(f)==='pdf');
 let list=[];
 if(allPDF)list=multi?['merge','docx','txt','visual','jpg','png','compress']:['docx','txt','jpg','png','visual','compress','extract','split','rotate'];
 else if(files.every(isTable))list=[...(multi&&files.length===2?['audit']:[]),...(multi?['join']:[]),...['csv','xlsx','json','tsv'].filter(k=>k!==ext||multi),'clean'];
 else if(files.every(isImage))list=[...(multi?['combine']:[]),'jpg','png',...(!multi?['mask']:[]),...(canvas(1,1).toDataURL('image/webp').startsWith('data:image/webp')?['webp']:[]),'pdf','fit',...(nativeMac?['ocr','scan']:[]),'readQR'];
 else if(files.every(f=>textSet.includes(extension(f))))list=['pdf','docx','txt','html','md'].filter(x=>x!==ext||multi);
 else if(ext==='zip'&&!multi)list=['unzip'];
 return [...list,'zip','rename','copy']
}
async function openPicture(f){
 let temp=URL.createObjectURL(f),im=new Image();
 try{
  im.src=temp;try{await im.decode()}catch{
   check(nativeMac,'This browser cannot decode that image. Try the Mac app or a supported image format.');
   im=new Image();im.src='data:image/png;base64,'+await host('image',{bytes:b64(await bytes(f))});await im.decode()
  }
  return im
 }finally{URL.revokeObjectURL(temp)}
}
function fitCanvas(im,maxWidth=0,white=false){
 const factor=Math.min(1,(maxWidth||6000)/Math.max(im.width,im.height),Math.sqrt(18000000/im.width/im.height));
 const c=canvas(Math.max(1,Math.floor(im.width*factor)),Math.max(1,Math.floor(im.height*factor))),ctx=c.getContext('2d');
 if(white){ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height)}
 ctx.drawImage(im,0,0,c.width,c.height);return c
}
async function sizedJPEG(pic,target){
 let c=pic;
 while(c.width>=1&&c.height>=1){
  let lo=.12,hi=.98,best=null;
  for(let i=0;i<8;i++){let q=(lo+hi)/2,b=await toImageBytes(c,'jpg',q);if(b.length<=target){lo=q;best=b}else hi=q}
  if(best)return best;
  if(c.width<=40||c.height<=40)break;
  c=fitCanvas(c,Math.max(c.width,c.height)*.76,true);
 }
 throw Error('Choose a larger size limit.')
}
async function addPhoto(doc,c,w,h,quality=.91){
 const img=await doc.embedJpg(await toImageBytes(c,'jpg',quality));
 if(!w){const s=Math.min(1,842/Math.max(c.width,c.height));w=c.width*s;h=c.height*s}
 const page=doc.addPage([w,h]);page.drawImage(img,{x:0,y:0,width:w,height:h})
}
async function asTextPDF(pages){
 const pdf=await PDFDocument.create(),normal=await pdf.embedFont(StandardFonts.Helvetica),bold=await pdf.embedFont(StandardFonts.HelveticaBold);
 let pg,y;
 function next(){pg=pdf.addPage([595,842]);y=788}
 for(const page of pages){
  next();
  for(const r of page.lines){
   const font=r.bold?bold:normal,size=Math.max(9,Math.min(24,Number(r.size)||11)),lineH=size*1.36;
   const c=canvas(1000,Math.ceil(2*lineH));const ctx=c.getContext('2d');ctx.font=(r.bold?'bold ':'')+size*2+'px Arial, sans-serif';
   const measure=t=>{try{return font.widthOfTextAtSize(t,size)}catch{return ctx.measureText(t).width/2}};
   async function print(t){
    if(y-lineH<45)next();y-=lineH;
    if(!t)return;
    try{font.encodeText(t);pg.drawText(t,{x:48,y,font,size})}
    catch{
     ctx.clearRect(0,0,c.width,c.height);ctx.fillStyle='#111';ctx.fillText(t,0,size*2);
     const img=await pdf.embedPng(await toImageBytes(c));pg.drawImage(img,{x:48,y:y-(lineH-size),width:500,height:lineH})
    }
   }
   for(const s of String(r.text??r).replace(/\t/g,'   ').split(/\r?\n/)){
    let line='';
    for(let word of s.split(/(\s+)/)){
     if(line&&measure(line+word)>498){await print(line);line=''}
     if(measure(word)>498){for(const ch of word){if(measure(line+ch)>498){await print(line);line=''}line+=ch}}
     else line+=word
    }
    await print(line)
   }
  }
 }
 return pdf.save()
}
function exportText(f,pages,to){
 const txt=concatenate(pages),name=stem(f)+'.'+to;
 check(txt.trim(),'No selectable text was found. Try Scan text in the Mac app or choose Word · page images.');
 if(to==='docx')return fileOut(name,wordFile(pages),txt);
 if(to==='html')return fileOut(name,'<!doctype html><html><meta charset="utf-8"><title>'+xml(stem(f))+'</title><body style="white-space:pre-wrap;font:16px/1.6 system-ui;margin:5%">'+xml(txt)+'</body></html>',txt);
 return fileOut(name,txt,txt)
}
function pdfLines(items){
 const lines=[];let pos=null,lastX=0;
 for(const it of items){
  if(!('str'in it)||!it.str.trim())continue;
  const x=it.transform[4],y=it.transform[5],size=Math.max(7,Math.min(26,Math.hypot(it.transform[2],it.transform[3])||it.height||11));
  if(pos===null||Math.abs(y-pos)>Math.max(2,size*.34)||x<lastX-40){
   lines.push({text:it.str,size:Math.round(size*10)/10});pos=y
  }else{
   const line=lines.at(-1);line.text+=(x-lastX>size*2?'\t':x-lastX>size*.13&&!/\s$/.test(line.text)?' ':'')+it.str
  }
  lastX=x+it.width;if(it.hasEOL)pos=null
 }
 return lines
}
function pageNumbers(input,count){
 if(!input.trim())return Array.from({length:count},(_,i)=>i);
 let out=[];
 for(const item of input.split(',')){
  const m=/^\s*(\d+)(?:\s*-\s*(\d+))?\s*$/.exec(item);
  check(m,'Use page numbers such as 1, 3-5, 8.');
  let a=+m[1],b=+(m[2]||m[1]);check(a>0&&a<=count&&b>0&&b<=count,'This document has '+count+' pages.');
  for(let j=a;;j+=b>=a?1:-1){out.push(j-1);check(out.length<=500,'Choose at most 500 pages.');if(j===b)break}
 }
 return out
}
async function readPDF(f,to,opt,on){
 const loader=pdfjsLib.getDocument({data:await bytes(f),isEvalSupported:false,disableFontFace:false,enableXfa:false,stopAtErrors:false,useSystemFonts:true,disableAutoFetch:true,disableStream:true});
 let doc;
 try{
  doc=await loader.promise;
  const indices=pageNumbers(opt.range||'',doc.numPages),out=[],pages=[],render=['jpg','png','visual','compress'].includes(to);
  check(indices.length<=(render||opt.ocr?120:400),'Use a smaller page range to keep memory use low.');
  const packed=to==='compress'?await PDFDocument.create():null;
  let skipped=0;
  for(const [j,i] of indices.entries()){
   on(f.name+' · page '+(j+1)+' of '+indices.length);await delay();
   const p=await doc.getPage(i+1);let lines=[],preview;
   if(!render)lines=pdfLines((await p.getTextContent()).items);
   if(render||(!lines.length&&opt.ocr)){
    const raw=p.getViewport({scale:1}),scale=Math.min(2.25,(to==='compress'?1350:2600)/Math.max(raw.width,raw.height));
    const view=p.getViewport({scale}),c=canvas(view.width,view.height);
    await p.render({canvasContext:c.getContext('2d'),viewport:view,background:'white'}).promise;
    if(to==='visual')pages.push({image:await toImageBytes(c,'jpg',.9),width:c.width,height:c.height});
    else if(to==='compress')await addPhoto(packed,c,raw.width,raw.height,opt.quality);
    else if(render)out.push(fileOut(stem(f)+'-p'+String(i+1).padStart(3,'0')+'.'+to,await toImageBytes(c,to,opt.quality),'','image'));
    else lines=(await nativeScan(c)).split('\n').filter(Boolean);
    c.width=c.height=1
   }
   if(!render){if(!lines.length)skipped++;pages.push({lines})}
   p.cleanup()
  }
  if(to==='visual')return [fileOut(stem(f)+'-pages.docx',wordFile(pages),pages.length+' page images · Visual copy only. Text is not editable.')];
  if(to==='compress')return [fileOut(stem(f)+'-compact.pdf',await packed.save(),'Flattened PDF · Review the result before replacing any copy.','pdf')];
  if(render)return out;
  const result=exportText(f,pages,to);if(skipped)result.warning=skipped+' pages had no readable text. Review your result.';return [result]
 }finally{await loader.destroy()}
}
async function organizePDFs(files,to,opt,on){
 const target=await PDFDocument.create(),out=[];
 for(const f of files){
  on('Reading '+f.name);await delay();
  const pdf=await PDFDocument.load(await bytes(f)),idx=pageNumbers(to==='merge'?'':opt.range,pdf.getPageCount());
  if(to==='split'){
   check(idx.length<=180,'Split at most 180 pages at once.');
   for(const i of idx){
    const single=await PDFDocument.create();single.addPage((await single.copyPages(pdf,[i]))[0]);
    out.push(fileOut(stem(f)+'-p'+(i+1)+'.pdf',await single.save(),'','pdf'))
   }
  }else if(to==='rotate'){
   for(const i of idx){const page=pdf.getPage(i);page.setRotation(degrees((page.getRotation().angle+opt.angle)%360))}
   return [fileOut(stem(f)+'-rotated.pdf',await pdf.save(),'','pdf')]
  }else for(const pg of await target.copyPages(pdf,idx))target.addPage(pg)
 }
 return to==='split'?out:[fileOut(to==='merge'?'Merged.pdf':stem(files[0])+'-pages.pdf',await target.save(),target.getPageCount()+' pages','pdf')]
}


const tablePreview=s=>s.map(t=>[t.name,...t.rows.slice(0,45).map(r=>r.slice(0,18).join('   |   '))].join('\n')).join('\n\n');
function excelOut(name,items){return fileOut(name,asWorkbook(items),tablePreview(items))}
async function runConversion(files,to,opt={},on=()=>{}){
 opt={range:'',angle:90,quality:.85,width:0,limit:500,ocr:false,all:true,key:0,amount:-1,...opt};
 check(files.length&&files.length<=50,'Select up to 50 files.');check(optionsFor(files).includes(to),'Choose a compatible output format.');
 if(['merge','extract','rotate','split'].includes(to))return organizePDFs(files,to,opt,on);
 if(['zip','copy'].includes(to)){
  const results=[];for(const f of files)results.push(fileOut(f.name,await bytes(f),'Original file · '+f.name));
  return to==='zip'?[fileOut('GlideNotch-files.zip',pack(results),files.map(f=>f.name).join('\n'))]:results
 }
 if(to==='rename'){
  const items=[];for(const [i,f] of files.entries())items.push(fileOut(batchName(f,i,opt.prefix||'Export'),await bytes(f)));
  return [fileOut('Renamed-files.zip',pack(items),items.map((o,i)=>files[i].name+'  →  '+o.name).join('\n'))]
 }
 if(to==='unzip'){
  const entries=await archive(files[0],/^(?!__MACOSX\/).*[^/]$/);
  return Object.keys(entries).map(k=>fileOut(k.split('/').pop(),entries[k],k))
 }
 if(to==='audit'){
  const [x,y]=await Promise.all(files.map(tables));
  const attrs=arr=>({name:arr[0].name,rows:arr[0].rows.slice(opt.header||0)});
  const comparison=auditTables(attrs(x),attrs(y),opt.key,opt.amount);
  const r=excelOut('Report-comparison.xlsx',comparison);r.preview=tablePreview(comparison);r.audit=comparison;
  if(x.missing||y.missing)r.warning='Some formulas have no cached value. Review before using the totals.';return [r]
 }
 if(to==='join'){
  const groups=[];
  for(const f of files){const [first]=await tables(f);groups.push({name:f.name,rows:first.rows})}
  const keys=groups[0].rows[0].map(flat);check(new Set(keys).size===keys.length&&keys.every(Boolean),'Use unique, nonempty headers.');
  const rows=[['Source file',...groups[0].rows[0]]];
  for(const g of groups){
   const names=g.rows[0].map(flat),ix=keys.map(k=>names.indexOf(k));
   check(names.length===keys.length&&ix.every(i=>i>=0),'Column names differ. Use Compare reports to inspect changes.');
   for(const r of g.rows.slice(1))rows.push([g.name,...ix.map(i=>r[i]??'')]);
  }
  return [excelOut('Combined.xlsx',[{name:'All rows',rows}])];
 }
 const combined=to==='combine'?await PDFDocument.create():null;
 const output=[];let sum=0;
 function add(item){sum+=item.data.byteLength;check(sum<=155e6,'Result too large. Try fewer files or pages.');output.push(item)}
 for(const [i,f] of files.entries()){
  const ext=extension(f),name=stem(f);
  on('Processing '+(i+1)+' / '+files.length+' · '+f.name);await delay();
  if(ext==='pdf'){
   for(const r of await readPDF(f,to,opt,on))add(r)
  }else if(isImage(f)){
   const im=await openPicture(f),c=fitCanvas(im,opt.width,['jpg','pdf','combine','fit','scan','ocr'].includes(to));
   if(to==='combine'||to==='pdf'){
    const pdf=combined||await PDFDocument.create();await addPhoto(pdf,c,0,0,opt.quality);
    if(!combined)add(fileOut(name+'.pdf',await pdf.save(),'','pdf'))
   }else if(to==='readQR'){
    const r=jsQR(c.getContext('2d').getImageData(0,0,c.width,c.height).data,c.width,c.height);
    check(r?.data,'No readable QR code in '+f.name);add(fileOut(name+'-qr.txt',r.data,r.data))
   }else if(to==='scan'||to==='ocr'){
    const ocr=await nativeScan(c);add(exportText(f,[{lines:ocr.split('\n')}],to==='ocr'?'docx':'txt'))
   }else{
    const kind=to==='fit'?'jpg':to;
    const data=to==='fit'?await sizedJPEG(c,opt.limit*1024):await toImageBytes(c,kind,opt.quality);
    add(fileOut(name+(ext===kind?'-export':'')+'.'+kind,data,'','image'))
   }
   c.width=c.height=1
  }else if(isTable(f)){
   const data=await tables(f),sheets=opt.all?data:data.slice(0,1);
   const warning=data.missing?'Some formulas have no cached value. Recalculate in Excel and export again.':'';
   if(to==='clean'||to==='xlsx'){
    const next=to==='clean'?sheets.map(s=>({...s,rows:cleanTable(s.rows)})):sheets;
    add({...excelOut(name+(to==='clean'?'-clean':'')+'.xlsx',next),warning});
   }else for(const tab of sheets){
    const str=to==='json'?jsonTable(tab.rows):delimited(tab.rows,to==='tsv'?'\t':',');
    add({...fileOut(name+(sheets.length>1?'-'+tab.name:'')+'.'+to,(to==='json'?'':'\ufeff')+str,str),warning});
   }
  }else{
   const pages=await readTextFile(f);
   if(to==='pdf')add(fileOut(name+'.pdf',await asTextPDF(pages),concatenate(pages),'pdf'));
   else add(exportText(f,pages,to))
  }
 }
 if(combined)add(fileOut('Photos.pdf',await combined.save(),'','pdf'));
 return output
}
async function pdfPreview(item,number=1){
 const task=pdfjsLib.getDocument({data:item.data.slice(),useSystemFonts:true,isEvalSupported:false,enableXfa:false});
 try{
  const doc=await task.promise,page=await doc.getPage(number),view=page.getViewport({scale:1}),viewport=page.getViewport({scale:Math.min(2,880/Math.max(view.width,view.height))});
  const c=canvas(viewport.width,viewport.height);
  await page.render({canvasContext:c.getContext('2d'),viewport}).promise;
  return {url:c.toDataURL('image/jpeg',.84),count:doc.numPages}
 }finally{await task.destroy()}
}

