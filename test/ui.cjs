const {chromium}=require("playwright"),path=require("path"),fs=require('fs'),assert=require('assert/strict');
(async()=>{
 const br=await chromium.launch({executablePath:process.env.CHROMIUM});
 try{
 for (const [w,mac] of [[1080,false],[390,false],[704,true]]){
 const filename=mac?'Source/Resources/index.html':'Source/Resources/index.html';
 const p=await br.newPage({viewport:{width:w,height:mac?593:864}});
 p.setDefaultTimeout(4600);
 let errors=[];
 p.on('pageerror',e=>{errors.push(e);console.log(e.message)});p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,150))});
 if(mac)await p.addInitScript(()=>{window.sent=[];window.webkit={messageHandlers:{glideNotch:{postMessage:m=>{
  sent.push(m.cmd);setTimeout(()=>window.bridgeReply({id:m.id,result:m.cmd==='ready'?{json:'{}',free:'150 GB free',battery:'83%'}:m.cmd==='awake'?{awake:true}:''}),10)
 }}}}});
 await p.goto('file://'+path.resolve(filename));
 await p.waitForSelector('.drop');const tag=s=>'[data-go="'+s+'"]',click=async s=>{await p.locator(tag(s)).first().click()},val=s=>p.locator(s).inputValue(),text=s=>p.locator(s).textContent(),shot=async s=>p.screenshot({path:'test/'+w+s+'.png',fullPage:true});
 async function fits(part){
 let sizes=await p.evaluate(()=>[innerWidth,document.documentElement.scrollWidth,document.querySelector('main').scrollWidth,document.querySelector('main').clientWidth,document.querySelector('main').scrollHeight,document.querySelector('main').clientHeight]);
 if(sizes[1]>sizes[0]+2||sizes[2]>sizes[3]+3)console.log('overflow',part,sizes)
 }
 await shot('Files');await fits('files');await click('sample');await p.waitForSelector('#key');
 assert.equal(await val('#key'),'0');assert.equal(await val('#amt'),'1');
 await click('convert');await p.waitForSelector('.totals');assert.match(await text('main'),/Report-comparison/);await shot('Audit');await click('draftAudit');assert.match(await val('#tin'),/10.00|— 10/);await click('dismiss');await fits('audit');
 await click('view:0');assert.match(await text('dialog pre'),/MRP|header/i);await click('dismiss');
 if(!mac){const saved=p.waitForEvent('download');await click('save:0');const d=await saved;assert.equal(d.suggestedFilename(),'Report-comparison.xlsx')}
 await click('clear');
 await p.locator('#pick').evaluate(el=>el.setAttribute('accept',''));
 const picker=p.waitForEvent('filechooser');await click('start:pdf');await (await picker).setFiles('test/report.pdf');
 await p.waitForSelector('#target');assert.equal(await val('#target'),'docx');await fits('pdf');await click('convert');await p.waitForSelector(tag('view:0'));await click('view:0');await p.waitForSelector('dialog pre');assert((await text('dialog pre')).length>12);await click('dismiss');await click('reuse');await p.waitForSelector('#target');await click('clear');
 await click('tab:Today');await p.fill('#note','Work note with café ☕');await p.fill('#task','Review orders');await p.keyboard.press('Enter');await click('done:0');
 await p.fill('#task','Call supplier');await click('addTask');await click('taskDraft');assert.match(await text('#tout'),/Review orders.+Call supplier/s);await click('dismiss');
 await click('timer');await click('collapse');await shot('Small');await click('open');await click('timer');await click('reset');
 await click('tool:agenda');await p.fill('#eventName','Sprint notes');await click('op:event');await p.waitForSelector(tag('ical:0'));await shot('Today');await fits('today');
 await click('tab:Clips');await p.fill('#clip','https://example.com');await click('temp');await click('pin:0');await click('code:pins:0');await p.waitForSelector('#qrView img');assert.equal(await p.evaluate(async()=>decode((await runConversion([new File([qrBytes],'code.png')],'readQR'))[0].data).trim()),'https://example.com');
 await click('dismiss');await click('tab:Tools');await fits('tools');await shot('Tools');
 await p.keyboard.press('Control+k');await p.fill('#query','calculator');await p.keyboard.press('Enter');await p.fill('#tin','(1200+500)*18%');await p.keyboard.press('Enter');assert.equal(await text('#tout'),'306');await click('dismiss');
 const passed=await p.evaluate(async()=>{
  const tests=[['json','json','{"a":12}'],['developer','base','Hi'],['developer','unbase','SGk='],['developer','url','??'],['convert','convert','12'],['epoch','epoch','1735151000'],['colour','colour','#ffaa11'],['markdown','md','Name,Qty\nBlue,6'],['markdown','rows','A,B\n1,2'],['summary','brief','Please work on the list. We have a meeting. Bring all your notes. This is important.'],['clean','stats','One two'],['compare','diff','Foo'],['mail','follow','Sales']];
  for (const [key,op,word] of tests){tool(key);$('#tin').value=word;await runTool(op);if(!$('#tout').textContent)throw Error(op+' failed');dialog.close()}
  for(const k of Object.keys(utilities)){tool(k);dialog.close()}return tests.length;
 });
 await click('tab:System');await fits('system');await shot('System');
 if(mac){await click('awake');await p.waitForSelector('text=Allow sleep');await click('media:16');await click('tile:left');await click('launch:office');assert(await p.evaluate(()=>['ready','awake','tile','media','launch','prefs','open','collapse'].every(x=>sent.includes(x))))}
 await click('settings');await p.selectOption('#skin','plum');await click('applyPrefs');assert.equal(await p.getAttribute('body','data-skin'),'plum');
 if(!mac){await p.reload();await click('tab:Today');assert.equal(await val('#note'),'Work note with café ☕')}
 assert.equal(errors.length,0);console.log('UI passed',w,mac,passed,'tool tests');await p.close();
 }
 }finally{await br.close()}
})().catch(e=>{console.error(e);process.exit(1)});

