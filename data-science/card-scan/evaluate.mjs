// Run from the repo root. Only the generated samples below are evaluated.
import process from "node:process"
import console from "node:console"
import {setTimeout} from "node:timers"
import {chromium} from "playwright"
import fs from "node:fs"
import {cardPrompt,cardSchema,generate} from "../../src/modules/assist/gemini.ts"
import {match} from "../../src/modules/assist/map.ts"
import {schedule} from "../../src/modules/vaccines/schedules/in-uip-2026.ts"
process.chdir("data-science/card-scan")
const browser=await chromium.launch()
const page=await browser.newPage({viewport:{width:900,height:500}})
const truth=[]
for(let i=0;i<15;i++){
 const hi=i%2,hand=i%3!==0,angle=[0,-6,0,5,0][i%5],blur=i%4===3?1.6:0
 const items=[0,1,2,3].map(j=>schedule[(i*4+j)%schedule.length])
 const dates=items.map((_,j)=>'2025-'+String(i%9+1).padStart(2,'0')+'-'+String(10+j+i%10).padStart(2,'0'))
 const file='card-'+String(i+1).padStart(2,'0')+'.jpg'
 const body=items.map((d,j)=>'<tr><td>'+d.name[hi?'hi':'en']+' · '+d.doseLabel[hi?'hi':'en']+'</td><td>'+dates[j].split('-').reverse().join('/')+'</td></tr>').join('')
 await page.setContent(`<style>body{background:#ecebe6;color:#23365a;font:26px Arial}section{margin:54px 80px;padding:23px;background:#fffef9;transform:rotate(${angle}deg);filter:blur(${blur}px)}table{width:100%;border-collapse:collapse;margin-top:16px}td,th{border:1px solid #91a2b4;text-align:left;padding:9px}td{font:${hand?'italic 24px "Comic Sans MS", "Nirmala UI"':'23px Arial,"Nirmala UI"'};color:#254c88}</style><section>${hi?'टीकाकरण कार्ड':'Vaccination card'} · SAMPLE ${i+1}<table><tr><th>${hi?'टीका':'Vaccine'}</th><th>${hi?'तारीख':'Given on'}</th></tr>${body}</table></section>`)
 await page.screenshot({path:file,quality:88})
 truth.push({file,lang:hi?'hi':'en',hand,angle,blur,rows:items.map((d,j)=>({code:d.code,date:dates[j]}))})
}
await browser.close()
fs.writeFileSync("truth.json",JSON.stringify(truth,null,2))
const out=fs.existsSync("predictions.json")?JSON.parse(fs.readFileSync("predictions.json","utf8")):{}
let failures=0
for(const {file} of truth){
 if(file in out)continue
 try{
 for(let attempt=0;attempt<3;attempt++)try{
 const rows=await generate(cardPrompt,cardSchema,[{mimeType:"image/jpeg",data:fs.readFileSync(file).toString("base64")}])
 out[file]=rows.map(row=>({...row,code:match(row,schedule.map(i=>i.code))}))
 fs.writeFileSync('predictions.json',JSON.stringify(out,null,2));console.log(file,rows.length);break
 }catch(e){if(attempt===2||e.message==='provider 429')throw e; await new Promise(resolve=>setTimeout(resolve,12000))}
 }catch(e){console.log('evaluation stopped',/^provider \d+$/.test(e.message)?e.message:'invalid output or transport');if(++failures>=2||e.message==='provider 429')break}
 await new Promise(resolve=>setTimeout(resolve,13000))
}
