const {chromium}=require('playwright'),assert=require('assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM});try{
 const pg=await b.newPage();pg.setDefaultTimeout(4000);await pg.goto('file://'+require('path').resolve('Source/Resources/index.html'));
 for (let s of ['task Review sales','note Call at 2','25m','18% × 1250','https://example.com']){
 await pg.keyboard.press('Control+k');await pg.fill('#query',s);await pg.keyboard.press('Enter');
 if(s.startsWith('task'))assert.equal(await pg.evaluate(()=>pref.tasks[0].text),'Review sales');
 if(s.startsWith('note'))assert.equal(await pg.evaluate(()=>pref.notes),'Call at 2');
 if(s==='25m')assert(await pg.evaluate(()=>leftTime()>=1498&&pref.timerUntil>0));
 if(s.startsWith('18'))assert.equal(await pg.textContent('#tout'),'225');
 if(s.startsWith('https'))await pg.waitForSelector('#qrView img');
 console.log('Passed',s);
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)})
