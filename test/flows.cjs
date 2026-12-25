const fs=require('fs'),{chromium}=require('playwright'),assert=require('assert/strict');
(async()=>{
 const br=await chromium.launch({executablePath:process.env.CHROMIUM});
 try{
 const p=await br.newPage({viewport:{width:704,height:593}});p.setDefaultTimeout(5500);p.on('pageerror',e=>console.log('error',e));
 await p.goto('file://'+require('path').resolve('Source/Resources/index.html'));
 const click=s=>p.locator('[data-go="'+s+'"]').first().click();
 await click('sample');await p.waitForSelector('#key');await click('convert');await click('draftAudit');await p.fill('#tin','Test · review the columns');
 const saved=p.waitForEvent('download');await p.locator('dialog [data-go="reviewPack"]').click();
 const d=await saved;assert.equal(d.suggestedFilename(),'Report-review.zip');await d.saveAs('test/review.zip');
 await click('dismiss');await click('clear');
 const choose=p.waitForEvent('filechooser');await click('choose');await (await choose).setFiles('test/pic.png');
 await click('format:mask');await click('convert');const c=await p.waitForSelector('#maskArea canvas');const {x,y,width,height}=await c.boundingBox();
 await p.mouse.move(x+width*.1,y+height*.1);await p.mouse.down();await p.mouse.move(x+width*.8,y+height*.8,{steps:8});await p.mouse.up();await click('finishMask');
 await p.waitForSelector('[data-go="save:0"]');
 const b=await p.evaluate(()=>b64(results[0].data));fs.writeFileSync('test/covered.png',Buffer.from(b,'base64'));
 const tar=await p.evaluate(async()=>{await useFiles([new File(['AAA'],'foo.txt'),new File(['BBB'],'bar.csv')],false,'rename');$('#prefix').value='Daily';await convert();return b64(results[0].data)});
 fs.writeFileSync('test/renamed.zip',Buffer.from(tar,'base64'));
 const more=await p.evaluate(async()=>{
  const x=await runConversion([new File([results[0].data],'r.zip')],'unzip');
  let failures=0;
  for (const fn of [()=>pageNumbers('8',2),()=>calculate('1/0'),()=>calculate('hello')]){try{fn()}catch(e){failures++}}
  return [x.map(o=>o.name).join(' '),failures]
 });
 console.log('Flows complete',more);
 }finally{await br.close()}
})().catch(e=>{console.error(e);process.exit(1)})

