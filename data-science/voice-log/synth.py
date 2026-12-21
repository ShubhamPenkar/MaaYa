import ctypes as c, json,io,wave,base64,sys
from pathlib import Path
import espeakng_loader as loader

phrases={
'en':["Fed on the left","Right side feed","Gave a bottle","Baby fell asleep","Changed the nappy"],
'hi':["बाईं ओर दूध पिलाया","दाईं ओर दूध पिलाया","बोतल से दूध दिया","बच्ची सो गई","नैपी बदली"],
'mr':["डावीकडून दूध पाजलं","उजवीकडून दूध पाजलं","बाटलीने दूध दिलं","बाळ झोपलं","लंगोट बदलला"],
'hinglish':["लेफ्ट साइड फीड किया","राइट साइड फीड दिया","बॉटल फीड किया","बेबी सो गई","नैपी बदला"]}
times={'en':['just now','five minutes ago','twenty minutes ago'],'hi':['अभी','पाँच मिनट पहले','बीस मिनट पहले'],'mr':['आत्ता','पाच मिनिटांपूर्वी','वीस मिनिटांपूर्वी'],'hinglish':['अभी','फाइव मिनट पहले','ट्वेंटी मिनट पहले']}
labels=[]
for i in range(15):
 for lang,options in phrases.items():
    k=i%5
    text=times[lang][i//5]+' '+options[k]
    labels.append(dict(id=len(labels),lang=lang,text=text,kind=['feed','feed','feed','sleep','nappy'][k],side=['left','right','bottle',None,None][k],minutes_ago=[0,5,20][i//5]))
Path("labels.json").write_text(json.dumps(labels,ensure_ascii=False,indent=2),encoding="utf8")
lib=loader.load_library()
rate=lib.espeak_Initialize(2,0,str(Path(loader.get_data_path()).parent).encode(),0)
assert rate>0
parts=[]
@c.CFUNCTYPE(c.c_int,c.c_void_p,c.c_int,c.c_void_p)
def callback(samples,n,events):
 if samples and n:parts.append(c.string_at(samples,n*2))
 return 0
lib.espeak_SetSynthCallback(callback)
for r in labels:
 voice={'en':'en','hi':'hi','mr':'mr','hinglish':'hi'}[r['lang']]
 if lib.espeak_SetVoiceByName(voice.encode())!=0:raise RuntimeError(voice)
 raw=r['text'].encode('utf8')
 parts.clear()
 assert lib.espeak_Synth(raw,len(raw)+1,0,0,0,1,0,0)==0
 assert parts
 buf=io.BytesIO()
 with wave.open(buf,'wb') as w:
    w.setparams((1,2,rate,0,'NONE',''))
    w.writeframes(b''.join(parts))
 print(base64.b64encode(buf.getvalue()).decode())
lib.espeak_Terminate()
