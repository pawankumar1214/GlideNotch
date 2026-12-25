'use strict';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],h=xml;
const dialog=$('dialog'),main=$('main'),body=document.body;
const panes={Files:'folder',Flows:'bolt',Today:'calendar',Clips:'copy',Tools:'grid',System:'settings'};
const pref={skin:'blue',hover:true,minutes:25,notes:'',tasks:[],pinned:[],links:[],timerUntil:0,paused:0,events:[],recent:[],recipes:{},favorites:[],...readPrefs()};
function readPrefs(){if(nativeMac)return {};try{return JSON.parse(localStorage.getItem('glidenotch.personal')||'{}')}catch{return {}}}
let nowTab='Files',files=[],results=[],target='',running=false,sticky=false,alerts=0,clips=[],smart=[],oldSaved=false,requested='',auditCols=[],extraData=null,currentMode='',generation=0;
let macState={battery:'',awake:false,history:false,workspace:[]};
if(nativeMac)body.classList.add('mac');
const button=(text,doit,cls='',sym='')=>`<button data-go="${h(doit)}" class="${cls}">${sym?icon(sym,16):''}${h(text)}</button>`;
const ib=(ico,task,name)=>`<button title="${h(name)}" aria-label="${h(name)}" class="ghost" data-go="${h(task)}">${icon(ico,17)}</button>`;
const sel=(key,options,cur,aria='Format')=>`<select aria-label="${h(aria)}" id="${key}">${Object.entries(options).map(([k,v])=>`<option value="${h(k)}" ${String(cur)===k?'selected':''}>${h(v)}</option>`).join('')}</select>`;
const card=(title,sub,cmd,ic='bolt',col='var(--mint)')=>`<button class="tool" data-go="${h(cmd)}"><span class="tile" style="--t:${col}">${icon(ic,18)}</span><span><b>${h(title)}</b>${sub?`<small>${h(sub)}</small>`:''}</span></button>`;
const mark=`<svg width="25" height="25" viewBox="0 0 32 32" fill="none"><path fill="#61bcb7" d="M3 24q0 3 4 4l17 3-2-10L8 16z"/><path fill="#9effdd" d="M3 25V12q0-3 3-4L26 1q3-1 3 2v12q0 2-3 3L6 25q-3 1-3 3z"/></svg>`;
const note=(s)=>`<p class="descr">${h(s)}</p>`;
const amount=n=>n>1048576?(n/1048576).toFixed(1)+' MB':n>1023?Math.ceil(n/1024)+' KB':n+' B';
const timeLabel=d=>d.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
const clockString=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(Math.floor(n%60)).padStart(2,'0');
function paper(type){
 type=type.toLowerCase();
 const [ic,col]=type==='pdf'?['file','#ed5e69']:dataSet.includes(type)?['grid','#2ba175']:imgSet.includes(type)?['camera','#ab73de']:type==='zip'?['folder','#ce8c3e']:['file','#468cf4'];
 return `<span style="--tone:${col}" class="paper">${icon(ic,17)}${h(type.toUpperCase().slice(0,5))}</span>`
}
function notice(s){clearTimeout(alerts);const a=$('#message');a.textContent=String(s);a.classList.add('show');alerts=setTimeout(()=>a.classList.remove('show'),4100)}
function bad(e){const t=e?.message||String(e);if(dialog.open&&$('#err'))$('#err').textContent=t;else notice(t)}
function show(title,content){
 dialog.innerHTML=`<div class="stack"><div class="spread"><h2 class="truncate">${h(title)}</h2>${ib('close','dismiss','Close')}</div>${content}<span class="warm small" id="err"></span></div>`;
 if(!dialog.open)dialog.showModal()
}
function savePrefs(){
 if(nativeMac){host('prefs',{json:JSON.stringify(pref)}).catch(bad);return}
 try{localStorage.setItem('glidenotch.personal',JSON.stringify(pref))}catch{if(!oldSaved)notice('This browser keeps settings for this session only.');oldSaved=true}
}
async function copy(s){
 check(s,'Nothing to copy yet.');
 if(nativeMac)await host('copy',{text:String(s)});
 else try{await navigator.clipboard.writeText(String(s))}catch{
  const el=document.createElement('textarea');el.value=s;(dialog.open?dialog:body).append(el);el.select();const ok=document.execCommand('copy');el.remove();check(ok,'Select the text and copy it manually.');
 }
 notice('Copied')
}
function drawChrome(){
 body.dataset.skin=pref.skin;
 $('#header').innerHTML=`<div class="mark">${mark}GlideNotch</div><div class="row"><button class="chip" data-go="tab:Today" id="badge">${icon('clock',14)}<span>Today</span></button>
 ${nativeMac?'<span class="small" id="battery"></span>':''}<span class="sep"></span>${ib('search','search','Search tools · ⌘K')}${ib('gear','settings','Preferences')}${ib('up','collapse','Collapse')}</div>`;
 $('#compact').innerHTML=`<button class="compactInner" data-go="open">${mark}<span id="mini">GlideNotch</span>${icon('down',16)}</button>`;
 $('nav').innerHTML=Object.entries(panes).map(([k,i])=>button(k,'tab:'+k,k===nowTab?'active':'',i)).join('');
 $('footer').innerHTML=`<span class="row"><span class="dot"></span>${nativeMac?'On this Mac':'Local processing'}</span>
 <span class="row">${button('Search  ⌘K','search','ghost','search')}${button(files.length+' files','tab:Files','ghost','folder')}</span>`;
 updateClock()
}
function render(reset=false){
 drawChrome();const old=reset?0:main.scrollTop;
 if(nowTab==='Files')main.innerHTML=filePage();
 else if(nowTab==='Flows')main.innerHTML=recipePage();
 else if(nowTab==='Today')main.innerHTML=todayPage();
 else if(nowTab==='Clips')main.innerHTML=clipPage();
 else if(nowTab==='Tools')main.innerHTML=toolPage();
 else main.innerHTML=systemPage();
 main.scrollTop=old;updateClock();
}
function switchTab(t){dialog.close();nowTab=t;render(true)}
const pdfOps=['merge','split','rotate','extract','compress'];
const prompts={
 'pdf':['PDF to Word','Drop a PDF or click to choose','docx','.pdf'],
 'data':['Compare reports','Select two Excel or CSV files','audit','.xlsx,.csv,.tsv'],
 'photos':['Batch photos','Add photos to resize or convert','jpg','image/*,.heic'],
 'organize':['PDF organizer','Choose one PDF to edit or several to merge','extract','.pdf'],
 'clean':['Clean spreadsheet','Remove duplicate rows and trim spaces','clean','.xlsx,.csv,.tsv'],
 'mask':['Cover details','Black out screenshot areas','mask','image/*'],
 'rename':['Rename files','Numbered copies in a ZIP','rename',''],
 'zip':['Make an archive','Select files to bundle together','zip',''],
 'word':['Word to PDF','Choose a DOCX document','pdf','.docx,.txt'],
 'scan':['Read a QR code','Select a QR image','readQR','image/*'],
 'ocr':['Scan text','Choose a scanned PDF or image','ocr','.pdf,image/*']
};
function filePage(){
 if(running)return `<div class="busy"><div class="spin mint">${icon('redo',32)}</div><h2>Converting locally</h2><p id="progress">Preparing files…</p></div>`;
 if(results.length)return resultPage();
 if(!files.length)return `<div class="stack"><div class="drop" role="button" tabindex="0" data-go="choose">
 <div class="sheets">${paper('xlsx')}${paper('docx')}${paper('pdf')}</div>
 <h1>Drop files to convert</h1><p>PDF, Word, Excel, photos & more · Paste a screenshot with ⌘V</p>
 ${button('Choose files','choose','primary','plus')}</div>
 <div class="spread"><span class="label">Quick actions</span>${button('All tools','tab:Tools','ghost sm','forward')}</div>
 <div class="three">
 ${card('PDF to Word','Editable or visual','start:pdf','file','#9eccff')}
 ${card('Compare reports','Headers & amounts','start:data','swap')}
 ${card('Batch images','Resize & compress','start:photos','camera','#f6c3fb')}
 ${card('PDF organizer','Merge, split, rotate','start:organize','grid','#ffb8ad')}
 ${card('Clean rows','Excel & CSV','start:clean','spark')}
 ${card('Create ZIP','Bundle any files','start:zip','folder','#ffd898')}
 </div>${button('Try a sales comparison with sample data','sample','ghost sm','bolt')}</div>`;
 const choices=optionsFor(files);if(!choices.includes(target))target=choices[0];
 const rows=files.map((f,i)=>`<div class="file">${paper(extension(f))}<div class="grow"><b class="truncate">${h(f.name)}</b><small>${amount(f.size)}</small></div>
 ${i?ib('up','move:'+i,'Move up'):''}${ib('close','remove:'+i,'Remove file')}</div>`).join('');
 const info={
  docx:'Editable text follows the reading order. Tables, columns and fonts may change. Use page images for an exact visual copy.',
  visual:'Each page becomes an image inside Word. Text will not be editable.',
  compress:'Creates a flattened PDF. Links, fillable forms and searchable text will be lost in the copy. Size savings vary.',
  extract:'List pages in the order you want. Omit the range for all pages.',
  split:'Each selected page becomes its own PDF.',rotate:'Leave the range blank to rotate every page.',
  merge:'The order above sets the order in the merged PDF.',audit:'First sheet of each file. Change is calculated as second minus first. Duplicate keys are grouped and flagged.',
  clean:'Trims spaces, removes blank rows and drops exact duplicates. Exports values only.',
  join:'The first sheets must have matching column names. The result includes the source filename.',
  csv:'Exports cell values without formulas or formatting. Formula-like text is prefixed with an apostrophe.',
  json:'Uses the first row as field names. Objects and rows are exported as values.',tsv:'Exports tab-separated values without formatting.',
  xlsx:'Creates a values-only workbook. Text IDs keep leading zeros.',
  mask:'Draw over private details and preview the flattened PNG before sharing.',rename:'Rename copies in the order shown. The filenames on disk stay unchanged.',zip:'Creates one ZIP archive with unique filenames.',unzip:'Lists files individually. Folders are flattened.',copy:'Save a separate copy of the original file.',
  fit:'Reduces quality, then dimensions if needed, until each photo meets your size limit.'
 };
 const isPdf=extension(files[0])==='pdf',pics=files.every(isImage);
 return `<div class="stack"><div class="spread"><div class="row"><h2>${files.length===1?'Your file':files.length+' files'}</h2><span class="chip">${amount(files.reduce((n,f)=>n+f.size,0))}</span></div><div class="row">${ib('bolt','tab:Flows','Run a workflow')}${button('Add','add','sm','plus')}${button('Clear','clear','ghost sm','trash')}</div></div>
 <div class="fileList">${rows}</div><div class="card stack"><div class="spread"><h2>Output</h2>${sel('target',Object.fromEntries(choices.map(k=>[k,formats[k]])),target)}</div>
 <div class="actions">${choices.filter(t=>!['copy','zip'].includes(t)).map(t=>button(formats[t],'format:'+t,'sm '+(target===t?'selected':''))).join('')}</div>
 ${target==='rename'?'<input placeholder="Prefix, e.g. Sales" id="prefix" aria-label="Prefix" maxlength="65" value="Export"><div class="small break" id="names">'+h(files.slice(0,3).map((f,i)=>batchName(f,i,'Export')).join('   ·   '))+'</div>':''}
 ${isPdf&&!['merge','zip','copy','rename'].includes(target)?'<div class="row wrap"><span>Pages</span><input id="range" class="grow" placeholder="All pages or 1, 3-5, 8" aria-label="Page range">'+(target==='rotate'?sel('angle',{90:'90°',180:'180°',270:'270°'},90,'Rotation'):'')+'</div>':''}
 ${isPdf&&['docx','txt'].includes(target)&&nativeMac?'<label><input type="checkbox" id="ocr"> Scan pages without text using Mac OCR</label>':''}
 ${['jpg','webp','compress','pdf','combine'].includes(target)&&(pics||isPdf)?'<div class="row"><label for="quality">Quality</label><input id="quality" type="range" min="25" max="100" value="85"><span id="qual">85%</span></div>':''}
 ${pics&&!['copy','zip','rename'].includes(target)?'<div class="row wrap"><span>Longest side</span>'+sel('size',{0:'Original · up to 6K',2560:'2560 px',1920:'1920 px',1280:'1280 px',800:'800 px',480:'480 px'},0,'Image size')+(target==='fit'?'<label>Limit <input id="limit" type="number" min="10" max="10000" value="500"> KB</label>':'')+'</div>':''}
 ${target==='audit'?auditControls():''}
 ${files.some(f=>extension(f)==='xlsx')&&['json','tsv','csv','clean'].includes(target)?'<label><input type="checkbox" checked id="all"> Include all worksheets</label>':''}
 ${note(info[target]||(pics?'Still images only. Large files may be resized.':'Text content only. Complex layout and illustrations may change.'))}</div>
 <div class="spread"><div class="row small">${icon('lock',14)} Originals kept</div>${button(target==='mask'?'Cover details':target==='rename'?'Create ZIP':target==='audit'?'Compare':target==='merge'?'Merge':files.length>1?'Convert all':'Convert','convert','primary','swap')}</div></div>`
}
function auditControls(){
 if(!auditCols.length)return '<div class="small">Checking columns…</div>';
 const keys=Object.fromEntries(auditCols.map((c,i)=>[i,String(c||colName(i))]));
 const id=Math.max(0,auditCols.findIndex(c=>/bill|invoice|order id|sku/i.test(c))),amt=auditCols.findIndex(c=>/amount|revenue|total|net sales/i.test(c));
 return `<div class="row wrap">Key ${sel('key',{'-1':'Headers only',...keys},id,'Match rows by')} Amount ${sel('amt',{'-1':'Skip totals',...keys},amt,'Amount column')}</div>`
}
async function useFiles(list,append=false,desired=''){
 const next=append?[...files,...list]:[...list];if(!next.length)return;
 check(next.length<=50&&next.reduce((s,f)=>s+f.size,0)<=100e6,'Choose up to 50 files and 100 MB per batch.');
 const ticket=++generation;
 files=next;results=[];auditCols=[];nowTab='Files';target=desired;main.scrollTop=0;
 if(desired==='ocr'&&extension(files[0])==='pdf')target='docx';
 if(desired==='extract'&&files.length>1)target='merge';
 dialog.close();render(true);
 if(desired==='ocr'&&$('#ocr'))$('#ocr').checked=true;
 if(files.length===2&&files.every(isTable)){
  const x=await tables(files[0]);if(ticket!==generation)return;
  auditCols=x[0].rows.find(r=>r.some(c=>flat(c)))||[];if(nowTab==='Files'&&target==='audit'&&!running)render()
 }
}
function pick(want='',append=false){
 const input=$('#pick');input.value='';input.accept=prompts[want]?.[3]||'';
 input.onchange=()=>useFiles(input.files,append,prompts[want]?.[2]||'').catch(bad);input.click()
}
function resultPage(){
 const warn=[...new Set(results.map(r=>r.warning).filter(Boolean))];
 return `<div class="stack"><div class="spread"><h2 class="mint">${icon('check',20)} ${results.length===1?'Your file is ready':results.length+' files ready'}</h2>${button('Back to options','back','sm ghost','back')}</div>
 ${results[0]?.overview?'<div class="card spread wrap"><b>'+h(results[0].overview)+'</b>'+button('View details','view:0','sm','eye')+'</div>':''}
 ${warn.map(w=>`<div class="warm">${h(w)}</div>`).join('')}
 <div>${results.map((r,i)=>`<div class="file">${paper(extension(r))}<div class="grow"><strong class="truncate">${h(r.name)}</strong><small>${amount(r.data.length)} · Original kept</small></div>
 ${r.preview||['image','pdf'].includes(r.kind)?ib('eye','view:'+i,'Preview'):''}${nativeMac?ib('share','share:'+i,'Share via AirDrop'):''}${button(nativeMac?'Save as…':'Save','save:'+i,'primary sm','download')}</div>`).join('')}</div>
 ${results[0]?.audit?comparisonSummary(results[0]).html:''}
 <div class="spread wrap">${button('New conversion','clear','sm','plus')}${results.length>1?button('Save all as ZIP','savezip','sm primary','folder'):''}${button('Use as input','reuse','sm','redo')}</div>
 <p>You can switch tabs without losing these files. Clear the list when you finish.</p></div>`
}
async function viewResult(i,page=1){
 const o=results[i];let html='';
 if(o.kind==='pdf'){
  const a=await pdfPreview(o,page);
  html=`<img class="preview" src="${a.url}" alt="Page preview"><div class="spread">${page>1?button('Previous','view:'+i+':'+(page-1),'sm'):'<span></span>'}${page} / ${a.count}${page<a.count?button('Next','view:'+i+':'+(page+1),'sm'):'<span></span>'}</div>`
 }else if(o.kind==='image')html=`<img class="preview" alt="Converted image" src="data:image/${extension(o)==='jpg'?'jpeg':extension(o)};base64,${b64(o.data)}">`;
 else html=`<pre>${h(o.preview)}</pre><small>Text preview · Up to 28,000 characters</small>`;
 show(o.name,html+button('Save','save:'+i,'primary','download'))
}
async function convert(){
 if(running)return;
 const n=(id,f)=>$(id)?Number($(id).value):f;
 const opt={prefix:$('#prefix')?.value.trim()||'Export',range:$('#range')?.value||'',angle:n('#angle',90),width:n('#size',0),limit:n('#limit',500),quality:n('#quality',85)/100,key:n('#key',-1),amount:n('#amt',-1),all:$('#all')?.checked??true,ocr:!!$('#ocr')?.checked};
 check(opt.limit>=10&&opt.limit<=10000,'Enter a limit from 10 to 10,000 KB.');
 running=true;render(true);
 try{if(target==='mask'){maskPhoto(fitCanvas(await openPicture(files[0]),opt.width));return}results=await runConversion(files,target,opt,msg=>{if($('#progress'))$('#progress').textContent=msg});check(results.length,'No matching files in this archive.');remember('tab:Files')}
 catch(e){notice(e.message||'The file could not be converted.')}
 finally{running=false;render(true)}
}
function sample(){
 const a='Bill ID,Amount,MRP\n001,500,500\n002,300,300\n003,250,250';
 const b='Bill ID,Amount,Outlet ID\n001,510,RA\n002,300,RA\n004,250,VH';
 return useFiles([new File([a],'November.csv'),new File([b],'December.csv')],false,'audit');
}
function remember(cmd){pref.recent=[cmd,...pref.recent.filter(k=>k!==cmd)].slice(0,6);savePrefs()}

