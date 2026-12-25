const fs=require('fs'),path=require('path'),assert=require('assert').strict;
const {chromium}=require('playwright');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROMIUM});
const p=await browser.newPage({viewport:{width:1250,height:760}});
p.on('pageerror',e=>console.error('ERROR',e));p.on('console',m=>{if(['warning','error'].includes(m.type()))console.log(m.type(),m.text().slice(0,260))});
await p.goto('file://'+path.resolve(process.argv[2]||'Source/Resources/index.html'));
const sample=['report.pdf','sales0.xlsx','sales1.xlsx','pic.png'].map(name=>[name,fs.readFileSync('test/'+name).toString('base64')]);
await p.evaluate(arr=>{window.fixtures=arr.map(([n,d])=>new File([Uint8Array.from(atob(d),s=>s.charCodeAt(0))],n));fixtures.push(new File(['Name,Age\r\n"Brown, A.",10\r\n"Brown, A.",10'],'a.csv'),new File(['One\\nTwo\nName\n₹250.50\nहिन्दी'],'hello.txt'))},sample);
const steps=[['docx',[0]],['visual',[0]],['txt',[0]],['jpg',[0]],['png',[0]],['compress',[0]],['rotate',[0]],['split',[0]],['extract',[0],{range:'2,1'}],['merge',[0,0]],['csv',[1]],['json',[1]],['audit',[1,2],{amount:1}],['xlsx',[4]],['join',[1,1]],['clean',[4]],['pdf',[5]],['fit',[3]],['combine',[3,3]],['zip',[1,3]],['docx',[5]],['md',[5]],['html',[5]],['webp',[3]],['tsv',[1]]];
let passed=0;for(let i=0;i<steps.length;i++){
 const [kind,arr,opt]=steps[i];
 try{
 const result=await p.evaluate(async([kind,arr,opt])=>{
  const outs=await runConversion(arr.map(a=>fixtures[a]),kind,opt);
  if(kind==='docx'&&arr[0]===0){const f=new File([outs[0].data],'out.docx');const doc=await runConversion([f],'pdf');if(!doc[0].data.length)throw Error('Word read failed');}
  return outs.map(o=>({name:o.name,body:b64(o.data)}))
 },[kind,arr,opt]);
 assert(result.length>0);for(const [j,o] of result.entries())fs.writeFileSync('test/'+String(i).padStart(2,'0')+'-'+j+'-'+o.name,Buffer.from(o.body,'base64'));
 console.log('ok',kind,result.length);passed++;
 }catch(err){console.error('Failed',kind,err.message.slice(0,420))}
}
console.log('PASSED',passed,steps.length);if(passed!==steps.length)process.exitCode=1;
await browser.close()
})().catch(e=>{console.error(e);process.exit(1)})
