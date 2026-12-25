/* The document engine runs in the local web view. No network requests. */
'use strict';
const te=new TextEncoder(),td=new TextDecoder(),enc=s=>te.encode(s),decode=bytes=>td.decode(bytes);
const zip=fflate.zipSync,unzip=fflate.unzipSync;
const safeName=n=>{let value=String(n).replace(/[\x00-\x1f\\/:*?"<>|]/g,'_').trim().replace(/^\.+/,'').trim()||'Export';
 const tail=value.match(/\.[a-zA-Z0-9]{1,12}$/)?.[0]||'',base=tail?value.slice(0,-tail.length):value;
 let prefix='',len=0;for(const c of base){const size=enc(c).length;if(len+size>190)break;prefix+=c;len+=size}return prefix+tail};
const stem=f=>safeName(f.name.replace(/\.[^.]+$/,'')),extension=f=>f.name.toLowerCase().split('.').pop();
const xml=s=>String(s??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/[<>&"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const escapeUI=xml;
const flat=s=>String(s??'').trim().toLowerCase().replace(/\s+/g,' ');
const check=(test,message)=>{if(!test)throw new Error(message)};
const delay=(t=0)=>new Promise(r=>setTimeout(r,t));
const header='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',rels='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const wordNS='http://schemas.openxmlformats.org/wordprocessingml/2006/main',xlNS='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
function documentXML(data){
 check(data,'Incomplete Office document.');const str=typeof data==='string'?data:decode(data);
 check(!/<!DOCTYPE|<!ENTITY/i.test(str),'Unsupported XML declarations.');
 const root=new DOMParser().parseFromString(str,'application/xml');check(!root.querySelector('parsererror'),'The Office document has invalid XML.');return root;
}
const all=(e,n)=>Array.from(e.getElementsByTagNameNS('*',n)),one=(e,n)=>e.getElementsByTagNameNS('*',n)[0];
async function bytes(f){return new Uint8Array(await f.arrayBuffer())}
async function archive(f,pattern){
 let total=0,count=0;
 return unzip(await bytes(f),{filter:e=>{
  if(!pattern.test(e.name))return false;
  total+=e.originalSize;
  check(++count<=2000&&total<115*1024*1024,'Archive too large to expand safely.');return true
 }})
}
function fileOut(name,data,preview='',kind='text'){return {name:safeName(name),data:typeof data==='string'?enc(data):data,preview:typeof preview==='string'?preview.slice(0,28000):'',kind}}
function pack(items){
 const files=Object.create(null);let bytes=0;
 for(const item of items){
  const file=safeName(item.name);let name=file,i=1;while(Object.hasOwn(files,name))name=++i+'-'+file;
  bytes+=item.data.length;check(bytes<=155e6,'Split this batch into smaller groups.');files[name]=item.data;
 }
 return zip(files,{level:5});
}
function relationships(items){return enc(header+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+items.map(([type,target],i)=>`<Relationship Id="rId${i+1}" Type="${rels}/${type}" Target="${xml(target)}"/>`).join('')+'</Relationships>')}
function officeTypes(parts){
 return enc(header+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/>'+parts.map(([path,type])=>`<Override PartName="/${path}" ContentType="application/vnd.openxmlformats-officedocument.${type}+xml"/>`).join('')+'</Types>');
}
function wordFile(pages){
 const files={'[Content_Types].xml':officeTypes([['word/document.xml','wordprocessingml.document.main']]),'_rels/.rels':relationships([['officeDocument','word/document.xml']])},images=[];
 let output='';
 for(const [idx,page] of pages.entries()){
  if(idx)output+='<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
  if(page.image){
   const target='media/page-'+(idx+1)+'.jpg',scale=Math.min(6120000/page.width,8750000/page.height);
   files['word/'+target]=page.image;images.push(['image',target]);const cx=Math.floor(page.width*scale),cy=Math.floor(page.height*scale);
   output+=`<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${idx+1}" name="Page ${idx+1}"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${idx+1}" name="Page ${idx+1}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId${images.length}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
  }else for(const row of page.lines||[]){
   const str=typeof row==='string'?row:row.text;
   const sz=Math.max(16,Math.min(52,Math.round((row.size||11)*2)));
   output+=`<w:p><w:pPr><w:spacing w:after="30" w:line="252" w:lineRule="auto"/></w:pPr><w:r><w:rPr>${row.bold||sz>=28?'<w:b/>':''}<w:sz w:val="${sz}"/></w:rPr><w:t xml:space="preserve">${xml(str).replace(/\t/g,'</w:t><w:tab/><w:t xml:space="preserve">')}</w:t></w:r></w:p>`;
  }
 }
 if(images.length)files['word/_rels/document.xml.rels']=relationships(images);
 files['word/document.xml']=enc(`${header}<w:document xmlns:w="${wordNS}" xmlns:r="${rels}" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>${output}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="780" w:bottom="780" w:left="900" w:right="900" w:header="300" w:footer="300" w:gutter="0"/></w:sectPr></w:body></w:document>`);
 return zip(files,{level:5});
}
function concatenate(pages){return pages.map(p=>p.lines.map(r=>typeof r==='string'?r:r.text).join('\n')).join('\n\n')}
async function readTextFile(f){
 if(extension(f)==='docx'){
  const v=await archive(f,/^word\/document\.xml$/);
  const doc=documentXML(v['word/document.xml']),pages=[{lines:[]}];
  for(const p of all(doc,'p')){
   let line='';
   for(const n of p.getElementsByTagName('*')){
    if(n.localName==='t')line+=n.textContent;
    if(n.localName==='tab')line+='\t';
    if(n.localName==='br'){
     if(n.getAttribute('w:type')==='page'){if(line)pages.at(-1).lines.push(line);pages.push({lines:[]});line=''}
     else line+='\n';
    }
   }
   const size=+(one(p,'sz')?.getAttribute('w:val')||22)/2;
   if(line||!one(p,'br'))pages.at(-1).lines.push({text:line,size,bold:!!one(p,'b')});
  }
  check(concatenate(pages).trim(),'This Word file contains no readable text.');return pages
 }
 const str=await textData(f);return str.split('\f').map(s=>({lines:s.split(/\r\n?|\n/)}));
}
async function textData(f){const b=await bytes(f);return b[0]===255&&b[1]===254?new TextDecoder('utf-16le').decode(b):b[0]===254&&b[1]===255?new TextDecoder('utf-16be').decode(b):decode(b)}
function parseDelimited(s,sep=','){
 const rows=[],row=[];let cell='',inside=false,num=0;s=s.replace(/^\ufeff/,'');
 function finish(){if(++num>1200000)throw new Error('More than 1.2 million cells. Split this export.');row.push(cell);cell=''}
 for(let i=0;i<s.length;i++){
  const c=s[i];
  if(c==='"'&&inside&&s[i+1]==='"'){cell+='"';i++;continue}
  if(c==='"'&&(inside||!cell)){inside=!inside;continue}
  if(!inside&&c===sep){finish();continue}
  if(!inside&&(c==='\n'||c==='\r')){finish();rows.push(row.splice(0));if(c==='\r'&&s[i+1]==='\n')i++;continue}
  cell+=c;
 }
 check(!inside,'There is an unclosed quote in the table.');
 if(row.length||cell.length||s.endsWith('"')){finish();rows.push(row)}
 return rows
}
function delimited(rows,sep=','){
 return rows.map(row=>Array.from(row,cell=>{
  let s=String(cell??'');
  if(/^[\s]*[=+\-@]/.test(s)&&!/^[-+]?\d+(?:\.\d+)?$/.test(s.trim()))s="'"+s;
  return s.includes(sep)||/["\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;
 }).join(sep)).join('\r\n')
}
function colName(i){let s='';for(i++;i;i=Math.floor((i-1)/26))s=String.fromCharCode(65+(i-1)%26)+s;return s}
function colNum(s){let i=0;for(const c of (s.match(/^[A-Za-z]+/)||['A'])[0].toUpperCase())i=i*26+c.charCodeAt(0)-64;return i-1}
function asWorkbook(sheets){
 const tables=sheets.map((s,i)=>['xl/worksheets/sheet'+(i+1)+'.xml','spreadsheetml.worksheet']);
 const files={'[Content_Types].xml':officeTypes([['xl/workbook.xml','spreadsheetml.sheet.main'],...tables]),'_rels/.rels':relationships([['officeDocument','xl/workbook.xml']]),
  'xl/_rels/workbook.xml.rels':relationships(tables.map(t=>['worksheet',t[0].slice(3)]))};
 const used=new Set();
 files['xl/workbook.xml']=enc(header+`<workbook xmlns="${xlNS}" xmlns:r="${rels}"><sheets>`+sheets.map((s,i)=>{
  let name=String(s.name||'Sheet').replace(/[\\/?*[\]:]/g,' ').replace(/^'+|'+$/g,'').trim().slice(0,31)||'Data';
  while(used.has(name.toLowerCase()))name=name.slice(0,24)+' '+(used.size+i+1)+'_'+i++;
  used.add(name.toLowerCase());
  return `<sheet name="${xml(name)}" sheetId="${used.size}" r:id="rId${used.size}"/>`;
 }).join('')+'</sheets></workbook>');
 sheets.forEach((s,i)=>{
  const rows=s.rows.map((row,r)=>{
   check(row.length<=16384&&r<1048576,'The data exceeds Excel’s sheet limits.');
   return `<row r="${r+1}">`+row.map((value,c)=>{
    const ref=colName(c)+(r+1);
    if(typeof value==='number'&&Number.isFinite(value))return `<c r="${ref}"><v>${value}</v></c>`;
    check(String(value??'').length<=32767,'A cell is longer than Excel allows.');
    return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xml(value)}</t></is></c>`
   }).join('')+'</row>'
  }).join('');
  files[tables[i][0]]=enc(`${header}<worksheet xmlns="${xlNS}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultColWidth="21" defaultRowHeight="16"/><sheetData>${rows}</sheetData></worksheet>`);
 });
 return zip(files,{level:5})
}
async function readWorkbook(f){
 const x=await archive(f,/^xl\/(sharedStrings\.xml|workbook\.xml|_rels\/workbook\.xml\.rels|styles\.xml|worksheets\/[^/]+\.xml)$/);
 const wb=documentXML(x['xl/workbook.xml']),rs=all(documentXML(x['xl/_rels/workbook.xml.rels']),'Relationship');
 const targets=new Map(rs.map(r=>[r.getAttribute('Id'),r.getAttribute('Target')]));
 const shared=x['xl/sharedStrings.xml']?all(documentXML(x['xl/sharedStrings.xml']),'si').map(si=>all(si,'t').map(t=>t.textContent).join('')):[];
 const epoch=one(wb,'workbookPr')?.getAttribute('date1904')==='1'?24107:25569;
 const dates=new Set();
 if(x['xl/styles.xml']){
  const styles=documentXML(x['xl/styles.xml']),fm=one(styles,'cellXfs');
  const codes=new Map(all(styles,'numFmt').map(n=>[+n.getAttribute('numFmtId'),n.getAttribute('formatCode')]));
  if(fm)all(fm,'xf').forEach((n,i)=>{const id=+n.getAttribute('numFmtId');if((id>=14&&id<=22)||/[dy]{2,}/i.test((codes.get(id)||'').replace(/"[^"]*"/g,'')))dates.add(i)});
 }
 let total=0,missing=0;
 const out=[];
 for(const sh of all(wb,'sheet')){
  const target=targets.get(sh.getAttribute('r:id')||sh.getAttributeNS(rels,'id'));
  if(!target)continue;
  const key=target.startsWith('/')?target.slice(1):'xl/'+target.replace(/^\.\//,'');
  if(!x[key])continue;
  const rows=[];const doc=documentXML(x[key]);
  for(const row of all(doc,'row')){
   const values=[];
   for(const c of all(row,'c')){
    const type=c.getAttribute('t'),ref=c.getAttribute('r'),col=ref?colNum(ref):values.length;
    check(col>=0&&col<16384,'Invalid spreadsheet column.');
    let v=one(c,'v')?.textContent??'';
    if(one(c,'f')&&v==='')missing++;
    if(type==='s')v=shared[+v]??'';
    else if(type==='inlineStr')v=all(c,'t').map(x=>x.textContent).join('');
    else if(type==='b')v=v==='1'?'TRUE':'FALSE';
    else if((!type||type==='n')&&v!==''&&Number.isFinite(+v)){
     if(dates.has(+c.getAttribute('s'))&&+v>0&&+v<2958466){
      const d=new Date(Math.round((+v-epoch)*86400000));v=d.toISOString().replace('T',' ').slice(0,Number.isInteger(+v)?10:19)
     }else if(v.replace(/[^0-9]/g,'').length<=15)v=+v;
    }
    values[col]=v
   }
   total+=values.length;check(total<=1200000,'Split this workbook into smaller parts.');
   if(values.length)rows.push(Array.from(values,a=>a??''));
  }
  out.push({name:sh.getAttribute('name'),rows});
 }
 check(out.length,'No accessible sheets.');out.missing=missing;return out
}
function jsonRows(value){
 check(Array.isArray(value)&&value.length,'Use a JSON array of objects or rows.');
 if(value.every(Array.isArray))return value;
 if(value.every(v=>v&&typeof v==='object'&&!Array.isArray(v))){
  const keys=[...new Set(value.flatMap(v=>Object.keys(v)))];check(keys.length*value.length<1200000,'Too many cells.');
  return [keys,...value.map(o=>keys.map(k=>!Object.hasOwn(o,k)?'':o[k]!==null&&typeof o[k]==='object'?JSON.stringify(o[k]):o[k]))]
 }
 return [['Value'],...value.map(v=>[typeof v==='object'?JSON.stringify(v):v])];
}
async function tables(f){
 const id=extension(f);if(id==='xlsx')return readWorkbook(f);
 const str=await textData(f);
 const rows=id==='json'?jsonRows(JSON.parse(str)):parseDelimited(str,id==='tsv'?'\t':',');
 check(rows.length,'There are no rows to convert.');return [{name:stem(f),rows}];
}
function jsonTable(rows){
 const width=rows.reduce((n,row)=>Math.max(n,row.length),0),seen=new Set();
 const keys=Array.from({length:width},(_,i)=>{let k=String(rows[0]?.[i]||'Column '+(i+1)),n=1,x=k;while(seen.has(x))x=k+'_'+ ++n;seen.add(x);return x});
 return JSON.stringify(rows.slice(1).map(r=>Object.fromEntries(keys.map((k,i)=>[k,r[i]??'']))),null,2);
}
function cleanTable(rows){
 const seen=new Set();return rows.map(row=>row.map(s=>typeof s==='string'?s.trim():s)).filter(row=>{
  const k=JSON.stringify(row);if(!row.some(s=>s!==''&&s!=null)||seen.has(k))return false;seen.add(k);return true;
 });
}
function auditTables(aa,bb,idIndex=0,valueIndex=-1){
 const A=aa.rows.filter(r=>r.some(x=>flat(x))),B=bb.rows.filter(r=>r.some(x=>flat(x)));
 check(A.length&&B.length,'Both files need a header row.');
 const a=A[0].map(flat),b=B[0].map(flat);
 const diff=[['Change','Column','Before','After']];
 for(let i=0;i<a.length;i++)if(a[i]){
  const j=b.indexOf(a[i]);if(j<0)diff.push(['Removed',A[0][i],colName(i),'']);else if(j!==i)diff.push(['Moved',A[0][i],colName(i),colName(j)])
 }
 for(let j=0;j<b.length;j++)if(b[j]&&!a.includes(b[j]))diff.push(['Added',B[0][j],'',colName(j)]);
 const key=a[idIndex],idB=key?b.indexOf(key):-1,amount=a[valueIndex],amtB=amount?b.indexOf(amount):-1;
 const issues=[['Status','Key','Before','After','Difference']],overview=[['Comparison','First file','Second file'],['Sheet',aa.name,bb.name],['Data rows',A.length-1,B.length-1],['Columns',a.length,b.length]];
 const hasValue=valueIndex>=0&&amtB>=0;
 const total=(rows,col,val)=>{
  const map=new Map();let sum=0,empty=0,invalid=0,dup=0;
  for(const row of rows.slice(1)){
   const k=String(row[col]??'').trim();if(!k){empty++;continue}
   if(!map.has(k))map.set(k,{n:0,amount:0,invalid:false});
   const r=map.get(k);r.n++;if(r.n===2)dup++;
   if(hasValue){
    const str=String(row[val]??'').replace(/[,₹$\s]/g,'').replace(/^\((.+)\)$/,'-$1');
    if(!str||!Number.isFinite(Number(str))){invalid++;r.invalid=true;continue}
    const cents=Math.round(Number(str)*100);sum+=cents;r.amount+=cents
   }
  }
  return {map,sum,empty,invalid,dup}
 };
 if(idB>=0){
  const x=total(A,idIndex,valueIndex),y=total(B,idB,amtB);
  overview.push(['Key',A[0][idIndex],B[0][idB]],['Duplicate keys',x.dup,y.dup],['Rows missing key',x.empty,y.empty]);
  if(hasValue)overview.push(['Amount column',A[0][valueIndex],B[0][amtB]],['Total on keyed numeric rows',x.sum/100,y.sum/100],['Invalid amounts',x.invalid,y.invalid]);
  for(const id of new Set([...x.map.keys(),...y.map.keys()])){
   const u=x.map.get(id),v=y.map.get(id);let flags=[];
   if(!u)flags.push('Only in second');if(!v)flags.push('Only in first');
   if(u?.n>1||v?.n>1)flags.push('Repeated key');
   if(u?.invalid||v?.invalid)flags.push('Check number');
   else if(hasValue&&u&&v&&u.amount!==v.amount)flags.push('Amount changed');
   if(flags.length)issues.push([flags.join(' · '),id,u?(hasValue?u.amount/100:u.n):'',v?(hasValue?v.amount/100:v.n):'',hasValue&&u&&v&&!u.invalid&&!v.invalid?(v.amount-u.amount)/100:'']);
  }
 }else overview.push(['Key check skipped','No common key selected','']);
 if(valueIndex>=0&&!hasValue)overview.push(['Amount check skipped','Missing matching column','']);
 overview.push(['Header changes',diff.length-1,''],['Keys to review',issues.length-1,'']);
 return [{name:'Summary',rows:overview},{name:'Columns',rows:diff},{name:'Keys to review',rows:issues}];
}

