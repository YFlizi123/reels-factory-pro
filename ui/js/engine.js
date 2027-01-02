/* Reels Factory Pro — engine.js: محرك المعاينة والفيديو الأصلي: كشف الحاوية، بدائل التشغيل، tauri-plugin-media-toolkit، مؤشر أحمر
   وحدة كلاسيكية (بلا bundler): كتتحمل بالترتيب وكتشارك النطاق العام،
   بحال بنية المحررات الاحترافية مقسمة طبقات — كودنا الخاص، بلا نسخ من أي تطبيق. */
function genericType(t){return !t||t==="application/octet-stream"||t==="binary/octet-stream"}
function mimeFromName(name,kind){
  const n=(name||"").toLowerCase();
  if(kind==="video"){
    if(/\.(mov|qt)(\.|$)/.test(n)||n.startsWith("mov."))return "video/quicktime";
    if(/\.webm(\.|$)/.test(n)||n.startsWith("webm."))return "video/webm";
    if(/\.mkv(\.|$)/.test(n)||n.startsWith("mkv."))return "video/x-matroska";
    if(/\.avi(\.|$)/.test(n)||n.startsWith("avi."))return "video/x-msvideo";
    if(/\.(mpg|mpeg)(\.|$)/.test(n))return "video/mpeg";
    if(/\.3gp(\.|$)/.test(n))return "video/3gpp";
    if(/\.(mp4|m4v)(\.|$)/.test(n)||n.startsWith("mp4.")||n.startsWith("m4v."))return "video/mp4";
    return "video/mp4";
  }
  if(/\.png(\.|$)/.test(n)||n.startsWith("png."))return "image/png";
  if(/\.webp(\.|$)/.test(n)||n.startsWith("webp."))return "image/webp";
  return "image/jpeg";
}
function typedBlob(file,kind,forceType){
  const type=forceType||(genericType(file.type)?mimeFromName(file.name,kind):file.type);
  if(!forceType&&!genericType(file.type))return file;
  return new Blob([file],{type});
}
/* v0.1.21: ملفات أندرويد بحال mp4.1000103369 بلا امتداد وبلا MIME —
   كنعرفو الحاوية الحقيقية من أول بايتات (ftyp/EBML/RIFF) ماشي من الاسم */
function sniffContainerBytes(b){
  const txt=(a,z)=>String.fromCharCode(...b.slice(a,z));
  if(b.length>=12&&txt(4,8)==="ftyp"){
    const brand=txt(8,12);
    if(brand.startsWith("qt"))return{mime:"video/quicktime",container:"MOV (QuickTime)",ext:"mov"};
    if(brand.startsWith("3gp")||brand.startsWith("3g2"))return{mime:"video/3gpp",container:"3GP",ext:"3gp"};
    return{mime:"video/mp4",container:"MP4 ("+brand.trim()+")",ext:"mp4"};
  }
  if(b.length>=4&&b[0]===0x1a&&b[1]===0x45&&b[2]===0xdf&&b[3]===0xa3)
    return{mime:"video/webm",container:"WebM/MKV (EBML)",ext:"webm"};
  if(b.length>=12&&txt(0,4)==="RIFF"&&txt(8,12)==="AVI ")
    return{mime:"video/x-msvideo",container:"AVI",ext:"avi"};
  if(b.length>=4&&txt(0,4)==="OggS")return{mime:"video/ogg",container:"Ogg",ext:"ogv"};
  if(b.length>=3&&txt(0,3)==="FLV")return{mime:"video/x-flv",container:"FLV",ext:"flv"};
  if(b.length>=4&&b[0]===0&&b[1]===0&&b[2]===1&&(b[3]===0xba||b[3]===0xb3))
    return{mime:"video/mpeg",container:"MPEG",ext:"mpg"};
  return null;
}
async function sniffContainer(file){
  try{
    const head=file.slice?file.slice(0,64):file;
    let buf;
    if(head.arrayBuffer)buf=await head.arrayBuffer();
    else buf=await new Promise((res,rej)=>{const r=new FileReader();
      r.onload=()=>res(r.result);r.onerror=rej;r.readAsArrayBuffer(head)});
    return sniffContainerBytes(new Uint8Array(buf));
  }catch(e){return null}
}
function fmtSize(n){if(!n&&n!==0)return "؟";
  if(n>=1048576)return (n/1048576).toFixed(1)+"MB";
  if(n>=1024)return Math.round(n/1024)+"KB";return n+"B"}
let mainVideoInfo=null; /* {name,size,type,sniffed} للتشخيص في رسالة الخطأ */
/* سلسلة بدائل المعاينة بالترتيب: غلاف بنوع الحاوية ← الأصلي ← video/* ← data URL */
function previewAttempts(file,info){
  const mime=(info&&info.sniffed&&info.sniffed.mime)||
    (genericType(file.type)?mimeFromName(file.name,"video"):file.type);
  const list=[
    {label:"نوع "+mime,make:async()=>URL.createObjectURL(new Blob([file],{type:mime}))},
    {label:"الملف الأصلي",make:async()=>URL.createObjectURL(file)},
    {label:"video/*",make:async()=>URL.createObjectURL(new Blob([file],{type:"video/*"}))},
  ];
  if(mime!=="video/mp4")list.push({label:"نوع video/mp4",
    make:async()=>URL.createObjectURL(new Blob([file],{type:"video/mp4"}))});
  if(file.size&&file.size<50*1048576)list.push({label:"data URL",
    make:()=>new Promise((res,rej)=>{const r=new FileReader();
      r.onload=()=>{let u=String(r.result||"");
        if(u.startsWith("data:;")||u.startsWith("data:application/octet-stream"))
          u="data:"+mime+u.slice(u.indexOf(";"));
        res(u)};
      r.onerror=()=>rej(new Error("FileReader"));r.readAsDataURL(file)})});
  return list;
}
function frameBrightness(v){
  try{const c=document.createElement("canvas");c.width=32;c.height=32;
    const x=c.getContext("2d");x.drawImage(v,0,0,32,32);
    const d=x.getImageData(0,0,32,32).data;let sum=0;
    for(let i=0;i<d.length;i+=4)sum+=d[i]+d[i+1]+d[i+2];
    return sum/(d.length/4*3)}catch(e){return -1}
}
function capturePoster(v){
  try{
    if(!v.videoWidth||!v.videoHeight)return false;
    if(frameBrightness(v)<4)return false; /* ما نغطيوش الفيديو بصورة سوداء */
    const c=document.createElement("canvas");
    const scale=Math.min(1,540/v.videoWidth);
    c.width=Math.max(2,Math.round(v.videoWidth*scale));
    c.height=Math.max(2,Math.round(v.videoHeight*scale));
    c.getContext("2d").drawImage(v,0,0,c.width,c.height);
    const img=$("previewPoster");img.src=c.toDataURL("image/jpeg",.82);img.style.display="block";
    return true;
  }catch(e){return false}
}
let previewRetry=0,previewGen=0,previewReady=false;
function previewStatusReady(v){
  const status=$("previewStatus");
  if(v.videoWidth&&isFinite(v.duration)&&v.duration>0){
    previewReady=true;previewRetry=0;
    status.textContent="✅ الفيديو واجد: "+Math.round(v.duration)+" ثانية • "+v.videoWidth+"×"+v.videoHeight+" — اضغط ▶️";
    try{ensureProject();const mv=mainVideoClip();
      if(mv){mv.srcSec=Math.round(v.duration*10)/10;
        if(videoClipsInOrder().length<=1&&!mv.trimStart&&Math.abs((mv.sec||0)-v.duration)>0.6&&!mv._trimmed)
          mv.sec=Math.round(v.duration*10)/10;
        saveProjects();loadTimeline()}}catch(e){}
    return true}
  return false;
}
async function showPreviewFrame(v,gen){
  try{if(isFinite(v.duration)&&v.duration>0.3&&v.currentTime<0.05)
    v.currentTime=Math.min(0.15,v.duration/10)}catch(e){}
  await new Promise(r=>setTimeout(r,220));
  if(gen!==previewGen)return;
  if(!capturePoster(v))$("previewPoster").style.display="none";
  previewStatusReady(v);
}
/* معالجات ثابتة مرة وحدة بـ addEventListener: حتى حاجة (تصدير/إعادة تهيئة)
   ما كتعاودش تكتب فوقها وتمسحها، وهو سبب محتمل لمعاينة سوداء في v0.1.13 */
(function bindPreviewEvents(){
  const v=$("preview");if(!v||v._rfpBound)return;v._rfpBound=true;
  v.addEventListener("loadedmetadata",()=>{previewStatusReady(v);showPreviewFrame(v,previewGen)});
  /* v0.1.24: ملفات بلا مدة معلنة (WebM من MediaRecorder، تسجيلات ناقصة) كتقرا
     duration=Infinity فالمعاينة عمرها ما كانت كتعلن «واجد» وكتطلع التحذير —
     Chromium كيحسب المدة الحقيقية إلا قلبنا لوقت خيالي؛ من بعد كنرجعو للبداية */
  let probingDuration=false;
  v.addEventListener("durationchange",()=>{
    if(!v.src||!mainVideoFile||isFinite(v.duration)||probingDuration)return;
    probingDuration=true;
    const onTU=()=>{if(!isFinite(v.duration))return;probingDuration=false;v.removeEventListener("timeupdate",onTU);
      if(v.paused&&v.currentTime>0.5)try{v.currentTime=0}catch(e){}};
    v.addEventListener("timeupdate",onTU);
    try{v.currentTime=1e101}catch(e){probingDuration=false;v.removeEventListener("timeupdate",onTU)}});
  v.addEventListener("loadeddata",()=>showPreviewFrame(v,previewGen));
  v.addEventListener("canplay",()=>{previewStatusReady(v);if(v.paused)capturePoster(v)});
  v.addEventListener("play",()=>{$("previewPoster").style.display="none";previewStatusReady(v)});
  v.addEventListener("pause",()=>{if(v.currentTime>0.05)capturePoster(v)});
  v.addEventListener("error",()=>{
    if(!mainVideoFile&&!enginePath)return;
    if(v.readyState>=2&&v.videoWidth){previewStatusReady(v);return} /* خطأ عابر */
    retryPreview("error");
  },true);
})();
let previewAttemptList=[],previewAttemptIdx=0;
async function applyPreviewAttempt(idx,gen){
  const v=$("preview"),status=$("previewStatus");
  const att=previewAttemptList[idx];if(!att)return false;
  previewAttemptIdx=idx;previewRetry=idx;
  status.textContent="⏳ كنجهز المعاينة… ("+att.label+")";
  let url;
  try{url=await att.make()}catch(e){return false}
  if(gen!==previewGen){if(url&&url.startsWith("blob:"))URL.revokeObjectURL(url);return false}
  const oldURL=mainVideoURL;
  mainVideoURL=url;window.__rfpMainVideo=mainVideoFile;
  v.src=url;v.load();
  if(oldURL&&oldURL.startsWith("blob:")&&oldURL!==url)
    setTimeout(()=>URL.revokeObjectURL(oldURL),4000);
  primePreview(v,gen);
  return true;
}

/* ===== v0.1.22 محرك الفيديو الأصلي (tauri-plugin-media-toolkit) =====
   الأوامر الموثقة: plugin:media-toolkit|select_media_file / get_media_info /
   convert، وحدث media-toolkit://progress. في المتصفح/سطح المكتب بلا محرك
   كنقولوها بوضوح. */
let enginePath=null,engineBusy=false;
/* v0.1.24: محاولة تحويل وحدة فقط لكل فيديو (engineTried) + علامة نجاحها (engineOk) +
   معلومات الكوديك ديالها — قبل كان previewFailFinal كيعاود كيحوّل نتيجة التحويل نفسها بلا نهاية */
let engineTried=false,engineOk=false,engineInfo=null,engineCleaned=false;
/* v0.1.24: cleanup_cache ديال البلاغين ما كانت كتستعملش أبداً، فكل اختيار + تحويل كيخلي
   نسخة كاملة من الفيديو في الكاش للأبد. دابا كيتنضفو الملفات القدماء (24 ساعة على حساب
   cacheMaxAgeHours) في البداية ومن بعد كل تحويل ناجح */
function engineCleanup(force){
  if(!engineAvailable()||(engineCleaned&&!force))return;
  engineCleaned=true;
  engineInvoke("cleanup_cache").catch(()=>{engineCleaned=false})}
function engineReset(){engineTried=false;engineOk=false}
/* v0.1.23 إصلاح زر المحرك الصامت: الواجهة HTML عادية بلا bundler، فـ
   window.__TAURI__ ما كيوجد إلا بـ withGlobalTauri:true (تزادت في
   tauri.conf.json) — بلا بيها كان الزر كيبان ما كيدير والو في الهاتف.
   زيادة أمان: كنستعملو __TAURI_INTERNALS__.invoke اللي Tauri كيحقنو
   دائماً إلا ما كانش __TAURI__.core. */
function tauriCore(){
  if(window.__TAURI__&&window.__TAURI__.core&&window.__TAURI__.core.invoke)
    return window.__TAURI__.core;
  const i=window.__TAURI_INTERNALS__;
  if(i&&i.invoke)return{invoke:i.invoke.bind(i),
    convertFileSrc:i.convertFileSrc?i.convertFileSrc.bind(i):null};
  return null}
function engineAvailable(){const c=tauriCore();return !!(c&&c.invoke)}
function engineStatus(m){const el=$("engineInfo");if(el)el.textContent=m}
async function engineInvoke(cmd,args){
  const c=tauriCore();
  if(!c||!c.invoke)throw new Error("ما لقيناش جسر Tauri (__TAURI__/__TAURI_INTERNALS__) — محرك الفيديو خدام غير داخل تطبيق الهاتف");
  return c.invoke("plugin:media-toolkit|"+cmd,args||{});
}
function engineErr(e){
  if(e&&typeof e==="object")return (e.code?e.code+": ":"")+(e.message||JSON.stringify(e));
  return String(e&&e.message||e);
}
function fmtEngineInfo(info){
  if(!info)return "ما كايناش معلومات";
  const dur=info.durationMs!=null?info.durationMs:info.duration_ms;
  const vc=info.videoCodec||info.video_codec||"؟",ac=info.audioCodec||info.audio_codec||"بلا صوت";
  const dim=(info.width&&info.height)?info.width+"×"+info.height:"؟";
  return "الصيغة: "+(info.format||"؟")+" • كوديك الفيديو: "+vc+" • الصوت: "+ac+
    " • المدة: "+(dur!=null?(dur/1000).toFixed(1)+" ثانية":"؟")+" • الأبعاد: "+dim+
    " • الحجم: "+fmtSize(info.fileSize!=null?info.fileSize:info.file_size);
}
async function engineGetInfo(path){
  const info=await engineInvoke("get_media_info",{path});
  const el=$("engineInfo");if(el)el.textContent="ℹ️ "+fmtEngineInfo(info);
  return info;
}
async function enginePick(){
  if(engineBusy){toast("محرك الفيديو خدام دابا، صبر شوية 🎬");return}
  engineStatus("🎬 كنفتح منتقي الفيديو بمحرك الفيديو…");
  toast("كنفتح منتقي الفيديو… 🎬");
  if(!engineAvailable()){
    const m="⚠️ محرك الفيديو ما وصلش لجسر Tauri في هاد النسخة — خاص تحديث البرنامج (withGlobalTauri).";
    engineStatus(m);toast(m,6000);return}
  engineBusy=true;let picked=null;
  /* العلامة engineBusy كتغطي غير فتح المنتقي — التحويل عندو العلامة ديالو (v0.1.24) */
  try{
    const sel=await engineInvoke("select_media_file");
    const path=sel&&(sel.filePath||sel.file_path);
    if(!sel||!sel.success||!path){
      engineStatus("ما تختار حتى فيديو — عاود اضغط «اختار فيديو بمحرك الفيديو».");
      toast("ما تختار حتى فيديو");return}
    enginePath=path;engineReset();picked=path;
  }catch(e){
    /* v0.1.24: سد المنتقي كيرفض بـ CANCELLED من البلاغين — قبل كان كيبان كخطأ أحمر
       «ما قدرش يفتح المنتقي» على أمر عادي */
    if(e&&e.code==="CANCELLED"){engineStatus("ما تختار حتى فيديو — عاود اضغط «اختار فيديو بمحرك الفيديو».");
      toast("ما تختار حتى فيديو");return}
    const m="⚠️ محرك الفيديو ما قدرش يفتح المنتقي: "+engineErr(e);
    engineStatus(m);toast(m,7000);return}
  finally{engineBusy=false}
  engineStatus("✅ تختار الفيديو، كنقرا المعلومات…");
  const info=await engineGetInfo(picked).catch(e=>{
    engineStatus("⚠️ ما قدرناش نقراو المعلومات: "+engineErr(e));
    toast("ما قدرناش نقراو المعلومات: "+engineErr(e),6000);return null});
  await engineConvert(picked,info);
}
async function engineConvert(path,knownInfo){
  path=path||enginePath;
  if(!path){toast("اختار فيديو بمحرك الفيديو أولاً 🎬");return false}
  if(!engineAvailable()){toast("محرك الفيديو خدام غير داخل تطبيق الهاتف 🎬");return false}
  if(engineBusy){toast("محرك الفيديو خدام دابا، صبر شوية 🎬");return false}
  const status=$("previewStatus");
  let unlisten=null;
  engineBusy=true;engineTried=true; /* v0.1.24: تحويل وحدة في نفس الوقت + محاولة وحدة لكل فيديو */
  try{
    const c=tauriCore();
    if(window.__TAURI__&&window.__TAURI__.event&&window.__TAURI__.event.listen){
      unlisten=await window.__TAURI__.event.listen("media-toolkit://progress",ev=>{
        const p=ev&&ev.payload?ev.payload:{};
        if(p.progress!=null)status.textContent="🎬 محرك الفيديو كيحوّل لـMP4… "+Math.round(p.progress)+"%";
      });
    }
    status.textContent="🎬 محرك الفيديو كيحوّل لـMP4… 0%";
    const out="reels-factory-converted-"+Date.now();
    const res=await engineInvoke("convert",{config:{
      inputPath:path,outputPath:out,format:"mp4",videoQuality:"high",audioQuality:"high"}});
    const outPath=res&&(res.outputPath||res.output_path);
    const durMs=res&&(res.durationMs!=null?res.durationMs:res.duration_ms);
    if(!res||!res.success||!outPath||!(durMs>0))
      throw new Error("التحويل ما عطاش فيديو صالح"+(res&&res.warning?": "+res.warning:""));
    /* تحقق مستقل من النتيجة قبل إعلان النجاح */
    const info=await engineGetInfo(outPath).catch(()=>null);
    const infoDur=info&&(info.durationMs!=null?info.durationMs:info.duration_ms);
    if(info&&!(infoDur>0))throw new Error("الفيديو المحوّل مدتو صفر، ما غاديش نستعملوه");
    enginePath=outPath;engineInfo=info||null;engineOk=true;
    const url=c.convertFileSrc?c.convertFileSrc(outPath):null;
    /* v0.1.24: النتيجة كتدخل المحرر كفيديو رئيسي حقيقي (File) باش القص/التقسيم/التصدير
       يخدمو عليها كيما أي فيديو مستورد — قبل كانت غير كتتبدل في المعاينة (رابط أصول)،
       فما كانتش كتبان في التايملاين وما كانتش كتتصدر. إلا ما قدرناش نجيبو البايتات
       كنبقاو على رابط الأصول للمعاينة فقط */
    let attached=false;
    if(url){
      let tm=null;
      try{
        const ctrl=new AbortController();tm=setTimeout(()=>ctrl.abort(),25000);
        const resp=await fetch(url,{signal:ctrl.signal});
        if(!resp.ok)throw new Error("HTTP "+resp.status);
        const blob=await resp.blob();
        if(blob&&blob.size>1024){
          const name=("فيديو محول "+new Date().toLocaleTimeString("ar-MA")+".mp4").replace(/[:/]/g,"-");
          attached=(await setMainVideo(new File([blob],name,{type:"video/mp4"}),false,true))===true;
        }
      }catch(e){/* كنبقاو على رابط الأصول للمعاينة */}
      finally{if(tm)clearTimeout(tm)}
    }
    if(!attached){
      previewReady=false;previewAttemptList=[];previewAttemptIdx=0;
      const gen=++previewGen;const v=$("preview");
      mainVideoURL=url;v.src=url;v.load();primePreview(v,gen);
    }
    status.textContent="✅ محرك الفيديو حوّل الفيديو لـMP4 ("+(durMs/1000).toFixed(1)+" ثانية)"+
      (attached?" — دخل المحرر كفيديو رئيسي":"")+" — كنجهز المعاينة…";
    toast("تحوّل الفيديو لـMP4 بمحرك الفيديو ✅");
    if(res.warning)toast("تنبيه المحرك: "+res.warning);
    engineCleanup(true);
    return true;
  }catch(e){
    status.textContent="⚠️ محرك الفيديو ما قدرش يحوّل هاد الملف: "+engineErr(e)+
      " — يمكن الكوديك ما مدعومش في هاد الهاتف، جرّب MP4 بـH.264.";
    engineStatus(status.textContent);toast("ما نجحش تحويل محرك الفيديو: "+engineErr(e),7000);
    return false;
  }finally{engineBusy=false;if(unlisten)try{unlisten()}catch(e){}}
}
let engineBound=false;
function bindEngineButtons(){
  if(engineBound)return;
  const p=$("enginePickBtn"),i=$("engineInfoBtn"),cv=$("engineConvertBtn");
  if(!p)return;
  engineBound=true;
  p.onclick=enginePick;
  if(i)i.onclick=async()=>{if(!enginePath){engineStatus("اختار فيديو بمحرك الفيديو أولاً 🎬");return toast("اختار فيديو بمحرك الفيديو أولاً 🎬")}
    try{await engineGetInfo(enginePath)}catch(e){engineStatus("⚠️ ما قدرناش نقراو المعلومات: "+engineErr(e));toast("ما قدرناش نقراو المعلومات: "+engineErr(e),6000)}};
  if(cv)cv.onclick=()=>engineConvert();
  engineCleanup(false); /* v0.1.24: كننضفو كاش المحرك من الملفات القدماء في البداية */
}
bindEngineButtons();
document.addEventListener("DOMContentLoaded",bindEngineButtons);

function previewFailFinal(){
  const v=$("preview"),status=$("previewStatus"),info=mainVideoInfo||{};
  const cont=info.sniffed?info.sniffed.container:"حاوية ما تعرفاتش";
  const codecHint=info.sniffed&&info.sniffed.mime==="video/mp4"
    ?" الحاوية MP4 ولكن الكوديك الداخلي يمكن يكون HEVC/H.265 اللي WebView ما كيدعموش — صوّر/حوّل الفيديو لـH.264 ولا جرّب فيديو آخر."
    :" هاد الحاوية/الكوديك يمكن ما مدعومش في هاد الهاتف — جرّب MP4 بـH.264.";
  status.textContent="⚠️ ما قدرناش نقراو هاد الفيديو في المعاينة من بعد "+previewAttemptList.length+
    " بدائل. الملف: "+(info.name||"؟")+" • "+fmtSize(info.size)+" • النوع المعلن: "+
    (info.type||"خاوي")+" • "+cont+"."+codecHint;
  toast("ما تقراش الفيديو في المعاينة ⚠️");
  /* v0.1.22: محاولة تلقائية بمحرك الفيديو الأصلي.
     v0.1.24: محاولة وحدة فقط لكل فيديو — قبل كان كيعاود كيحوّل نتيجة التحويل نفسها
     بلا نهاية (كل دورة كتزيد نسخة كاملة في الكاش و toast «تحوّل ✅») إلا الكوديك
     الداخلي (HEVC/AV1/AC-3…) ما كيتقراش من WebView: التحويل في أندرويد كيبدل
     الحاوية فقط وما كيبدلش الكوديك، فالرسالة دابا كتقولها بصراحة */
  if(engineBusy)return;
  if(engineTried){
    const codec=engineInfo&&(engineInfo.videoCodec||engineInfo.video_codec);
    status.textContent=engineOk
      ?"⚠️ محرك الفيديو حوّل الملف لـMP4 ولكن المعاينة مازال ما قدرتش تقراه: الكوديك الداخلي"+
        (codec?" ("+codec+")":"")+" ما مدعومش في هاد الهاتف — حوّل الفيديو لـH.264 ببرنامج آخر ولا جرّب فيديو آخر."
      :"⚠️ محرك الفيديو ما قدرش يحوّل هاد الملف — جرّب فيديو MP4 بـH.264 ولا حوّلو لـH.264 ببرنامج آخر.";
    toast("الفيديو ما كيتقراش في هاد الهاتف ⚠️",6000);return}
  if(engineAvailable()){
    if(enginePath){status.textContent+=" 🎬 كنحاولو بمحرك الفيديو…";engineConvert(enginePath)}
    else{status.textContent+=" 🎬 غادي يفتح محرك الفيديو: عاود اختار نفس الفيديو باش يحوّلو لـMP4.";
      setTimeout(()=>enginePick(),600)}
  }
}
function retryPreview(why){
  const v=$("preview");
  if(!(mainVideoFile||enginePath)||previewReady&&v.videoWidth)return;
  if(previewAttemptIdx+1>=previewAttemptList.length){previewFailFinal();return}
  const gen=++previewGen;
  applyPreviewAttempt(previewAttemptIdx+1,gen);
}
let mainVideoOrig=null;
async function primePreview(v,gen){
  gen=gen||previewGen;
  const status=$("previewStatus");
  if(!previewReady&&!previewRetry)status.textContent="⏳ كنجهز المعاينة…";
  /* مراقبة: إلا وصلات البيانات ولو بعد خطأ عابر، نعلنو الواجد بلا تحذير */
  const watch=setInterval(()=>{
    if(gen!==previewGen){clearInterval(watch);return}
    if(previewStatusReady(v)){clearInterval(watch);showPreviewFrame(v,gen)}
  },400);
  setTimeout(()=>{clearInterval(watch);
    if(gen===previewGen&&!previewReady&&(mainVideoFile||enginePath)&&!(v.videoWidth&&v.readyState>=2))
      retryPreview("timeout")},7000);
  try{
    v.muted=true;
    const pr=v.play();if(pr&&pr.then)await Promise.race([pr,new Promise(r=>setTimeout(r,900))]);
    if(gen!==previewGen)return;
    await new Promise(r=>setTimeout(r,280));
    if(gen!==previewGen)return;
    if(!v.paused&&previewReady){/* خليه خدام إلا بدا */}
    else{v.pause();try{v.currentTime=Math.min(0.15,(v.duration||1)/10)}catch(e){}}
    await showPreviewFrame(v,gen);v.muted=false;
  }catch(e){v.muted=false;try{await showPreviewFrame(v,gen)}catch(_){}}
}
function assetVideoFile(a){let bf=a.blob;
  try{if(!bf.name||genericType(bf.type))bf=new File([bf],a.name||"فيديو.mp4",{type:a.mime||bf.type||"video/mp4"})}catch(e){}
  return bf}
async function setMainVideo(file,save=true,fromEngine=false){
  if(!file)return;
  if(!fromEngine){engineReset();enginePath=null;engineInfo=null} /* v0.1.24: فيديو جديد = حالة محرك جديدة */
  mainVideoOrig=file;
  previewRetry=0;previewReady=false;previewAttemptIdx=0;previewAttemptList=[];
  const gen=++previewGen;
  const v=$("preview");
  $("previewPoster").style.display="none";$("previewPoster").removeAttribute("src");
  v.style.opacity="";v.muted=false;
  v.setAttribute("playsinline","");v.setAttribute("webkit-playsinline","");
  v.controls=true;v.preload="auto";
  $("previewStatus").textContent="⏳ كنعرف نوع الفيديو وكنجهز المعاينة…";
  ensureProject();
  const vt=current.tracks[0];
  if(vt){vt.hidden=false;vt.muted=false; /* استيراد جديد كيبان وكيتصنت، ولو تخفى قبل */
    vt.clips=[{label:"🎞️ "+(file.name||"فيديو رئيسي"),sec:5,kind:"mainVideo",trimStart:0,start:0,_new:true}];
    selClip=[0,0];previewClipIdx=0;
    saveProjects();loadTimeline();}
  const sniffed=await sniffContainer(file);
  if(gen!==previewGen)return;
  mainVideoInfo={name:file.name||"فيديو",size:file.size,type:file.type||"",sniffed};
  const mime=(sniffed&&sniffed.mime)||
    (genericType(file.type)?mimeFromName(file.name,"video"):file.type);
  mainVideoFile=new Blob([file],{type:mime});window.__rfpMainVideo=mainVideoFile;
  previewAttemptList=previewAttempts(file,mainVideoInfo);
  await applyPreviewAttempt(0,gen);
  if(save){
    /* كنحفظو الأصل بالنوع الصحيح (وامتداد إلا نقص) باش إعادة الفتح تخدم */
    let name=file.name||"فيديو";
    const ext=sniffed&&sniffed.ext;
    if(ext&&!/\.[a-z0-9]{2,4}$/i.test(name))name=name+"."+ext;
    let toSave;
    try{toSave=new File([file],name,{type:mime})}catch(e){toSave=mainVideoFile;toSave.name=name}
    saveAsset(toSave,"فيديو",mime).catch(()=>{});
  }
}
$("mainVideo").onchange=e=>{const f=e.target.files[0];if(!f)return;setMainVideo(f,true);toast("تحمّل الفيديو، كنجهز المعاينة… 🎞️")};



function fmtT(sec){sec=Math.max(0,Math.round(sec||0));return Math.floor(sec/60)+":"+String(sec%60).padStart(2,"0")}
function renderStrip(){
  const clips=(current&&current.tracks[0]?current.tracks[0].clips:[]);
  const poster=$("previewPoster").src||"";
  $("strip").innerHTML=(clips.length?clips.map((c,i)=>{
    const isSel=selClip&&selClip[0]===0&&selClip[1]===i;
    return '<div class="thumb'+(isSel?" sel":"")+'" data-strip="'+i+'" style="flex:0 0 '+Math.max(96,Math.round((c.sec||1)*PX_PER_SEC))+'px;'+(poster?'background-image:linear-gradient(rgba(0,0,0,.15),rgba(0,0,0,.45)),url('+poster+')':"")+'">'+
    (isSel?'<span class="trimHandle hStart" data-trim="start" title="جرّ لقص البداية">◀</span>':"")+
    '<span class="orderLab" data-order="'+(i+1)+'">'+(i+1)+'</span>'+
    '<span class="thumbName">'+esc(c.label)+'</span><span class="durLab">· '+(c.sec||1)+'ث</span>'+
    (isSel?'<span class="splitLine" data-split-line style="right:50%"></span>':"")+
    (isSel?'<span class="trimHandle hEnd" data-trim="end" title="جرّ لقص النهاية">▶</span>':"")+'</div>'}).join("")
    :'<div class="thumb" id="stripEmpty">📁 جيب فيديو من ملفات</div>')+'<button class="addBlue" id="stripAdd" title="زيد مقطع">＋</button>';
  document.querySelectorAll("[data-strip]").forEach(el=>{
    el.onclick=ev=>{if(Date.now()<suppressClipClickUntil)return;
      if(ev.target.closest&&ev.target.closest(".trimHandle"))return;
      selClip=[0,+el.dataset.strip];loadTimeline()};
    bindClipDrag(el)});
  $("stripAdd").onclick=()=>openShortcut(SHORTCUTS.find(x=>x.id==="files"));
  const se=$("stripEmpty");if(se)se.onclick=()=>openShortcut(SHORTCUTS.find(x=>x.id==="files"));
  const total=Math.max(4,clips.reduce((a,c)=>a+(+c.sec||0)/(c.speed||1),0));
  const lastT=Math.floor(total/2)*2;
  let r="";for(let t=0;t<=total;t+=2){const pct=total?t/total*100:0;
    const cls=t===0?"t-first":(t===lastT?"t-last":"");
    r+='<span class="'+cls+'" style="right:'+pct+'%">'+fmtT(t)+'</span><i style="right:'+pct+'%"></i>'}
  $("ruler").innerHTML=r+'<i class="ph" id="rulerHead" style="right:0%"></i>';
}
function syncPlayhead(){const v=$("preview");
  const projD=projectDurationSec();
  const d=(projD>0&&videoClipsInOrder().length)?projD:(v.duration||0);
  const pct=d?Math.min(1,Math.max(0,(v.currentTime||0)/d)):0;
  $("playhead").style.right="calc(10px + "+(pct*88)+"%)";
  const rh=$("rulerHead");if(rh)rh.style.right=(pct*100)+"%";
  const tl=$("tlPlayhead");if(tl)tl.style.right=(pct*100)+"%";
  const pm=$("phMark");if(pm){pm.textContent="✂️ "+fmtT(v.currentTime||0);
    /* التايملاين RTL: البداية (pct=0) في اليمين، فمركز الشارة من اليسار
       هو (1-pct)*100% محصور بـ clamp بين 38px و 100%-38px */
    pm.style.left="clamp(38px, "+((1-pct)*100)+"%, calc(100% - 38px))";
    pm.style.transform="translateX(-50%)"}
  const sel=selClipObj();
  if(sel&&sel.clip){const c=sel.clip;
    const off=(v&&isFinite(v.currentTime))?v.currentTime-(+c.trimStart||0):(c.sec||2)/2;
    const sp=Math.max(0,Math.min(100,off/Math.max(.1,c.sec||1)*100));
    document.querySelectorAll("[data-split-line]").forEach(el=>el.style.right=sp+"%");
    const lab=$("ctxSplitLab");if(lab)lab.textContent="تقسيم هنا "+fmtT(splitCutTime(c));}
  $("playBtn").textContent=v.paused?"▶️":"⏸️";}
(function(){const ruler=$("ruler");if(!ruler)return;let scrubbing=false;
  const seek=ev=>{const v=$("preview");if(!v.duration||!isFinite(v.duration))return;
    const r=ruler.getBoundingClientRect();
    const pct=Math.max(0,Math.min(1,(r.right-ev.clientX)/r.width));
    try{v.currentTime=pct*v.duration}catch(e){}
    $("previewPoster").style.display="none";syncPlayhead()};
  ruler.addEventListener("pointerdown",ev=>{scrubbing=true;
    try{ruler.setPointerCapture(ev.pointerId)}catch(e){}seek(ev)});
  ruler.addEventListener("pointermove",ev=>{if(scrubbing)seek(ev)});
  ruler.addEventListener("pointerup",()=>{scrubbing=false;syncPlayhead()});
})();

/* ===== اختصارات التايملاين: أيقونة وحدة لكل قسم، تضغط تنبسط الخيارات ===== */
