const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert/strict');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROMIUM});
try{
 const p=await browser.newPage({viewport:{width:1024,height:820}});p.setDefaultTimeout(5800);
 p.on('pageerror',e=>console.log('PAGE ERROR',e));
 await p.goto('file://'+path.resolve(process.argv[2]||'Source/Resources/index.html'));
 const batch=['report.pdf','sales0.xlsx','sales1.xlsx','pic.png','00-0-report.docx'].map(name=>[name,fs.readFileSync('test/'+name).toString('base64')]);
 await p.evaluate(arr=>{window.testfiles=arr.map(([n,d])=>new File([Uint8Array.from(atob(d),s=>s.charCodeAt(0))],n));testfiles.push(new File(['001,Amount\nA,2\nA,2\nB,3'],'daily.csv'),new File(['Please upload the orders.\nInvoice 2500 has been reviewed.'],'myNote.txt'))},batch);
 const click=k=>p.locator('[data-go="'+k+'"]').first().click();
 await click('tab:Flows');await click('favorite:sheet');assert.equal(await p.locator('.recipe .tool').first().getAttribute('data-go'),'recipe:sheet');
 await p.screenshot({path:'test/recipes.png',fullPage:true});
 await click('recipe:find');await p.fill('#needle','Bill ID');const picker=p.waitForEvent('filechooser');await click('flowChoose:find');await (await picker).setFiles(['test/sales0.xlsx','test/sales1.xlsx']);
 await p.waitForSelector('[data-go="save:0"]');assert.match(await p.textContent('main'),/2 matching lines/);
 console.log('Confirmed file picker and cross-sheet search');
 for(const [k,order] of Object.entries({find:[0,4,6],packet:[0,3,6,4],handoff:[3,3],sheet:[3,3,3,3,3,3,3],intake:[1,5],read:[0,6],duplicates:[0,4,0,3]})){
  await p.evaluate(async order=>await useFiles(order.map(i=>testfiles[i])),order);
  await click('tab:Flows');await click('recipe:'+k);
  if(k==='find')await p.fill('#needle','Invoice');
  if(k==='sheet')await p.selectOption('#columns','2');
  if(k==='handoff'){await p.fill('#kb','60');await p.fill('#photoName','Batch')}
  await click('flowRun:'+k);await p.waitForSelector('[data-go="save:0"]');
  const outs=await p.evaluate(()=>results.map(r=>[r.name,b64(r.data)]));
  for(const [n,s] of outs)fs.writeFileSync('test/recipe-'+n,Buffer.from(s,'base64'));console.log('OK',k,outs.map(o=>o[0]))
 }
 await click('tab:Flows');await click('recipe:present');await p.fill('#intent','Review sales');await p.fill('#session','17');await click('flowRun:present');assert.equal(await p.evaluate(()=>pref.tasks[0].text),'Review sales');assert.equal(await p.evaluate(()=>pref.minutes),17);console.log('OK focus session');
 await p.reload();assert.equal(await p.evaluate(()=>pref.recipes.handoff.limit),60);console.log('Remembered settings');
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)})

