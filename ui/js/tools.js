/* Reels Factory Pro — tools.js: الأدوات: اختصارات، صوت/موسيقى WAV، مؤثرات، إضافة مقاطع، قص
   وحدة كلاسيكية (بلا bundler): كتتحمل بالترتيب وكتشارك النطاق العام،
   بحال بنية المحررات الاحترافية مقسمة طبقات — كودنا الخاص، بلا نسخ من أي تطبيق. */
const SHORTCUTS=[
 {id:"music",icon:"🎵",name:"موسيقى",track:4,options:[
   ["🎵 موسيقى هادئة","داخلية · بلا إنترنت · بلا مفتاح","offlineMusic:هادئة"],
   ["🎉 موسيقى فرحة","داخلية · بلا إنترنت · بلا مفتاح","offlineMusic:مرحة"],
   ["🔥 موسيقى حماسية","داخلية · بلا إنترنت · بلا مفتاح","offlineMusic:حماسية"],
   ["🌙 موسيقى رمضانية","داخلية · بلا إنترنت · بلا مفتاح","offlineMusic:رمضانية"],
   ["📂 استورد موسيقى/صوت","من هاتفك","importAudio"],
   ["🤖 ولّد موسيقى بالذكاء","بمفتاح قسم الموسيقى","ai"],
   ["🎙️ تعليق صوتي بالذكاء","نص إلى صوت","ai"],
   ["🔉 خفض تحت الصوت","Auto-ducking","own"]]},
 {id:"text",icon:"Aa",name:"نص",track:2,options:[
   ["✍️ نص ديالي","عنوان ولا سطر على الشاشة","own"],
   ["🤖 نص مقترح بالذكاء","على حساب الكابشن","ai"],
   ["🖼️ نص إلى صورة","غلاف ولا بطاقة","textImage"]]},
 {id:"caption",icon:"CC",name:"كابشن",track:1,options:[
   ["✍️ اكتب كابشن ديالي","بنفسك، كلمة بكلمة","own"],
   ["🤖 كابشن بالذكاء","من السيناريو/الصوت","ai"],
   ["📂 استورد SRT","ملف ترجمة جاهز","importCaption"]]},
 {id:"generate",icon:"🤖",name:"توليد",track:0,options:[
   ["🤖 ولّد فيديو بالذكاء","بمفتاح قسم الفيديو","ai"],
   ["✍️ نص إلى فيديو","اكتب النص وولّد مشهد","textVideo"],
   ["🖼️ صورة إلى فيديو","حرّك صورة عندك","imageVideo"],
   ["🎨 نص إلى صورة","غلاف ولا مشهد","textImage"]]},
 {id:"files",icon:"📁",name:"ملفات",track:0,options:[
   ["🎞️ فيديو من هاتفي","من المعرض مباشرة","importVideo"],
   ["🎵 صوت من هاتفي","موسيقى ولا تسجيل","importAudio"],
   ["🗄️ من الأصول","اللي محفوظ عندك","assets"]]},
 {id:"cut",icon:"✂️",name:"قص",track:0,options:[
   ["✂️ قص عادي","حدد البداية والنهاية بنفسك","cutNormal"],
   ["🤖 قص بالذكاء: حذف الصمت","يكشف السكوت ويقترح حذفه","cutSilence"],
   ["🤖 قص بالذكاء: تقسيم مشاهد","يقسم الفيديو لمشاهد","cutScene"]]},
 {id:"effects",icon:"✨",name:"مؤثرات",track:3,options:[]},
 {id:"animate",icon:"🪄",name:"فصل طبقات",track:3,options:[
   ["🪄 فصل الطبقات عبر Google Gemini","Google Gemini: خلفية نظيفة + عناصر شفافة","animate"],
   ["✨ تحريك العناصر","حركة جاهزة ولا مسار مخصص","animate"],
   ["✨ مؤثر حركة","Zoom / Flash / نبض","effects"]]},
 {id:"keyframes",icon:"◆",name:"نقاط الحركة",track:3,options:[
   ["◆ نقاط الحركة Keyframes","زوم داخل/خارج + تحريك العنصر","keyframes"]]},
 {id:"voice",icon:"🎙️",name:"صوت",track:4,options:[
   ["🎙️ تعليق صوتي بالذكاء","نص إلى صوت بمفتاح قسم الصوت","ai"],
   ["📂 استورد تسجيل صوتي","من هاتفك","importAudio"],
   ["🔉 خفض الموسيقى تحت الصوت","Auto-ducking","own"]]},
 {id:"video",icon:"🎞️",name:"فيديو",track:0,options:[
   ["📂 استورد فيديو","من المعرض","importVideo"],
   ["🤖 ولّد فيديو","بالذكاء الاصطناعي","ai"]]}
];
const AI_EFFECTS_LIST=["خلفية سينمائية 🤖","تحويل لكرتون 🎨","إضاءة ذهبية 🌅","مطر وبرق 🌧️","نار وشرر 🔥","نجوم متطايرة ⭐","تمويه خلفية بوكيه 📷","وجوه مضحكة 😂"];
const EFFECTS_LIST=["Zoom 🔍","Flash ⚡","نبض 💓","اهتزاز 📳","دوران 🔄","انزلاق ➡️","ظهور تدريجي 🌅","تشويش 📺","توهج ✨","أرقام منفجرة 🔢","قلب ❤️","تصفيق 👏"];
/* ===== صوت حقيقي: توليد WAV داخل الهاتف + تشغيل + حفظ في الأصول ===== */
let timelineAudio=null,timelineAudioURL=null;
function timelineAudioClips(){
  ensureProject();
  return current.tracks.filter(tr=>!tr.hidden&&!tr.muted).flatMap(tr=>tr.clips).filter(c=>c&&(c.kind==="music"||c.kind==="sfx"||c.kind==="audio"));
}
function stopTimelineAudio(){
  if(timelineAudio){try{timelineAudio.pause()}catch(e){}timelineAudio=null}
  if(timelineAudioURL){URL.revokeObjectURL(timelineAudioURL);timelineAudioURL=null}
  if(window.speechSynthesis)try{speechSynthesis.cancel()}catch(e){}
}
function wavBlob(samples,sampleRate){
  const n=samples.length,buf=new ArrayBuffer(44+n*2),v=new DataView(buf);
  const wstr=(o,t)=>{for(let i=0;i<t.length;i++)v.setUint8(o+i,t.charCodeAt(i))};
  wstr(0,"RIFF");v.setUint32(4,36+n*2,true);wstr(8,"WAVEfmt ");v.setUint32(16,16,true);
  v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,sampleRate,true);
  v.setUint32(28,sampleRate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);
  wstr(36,"data");v.setUint32(40,n*2,true);
  for(let i=0;i<n;i++){const x=Math.max(-1,Math.min(1,samples[i]));v.setInt16(44+i*2,x*32767,true)}
  return new Blob([buf],{type:"audio/wav"});
}
function makeMusicBlob(sec=8,mood="هادئة",volume=.5){
  sec=Math.max(2,Math.min(60,+sec||8));
  const sr=22050,n=Math.floor(sr*sec),out=new Float32Array(n);
  const roots={"هادئة":[261.63,329.63,392,493.88],"حماسية":[293.66,369.99,440,587.33],
    "رمضانية":[220,261.63,329.63,392],"مرحة":[329.63,392,493.88,587.33]};
  const scale=roots[mood]||roots["هادئة"],beat=mood==="حماسية"?.42:.62;
  const melody=[0,1,2,1,3,2,1,0,1,2,3,2,1,0,1,2];
  for(let i=0;i<n;i++){
    const t=i/sr,step=Math.floor(t/beat),lt=t-step*beat;
    const f=scale[melody[step%melody.length]%scale.length];
    const env=Math.min(1,lt*18)*Math.exp(-lt*2.4);
    const bass=scale[step%2?0:2]/2;
    out[i]=volume*(.55*Math.sin(2*Math.PI*f*t)+.18*Math.sin(2*Math.PI*f*2*t))*env
          +volume*.28*Math.sin(2*Math.PI*bass*t)*Math.min(1,lt*10)*Math.exp(-lt*1.4);
    const fade=Math.min(1,t*4,(sec-t)*2);out[i]*=Math.max(0,fade);
  }
  return wavBlob(out,sr);
}
function makeSfxBlob(kind="تنبيه",sec=2){
  sec=Math.max(1,Math.min(10,+sec||2));
  const sr=22050,n=Math.floor(sr*sec),out=new Float32Array(n);
  for(let i=0;i<n;i++){
    const t=i/sr;let x=0;
    if(kind.includes("انفجار"))x=(Math.random()*2-1)*Math.exp(-t*4)*.8+Math.sin(2*Math.PI*(90-40*t)*t)*Math.exp(-t*3)*.6;
    else if(kind.includes("تصفيق"))x=(Math.random()*2-1)*(Math.exp(-((t%0.28))*22))*.55;
    else if(kind.includes("صفارة"))x=Math.sin(2*Math.PI*(900+500*Math.sin(2*Math.PI*7*t))*t)*.35*Math.min(1,t*8)*Math.exp(-t*.7);
    else x=Math.sin(2*Math.PI*(t<.35?880:1318)*t)*.4*Math.exp(-t*1.8);
    out[i]=x*Math.min(1,(sec-t)*5);
  }
  return wavBlob(out,sr);
}
async function getAssetBlob(id){
  if(!db)await openDB();
  if(!db)throw new Error("قاعدة الأصول ما تفتحاتش");
  return new Promise((res,rej)=>{
    const r=db.transaction("assets").objectStore("assets").get(id);
    r.onsuccess=()=>r.result&&r.result.blob?res(r.result.blob):rej(new Error("الأصل ما تلقاش في الهاتف"));
    r.onerror=()=>rej(new Error("تعذر قراءة الأصل"));
  });
}
async function getClipAudioBlob(c){
  if(c.assetId)return getAssetBlob(c.assetId);
  if(c.kind==="music")return makeMusicBlob(c.sec||8,c.mood||"هادئة",c.volume??.5);
  if(c.kind==="sfx")return makeSfxBlob(c.sfx||c.label,c.sec||2);
  throw new Error("هاد المقطع ما عندوش ملف صوت محفوظ");
}
async function playClipAudio(c){
  stopTimelineAudio();
  const blob=await getClipAudioBlob(c);
  if(!blob||!blob.size)throw new Error("ملف الصوت خاوي");
  timelineAudioURL=URL.createObjectURL(blob);
  timelineAudio=new Audio(timelineAudioURL);
  timelineAudio.volume=Math.max(.05,Math.min(1,c.volume??.8));
  timelineAudio.onended=stopTimelineAudio;
  await timelineAudio.play();
  return true;
}
function playTimelineMusic(){
  const m=timelineAudioClips().find(c=>c.kind==="music")||timelineAudioClips()[0];
  if(m)playClipAudio(m).catch(()=>{});
}
function speakText(text){
  const t=String(text||"").replace(/^[^:：]{1,30}[:：]\s*/,"").trim();
  if(!t)throw new Error("ما كاين حتى نص للتعليق الصوتي");
  if(!window.speechSynthesis)throw new Error("التعليق الصوتي ما مدعومش في هاد الجهاز");
  speechSynthesis.cancel();
  const u=new SpeechSynthesisUtterance(t);u.lang="ar-MA";u.rate=.92;
  speechSynthesis.speak(u);return true;
}
async function createMusicClip({label,sec=8,mood="هادئة",volume=.5,icon="🎵",name="موسيقى"}={}){
  const blob=makeMusicBlob(sec,mood,volume);
  if(!blob.size)throw new Error("توليد الموسيقى خرج خاوي");
  const file=new File([blob],"موسيقى-"+mood+"-"+Date.now()+".wav",{type:"audio/wav"});
  let assetId=null;try{assetId=await saveAsset(file,"موسيقى")}catch(e){/* الموسيقى كتتولد من جديد من mood/sec عند التشغيل */}
  return addOwnTrack(icon,name,label||("موسيقى "+mood),sec,
    {kind:"music",mood,volume,assetId,audioName:file.name});
}
async function createSfxClip({label,sec=2,sfx="تنبيه"}={}){
  const blob=makeSfxBlob(sfx,sec);
  const file=new File([blob],"مؤثر-"+sfx+"-"+Date.now()+".wav",{type:"audio/wav"});
  let assetId=null;try{assetId=await saveAsset(file,"مؤثر")}catch(e){}
  return addOwnTrack("🔊","مؤثر صوتي",label||sfx,sec,{kind:"sfx",sfx,assetId,volume:.85});
}
function applyVisualEffect(name){
  const v=$("preview"),wrap=document.querySelector(".previewWrap");
  if(!v||!wrap)throw new Error("المعاينة ما تلقاتش");
  v.style.filter="";wrap.style.animation="none";void wrap.offsetWidth;
  const n=String(name);
  if(n.includes("Zoom")||n.includes("تكبير"))wrap.style.animation="anZoom 1.2s ease both";
  else if(n.includes("Flash"))wrap.style.animation="anFade .35s ease 3";
  else if(n.includes("نبض"))wrap.style.animation="anPulse .7s ease 3";
  else if(n.includes("اهتزاز"))wrap.style.animation="anSlide .18s ease 6 alternate";
  else if(n.includes("دوران"))wrap.style.animation="anSpin 1s ease both";
  else if(n.includes("انزلاق"))wrap.style.animation="anSlide .8s ease both";
  else if(n.includes("تشويش"))v.style.filter="contrast(1.5) saturate(2) hue-rotate(35deg)";
  else if(n.includes("توهج")||n.includes("ذهبية"))v.style.filter="brightness(1.15) saturate(1.35) sepia(.25)";
  else if(n.includes("كرتون"))v.style.filter="saturate(1.8) contrast(1.25)";
  else if(n.includes("بوكيه")||n.includes("تمويه"))v.style.filter="blur(1.5px) brightness(1.08)";
  else wrap.style.animation="anFade .8s ease both";
  return true;
}
function revealClip(ti){
  const det=$("timelineDetails");if(det)det.open=true;
  const show=()=>{
    const el=document.querySelector('[data-track="'+ti+'"]');if(!el)return;
    const tl=$("timeline");
    if(tl){tl.classList.add("revealExpand");
      tl.scrollTop=Math.max(0,el.offsetTop-tl.offsetTop-8);
      try{tl.scrollLeft=0}catch(e){}}
    el.classList.add("revealFlash");el.dataset.revealed="1";el.dataset.visible="1";
    const clipEl=el.querySelector("[data-clip]");
    if(clipEl){clipEl.dataset.revealed="1";clipEl.dataset.visible="1";
      try{clipEl.scrollIntoView({behavior:"smooth",block:"nearest",inline:"start"})}catch(e){}}
    setTimeout(()=>el.classList.remove("revealFlash"),3200);
  };
  show();requestAnimationFrame(show);setTimeout(show,120);setTimeout(show,420);
}
function addOwnTrack(icon,name,label,sec=4,extra){
  ensureProject();
  current.tracks.forEach(tr=>{tr.applied=false;tr.clips.forEach(c=>delete c._new)});
  const cleanLabel=String(label||"").replace(/\s+/g," ").trim();
  const clip=Object.assign({id:"c"+Date.now()+"_"+Math.random().toString(36).slice(2,7),
    icon,name,label:(icon+" "+cleanLabel).slice(0,64),sec:Math.max(1,+sec||4),_new:true},extra||{});
  const track={name:icon+" "+name,cls:"t"+(1+current.tracks.length%5),own:true,applied:true,clips:[clip]};
  current.tracks.push(track);
  const ti=current.tracks.length-1;selClip=[ti,0];
  saveProjects();loadTimeline();
  const el=document.querySelector('[data-track="'+ti+'"]');
  const needle=clip.label.slice(0,18).replace(/\s+/g," ");
  if(!el||!el.textContent.replace(/\s+/g," ").includes(needle))
    throw new Error("المقطع ما بانش في التايملاين");
  revealClip(ti);
  return {trackIndex:ti,clip,track};
}
function addClip(track,label,sec=4,icon,name,extra){
  ensureProject();
  const ti=Math.max(0,Math.min(track,current.tracks.length-1));
  const base=current.tracks[ti];
  if(!base)return addOwnTrack(icon||"✨",name||"خاصية",label,sec,extra);
  current.tracks.forEach(tr=>{tr.applied=false;tr.clips.forEach(c=>delete c._new)});
  const cleanLabel=String(label||"").replace(/\s+/g," ").trim();
  const ic=icon||"✨";
  const displayLabel=cleanLabel.startsWith(ic)?cleanLabel.slice(0,64):(ic+" "+cleanLabel).slice(0,64);
  const clip=Object.assign({
    id:"c"+Date.now()+"_"+Math.random().toString(36).slice(2,7),
    icon:ic,name:name||"خاصية",label:displayLabel,
    sec:Math.max(0.5,+sec||4),_new:true
  },extra||{});
  base.clips.push(clip);
  base.applied=true;
  base.hidden=false;
  const ci=base.clips.length-1;
  selClip=[ti,ci];
  saveProjects();loadTimeline();
  revealClip(ti);
  return {trackIndex:ti,clip,track:base};
}
async function analyzeSilence(){
  if(!mainVideoFile)return null;
  if(mainVideoFile.size&&mainVideoFile.size>80*1024*1024)return null;
  let ctx=null;
  try{
    const buf=await mainVideoFile.arrayBuffer();
    ctx=new (window.AudioContext||window.webkitAudioContext)();
    const audio=await ctx.decodeAudioData(buf.slice(0));
    const ch=audio.getChannelData(0),sr=audio.sampleRate,win=Math.floor(sr*0.25);
    const silent=[];let start=null;
    for(let i=0;i<ch.length;i+=win){
      let sum=0;const end=Math.min(ch.length,i+win);
      for(let j=i;j<end;j+=40)sum+=ch[j]*ch[j];
      const rms=Math.sqrt(sum/Math.max(1,(end-i)/40));
      const t=i/sr;
      if(rms<0.012){if(start===null)start=t}
      else{if(start!==null&&t-start>=0.6)silent.push([+start.toFixed(1),+t.toFixed(1)]);start=null}
    }
    if(start!==null&&audio.duration-start>=0.6)silent.push([+start.toFixed(1),+audio.duration.toFixed(1)]);
    return silent;
  }catch(e){return null}
  finally{if(ctx){try{await ctx.close()}catch(e){}}}
}
function openCut(action){
  const v=$("preview"),dur=v.duration||0,cur=v.currentTime||0;
  if(action==="cutNormal"){
    openModal("✂️ قص عادي",
      "<p>حدد منين يبدا المقطع وفين يسالي. القص كيتسجل في مسارو لتحت التايملاين وما كيمسحش الأصلي.</p>"+
      "<label>البداية بالثواني<input type='number' id='cutStart' min='0' step='0.1' value='"+cur.toFixed(1)+"'></label>"+
      "<label>النهاية بالثواني<input type='number' id='cutEnd' min='0' step='0.1' value='"+(dur?dur.toFixed(1):"10")+"'></label>"+
      "<button class='btn sky' id='cutApply' style='width:100%'>✂️ طبّق القص</button>");
    $("cutApply").onclick=()=>{
      const a=Math.max(0,+$("cutStart").value||0),b=Math.max(a+0.1,+$("cutEnd").value||a+1);
      addOwnTrack("✂️","قص","قص عادي "+a.toFixed(1)+"–"+b.toFixed(1)+"ث",Math.max(1,Math.round(b-a)),{cut:{mode:"normal",start:a,end:b}});
      closeModal();toast("تطبق القص وبان في مسارو ✂️")};
    return;
  }
  const isSilence=action==="cutSilence";
  runGeneration(isSilence?"قص بالذكاء: حذف الصمت":"قص بالذكاء: تقسيم مشاهد",
    isSilence?["كنسمع الصوت","كنكشف بلايص السكوت","كنقترح القص","كنحفظ في التايملاين"]:["كنشوف الفيديو","كنكشف تبدال المشاهد","كنقسم المقاطع","كنحفظ في التايملاين"],
    async()=>{
      if(isSilence){
        const silent=await analyzeSilence();
        if(silent&&silent.length){
          silent.slice(0,8).forEach(r=>addOwnTrack("✂️","قص بالذكاء","حذف صمت "+r[0]+"–"+r[1]+"ث",Math.max(1,Math.round(r[1]-r[0])),{cut:{mode:"silence",start:r[0],end:r[1]}}));
          toast("تلقاو "+silent.length+" بلايص سكوت ✂️");
        }else{
          throw new Error(silent?"ما تلقى حتى سكوت طويل — ما تزاد حتى قص":"خاص فيديو بصوت باش نحلل السكوت");
        }
      }else{
        if(!dur)throw new Error("جيب فيديو أولاً باش نقسموه لمشاهد");const total=dur,n=Math.max(2,Math.min(6,Math.round(total/5))),step=total/n;
        for(let i=0;i<n;i++)addOwnTrack("✂️","قص بالذكاء","مشهد "+(i+1)+" "+(i*step).toFixed(1)+"–"+((i+1)*step).toFixed(1)+"ث",Math.max(1,Math.round(step)),{cut:{mode:"scene",start:+(i*step).toFixed(1),end:+((i+1)*step).toFixed(1)}});
        toast("تقسم لـ"+n+" مشاهد 🎬");
      }
    });
}
function shortcutAction(sc,action,label){
  /* v0.1.24: الأفعال اللي كيحلو لوحة جديدة (كتابة/Keyframes/تحريك/قص/مؤثرات/أصول/صور)
     كتعوض اللوحة القديمة بلا ما نسدوها قبل — «سد + فتح» كان كيرمي جوج عمليات
     متسابقة على history (back من بعد pushState) فالتاريخ كيتخبط: من بعد
     «تطبيق» ولا ✕ كيدوز history.back() للصفحة اللي قبل التطبيق (فراغ/خروج)،
     وزر الرجوع ديال أندرويد كيبقى بلا تأثير. غير الأفعال بلا لوحة (استيراد،
     موسيقى داخلية…) كيسدو اللوحة */
  const opensModal=["own","ai","textVideo","textImage","keyframes","animate","cutNormal","cutSilence","cutScene","effects","assets","imageVideo"].includes(action);
  if(!opensModal)closeModal();
  if(action.startsWith("offlineMusic:")){const mood=action.split(":")[1];
    runGeneration("موسيقى "+mood+" داخلية",["كنولّد الموسيقى في الهاتف","كنحفظها في الأصول","كنزيدها للتايملاين"],async()=>{
      const sec=projectDurationSec();const r=await createMusicClip({label:"موسيقى "+mood,sec,mood,volume:.5,icon:"🎵",name:"موسيقى"});
      try{await playClipAudio(r.clip)}catch(e){}
      revealClip(r.trackIndex);
      toast("تزادت الموسيقى "+mood+" ("+sec+"ث على قد المشروع) وبانت في التايملاين 🎵");return r});return}
  if(action==="importVideo"){$("mainVideo").click();return}
  if(action==="assets"){openAssetsSheet();return}
  if(action==="keyframes"){openKeyframes();return}
  if(action==="animate"){openAnimateSheet();return}
  if(action==="cutNormal"||action==="cutSilence"||action==="cutScene"){openCut(action);return}
  if(action==="effects"){openShortcut(SHORTCUTS.find(x=>x.id==="effects"));return}
  if(action==="importCaption"||action==="importAudio"){
    const inp=document.createElement("input");inp.type="file";
    inp.accept=action==="importCaption"?".srt,.txt,text/plain":"audio/*";
    inp.onchange=async()=>{const f=inp.files[0];if(!f)return;
      try{
        const assetId=await saveAsset(f,action==="importCaption"?"مؤثر":"صوت");
        if(action==="importCaption"){
          const raw=await f.text();
          const blocks=raw.replace(/\r/g,"").split(/\n\s*\n/).map(b=>b.trim()).filter(Boolean);
          const parseSrtT=s=>{const m=String(s).match(/(\d+):(\d+):(\d+)[,.](\d+)/);return m?(+m[1]*3600+ +m[2]*60+ +m[3]+ +m[4]/1000):0};
          let added=0,firstTxt="";
          blocks.slice(0,30).forEach(blk=>{
            const lines=blk.split("\n").map(x=>x.trim()).filter(Boolean);
            const tIdx=lines.findIndex(x=>x.includes("-->"));
            if(tIdx<0)return;
            const [s1,s2]=lines[tIdx].split("-->");
            const start=Math.round(parseSrtT(s1)*10)/10,end=Math.round(parseSrtT(s2)*10)/10;
            const txt=lines.slice(tIdx+1).join(" ").trim();
            if(!txt)return;
            if(!firstTxt)firstTxt=txt;
            addClip(sc.track,txt.slice(0,48),Math.max(0.5,end-start),sc.icon,sc.name,{kind:"caption",text:txt,start,assetId});
            added++;
          });
          if(!added){
            const text=raw.slice(0,500).trim()||f.name;
            addClip(sc.track,text.slice(0,48),5,sc.icon,sc.name,{kind:"caption",text,assetId});
            firstTxt=text.split(/\n/).filter(x=>x&&!/^\d+$/.test(x)&&!x.includes("-->"))[0]||f.name;
          }
          setPreviewCaption(firstTxt);
        }else{
          const tmpUrl=URL.createObjectURL(f);
          const dur=await new Promise(res=>{const a=new Audio(tmpUrl);
            const fin=v=>{try{URL.revokeObjectURL(tmpUrl)}catch(e){}res(v)};
            a.onloadedmetadata=()=>fin(Math.max(1,Math.round(a.duration||5)));a.onerror=()=>fin(5)});
          const r=addClip(sc.track,"صوت: "+f.name,dur,sc.icon,sc.name,{kind:"audio",assetId,volume:.9});
          await playClipAudio(r.clip);
        }
        toast("تزاد وبان في التايملاين ✅");
      }catch(e){toast("⚠️ "+e.message)}};
    inp.click();return;
  }
  if(action==="imageVideo"){openAnimateSheet();return}
  /* own / ai / textVideo / textImage: لوحة صغيرة بلا هبوط لتحت */
  const isAI=action==="ai"||action==="textVideo"||action==="textImage";
  openModal(sc.icon+" "+label,
    "<label>"+(isAI?"شنو بغيتي يتولد؟":"اكتب هنا")+"<textarea id='scText' rows='3' placeholder='مثال: السوق عامر والثمن تبدل…'></textarea></label>"+
    "<label>المدة بالثواني<input type='number' id='scSec' value='5' min='1' max='60'></label>"+
    "<button class='btn sky' id='scApply' style='width:100%'>"+(isAI?"🤖 ولّد وزيد للتايملاين":"✅ زيد للتايملاين")+"</button>"+
    (isAI?"<p class='small'>التوليد كيستعمل مفتاح القسم من مركز المفاتيح، والنتيجة كتحفظ في الأصول.</p>":""));
  setTimeout(()=>{const t=$("scText");if(t)try{t.focus({preventScroll:true})}catch(e){t.focus()}},120);
  $("scApply").onclick=()=>{
    const txt=($("scText").value||"").trim(),sec=Math.max(1,+$("scSec").value||5);
    const clipLabel=txt||sc.name;
    const isVoiceMenu=sc.id==="voice"||label.includes("تعليق");
    const section=isVoiceMenu?"voice"
      :sc.id==="music"?"music"
      :sc.id==="caption"||sc.id==="text"?"text"
      :action==="textImage"?"image":"video";
    if(isAI){try{requireAI(section)}catch(e){toast("⚠️ "+e.message);return}}
    closeModal();
    runGeneration(label,GEN_STAGES,async()=>{
      if(isAI&&sc.id==="music"&&label.includes("موسيقى")){
        const plan=await geminiText("music","أنت ملحن. اقترح مزاجاً واحداً فقط من: هادئة، حماسية، رمضانية، مرحة، لموسيقى خلفية فيديو قصير حول: "+(txt||"أخبار السوق")+". جاوب بكلمة المزاج فقط.");
        const mood=["حماسية","رمضانية","مرحة","هادئة"].find(m=>plan.text.includes(m))||"هادئة";
        const r=await createMusicClip({label:"موسيقى Gemini ("+plan.model+"): "+mood,sec:Math.max(sec,6),mood,volume:.5,icon:"🎵",name:"موسيقى"});
        try{await playClipAudio(r.clip)}catch(e){}
        toast("Gemini اختار المزاج وتولدات الموسيقى 🎵");return r;
      }
      if(isAI&&isVoiceMenu){
        if(!txt)throw new Error("اكتب نص التعليق الصوتي أولاً");
        const v=await geminiVoice(txt);
        const r=addClip(5,"Gemini: "+txt,sec,"🎙️","تعليق صوتي",{kind:"audio",assetId:v.assetId,text:txt,model:v.model,volume:.95});
        try{await playClipAudio(r.clip)}catch(e){}
        toast("تولد التعليق بصوت Gemini 🎙️");return r;
      }
      if((sc.id==="music"||sc.id==="voice")&&label.includes("خفض")){
        const r=addClip(4,"خفض الموسيقى تحت الصوت",sec,"🔉","موسيقى",{kind:"ducking",amount:70});
        timelineAudioClips().forEach(c=>{if(c.kind==="music")c.volume=.22});saveProjects();loadTimeline();
        toast("تطبق الخفض على موسيقى التايملاين 🔉");return r;
      }
      if(action==="textImage"){
        const img=await geminiImage("image","Vertical 9:16 poster/scene, bright, no watermark. Text/title: "+(txt||"أخبار السوق")+". Large clear Arabic title at top, empty bottom area.");
        const r=addOwnTrack("🖼️","صورة Gemini",txt||"صورة مولدة",sec,{kind:"image",text:txt,assetId:img.assetId,model:img.model});
        toast("تولدات الصورة بـGemini وتزادت 🖼️");return r;
      }
      if(isAI&&(action==="textVideo"||sc.id==="generate"||sc.id==="video")){
        if(!txt)throw new Error("اكتب وصف المشهد أولاً");
        const img=await geminiImage("video","Vertical 9:16 cinematic video scene still, bright daylight, full-body characters standing, empty bottom third, no text, no watermark. Scene: "+txt);
        const r=addOwnTrack("🎞️","مشهد Gemini",txt,sec,{kind:"image",text:txt,assetId:img.assetId,model:img.model});
        setPreviewCaption(txt);applyVisualEffect("Zoom");
        toast("تولد المشهد بـGemini وتزاد للتايملاين 🎞️");return r;
      }
      if(isAI&&(sc.id==="caption"||sc.id==="text")){
        const src=txt||(current&&current.script)||"";
        if(!src)throw new Error("اكتب النص/السيناريو أولاً باش Gemini يصنع منو");
        const out=await geminiText("text",(sc.id==="caption"
          ?"صنع كابشن قصير بالدارجة المغربية من هاد النص، سطر واحد، بلا هاشتاغات:\n"
          :"اقترح عنوان/نص شاشة قصير بالدارجة المغربية، سطر واحد، على حساب هاد الكابشن:\n")+src);
        const line=out.text.split(/\n/).filter(Boolean)[0].slice(0,120);
        const r=addClip(sc.track,line,sec,sc.icon,sc.name,{kind:sc.id==="caption"?"caption":"text",text:line,model:out.model});
        setPreviewCaption(line);toast("صنع Gemini النص وتزاد للتايملاين 🤖");return r;
      }
      const kind=sc.id==="caption"?"caption":sc.id==="text"?"text":"feature";
      const r=addClip(sc.track,clipLabel,sec,sc.icon,sc.name,{kind,text:txt||clipLabel});
      if(kind==="caption"||kind==="text")setPreviewCaption(txt||clipLabel);
      toast("تزاد وبان في التايملاين ✅");return r;
    });
  };
}
async function createPosterClip(text,sec=4){
  const c=document.createElement("canvas");c.width=1080;c.height=1920;
  const x=c.getContext("2d"),g=x.createLinearGradient(0,0,0,1920);
  g.addColorStop(0,"#b91c1c");g.addColorStop(1,"#7f1d1d");x.fillStyle=g;x.fillRect(0,0,1080,1920);
  x.fillStyle="#f5c542";x.beginPath();x.arc(540,820,330,0,7);x.fill();
  x.font="260px system-ui";x.textAlign="center";x.fillText("☕",540,920);
  x.fillStyle="#fff";x.font="900 76px system-ui";
  const words=String(text).split(/\s+/);let line="",yy=180;
  for(const w of words){if(x.measureText(line+" "+w).width>900){x.fillText(line,540,yy);yy+=100;line=w}else line=line?line+" "+w:w}
  if(line)x.fillText(line,540,yy);
  const blob=await new Promise(r=>c.toBlob(r,"image/png"));
  if(!blob||!blob.size)throw new Error("تصاوب الصورة فشل");
  const file=new File([blob],"صورة-"+Date.now()+".png",{type:"image/png"});
  const assetId=await saveAsset(file,"صورة");
  return addOwnTrack("🖼️","صورة",text,sec,{kind:"image",text,assetId});
}

/* ===== البقاء في المحرر: لوحات من لتحت ===== */
