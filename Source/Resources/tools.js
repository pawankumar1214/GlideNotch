'use strict';
const utilities={
 qr:['QR generator','Text & links','qr'],summary:['Key sentences','Extract a short brief','spark'],compare:['Compare text','Added & removed lines','swap'],
 calc:['Calculator','Math & percentages','plus'],convert:['Unit converter','Length, size & more','swap'],clock:['World clocks','India & time zones','clock'],
 json:['JSON editor','Check, format, minify','code'],developer:['Text encoding','URL, Base64, UUID','code'],epoch:['Time converter','Date & Unix time','clock'],
 clean:['Writing tools','Case, counts, dedupe','type'],colour:['Color picker','HEX, RGB & contrast','spark'],mail:['Work update','Draft a daily report','note'],
 stopwatch:['Stopwatch','Laps & intervals','timer'],agenda:['Event card','ICS & meeting links','calendar'],markdown:['Markdown table','Paste tabular data','grid']
};
const swatches=['#9cd8ff','#f3c7ff','#87f2c9','#ffccad','#b4bfff','#ffe298'];
let toolKey='',lastText='',liveURL='',qrBytes=null,watchBase=0,watchSince=0,laps=[],workRows=[],fileMode='',lastCopied='',recentNotify=0,process=0;
const inputArea=(placeholder='Paste or type here…',value='')=>`<textarea spellcheck="false" aria-label="${h(placeholder)}" id="tin" placeholder="${h(placeholder)}">${h(value)}</textarea>`;
const choices=arr=>`<div class="actions">${arr.map(([op,l])=>button(l,'op:'+op,'sm')).join('')}</div>`;
const output=()=>`<pre id="tout" hidden></pre><div id="outbar" class="row wrap" style="display:none">${button('Copy','copyOut','sm','copy')}${button('Save text','saveOut','sm','download')}${button('Pin','pinOut','ghost sm','pin')}</div>`;
function toolPage(){
 return `<div class="stack"><div class="spread"><h2>Toolbox</h2>${button('Find anything','search','sm','search')}</div>
 <div class="three">${Object.entries(utilities).map(([k,[label,sub,ico]],i)=>card(label,sub,'tool:'+k,ico,swatches[i%6])).join('')}</div>
 <div class="label">File actions</div><div class="three">${Object.entries(prompts).filter(([k])=>k!=='ocr'||nativeMac).map(([k,[title,sub]],i)=>card(title,sub,'start:'+k,'file',swatches[i%6])).join('')}</div></div>`
}
function outputText(s){lastText=String(s);$('#tout').textContent=lastText;$('#tout').hidden=false;$('#outbar').style.display='flex'}
function meetingLink(s){try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}}
function escapeICal(s){return s.replaceAll('\\','\\\\').replaceAll(',','\\,').replaceAll(';','\\;').replace(/\r?\n/g,'\\n')}
function ics(e){
 const stamp=d=>new Date(d).toISOString().replace(/[-:]/g,'').replace('.000','').replace(/\.\d{3}/,'');
 return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//GlideNotch//Today//EN','BEGIN:VEVENT','UID:'+e.id+'@glidenotch.local','DTSTAMP:'+stamp(Date.now()),'DTSTART:'+stamp(e.at),'DTEND:'+stamp(e.at+e.duration*60000),'SUMMARY:'+escapeICal(e.title),...(e.link?['URL:'+e.link]:[]),'END:VEVENT','END:VCALENDAR',''].join('\r\n')
}
function freshID(){return crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('')}
function tool(k){
 toolKey=k;lastText='';const [title]=utilities[k];let s='';remember('tool:'+k);
 switch(k){
 case 'qr':s=inputArea('Text or link')+choices([['qr','Create QR']])+'<div id="qrView"></div>';break;
 case 'summary':s=inputArea('Paste a long email, SOP or article…')+note('Picks original sentences by word frequency. Works offline and does not send the text to an AI service.')+choices([['brief','Key sentences'],['links','Links & emails'],['actions','Possible action items']]);break;
 case 'compare':s=inputArea('Original text')+'<textarea id="second" placeholder="Revised text"></textarea>'+choices([['diff','Show changed lines']]);break;
 case 'calc':s='<input id="tin" placeholder="(1250 + 350) × 18%" inputmode="text">'+choices([['calc','Calculate']])+note('Use +, −, ×, ÷, brackets and % as a fraction of 100. Press Enter to calculate.');break;
 case 'json':s=inputArea('Paste JSON…')+choices([['json','Format & validate'],['min','Minify'],['keys','List keys']]);break;
 case 'developer':s=inputArea()+choices([['base','Base64 encode'],['unbase','Decode'],['url','URL encode'],['unurl','URL decode'],['uuid','New UUID']]);break;
 case 'epoch':s=`<input id="tin" placeholder="Date or timestamp" value="${Math.floor(Date.now()/1000)}">${choices([['epoch','Convert date'],['now','Use now']])}`;break;
 case 'clean':s=inputArea()+choices([['stats','Count'],['upper','UPPER'],['lower','lower'],['title','Title Case'],['trim','Clean spaces'],['unique','Unique lines'],['sort','Sort lines']]);break;
 case 'colour':s='<div class="row"><input type="color" id="tcolor" value="#8dffdb"><input id="tin" value="#8dffdb"></div>'+choices([['colour','Inspect color']]);break;
 case 'convert':s=`<div class="row"><input type="number" id="tin" value="1">${sel('unitGroup',Object.fromEntries(Object.keys(units).map(x=>[x,x])),'Length','Category')}</div><div id="units"></div>${choices([['convert','Convert']])}`;break;
 case 'clock':s=`<div id="clocks" class="stack"></div>`;break;
 case 'stopwatch':s=`<div class="timer" id="watch">00:00.0</div>${choices([['watch','Start / stop'],['lap','Lap'],['reset','Reset']])}<div id="laps"></div>`;break;
 case 'agenda':{
  const t=new Date(Date.now()+3600000);t.setMinutes(0,0,0);
  s=`<input id="eventName" placeholder="Meeting name" maxlength="100"><div class="row"><input id="eventTime" type="datetime-local" value="${new Date(+t-t.getTimezoneOffset()*60000).toISOString().slice(0,16)}"><input id="duration" type="number" min="1" value="30"> min</div><input id="eventLink" placeholder="Optional HTTPS meeting link">${choices([['event','Add to Today']])}${note('Create a local meeting card. Download its ICS file to add it to your calendar.')}`;break
 }
 case 'mail':s=inputArea('Completed tasks, one per line')+'<textarea id="second" placeholder="Pending items or blockers"></textarea>'+choices([['update','Draft update'],['follow','Draft follow-up']]);break;
 case 'markdown':s=inputArea('Paste rows from Excel or CSV…')+choices([['md','Make Markdown table'],['tsv','Make TSV'],['csv','Make CSV'],['rows','Make JSON']]);break;
 }
 show(title,s+output());
 if(k==='convert')unitFields();if(k==='clock'||k==='stopwatch')tickTools();
 if(k==='colour')$('#tcolor').oninput=e=>$('#tin').value=e.target.value;
 $('#tin')?.focus()
}
const units={Length:{m:1,km:1000,cm:.01,mm:.001,ft:.3048,in:.0254,mi:1609.344},Weight:{kg:1,g:.001,lb:.45359237,oz:.028349523125},Data:{B:1,KB:1000,MB:1e6,GB:1e9,KiB:1024,MiB:1048576,GiB:1073741824},Time:{sec:1,min:60,h:3600,days:86400},Temperature:{C:1,F:2,K:3},Area:{'m²':1,'ft²':.09290304,acre:4046.8564224,hectare:10000}};
function unitFields(){const keys=Object.keys(units[$('#unitGroup').value]),labels=Object.fromEntries(keys.map(k=>[k,k]));$('#units').innerHTML=sel('from',labels,keys[0],'From')+' → '+sel('to',labels,keys[1],'To')}
function calculate(s){
 s=s.replaceAll('×','*').replaceAll('÷','/').replaceAll('−','-').replace(/[\s,]/g,'');
 check(s.length>0&&s.length<400&&/^[\d.()+*/%\-]+$/.test(s),'Enter a short arithmetic expression.');
 let i=0;
 function atom(){
  let x;
  if('+-'.includes(s[i])&&s[i]){const sign=s[i++];return (sign==='-'?-1:1)*atom()}
  if(s[i]==='('){i++;x=sum();check(s[i++]===')','Missing closing bracket.')}
  else{const m=s.slice(i).match(/^(?:\d+(?:\.\d*)?|\.\d+)/);check(m,'Expected a number.');i+=m[0].length;x=Number(m[0])}
  if(s[i]==='%'){i++;x/=100}return x
 }
 function term(){let x=atom();while(s[i]==='*'||s[i]==='/'){const op=s[i++],n=atom();x=op==='*'?x*n:x/n}return x}
 function sum(){let x=term();while(s[i]==='+'||s[i]==='-'){const op=s[i++],n=term();x=op==='+'?x+n:x-n}return x}
 const x=sum();check(i===s.length&&Number.isFinite(x),'Check your expression.');return +x.toPrecision(14)
}
function digest(s){
 const parts=s.match(/[^.!?\r\n]+[.!?]?/g)||[],freq=new Map(),words=t=>t.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu)||[];
 for(const w of words(s))if(!/^(this|that|with|from|have|your|will|they|were|about|their|there|what|which|would|must|into|also)$/.test(w))freq.set(w,(freq.get(w)||0)+1);
 return parts.map((line,i)=>{const w=words(line);return {i,line,rank:w.reduce((n,k)=>n+(freq.get(k)||0),0)/Math.sqrt(w.length||1)}}).sort((a,b)=>b.rank-a.rank).slice(0,4).sort((a,b)=>a.i-b.i).map(o=>'• '+o.line.trim()).join('\n')
}
function watchTime(){return watchBase+(watchSince?Date.now()-watchSince:0)}
function watchStr(t){return clockString(t/1000)+'.'+Math.floor(t/100)%10}
function tickTools(){
 if(!dialog.open)return;
 if($('#watch'))$('#watch').textContent=watchStr(watchTime());
 if($('#clocks'))$('#clocks').innerHTML=['Asia/Kolkata','Asia/Dubai','Asia/Singapore','Europe/London','America/New_York','America/Los_Angeles'].map((timeZone,i)=>`<div class="spread item"><b>${i?timeZone.split('/')[1].replaceAll('_',' '):'India'}</b>${new Date().toLocaleString('en-IN',{timeZone,weekday:'short',hour:'2-digit',minute:'2-digit'})}</div>`).join('');
}
async function runTool(k){
 const s=$('#tin')?.value||'',b=$('#second')?.value||'',lines=s.split(/\r?\n/);
 let result;
 if($('#err'))$('#err').textContent='';
 switch(k){
 case 'qr':{
  check(s.trim().length,'Enter text for your code.');const q=qrcode(0,'M');q.addData(s);q.make();const count=q.getModuleCount();
  const size=Math.max(3,Math.floor(700/(count+8))),c=canvas((count+8)*size,(count+8)*size),ctx=c.getContext('2d');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='#080b1b';
  for(let i=0;i<count;i++)for(let j=0;j<count;j++)if(q.isDark(i,j))ctx.fillRect((j+4)*size,(i+4)*size,size,size);
  qrBytes=await toImageBytes(c);$('#qrView').innerHTML=`<img class="preview" style="max-width:195px" alt="QR code" src="${c.toDataURL()}"><br>${button('Save QR','saveQR','primary','download')}`;return}
 case 'calc':result=calculate(s);break;
 case 'base':result=b64(enc(s));break;
 case 'unbase':result=decode(Uint8Array.from(atob(s.trim()),x=>x.charCodeAt(0)));break;
 case 'url':result=encodeURIComponent(s);break;case 'unurl':result=decodeURIComponent(s);break;case 'uuid':result=freshID();break;
 case 'json':case 'min':case 'keys':{const j=JSON.parse(s);result=k==='keys'?Object.keys(j).join('\n'):JSON.stringify(j,null,k==='min'?0:2);break}
 case 'stats':result=`${s.trim()?s.trim().split(/\s+/).length:0} words   ·   ${Array.from(s).length} characters   ·   ${lines.length} lines`;break;
 case 'trim':result=lines.map(l=>l.trim().replace(/\s+/g,' ')).filter(Boolean).join('\n');break;
 case 'lower':result=s.toLowerCase();break;case 'upper':result=s.toUpperCase();break;
 case 'title':result=s.toLowerCase().replace(/\b\p{L}/gu,m=>m.toUpperCase());break;
 case 'sort':result=lines.sort((a,b)=>a.localeCompare(b)).join('\n');break;case 'unique':result=[...new Set(lines)].join('\n');break;
 case 'brief':result=digest(s);break;case 'links':result=[...new Set(s.match(/https?:\/\/[^\s<>"']+|[\w.+-]+@[\w.-]+\.\w+/gi)||[])].join('\n')||'No links or email addresses found.';break;
 case 'actions':result=lines.filter(l=>/please|must|by |deadline|follow.up|needed|action|pending|todo|require/i.test(l)).join('\n')||'No common action phrases found.';break;
 case 'diff':{
  const other=b.split(/\r?\n/),delta=(x,y,sign)=>{const m=new Map();for(const l of y)m.set(l,(m.get(l)||0)+1);return x.filter(l=>{if(!m.get(l))return true;m.set(l,m.get(l)-1);return false}).map(l=>sign+' '+l)};
  result=[...delta(lines,other,'−'),...delta(other,lines,'+')].join('\n')||'Same lines, regardless of order.';break}
 case 'epoch':case 'now':{const d=k==='now'?new Date():new Date(/^\d+$/.test(s)?Number(s)*(s.length<=10?1000:1):s);result=[d.toISOString(),d.toLocaleString(),'Unix '+Math.floor(d.getTime()/1000)].join('\n');break}
 case 'convert':{const group=$('#unitGroup').value,from=$('#from').value,to=$('#to').value,unit=units[group];let v=Number(s);
 check(s&&Number.isFinite(v),'Enter a number.');
 if(group==='Temperature'){const c=from==='F'?(v-32)/1.8:from==='K'?v-273.15:v;v=to==='F'?c*1.8+32:to==='K'?c+273.15:c}else v*=unit[from]/unit[to];
 result=s+' '+from+' = '+(+v.toPrecision(11))+' '+to;break}
 case 'colour':{
  check(/^#[a-f0-9]{6}$/i.test(s),'Enter a six-digit HEX color.');
  const rgb=s.slice(1).match(/../g).map(k=>parseInt(k,16)),[r,g,b]=rgb.map(x=>x/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4);
  $('#tcolor').value=s;const lum=.2126*r+.7152*g+.0722*b;result=s.toUpperCase()+'   rgb('+rgb.join(', ')+')\nContrast on white '+(1.05/(lum+.05)).toFixed(2)+' to 1\nContrast on black '+((lum+.05)/.05).toFixed(2)+' to 1';break}
 case 'md':case 'tsv':case 'csv':case 'rows':{const rows=parseDelimited(s,s.includes('\t')?'\t':',');check(rows.length,'Paste a table first.');
 if(k==='md'){const md=rows.map(r=>'| '+r.map(x=>x.replaceAll('|','\\|')).join(' | ')+' |');md.splice(1,0,'| '+rows[0].map(()=>'---').join(' | ')+' |');result=md.join('\n')}
 else result=k==='rows'?jsonTable(rows):delimited(rows,k==='tsv'?'\t':',');break}
 case 'watch':if(watchSince){watchBase=watchTime();watchSince=0}else watchSince=Date.now();tickTools();return;
 case 'reset':watchBase=watchSince=0;laps=[];$('#laps').textContent='';tickTools();return;
 case 'lap':laps.push(watchStr(watchTime()));$('#laps').textContent=laps.join('   ·   ');return;
 case 'event':{
  const title=$('#eventName').value.trim(),at=+new Date($('#eventTime').value),duration=+$('#duration').value,link=$('#eventLink').value.trim();
  check(title&&at&&duration>0&&duration<=1440,'Choose a name, date and duration.');check(!link||meetingLink(link),'Choose a valid HTTPS link.');
  pref.events.push({id:freshID(),title,at,duration,link:meetingLink(link)});pref.events.sort((x,y)=>x.at-y.at);savePrefs();switchTab('Today');return}
 case 'update':case 'follow':{
  const bullets=t=>t.split(/\r?\n/).map(v=>v.trim()).filter(Boolean).map(x=>'• '+x).join('\n');
  result=k==='update'?`Hi Team,\n\nHere’s my work update for ${new Date().toLocaleDateString('en-IN',{day:'numeric',month:'long'})}.\n\nCompleted\n${bullets(s)||'No completed items listed.'}${b.trim()?'\n\nPending items\n'+bullets(b):''}\n\nThank you.`:`Dear Team,\n\nI’m following up on the items below. Could you please confirm the current status and expected completion date for each?\n\n${bullets(b||s)}\n\nThank you for your support.`;break}
 }
 outputText(result??'')
}

