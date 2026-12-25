'use strict';
function comparisonSummary(r){
 const [rows,changes,issues]=r.audit.map(t=>t.rows),fields=Object.fromEntries(rows.map(([k,...v])=>[k,v]));
 const totals=fields['Total on keyed numeric rows'];
 const fmt=n=>Number(n).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
 const delta=totals?Math.round((totals[1]-totals[0])*100)/100:null;
 const values=totals?[['First file',fmt(totals[0])],['Second file',fmt(totals[1])],['Change',(delta>0?'+':'')+fmt(delta)]]:[['Rows in first',fields['Data rows'][0]],['Rows in second',fields['Data rows'][1]],['Columns',fields.Columns.join(' → ')]];
 const changed=changes.slice(1).map(([type,col])=>type+' “'+String(col).slice(0,90)+'”');
 const missing=fields['Rows missing key']||[0,0],invalid=fields['Invalid amounts']||[0,0];
 const warnings=[
  fields['Key check skipped']?'Row matching skipped. Check the key column.':'',
  fields['Amount check skipped']?'No common amount column. Totals skipped.':'',
  missing.some(Boolean)?'Rows without an ID excluded ('+missing.join(' / ')+').':'',
  invalid.some(Boolean)?'Invalid amounts excluded ('+invalid.join(' / ')+').':'',
  r.warning||''
 ].filter(Boolean);
 const keys=fields.Key?issues.length-1+' IDs to review':'Headers only';
 const brief=`Dear Team,\n\nI compared ${files[0].name} with ${files[1].name}. Here are the items for review.\n\n• Rows compared across the two reports — ${fields['Data rows'].join(' and ')}\n• Header changes — ${changed.length}${changed.length?' ('+changed.slice(0,6).join(', ')+(changed.length>6?', …':'')+')':''}${fields.Key?'\n• Keys to review — '+(issues.length-1)+' (matched on '+fields.Key[0]+')':''}${totals?'\n• '+fields['Amount column'][0]+' totals on keyed numeric rows — '+fmt(totals[0])+' and '+fmt(totals[1])+'\n• Difference (second minus first) — '+fmt(delta):''}${warnings.length?'\n\n'+warnings.join('\n'):''}\n\nCould you please review these findings and confirm whether any corrections are required?\n\nThank you.`;
 return {brief,html:`<div class="card stack"><div class="spread"><b>${totals?'Totals for rows with an ID':'Report overview'}</b>${ib('note','draftAudit','Review email')}</div><div class="totals">${values.map(([label,val])=>`<div><small>${h(label)}</small><b>${h(val)}</b></div>`).join('')}</div>
 <div class="row wrap"><span class="chip">${changed.length} header changes</span><span class="chip">${keys}</span></div>
 ${changed.length?'<span class="small break">'+h(changed.slice(0,4).join('  ·  '))+(changed.length>4?' …':'')+'</span>':''}
 ${warnings.slice(0,warnings.length-(r.warning?1:0)).map(w=>'<small class="warm">'+h(w)+'</small>').join('')}
 <div class="actions">${button('Draft email','draftAudit','sm','note')}${button('Workbook + draft ZIP','reviewPack','sm','folder')}${button('Details','view:0','sm','eye')}</div></div>`}
}
function maskPhoto(pic){
 show('Cover sensitive details',note('Drag over private details. The black areas are baked into a new PNG. Check every area in the preview before sharing.')+
 '<div id="maskArea"></div><div class="spread">'+button('Undo','undoMask','sm','undo')+button('Create covered PNG','finishMask','primary sm','check')+'</div>');
 const visible=canvas(pic.width,pic.height);visible.className='preview';visible.style.touchAction='none';visible.style.cursor='crosshair';visible.style.borderRadius='0';
 $('#maskArea').append(visible);
 const ctx=visible.getContext('2d'),rects=[];let start=null;
 const point=e=>{const r=visible.getBoundingClientRect();return [(e.clientX-r.left)*visible.width/r.width,(e.clientY-r.top)*visible.height/r.height]};
 function rect(end){const [x,y]=start,[u,v]=end;return [Math.floor(Math.min(x,u)),Math.floor(Math.min(y,v)),Math.ceil(Math.abs(x-u))+1,Math.ceil(Math.abs(y-v))+1]}
 function paint(extra){
  ctx.clearRect(0,0,pic.width,pic.height);ctx.drawImage(pic,0,0);ctx.fillStyle='#000';
  for(const r of rects)ctx.fillRect(...r);
  if(extra)ctx.fillRect(...extra)
 }
 visible.onpointerdown=e=>{if(!e.isPrimary)return;visible.setPointerCapture(e.pointerId);start=point(e)};
 visible.onpointermove=e=>{if(e.isPrimary&&start)paint(rect(point(e)))};
 visible.onpointerup=e=>{if(!e.isPrimary||!start)return;const area=rect(point(e));if(area[2]>2&&area[3]>2)rects.push(area);start=null;paint()};
 visible.onpointercancel=()=>{start=null;paint()};
 dialog.querySelector('[data-go="undoMask"]').onclick=()=>{rects.pop();paint()};
 const finish=dialog.querySelector('[data-go="finishMask"]');
 finish.onclick=async()=>{
  try{
   check(rects.length,'Drag a rectangle to cover an area first.');paint();finish.disabled=true;
   const data=await toImageBytes(visible);if(!dialog.open||!visible.isConnected)return;
   results=[fileOut(stem(files[0])+'-covered.png',data,'','image')];dialog.close();render(true)
  }catch(e){bad(e)}finally{finish.disabled=false}
 };
 paint()
}
function batchName(f,i,prefix){
 const suffix=f.name.match(/\.[a-zA-Z0-9]{1,12}$/)?.[0]||'';
 return safeName(prefix).slice(0,65)+'-'+String(i+1).padStart(3,'0')+suffix
}
function refreshBatch(){
 const prefix=$('#prefix')?.value.trim()||'Export';
 if($('#names'))$('#names').textContent=files.slice(0,3).map((f,i)=>batchName(f,i,prefix)).join('   ·   ')+(files.length>3?' …':'')
}
document.addEventListener('paste',e=>{
 if(dialog.open||running||nowTab!=='Files'||e.target.closest('input,textarea'))return;
 const images=[...e.clipboardData.files].filter(isImage);if(!images.length)return;
 e.preventDefault();if(body.classList.contains('tiny'))go('open');useFiles(images,!results.length).catch(bad)
});

