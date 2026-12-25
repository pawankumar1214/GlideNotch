'use strict';
// A workflow is a fixed set of local transformations with user-selected inputs.
const recipes={
 find:['Search inside files','PDF, Word, text & sheets','search','Find matching lines across documents and worksheets. Get a workbook with the filename, page or sheet, and context.'],
 packet:['Make one PDF','Mix documents & photos','file','Combine PDF files, images, DOCX and text in the order you choose. Word files contribute their text. Each image gets its own page.'],
 handoff:['Photo delivery','Shrink → rename → ZIP','camera','Resize photos, convert to JPEG under the chosen limit, add numbered filenames and bundle them in a ZIP.'],
 sheet:['Contact sheet','Photo grid with captions','grid','Arrange up to twelve photos per printable page. Captions use the filenames. Review as a single PDF.'],
 intake:['Clean data pack','Excel → CSV + JSON','code','Clean all sheets, remove duplicate rows, then export an Excel workbook plus CSV and JSON for each table. Values only. Each file needs headers in the first nonblank row.'],
 read:['Reading brief','Key lines & action items','spark','Pick original sentences from documents using word frequency. Collect possible action items and export a Word brief plus a text copy. Review the excerpt before relying on it.'],
 duplicates:['Find duplicates','Exact file contents','copy','Check for byte-identical files even if names differ. Get a review list in Excel. No files are deleted.'],
 present:['Focus session','Timer & workspace','timer','Start a timed work session and keep the task visible in Today. Optionally launch an app group on the Mac.'],
};
const recipeTone=['#9be8ff','#a0ffdc','#ffc0ee','#ffdb96','#b6beff','#88f2ce','#ffd2ba','#aff3ff'];
const recipeDefaults={handoff:{prefix:'Photos',limit:500,width:1920},sheet:{columns:3},present:{time:25,group:'none'}};
const presetFor=k=>({...recipeDefaults[k],...pref.recipes?.[k]});
function recipePage(){
 const keys=Object.keys(recipes),sorted=[...keys].sort((a,b)=>Number(pref.favorites.includes(b))-Number(pref.favorites.includes(a)));
 return `<div class="stack"><div class="spread"><h2>Workflows</h2>${button(files.length?files.length+' files ready':'Add files',files.length?'tab:Files':'choose','sm','folder')}</div>
 <div class="two recipes">${sorted.map(k=>{
  const [name,sub,ic]=recipes[k],i=keys.indexOf(k),pinned=pref.favorites.includes(k);
  return `<div class="recipe" style="--glow:${recipeTone[i]}">${card(name,sub,'recipe:'+k,ic,recipeTone[i])}${ib('pin','favorite:'+k,pinned?'Unpin':'Pin workflow')}</div>`
 }).join('')}</div>${note('Pin favorites to move them up. Drop files in Files, then choose a workflow or search with ⌘K.')}</div>`
}
const matchesRecipe=(k,f)=>({
 find:['pdf',...textSet,...dataSet].includes(extension(f)),
 packet:isImage(f)||['pdf',...textSet].includes(extension(f)),
 handoff:isImage(f),sheet:isImage(f),intake:isTable(f),read:['pdf',...textSet].includes(extension(f)),duplicates:true
})[k];
function recipeOptions(k){
 const s=presetFor(k);
 if(k==='find')return '<input id="needle" maxlength="120" placeholder="Bill ID, a word, a project name…" autocomplete="off"><label><input type="checkbox" id="exact"> Match upper and lower case exactly</label>';
 if(k==='handoff')return `<div class="row wrap"><label class="grow">Prefix <input maxlength="52" size="12" id="photoName" value="${h(s.prefix)}"></label>${sel('maxpx',{800:'800 px',1280:'1280 px',1920:'1920 px',2560:'2560 px',0:'Full size up to 6K'},s.width,'Longest side')}<label><input type="number" min="10" max="10000" value="${h(s.limit)}" id="kb"> KB</label></div>`;
 if(k==='sheet')return sel('columns',{2:'2 columns · 6 photos per page',3:'3 columns · 12 photos per page'},s.columns,'Photo grid');
 if(k==='present')return `<input id="intent" placeholder="What are you focusing on?" maxlength="200"><div class="row wrap"><input type="number" min="1" max="180" id="session" value="${h(s.time)}"> min ${nativeMac?sel('workspace',{none:'No app group',office:'Office',code:'Developer',work:'Essentials'},s.group,'Workspace'):''}</div>`;
 if(nativeMac&&(k==='find'||k==='read'))return '';
 return ''
}
function showRecipe(k){
 const [name,,,desc]=recipes[k],focus=k==='present',valid=files.length&&files.every(f=>matchesRecipe(k,f));
 const panel=focus?'':`<div><span class="label">${files.length?'Current selection':'No files selected'}</span>${files.length?'<div class="small truncate">'+h(files.map(f=>f.name).join('  ·  '))+'</div>':''}
 ${files.length&&!valid?'<small class="warm">Choose compatible files for this workflow.</small>':''}</div>`;
 const opt=!!recipeDefaults[k];
 show(name,`${note(desc)}${recipeOptions(k)}${nativeMac&&['find','read'].includes(k)?'<label><input type="checkbox" id="scanPages"> Recognize scanned PDF pages with Mac OCR</label>':''}${panel}
 ${opt?'<label><input type="checkbox" id="saveOptions" checked> Remember these settings on this device</label>':''}
 <div class="row wrap">${focus?button('Start focus','flowRun:'+k,'primary','play'):((valid?button('Use current files','flowRun:'+k,'primary','play'):'')+button('Choose files…','flowChoose:'+k,valid?'':'primary','folder'))}</div>`);
 $('#needle')?.focus();$('#intent')?.focus()
}
function getOptions(k){
 if(k==='find'){
  const query=$('#needle').value.trim();check(query,'Enter text to look for.');return {query,exact:$('#exact').checked,ocr:!!$('#scanPages')?.checked}
 }
 if(k==='read')return {ocr:!!$('#scanPages')?.checked};
 if(k==='handoff'){
  const limit=Number($('#kb').value);check(limit>=10&&limit<=10000,'Enter a size limit from 10 to 10,000 KB.');
  return {limit,prefix:$('#photoName').value.trim()||'Photos',width:Number($('#maxpx').value)}
 }
 if(k==='sheet')return {columns:Number($('#columns').value)};
 if(k==='present'){
  const time=Number($('#session').value);check(time>=1&&time<=180&&Number.isInteger(time),'Use a whole number of minutes from 1 to 180.');
  return {time,group:$('#workspace')?.value||'none'}
 }
 return {}
}
async function dispatchRecipe(k,choose){
 if(running)return;
 const opt=getOptions(k),save=!!$('#saveOptions')?.checked;
 if(k==='present'){
  const intent=$('#intent').value.trim();
  if(intent)pref.tasks.unshift({text:intent,done:false});
  if(save)pref.recipes[k]=opt;
  pref.minutes=opt.time;pref.timerUntil=Date.now()+opt.time*60000;pref.paused=0;savePrefs();switchTab('Today');
  if(nativeMac&&opt.group!=='none')await act('launch:'+opt.group);
  return
 }
 async function execute(batch){
  if(!batch.length||running)return;
  check(batch.length<=50&&batch.reduce((n,f)=>n+f.size,0)<=100e6,'Use up to 50 files and 100 MB in total.');
  for(const f of batch)check(matchesRecipe(k,f),f.name+' is not supported in this workflow.');
  if(k==='duplicates')check(batch.length>=2,'Choose two or more files to compare.');
  if(save){pref.recipes[k]=opt;savePrefs()}
  const previous=[files,results,target,auditCols];generation++;files=batch;target='';results=[];auditCols=[];running=true;
  switchTab('Files');
  try{
   results=await workflow(k,files,opt,s=>{if($('#progress'))$('#progress').textContent=s});
   check(results?.length,'No results to save.');remember('recipe:'+k)
  }catch(e){[files,results,target,auditCols]=previous;bad(e)}
  finally{running=false;render(true)}
 }
 if(!choose)return execute([...files]);
 const el=$('#pick');el.value='';el.accept={find:'.pdf,.docx,.md,.txt,.log,.csv,.tsv,.xlsx,.json',packet:'.pdf,.docx,.md,.txt,.log,image/*,.heic',intake:'.csv,.tsv,.xlsx,.json',read:'.pdf,.docx,.md,.txt,.log',sheet:'image/*,.heic',handoff:'image/*,.heic'}[k]||'';
 el.onchange=()=>execute([...el.files]).catch(bad);el.click()
}
async function* fileSections(f,ocr){
 if(isTable(f)){
  const sheets=await tables(f);
  for(const sh of sheets)yield [sh.name,sh.rows.map(r=>r.join('  |  ')),sheets.missing?'Some formula results are missing.':''];return
 }
 if(extension(f)==='pdf'){
  const loader=pdfjsLib.getDocument({data:await bytes(f),isEvalSupported:false,enableXfa:false,useSystemFonts:true});
  try{
   const doc=await loader.promise;check(doc.numPages<=(ocr?120:400),'Split the PDF into smaller parts first.');
   for(let i=1;i<=doc.numPages;i++){
    const pg=await doc.getPage(i);let lines=pdfLines((await pg.getTextContent()).items).map(x=>x.text);
    if(!lines.length&&ocr){
     const sz=pg.getViewport({scale:1}),viewport=pg.getViewport({scale:Math.min(2.25,2400/Math.max(sz.width,sz.height))}),c=canvas(viewport.width,viewport.height);
     await pg.render({canvasContext:c.getContext('2d'),viewport,background:'white'}).promise;
     lines=(await nativeScan(c)).split(/\n/).filter(Boolean);c.width=c.height=1
    }
    yield ['Page '+i,lines,lines.length?'':'No readable text on this page.'];pg.cleanup()
   }
  }finally{await loader.destroy()}
  return
 }
 const pages=await readTextFile(f);
 for(const [i,page] of pages.entries())yield ['Section '+(i+1),page.lines.map(l=>typeof l==='string'?l:l.text),'']
}
async function workflow(k,batch,opt,on=()=>{}){
 const status=(f,i)=>on('File '+(i+1)+' / '+batch.length+' · '+f.name);
 const title=recipes[k][0];let outputs=[],usage=0;
 const collect=r=>{usage+=r.data.length;check(usage<120e6,'Results exceed 120 MB. Process fewer files.');outputs.push(r)};
 if(k==='packet'){
  const combined=await PDFDocument.create();let pages=0;
  for(const [i,f] of batch.entries()){
   status(f,i);await delay();
   if(isImage(f)){
    const c=fitCanvas(await openPicture(f),2400,true);await addPhoto(combined,c,0,0,.91);c.width=c.height=1;pages++;
   }else{
    const data=extension(f)==='pdf'?await bytes(f):await asTextPDF(await readTextFile(f));
    const pdf=await PDFDocument.load(data);pages+=pdf.getPageCount();check(pages<=500,'Choose fewer than 500 pages.');
    for(const p of await combined.copyPages(pdf,pdf.getPageIndices()))combined.addPage(p)
   }
  }
  check(pages,'No pages were found.');return [fileOut('Combined-documents.pdf',await combined.save(),'','pdf')]
 }
 if(k==='sheet'){
  const cols=opt.columns,rows=cols===3?4:3,per=cols*rows,pdf=await PDFDocument.create();
  for(let i=0;i<batch.length;i+=per){
   const c=canvas(1440,2036),cx=c.getContext('2d');cx.fillStyle='#fff';cx.fillRect(0,0,c.width,c.height);
   cx.fillStyle='#142c4f';cx.font='bold 46px sans-serif';cx.fillText('Photo index',58,85);
   cx.font='25px sans-serif';cx.textAlign='right';cx.fillText('Page '+(1+i/per)+' / '+Math.ceil(batch.length/per),1380,84);
   const w=1340/cols,ht=1850/rows;
   for(let j=0;j<per&&i+j<batch.length;j++){
    const f=batch[i+j];status(f,i+j);const im=await openPicture(f);
    const sc=Math.min((w-32)/im.width,(ht-87)/im.height),x=50+(j%cols)*w,y=132+Math.floor(j/cols)*ht;
    cx.fillStyle='#f1f5f8';cx.fillRect(x+12,y,w-24,ht-79);
    cx.drawImage(im,x+(w-im.width*sc)/2,y+(ht-79-im.height*sc)/2,im.width*sc,im.height*sc);
    cx.fillStyle='#19293c';cx.font='24px sans-serif';cx.textAlign='center';cx.fillText(f.name,x+w/2,y+ht-40,w-32)
   }
   await addPhoto(pdf,c,595,842,.92);c.width=c.height=1
  }
  return [fileOut('Photo-index.pdf',await pdf.save(),'','pdf')]
 }
 if(k==='find'||k==='read'){
  const hits=[['File','Location','Line or row','Matching text']],brief=[],warnings=[];
  const needle=opt.exact?opt.query:opt.query?.toLowerCase();let scanned=0,truncated=false;
  for(const [i,f] of batch.entries()){
   status(f,i);let doc='';
   for await(const [part,lines,warn] of fileSections(f,opt.ocr)){
    if(warn&&warnings.length<40)warnings.push(f.name+' · '+part+' · '+warn);
    if(k==='read'){if(doc.length<180000)doc+=lines.join('\n')+'\n';continue}
    scanned++;
    for(const [row,txt] of lines.entries()){
     const index=(opt.exact?txt:txt.toLowerCase()).indexOf(needle);
     if(index!==-1){
      if(hits.length>5000){truncated=true;break}
      hits.push([f.name,part,row+1,(index>100?'…':'')+txt.slice(Math.max(0,index-100),index+needle.length+180)])
     }
    }
    if(truncated)break
   }
   if(truncated)break;
   if(k==='read'){
    if(doc.length>180000)warnings.push(f.name+' · Only the first 180,000 characters were analyzed.');
    const clean=doc.slice(0,180000).replace(/[ \t]+/g,' ').trim();
    const todo=clean.split(/\n/).filter(l=>/\b(must|please|deadline|action|pending|todo|follow up|need to|required)\b/i.test(l)).slice(0,12);
    const short=digest(clean).slice(0,3000)||'No readable text.';
    brief.push({lines:[{text:f.name,bold:true,size:18},'Key sentences',...short.split('\n'),'',{text:'Possible actions',bold:true},...(todo.length?todo.map(x=>'• '+x.slice(0,550)):['No action phrases found.'])]})
   }
  }
  if(k==='find'){
   const result=excelOut('Search-results.xlsx',[{name:'Matches',rows:hits},{name:'Coverage',rows:[['Search term',opt.query],['Sections checked',scanned],['Matching lines',hits.length-1],...warnings.map(x=>['Review',x])]}]);
   result.preview=(hits.length-1)+' matching lines in '+batch.length+' selected files\n\n'+result.preview;
   result.overview=(hits.length-1)+' matching lines · '+scanned+' sections checked';
   if(truncated||warnings.length)result.warning=[truncated?'Showing the first 5,000 matches.':'',warnings.length?'Some content was unreadable. See Coverage.':''].filter(Boolean).join(' ');
   return [result]
  }
  const txt=concatenate(brief);return [{...fileOut('Reading-brief.docx',wordFile(brief),txt),warning:warnings.length?warnings.slice(0,3).join(' · '):''},fileOut('Reading-brief.txt',txt,txt)]
 }
 if(k==='duplicates'){
  const groups=[],rows=[['Group','File','Size in bytes','Status']];let group=0,savings=0,count=0;
  for(const [i,f] of batch.entries()){
   status(f,i);await delay();const data=await bytes(f);
   let same;
   for(const g of groups)if(g.data.length===data.length){
    let n=0;while(n<data.length&&g.data[n]===data[n])n++;
    if(n===data.length){same=g;break}
   }
   if(same){
    if(!same.no){same.no=++group;rows.push([group,same.name,f.size,'First selected'])}
    rows.push([same.no,f.name,f.size,'Identical copy']);savings+=f.size;count++
   }else groups.push({name:f.name,data})
  }
  const r=excelOut('Duplicate-review.xlsx',[{name:'Identical files',rows},{name:'Summary',rows:[['Files checked',batch.length],['Copies',count],['Duplicate bytes',savings]]}]);
  r.overview=count+' identical copies · '+amount(savings)+' in repeated data';return [r]
 }
 let missing=false;
 for(const [i,f] of batch.entries()){
  status(f,i);await delay();
  if(k==='handoff'){
   const [jpg]=await runConversion([f],'fit',{width:opt.width,limit:opt.limit});jpg.name=batchName(jpg,i,opt.prefix);collect(jpg)
  }else if(k==='intake'){
   const sheets=await tables(f);missing=missing||!!sheets.missing;
   const cleaned=sheets.map(s=>({name:s.name,rows:cleanTable(s.rows)}));
   collect(excelOut(stem(f)+'-clean.xlsx',cleaned));
   for(const s of cleaned){
    if(!s.rows.length)continue;
    const n=stem(f)+'-'+s.name;
    collect(fileOut(n+'.csv','\ufeff'+delimited(s.rows,',')));collect(fileOut(n+'.json',jsonTable(s.rows)))
   }
  }
 }
 check(outputs.length,'Choose files for this workflow.');
 const z=fileOut(k==='handoff'?'Photos.zip':'Clean-data.zip',pack(outputs),outputs.map(o=>o.name+' · '+amount(o.data.length)).join('\n'));
 z.overview=title+' · '+outputs.length+' files in ZIP';if(missing)z.warning='Some formulas have no cached values. Recalculate in Excel and repeat.';return [z]
}

