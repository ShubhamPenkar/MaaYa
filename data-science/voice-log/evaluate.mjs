import process from "node:process"
import fs from "node:fs"
import console from "node:console"
import {execFileSync} from "node:child_process"
import {setTimeout as delay} from "node:timers/promises"
import {generate} from "../../src/modules/assist/gemini.ts"
import {voiceSchema,voicePrompt} from "../../src/modules/baby/voice.ts"
process.chdir("data-science/voice-log")
const wav=execFileSync(process.platform==="win32"?"../.venv/Scripts/python.exe":"../.venv/bin/python",["synth.py"],{maxBuffer:32e6,encoding:"utf8"}).trim().split(/\r?\n/)
if(wav.length!==60)throw Error("Missing samples")
const dest="batch.json"
const data=fs.existsSync(dest)?JSON.parse(fs.readFileSync(dest,"utf8")):{}
for(let i=0;i<60;i+=5){
 if(data[i])continue
 for(let attempt=0;attempt<5;attempt++){
 try{
 const results=await generate(voicePrompt+" Apply to each of these five independent clips separately. Return exactly five objects in input order.",voiceSchema.array(),wav.slice(i,i+5).map(audio=>({mimeType:"audio/wav",data:audio})))
 if(results.length!==5)throw Error()
 results.forEach((result,j)=>{data[i+j]=result})
 fs.writeFileSync(dest,JSON.stringify(data,null,2))
 console.log(i+5)
 break
 }catch(e){console.log(/^provider \d+$/.test(e.message)?e.message:"Invalid response");if(e.message==="provider 429")process.exit(1);await delay(4500)}
 }
 await delay(3800)
}
