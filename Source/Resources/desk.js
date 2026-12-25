'use strict';
const leftTime=()=>pref.timerUntil?Math.max(0,Math.ceil((pref.timerUntil-Date.now())/1000)):(pref.paused||pref.minutes*60);
let lastMeeting='',draftClip='',draftTask='';
function updateClock(){
 const d=new Date();$('#topTime').textContent=d.toLocaleString([],{weekday:'short',hour:'2-digit',minute:'2-digit'});
 const remain=leftTime();
 if(pref.timerUntil&&!remain){pref.timerUntil=0;pref.paused=0;savePrefs();notice('Session finished. Time for a stretch.');if(nowTab==='Today')render()}
 if($('#clock')){$('#clock').textContent=clockString(leftTime());$('#progressRing').style.setProperty('--p',leftTime()/(pref.minutes*60))}
 const next=pref.events.find(e=>e.at>=Date.now()-60000&&e.at<=Date.now()+300000);
 if(next&&lastMeeting!==next.id){lastMeeting=next.id;notice('Starting soon · '+next.title)}
 const short=pref.timerUntil||pref.paused?clockString(leftTime()):next?timeLabel(new Date(next.at))+' · Meeting':macState.awake?'Awake':files.length?files.length+' file'+(files.length===1?'':'s'):'';
 if($('#mini'))$('#mini').textContent=short||'GlideNotch';
 if($('#badge span'))$('#badge span').textContent=short||timeLabel(d);
 if($('#battery'))$('#battery').textContent=macState.battery||''
}
function todayPage(){
 const tasks=pref.tasks,done=tasks.filter(t=>t.done).length;
 return `<div class="stack"><div class="spread"><h2>${new Date().toLocaleString([],{weekday:'long',month:'short',day:'numeric'})}</h2><div class="row">${button('New event','tool:agenda','sm','calendar')}${ib('clock','tool:clock','World clocks')}</div></div>
 <div class="two"><section class="card stack"><div class="spread"><b>Focus timer</b>${ib('timer','tool:stopwatch','Stopwatch')}</div>
 <div class="ring" id="progressRing"><div id="clock"></div></div>
 <div class="row middle">${[5,15,25,50].map(n=>button(n+'m','minutes:'+n,'sm '+(pref.minutes===n?'selected':''))).join('')}</div>
 <div class="row middle">${button(pref.timerUntil?'Pause':pref.paused?'Resume':'Start','timer','primary sm',pref.timerUntil?'pause':'play')}${ib('redo','reset','Reset timer')}</div></section>
 <section class="card stack"><div class="spread"><b>Quick note</b>${ib('copy','copyNote','Copy note')}</div><textarea maxlength="40000" class="grow" id="note" placeholder="Type a note. It saves on this device.">${h(pref.notes)}</textarea>
 <div class="row wrap">${button('Word','noteDoc','sm','file')}${button('Key sentences','noteBrief','sm','spark')}</div></section></div>
 <div class="spread"><div class="label">Tasks · ${done} of ${tasks.length}</div>${button('Draft work update','taskDraft','sm','note')}</div>
 <div class="row"><input class="grow" id="task" maxlength="400" value="${h(draftTask)}" placeholder="Add a task and press Return">${button('Add','addTask','sm','plus')}</div>
 <div>${tasks.map((t,i)=>`<div class="item">${ib(t.done?'check':'circle','done:'+i,'Toggle task')}<span class="grow break" style="${t.done?'text-decoration:line-through;opacity:.66':''}">${h(t.text)}</span>${ib('close','delTask:'+i,'Remove')}</div>`).join('')}</div>
 <span class="label">Meeting cards</span><div>${pref.events.map((e,i)=>`<div class="item"><div class="grow"><b class="truncate">${h(e.title)}</b><small>${new Date(e.at).toLocaleString()} · ${e.duration} min</small></div>${e.link?button('Join','join:'+i,'primary sm'):''}${ib('download','ical:'+i,'Export calendar event')}${ib('close','delEvent:'+i,'Remove')}</div>`).join('')||note('Add meeting links here to see a reminder five minutes before a call while GlideNotch is open.')}</div></div>`
}
function clipPage(){
 const group=(rows,what)=>rows.map((s,i)=>`<div class="item"><div class="grow"><b class="truncate">${h(s.trim().split('\n')[0])}</b><small>${s.length} characters</small></div>${ib('eye','see:'+what+':'+i,'View and transform')}${what==='temp'?ib('pin','pin:'+i,'Pin on this device'):''}${ib('qr','code:'+what+':'+i,'Generate QR')}${ib('copy','cc:'+what+':'+i,'Copy')}${ib('close','del:'+what+':'+i,'Remove')}</div>`).join('');
 return `<div class="stack"><div class="spread"><h2>Clipboard shelf</h2>${button('Clear session','emptyClips','ghost sm','trash')}</div>
 <textarea id="clip" maxlength="40000" placeholder="Paste a link, a template or a line you reuse…">${h(draftClip)}</textarea>
 <div class="spread">${button('Keep for session','temp','primary sm','plus')}${button('Pin on device','pinClip','sm','pin')}</div>
 ${note('Only text you add appears here. Pinned items are saved as plain text. Avoid saving passwords or private keys.')}
 <div class="label">Session · ${clips.length}</div><div>${group(clips,'temp')||note('Add a clip, then turn it into a QR code, a brief or a clean list.')}</div>
 <div class="label">Pinned · ${pref.pinned.length}</div><div>${group(pref.pinned,'pins')||note('Pin the replies and snippets you use most.')}</div></div>`
}
function keep(s,pin){
 check(s.trim()&&s.length<=40000,'Enter 1 to 40,000 characters.');const list=pin?pref.pinned:clips;
 check(list.length<50||list.includes(s),'Remove a clip first. This shelf holds 50 clips.');
 const arr=[s,...list.filter(t=>t!==s)];if(pin){pref.pinned=arr;savePrefs()}else clips=arr
}
const launchers={office:['Office','Excel, Outlook, Teams','grid'],code:['Developer','VS Code & Brave','code'],work:['Essentials','Finder, Notes, Calendar','apps'],shortcuts:['Shortcuts','Open your automations','bolt'],downloads:['Downloads','Show in Finder','folder'],calculator:['Calculator','Open Calculator','plus'],capture:['Screenshot','Capture or record','camera'],glidepad:['Glidepad','If installed separately','pad'],preview:['Preview','View & sign PDFs','eye']};
function systemPage(){
 const stats=`<div class="spread"><h2>Control center</h2>${button('Preferences','settings','sm','gear')}</div>`;
 const links=`<div class="spread"><span class="label">Favorite links</span>${button('Add link','newLink','sm','plus')}</div><div>${pref.links.map((l,i)=>`<div class="item">${icon('link')}<div class="grow truncate">${h(l.name)}</div>${button('Open','link:'+i,'sm')}${ib('close','delLink:'+i,'Remove')}</div>`).join('')||note('Add an HTTPS link to your dashboard, drive or project board.')}</div>`;
 if(!nativeMac)return `<div class="stack">${stats}<div class="card stack"><b>Offline edition</b>${note('Open the Mac app to control windows, media and sleep, use AirDrop and OCR, launch app groups and see your battery.')}</div>${links}<span class="label">Quick access</span><div class="three">${card('World clocks','Six cities','tool:clock','clock')}${card('Pomodoro','Focus timer','tab:Today','timer')}${card('Work update','From tasks','taskDraft','note')}</div></div>`;
 return `<div class="stack">${stats}
 <div class="two"><div class="card stack"><div class="spread"><b>Media keys</b>${ib('mute','media:7','Mute')}</div><div class="spread">${ib('minus','media:1','Volume down')}${ib('prev','media:18','Previous')}${ib('play','media:16','Play or pause')}${ib('next','media:17','Next')}${ib('plus','media:0','Volume up')}</div></div>
 <div class="card stack"><div class="spread"><b>${h(macState.battery||'Power')}</b><small>${h(macState.free||'')}</small></div>${button(macState.awake?'Allow sleep':'Keep awake · 45 min','awake',macState.awake?'selected sm':'sm','coffee')}</div></div>
 <div class="label">Front window</div><div class="actions">${[['left','Left half'],['right','Right half'],['center','Center'],['max','Fill'],['restore','Restore']].map(([m,n])=>button(n,'tile:'+m,'sm')).join('')}</div>
 <div class="spread"><span class="small">Window & media controls need Accessibility.</span>${button('Settings','access','sm ghost','lock')}</div>
 <span class="label">Launch together</span><div class="three">${Object.entries(launchers).map(([k,[label,sub,ic]],i)=>card(label,sub,'launch:'+k,ic,swatches[i%6])).join('')}</div>${links}</div>`
}
function settings(){
 show('Preferences',`<div class="spread"><b>Glass tint</b>${sel('skin',{blue:'Ocean',plum:'Orchid',graphite:'Graphite'},pref.skin,'Glass tint')}</div>
 ${nativeMac?' <label><input id="hover" type="checkbox" '+(pref.hover?'checked':'')+'> Expand when the cursor reaches the notch</label>':''}
 <div class="spread"><span>Default focus session</span><div><input id="durationPref" type="number" min="1" max="180" value="${pref.minutes}"> min</div></div>
 ${note('⌘K searches commands. Use Escape to close a tool or collapse the panel. Files stay in memory until you clear them or quit.')}
 ${note('Notes, tasks, links, meeting cards and pins are saved on this device in plain text. Export anything important before resetting.')}
 <div class="spread">${button('Clear personal data…','clearPrefs','ghost sm','trash')}${button('Done','applyPrefs','primary','check')}</div>`)
}
function searchModal(){
 const catalog=[
 ...Object.entries(panes).map(([k,i])=>[k,'Open tab','tab:'+k,i]),
 ...Object.entries(recipes).map(([k,[l,s,i]])=>[l,s,'recipe:'+k,i]),
 ...Object.entries(prompts).filter(([k])=>k!=='ocr'||nativeMac).map(([k,[l,s]])=>[l,s,'start:'+k,'file']),
 ...Object.entries(utilities).map(([k,[l,s,i]])=>[l,s,'tool:'+k,i]),
 ['Focus timer','Pomodoro, notes and tasks','tab:Today','timer'],['Try a comparison','Sample sales files','sample','swap'],['Draft from tasks','Completed and pending','taskDraft','note'],['Preferences','Theme and timers','settings','gear'],
 ...pref.links.map((l,i)=>[l.name,'Favorite link','link:'+i,'link']),
 ...(nativeMac?[...Object.entries(launchers).map(([k,[l,s,i]])=>[l,s,'launch:'+k,i]),['Keep awake','Toggle 45 minute mode','awake','coffee'],['Arrange windows','Tile or restore','tab:System','window']]:[])];
 show('Find a command','<input id="query" placeholder="Search tools or type a command…" autocomplete="off"><small>Try 18% × 1250, 25m, task Review sales, note Call at 2, or paste a link for QR.</small><div class="two" id="matches" ></div>');
 function resultsFor(q){
  const recent=pref.recent.map(c=>catalog.find(r=>r[2]===c)).filter(Boolean);
  const query=q.trim(),smartPicks=[];
  const timer=/^(\d{1,3})\s*(?:m|min|minutes?)$/i.exec(query);
  if(timer&&Number(timer[1])>0&&Number(timer[1])<=180)smartPicks.push(['Start '+timer[1]+' min','Replace current session','quick:timer','timer']);
  if(/^task\s+\S/i.test(query))smartPicks.push(['Add task','Save to Today','quick:task','check']);
  if(/^note\s+\S/i.test(query))smartPicks.push(['Append to note','Save to Today','quick:note','note']);
  if(meetingLink(query)||/^qr\s+\S/i.test(query))smartPicks.push(['Create QR code','Open QR generator','quick:qr','qr']);
  if(/\d/.test(query))try{const answer=calculate(query);smartPicks.push(['= '+answer,'Open in calculator','quick:calc','plus'])}catch{}
  $('#matches').innerHTML=[...smartPicks,...[...new Set([...recent,...catalog])].filter(a=>flat(q).split(' ').every(w=>flat(a.slice(0,2).join(' ')).includes(w)))].map(c=>card(...c)).join('')||'<p>No matches</p>';
 }
 $('#query').oninput=e=>resultsFor(e.target.value);resultsFor('');$('#query').focus()
}


function compact(v){if(v)dialog.close();body.classList.toggle('tiny',v);updateClock()}
function updateMac(data){
 if(!data)return;
 Object.assign(macState,data);updateClock();
 if(nowTab==='System'&&!dialog.open)render()
}
function gotoLink(url){
 const target=meetingLink(url);check(target,'Enter an HTTPS link.');
 if(nativeMac)return host('url',{url:target});window.open(target,'_blank','noopener,noreferrer')
}
const itemList=kind=>kind==='temp'?clips:pref.pinned;
function openWith(k,text){tool(k);$('#tin').value=text}
async function act(s){
 const [cmd,k,j]=s.split(':');const i=Number(k);
 if(running&&['choose','add','start','sample','clear','remove','move','reuse','noteDoc','convert'].includes(cmd))return;
 if($('#query')&&dialog.open&&cmd!=='search')dialog.close();
 switch(cmd){
 case 'quick':{
  const q=$('#query').value.trim(),content=q.replace(/^(task|note|qr)\s+/i,'');
  if(k==='calc'){openWith('calc',q);return runTool('calc')}
  if(k==='qr'){openWith('qr',content);return runTool('qr')}
  if(k==='task'){check(content.length<=400,'Use a shorter task.');pref.tasks.push({text:content,done:false})}
  if(k==='note'){const next=[pref.notes,content].filter(Boolean).join('\n');check(next.length<=40000,'Export your current note and make space first.');pref.notes=next}
  if(k==='timer'){pref.minutes=parseInt(q,10);pref.timerUntil=Date.now()+pref.minutes*60000;pref.paused=0}
  savePrefs();switchTab('Today');return}
 case 'recipe':showRecipe(k);return;
 case 'favorite':pref.favorites=pref.favorites.includes(k)?pref.favorites.filter(t=>t!==k):[...pref.favorites,k];break;
 case 'flowChoose':case 'flowRun':return dispatchRecipe(k,cmd==='flowChoose');
 case 'tab':switchTab(k);return;
 case 'open':case 'collapse':compact(cmd==='collapse');if(nativeMac)await host(cmd);return;
 case 'dismiss':dialog.close();return;
 case 'search':searchModal();return;
 case 'settings':settings();return;
 case 'applyPrefs':{
  const m=Number($('#durationPref').value);check(Number.isInteger(m)&&m>0&&m<=180,'Enter a session length of 1–180 minutes.');
  if(m!==pref.minutes){pref.timerUntil=pref.paused=0;pref.minutes=m}
  pref.skin=$('#skin').value;pref.hover=$('#hover')?.checked??true;dialog.close();break}
 case 'clearPrefs':show('Clear personal data?',note('Removes notes, saved links, clips, tasks, workflow settings, timers and meeting cards from GlideNotch on this device. Your files stay untouched.')+button('Clear data','purge','warm','trash'));return;
 case 'purge':Object.assign(pref,{notes:'',tasks:[],events:[],links:[],pinned:[],recent:[],recipes:{},favorites:[],paused:0,timerUntil:0});draftClip=draftTask=lastText=lastMeeting='';clips=[];qrBytes=null;dialog.close();dialog.innerHTML='';break;
 case 'choose':pick();return;
 case 'start':remember(s);pick(k);return;
 case 'add':pick('',true);return;
 case 'sample':return sample();
 case 'clear':generation++;files=[];results=[];auditCols=[];target='';$('#pick').value='';render(true);return;
 case 'remove':files.splice(i,1);if(!files.length)return act('clear');return useFiles(files,false,target);
 case 'move':[files[i-1],files[i]]=[files[i],files[i-1]];return useFiles(files,false,target);
 case 'format':target=k;render();return;
 case 'convert':return convert();
 case 'back':results=[];render(true);return;
 case 'view':return viewResult(i,+j||1);
 case 'save':case 'share':return saveResult(results[i],cmd);
 case 'draftAudit':{
  const {brief}=comparisonSummary(results[0]);show('Review email',note('Edit the draft here and copy it to your email app. Nothing is sent automatically.')+inputArea('Draft',brief)+'<div class="actions">'+button('Copy draft','copyDraft','sm','copy')+button('Save with workbook','reviewPack','sm primary','folder')+'</div>');return}
 case 'copyDraft':await copy($('#tin').value);$('#err').textContent='Copied';return;
 case 'reviewPack':{
  const brief=dialog.open&&$('#tin')?$('#tin').value:comparisonSummary(results[0]).brief;
  return saveResult(fileOut('Report-review.zip',pack([results[0],fileOut('Review-email.txt',brief)])))}
 case 'savezip':return saveResult(fileOut('GlideNotch-results.zip',pack(results)));
 case 'reuse':return useFiles(results.map(o=>new File([o.data],o.name)));
 case 'tool':tool(k);return;
 case 'op':return runTool(k);
 case 'copyOut':await copy(lastText);if($('#outbar'))$('#err').textContent='Copied';return;
 case 'saveOut':return saveResult(fileOut('GlideNotch.txt',lastText));
 case 'saveQR':return saveResult(fileOut('QR-code.png',qrBytes));
 case 'pinOut':keep(lastText,true);switchTab('Clips');return;
 case 'minutes':pref.minutes=i;pref.paused=pref.timerUntil=0;break;
 case 'timer':if(pref.timerUntil){pref.paused=leftTime();pref.timerUntil=0}else{pref.timerUntil=Date.now()+leftTime()*1000;pref.paused=0}break;
 case 'reset':pref.timerUntil=pref.paused=0;break;
 case 'addTask':{const t=$('#task').value.trim();check(t,'Enter a task.');pref.tasks.push({text:t,done:false});draftTask='';savePrefs();render();$('#task').focus();return}
 case 'done':pref.tasks[i].done=!pref.tasks[i].done;break;
 case 'delTask':pref.tasks.splice(i,1);break;
 case 'delEvent':pref.events.splice(i,1);break;
 case 'join':return gotoLink(pref.events[i].link);
 case 'ical':return saveResult(fileOut(pref.events[i].title+'.ics',ics(pref.events[i])));
 case 'copyNote':return copy(pref.notes);
 case 'noteDoc':check(pref.notes.trim(),'Write a note first.');return saveResult((await runConversion([new File([pref.notes],'Quick note.txt')],'docx'))[0]);
 case 'noteBrief':openWith('summary',pref.notes);return;
 case 'taskDraft':{
  const collect=done=>pref.tasks.filter(t=>t.done===done).map(t=>t.text).join('\n');openWith('mail',collect(true));$('#second').value=collect(false);
  if($('#tin').value)await runTool('update');return}
 case 'temp':case 'pinClip':keep($('#clip').value,cmd==='pinClip');draftClip='';break;
 case 'pin':keep(clips[i],true);clips.splice(i,1);break;
 case 'emptyClips':clips=[];draftClip='';break;
 case 'del':itemList(k).splice(+j,1);break;
 case 'cc':return copy(itemList(k)[+j]);
 case 'code':openWith('qr',itemList(k)[+j]);return runTool('qr');
 case 'see':show('Clip','<pre>'+h(itemList(k)[+j])+'</pre><div class="actions">'+['summary','clean','json','mail','markdown'].map(t=>button(utilities[t][0],'useClip:'+t+':'+k+':'+j,'sm')).join('')+'</div>');return;
 case 'useClip':openWith(k,itemList(j)[+s.split(':')[3]]);return;
 case 'newLink':show('Favorite link','<input id="linkName" maxlength="70" placeholder="Name"><input id="url" maxlength="2048" placeholder="https://…">'+button('Save link','addLink','primary'));return;
 case 'addLink':{const name=$('#linkName').value.trim(),url=meetingLink($('#url').value);check(name&&url,'Enter a name and a valid HTTPS URL.');pref.links.push({name,url});dialog.close();break}
 case 'delLink':pref.links.splice(i,1);break;
 case 'link':return gotoLink(pref.links[i].url);
 case 'awake':updateMac(await host('awake'));return;
 case 'launch':case 'access':case 'media':case 'tile':{const msg=await host(cmd,{key:k||''});if(msg)notice(msg);return}
 default:return
 }
 savePrefs();render()
}
const go=s=>act(s).catch(bad);
document.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(b)go(b.dataset.go)});
document.addEventListener('input',e=>{
 const {id,value}=e.target;
 if(id==='note'){pref.notes=value;savePrefs()}
 if(id==='task')draftTask=value;
 if(id==='clip')draftClip=value;
 if(id==='prefix')refreshBatch();
 if(id==='quality')$('#qual').textContent=value+'%'
});
document.addEventListener('change',e=>{
 if(e.target.id==='target')go('format:'+e.target.value);
 if(e.target.id==='unitGroup')unitFields()
});
document.addEventListener('keydown',e=>{
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){
  e.preventDefault();if(body.classList.contains('tiny'))go('open');go('search');return
 }
 if(e.key==='Escape'&&!dialog.open){go('collapse');return}
 if(e.key!=='Enter')return;
 if(e.target.id==='task')go('addTask');
 else if(e.target.id==='query')$('#matches button')?.click();
 else if(e.target.id==='tin'&&toolKey==='calc')go('op:calc');
 else if(e.target.getAttribute('role')==='button')e.target.click()
});
let dragging=0;
for(const type of ['dragover','dragenter'])document.addEventListener(type,e=>{
 e.preventDefault();if(!e.dataTransfer.types.includes('Files')||running)return;
 if(type==='dragenter')dragging++;
 e.dataTransfer.dropEffect='copy';body.classList.add('dragover');
 if(body.classList.contains('tiny'))go('open')
});
document.addEventListener('dragleave',()=>{if(--dragging<=0){dragging=0;body.classList.remove('dragover')}});
document.addEventListener('drop',e=>{
 e.preventDefault();dragging=0;body.classList.remove('dragover');
 if(!running&&e.dataTransfer.files.length)useFiles(e.dataTransfer.files,nowTab==='Files'&&!results.length).catch(bad)
});
window.fromMac=m=>{if(m.kind==='compact')compact(m.value);if(m.kind==='state')updateMac(m);if(m.kind==='search'){compact(false);searchModal()}};
async function boot(){
 if(nativeMac)try{
  const state=await host('ready');if(state.json)Object.assign(pref,JSON.parse(state.json));Object.assign(macState,state)
 }catch(e){bad(e)}
 render(true);
 setInterval(()=>{updateClock();if(dialog.open&&$('#clocks'))tickTools()},1000);
 setInterval(()=>{if(watchSince&&dialog.open&&$('#watch'))tickTools()},128)
}
boot();

