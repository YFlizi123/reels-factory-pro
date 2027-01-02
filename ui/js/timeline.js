/* Reels Factory Pro — timeline.js: محرك الخط الزمني: مسارات، مقاطع، تقسيم، قص، جر، ترتيب، شريط سياقي
   وحدة كلاسيكية (بلا bundler): كتتحمل بالترتيب وكتشارك النطاق العام،
   بحال بنية المحررات الاحترافية مقسمة طبقات — كودنا الخاص، بلا نسخ من أي تطبيق. */
function defaultTracks(script){
  const scenes=(script||"").split(/\n+/).filter(Boolean).slice(0,6);
  return [
    {name:"🎞️ فيديو",cls:"t1",clips:[]},
    {name:"💬 كابشن",cls:"t2",clips:scenes.map(x=>({label:x.slice(0,28),sec:5,kind:"caption",text:x}))},
    {name:"Aa نصوص",cls:"t3",clips:[]},
    {name:"✨ مؤثرات",cls:"t4",clips:[]},
    {name:"🎵 موسيقى",cls:"t5",clips:[]},
    {name:"🎙️ صوت",cls:"t2",clips:[]}
  ];
}
function cleanLegacyDefaults(){
  if(store.get("v12clean",false)||!current||!Array.isArray(current.tracks))return;
  const legacy=/^(مشهد \d+|المشهد الأول|العنوان|Zoom|Flash|موسيقى: |تعليق صوتي$)/;
  current.tracks.forEach(tr=>{if(!tr.applied&&!tr.own)tr.clips=(tr.clips||[]).filter(c=>!legacy.test(c.label||""))});
  store.set("v12clean",true);
}
let selClip=null,suppressClipClickUntil=0;
function mainVideoClip(){ensureProject();
  for(const tr of current.tracks){const c=(tr.clips||[]).find(x=>x.kind==="mainVideo");if(c)return c}
  return null}
const PX_PER_SEC=40; /* 40px ≈ ثانية وحدة في التايملاين */
function videoClipsInOrder(){
  ensureProject();
  const tr=current.tracks[0];if(!tr)return[];
  /* v0.1.17: ترتيب المصفوفة هو الحقيقة — start القديم ما يرجعش الترتيب بعد الإفلات */
  return (tr.clips||[]).filter(c=>c.kind==="mainVideo");
}
function projectDurationSec(){
  ensureProject();
  const vids=videoClipsInOrder();
  if(vids.length){
    const sum=vids.reduce((a,c)=>a+(+c.sec||0)/(c.speed||1),0);
    if(sum>0)return Math.round(sum*10)/10;
  }
  const v=$("preview");
  if(v&&isFinite(v.duration)&&v.duration>0)return Math.round(v.duration*10)/10;
  let d=0;current.tracks.forEach(tr=>(tr.clips||[]).forEach(c=>{d=Math.max(d,(+c.start||0)+(+c.sec||0))}));
  return d>0?Math.round(d*10)/10:8;
}
/* حسابات نقية قابلة للاختبار: RTL البداية في اليمين، النهاية في اليسار */
function trimMath(orig,handle,dx,noStartCap){
  const origSec=+orig.sec||1,origStart=+orig.start||0,origTrim=+orig.trimStart||0,srcSec=+orig.srcSec||0;
  const dSec=Math.round(dx/PX_PER_SEC*10)/10;let sec,start=origStart,trimStart=origTrim;
  if(handle==="start"){
    /* مقبض اليمين: الجر لليسار (dx<0) كيقصّر من البداية، لليمين كيمدّد للوراء */
    sec=Math.max(0.5,Math.round((origSec+dSec)*10)/10);
    sec=Math.min(sec,Math.round((origSec+origTrim)*10)/10); /* ما نتجاوزوش بداية المصدر */
    trimStart=Math.max(0,Math.round((origTrim-(sec-origSec))*10)/10);
    start=Math.max(0,Math.round((origStart-(sec-origSec))*10)/10);
    /* v0.1.24: في مسار الفيديو start ما كيتستعملش (الترتيب هو الحقيقة)، فما خاصوش
       يمنع المقبض يمدد المقطع الأول للوراء من بعد normalizeVideoStarts */
    if(!noStartCap&&start===0&&origStart-(sec-origSec)<0){sec=Math.round((origSec+origStart)*10)/10;
      trimStart=Math.max(0,Math.round((origTrim-origStart)*10)/10)}
  }else{
    /* مقبض اليسار: الجر لليسار (dx<0) كيطوّل، لليمين كيقصّر */
    sec=Math.max(0.5,Math.round((origSec-dSec)*10)/10);
    if(srcSec)sec=Math.min(sec,Math.max(0.5,Math.round((srcSec-origTrim)*10)/10));
  }
  return{sec,start,trimStart};
}
function dragStartMath(origStart,dx){return Math.max(0,Math.round(((+origStart||0)-dx/PX_PER_SEC)*10)/10)}
/* v0.1.17: حساب بلاصة الإفلات — RTL: الجر لليسار (dx<0) لقدام في الترتيب،
   لليمين للوراء. عتبة صغيرة (24px ولا 30% من عرض المقطع) باش تجاوز الجار
   يبدل فعلاً حتى إلا كان المقطع عريض. */
function dropIndexMath(ci,dx,clipW,len){
  if(len<=1)return ci;
  const w=Math.max(48,+clipW||96);
  if(Math.abs(dx)<Math.min(24,w*0.3))return ci;
  const steps=Math.max(1,Math.round(Math.abs(dx)/w));
  return Math.max(0,Math.min(len-1,ci+(dx<0?steps:-steps)));
}
/* نقل موثوق بزر: dir=-1 قدّم (أبكر)، dir=+1 أخّر (من بعد) */
function moveClipBy(ti,ci,dir){
  const tr=current&&current.tracks[ti];if(!tr)return -1;
  const clips=tr.clips,ni=ci+dir;
  if(ci<0||ci>=clips.length||ni<0||ni>=clips.length)return -1;
  const[m]=clips.splice(ci,1);clips.splice(ni,0,m);
  selClip=[ti,ni];
  if(ti===0)normalizeVideoStarts();
  saveProjects();loadTimeline();
  toast("تبدل الترتيب ↔️ المقطع ولى رقم "+(ni+1));
  return ni;
}
function firstFrameSeekTime(trimStart,duration){
  const d=isFinite(duration)&&duration>0?duration:1;
  return Math.min(Math.max(0,+trimStart||0)+0.05,Math.max(0,d-0.1));
}
function normalizeVideoStarts(){
  /* ترتيب المصفوفة هو ترتيب التشغيل بعد التبديل، ماشي ترتيب start القديم */
  let t=0;const tr=current.tracks[0];if(!tr)return;
  (tr.clips||[]).filter(c=>c.kind==="mainVideo").forEach(c=>{c.start=Math.round(t*10)/10;t+=(+c.sec||0)/(c.speed||1)});
}
function exportTimelinePlan(){
  ensureProject();
  const vids=videoClipsInOrder();
  let t=0;
  const clips=vids.map(c=>{const eff=Math.round(((+c.sec||0)/(c.speed||1))*10)/10;
    const o={start:Math.round(t*10)/10,sec:eff,srcSec:+c.sec||0,trimStart:+c.trimStart||0,
      speed:c.speed||1,label:c.label};t+=eff;return o});
  const videoSum=Math.round(t*10)/10;
  const trimLayer=x=>x.start<videoSum?{...x,end:Math.min(x.end,videoSum)}:null;
  let segs=captionSegments(),texts=exportTextLayers();
  if(vids.length){segs=segs.map(trimLayer).filter(Boolean);
    texts=texts.map(trimLayer).filter(Boolean)}
  const music=timelineAudioClips().filter(c=>c.kind==="music")
    .map(c=>({label:c.label,sec:vids.length?Math.min(+c.sec||0,videoSum):(+c.sec||0)}));
  const duration=vids.length?videoSum
    :Math.max(3,...segs.map(x=>x.end),...texts.map(x=>x.end));
  return{clips,duration:Math.round(duration*10)/10,videoSum,videoEnd:videoSum,
    hasVideo:vids.length>0,coffeeScene:vids.length===0,segs,texts,music};
}
function selClipObj(){if(!selClip||!current)return null;
  const tr=current.tracks[selClip[0]];return tr?{tr,clip:tr.clips[selClip[1]]}:null}
function splitCutTime(c){const v=$("preview"),start=+c.start||0;
  let off=(v&&isFinite(v.currentTime))?v.currentTime-(+c.trimStart||0):NaN;
  if(!(off>0.2&&off<(c.sec||0)-0.2))off=(c.sec||2)/2;
  return Math.round((start+off)*10)/10}
function renderContextBar(){
  /* v0.1.25 Edits: صف واحد لتحت. بلا اختيار = أدوات عامة (shortcutRow)،
     ملي كتختار مقطع كيتبدل نفس الصف لأدوات المقطع مع زر رجوع. */
  const bar=$("contextBar"),row=$("shortcutRow");if(!bar)return;
  const sel=selClipObj(),has=!!(sel&&sel.clip),c=has?sel.clip:null;
  if(row)row.style.display=has?"none":"";
  bar.classList.toggle("on",has);
  if(!has){bar.innerHTML="";return}
  bar.innerHTML=
   '<button data-ctx="back"><span class="ic">↩️</span>رجوع</button>'+
   '<button data-ctx="split"><span class="ic">✂️</span><span id="ctxSplitLab">تقسيم '+fmtT(splitCutTime(c))+'</span></button>'+
   '<button data-ctx="trim"><span class="ic">↔️</span>قصّ</button>'+
   '<button data-ctx="speed"><span class="ic">⏩</span>سرعة '+(c.speed||1)+'x</button>'+
   '<button data-ctx="volume"><span class="ic">🔊</span>صوت</button>'+
   '<button data-ctx="earlier"><span class="ic">⬅️</span>قدّم</button>'+
   '<button data-ctx="later"><span class="ic">➡️</span>أخّر</button>'+
   '<button data-ctx="dup"><span class="ic">⧉</span>تكرار</button>'+
   '<button data-ctx="del" class="danger"><span class="ic">🗑️</span>حذف</button>';
  bar.querySelectorAll("[data-ctx]").forEach(b=>b.onclick=()=>contextAction(b.dataset.ctx));
}
function openMoreSheet(){
  /* v0.1.25: المتقدم كامل (محرك/طبقات/تحريك/خصائص/تصدير مفصّل) في لوحة المزيد */
  openModal("🛠️ المزيد","<div id='moreHost'></div>");
  const d=$("advancedTools"),host=$("moreHost");
  if(d&&host){d.open=true;host.appendChild(d)}
}
function restoreAdvanced(){
  const d=$("advancedTools"),scr=$("scr-editor");
  if(d&&scr&&d.parentElement!==scr)scr.appendChild(d);
}
function contextAction(act){
  const sel=selClipObj();
  if(act==="back"){selClip=null;loadTimeline();return}
  if(act==="undo"){$("undoBtn").click();return}
  if(act==="more"){openMoreSheet();return}
  if(!sel||!sel.clip)return toast("اختار مقطع أولاً");
  const[ti,ci]=selClip,c=sel.clip,clips=sel.tr.clips;
  if(act==="earlier"||act==="later"){
    const ni=moveClipBy(ti,ci,act==="earlier"?-1:1);
    if(ni<0)toast(act==="earlier"?"المقطع هو الأول أصلاً ①":"المقطع هو الأخير أصلاً ↔️");
    return}
  if(act==="dup"){$("dupClipBtn").click();return}
  if(act==="del"){$("delClipBtn").click();return}
  if(act==="speed"){
    const rates=[0.5,1,1.25,1.5,2];const i=rates.indexOf(c.speed||1);
    c.speed=rates[(i+1)%rates.length];
    if(c.kind==="mainVideo")$("preview").playbackRate=c.speed;
    saveProjects();loadTimeline();toast("سرعة المقطع: "+c.speed+"x ⏩");return}
  if(act==="volume"){
    openModal("🔊 صوت المقطع",
      "<label>العلو <span id='ctxVolVal'>"+Math.round((c.volume??.8)*100)+"</span>%"+
      "<input type='range' id='ctxVol' min='0' max='100' value='"+Math.round((c.volume??.8)*100)+"'></label>"+
      "<button class='btn sky' id='ctxVolApply' style='width:100%'>✅ طبّق الصوت</button>");
    $("ctxVol").oninput=e=>$("ctxVolVal").textContent=e.target.value;
    $("ctxVolApply").onclick=()=>{c.volume=+$("ctxVol").value/100;
      if(c.kind==="mainVideo")$("preview").volume=c.volume;
      saveProjects();closeModal();loadTimeline();
      toast("تطبق صوت المقطع: "+Math.round(c.volume*100)+"% 🔊")};
    return}
  if(act==="trim"){
    const maxSec=Math.max(1,Math.round(((+c.srcSec||0)-(+c.trimStart||0)||(+c.sec||1)+5)*10)/10);
    openModal("↔️ قصّ المقطع",
      "<label>مدة المقطع <span id='ctxTrimVal'>"+(+c.sec||1)+"</span> ثانية"+
      "<input type='range' id='ctxTrim' min='0.5' max='"+maxSec+"' step='0.1' value='"+(+c.sec||1)+"'></label>"+
      "<p class='small'>ولا جرّ المقابض الصفراء في حواف المقطع في الشريط/المسار.</p>"+
      "<button class='btn sky' id='ctxTrimApply' style='width:100%'>✅ طبّق القصّ</button>");
    $("ctxTrim").oninput=e=>$("ctxTrimVal").textContent=e.target.value;
    $("ctxTrimApply").onclick=()=>{c.sec=Math.max(0.5,Math.round(+$("ctxTrim").value*10)/10);
      c._trimmed=true; /* v0.1.24: بلا هاد العلامة المعاينة كانت كترجع المدة القديمة كاملة عند ▶️ */
      if(ti===0)normalizeVideoStarts();
      saveProjects();closeModal();loadTimeline();
      toast("تقص المقطع ولى "+c.sec+" ثانية ↔️")};
    return}
  if(act==="split"){
    const start=+c.start||0;
    const off=Math.round((splitCutTime(c)-start)*10)/10;
    const second={...c,sec:Math.max(0.5,Math.round(((c.sec||2)-off)*10)/10),
      start:Math.round((start+off)*10)/10,trimStart:Math.round(((+c.trimStart||0)+off)*10)/10,_trimmed:true,_new:true};
    c.sec=Math.max(0.5,off);c._trimmed=true;
    clips.splice(ci+1,0,second);selClip=[ti,ci+1];
    if(ti===0)normalizeVideoStarts();
    saveProjects();loadTimeline();
    toast("تقسم المقطع لجوج عند "+off+"ث ✂️");return}
}
function selectClipAt(ti,ci){
  selClip=[ti,ci];
  const c=current.tracks[ti]&&current.tracks[ti].clips[ci];
  if(c&&(c.kind==="music"||c.kind==="sfx"||c.kind==="audio"))playClipAudio(c).catch(e=>toast("ما قدرناش نشغلو الصوت: "+e.message));
  else if(c&&c.kind==="voice")speakText(c.text||c.label);
  else if(c&&(c.kind==="caption"||c.kind==="text"))setPreviewCaption(c.text||c.label);
  else if(c&&c.kind==="keyframes")playKeyframes(c.target,c.points,c.sec);
  loadTimeline();
}
function bindClipDrag(el){
  el.addEventListener("contextmenu",ev=>ev.preventDefault());
  el.addEventListener("pointerdown",ev=>{
    if(ev.button!==undefined&&ev.button>0)return;
    const handle=ev.target.closest?ev.target.closest(".trimHandle"):null;
    const ti=el.dataset.clip?+el.dataset.clip.split(":")[0]:0;
    const ci=el.dataset.clip?+el.dataset.clip.split(":")[1]:+el.dataset.strip;
    const clip=current.tracks[ti]&&current.tracks[ti].clips[ci];if(!clip)return;
    ev.preventDefault();
    selClip=[ti,ci];
    const x0=ev.clientX;let dx=0,lastDx=0,moved=false,finished=false,gap=null;
    const clipW=Math.max(70,el.offsetWidth||96);
    const dropIndex=()=>dropIndexMath(ci,dx,clipW,current.tracks[ti].clips.length);
    const orig={sec:+clip.sec||1,start:+clip.start||0,trimStart:+clip.trimStart||0,
      srcSec:+clip.srcSec||(clip.kind==="mainVideo"&&isFinite($("preview").duration)?$("preview").duration:0)};
    try{el.setPointerCapture(ev.pointerId)}catch(e){}
    const freshEl=()=>document.querySelector(el.dataset.clip?'[data-clip="'+el.dataset.clip+'"]':'[data-strip="'+el.dataset.strip+'"]')||el;
    const mv=e2=>{
      if(finished)return;
      dx=e2.clientX-x0;lastDx=dx;
      if(Math.abs(dx)<=6)return;
      moved=true;e2.preventDefault();
      const fe=freshEl();
      if(handle){
        const r=trimMath(orig,handle.dataset.trim,dx,ti===0);
        clip.sec=r.sec;clip.start=r.start;clip.trimStart=r.trimStart;
        fe.classList.add("trimming");
        fe.style.flexBasis=Math.max(96,Math.round(r.sec*PX_PER_SEC))+"px";
        const lab=fe.querySelector(".durLab");if(lab)lab.textContent=r.sec+"ث ✂️";
      }else{
        fe.classList.add("dragging");fe.dataset.dragging="1";
        fe.style.transform="translateX("+dx+"px) scale(1.08)";fe.style.zIndex=20;
        const di=dropIndex();fe.dataset.dropIndex=di;
        if(!gap){gap=document.createElement("span");gap.className="dropGap";
          gap.textContent="⬇️ حط هنا";gap.style.flexBasis=clipW+"px"}
        const parent=fe.parentElement;
        if(parent&&di!==ci){const sibs=[...parent.children].filter(n=>n!==gap&&
            (el.dataset.clip?n.dataset.clip&&n.dataset.clip.split(":")[0]===String(ti):n.dataset.strip!==undefined));
          const ref=sibs[di];
          if(ref&&ref!==fe)parent.insertBefore(gap,dx<0?ref.nextSibling:ref);
          else if(!gap.parentElement)parent.appendChild(gap)}
        else if(gap.parentElement)gap.remove();
        const lab=fe.querySelector(".durLab");
        if(lab)lab.textContent=di!==ci?"↔️ غادي يولى رقم "+(di+1):"↔️ جرّ أكثر";
      }};
    const cleanup=()=>{finished=true;
      window.removeEventListener("pointermove",mv,true);
      window.removeEventListener("pointerup",up,true);
      window.removeEventListener("pointercancel",up,true);
      if(gap&&gap.parentElement)gap.remove();
      const fe=freshEl();fe.classList.remove("dragging","trimming");
      fe.style.transform="";fe.style.zIndex=""};
    const up=e2=>{
      if(finished)return;
      /* v0.1.17: pointercancel/up في WebView يقدر يرجع clientX مصفر ولا
         لبلاصة البداية — ما نمسحوش آخر dx حقيقي من pointermove */
      if(e2&&e2.type!=="pointercancel"&&typeof e2.clientX==="number"&&e2.clientX>0){
        const upDx=e2.clientX-x0;
        dx=Math.abs(upDx)>=Math.abs(lastDx)?upDx:lastDx;
      }else dx=lastDx;
      const wasMoved=moved||Math.abs(dx)>6;
      cleanup();
      if(!wasMoved){selectClipAt(ti,ci);return}
      suppressClipClickUntil=Date.now()+400;
      if(handle){
        const r=trimMath(orig,handle.dataset.trim,dx,ti===0);
        clip.sec=r.sec;clip.start=r.start;clip.trimStart=r.trimStart;clip._trimmed=true;
        saveProjects();loadTimeline();
        if(clip.kind==="mainVideo")seekPreviewToTrim(clip);
        toast("تقص المقطع: ولى "+clip.sec+"ث ✂️");return}
      const clips=current.tracks[ti].clips;
      /* RTL: الجر لليسار = لقدام، لليمين = للوراء؛ الإفلات كينقل لبلاصة الرقم */
      const ni=dropIndex();
      if(ni!==ci&&clips.length>1){
        const[movedClip]=clips.splice(ci,1);clips.splice(ni,0,movedClip);
        selClip=[ti,ni];
        if(ti===0)normalizeVideoStarts();
        saveProjects();loadTimeline();
        toast("تبدل الترتيب ↔️ المقطع ولى رقم "+(ni+1));return}
      if(clip.kind==="mainVideo"){saveProjects();loadTimeline();
        toast("جرّ المقطع أكثر لليسار ولا لليمين باش يتبدل الترتيب ↔️");return}
      clip.start=dragStartMath(orig.start,dx);
      saveProjects();loadTimeline();
      toast(clip.start>0?"تزحزح المقطع: كيبدا في "+clip.start+"ث ↔️":"المقطع في البداية ↔️")};
    /* مستمعات على window بـ capture: إعادة رسم التايملاين ولا تمرير WebView ما يقتلوش الجرّ */
    window.addEventListener("pointermove",mv,true);
    window.addEventListener("pointerup",up,true);
    window.addEventListener("pointercancel",up,true);
  });
}
function seekPreviewToTrim(clip){
  const v=$("preview");if(!v||!isFinite(v.duration))return;
  const a=+clip.trimStart||0;
  try{v.currentTime=Math.min(a+0.05,Math.max(0,v.duration-0.1))}catch(e){}
  $("previewPoster").style.display="none";
}
function loadTimeline(){
  ensureProject();
  if(selClip){const t=current.tracks[selClip[0]];if(!t||!t.clips[selClip[1]])selClip=null} /* v0.1.24: اختيار قديم ما كيبقاش معلق */
  const order=current.tracks.map((tr,ti)=>({tr,ti}))
    .filter(({tr,ti})=>ti===0||tr.clips.length||tr.own)
    .sort((a,b)=>(b.tr.applied?1:0)-(a.tr.applied?1:0));
  $("timeline").innerHTML=order.map(({tr,ti})=>'<div class="track'+(tr.applied?" applied":"")+(tr.hidden?" isHidden":"")+(tr.muted?" isMuted":"")+'" data-track="'+ti+'">'+
    '<span class="lab">'+esc(tr.name)+'<span class="trackToggles">'+
    '<button data-track-hide="'+ti+'" title="إخفاء/إظهار المسار">'+(tr.hidden?"🙈":"👁️")+'</button>'+
    '<button data-track-mute="'+ti+'" title="كتم/تشغيل صوت المسار">'+(tr.muted?"🔇":"🔊")+'</button></span></span>'+
    (tr.clips.length?tr.clips.map((c,ci)=>{
      const isSel=selClip&&selClip[0]===ti&&selClip[1]===ci;
      const off=Math.min(400,Math.round((+c.start||0)*PX_PER_SEC));
      const vOrder=ti===0&&c.kind==="mainVideo"
        ?tr.clips.filter(x=>x.kind==="mainVideo").indexOf(c)+1:0;
      return '<span class="clip '+tr.cls+(isSel?" sel":"")+(c._new?" new":"")+(c.kind==="music"?" musicClip":"")+'" style="flex:0 0 '+Math.max(c.kind==="music"?240:96,Math.round((c.sec||1)*PX_PER_SEC))+'px;margin-inline-start:'+(ti===0?0:off)+'px" data-clip="'+ti+":"+ci+'" title="'+esc(c.label)+'">'+
      (isSel?'<span class="trimHandle hStart" data-trim="start" title="جرّ لقص البداية">◀</span>':"")+
      (vOrder?'<span class="orderLab" data-order="'+vOrder+'">'+vOrder+'</span>':"")+
      ((c.kind==="music"||c.kind==="sfx"||c.kind==="audio"||c.kind==="voice")?'<span class="playMark">▶</span>':"")+
      '<span class="clipName">'+esc(c.label)+'</span><span class="durLab">· '+(c.sec||1)+'ث</span>'+
      (isSel?'<span class="splitLine" data-split-line style="right:50%"></span>':"")+
      (isSel?'<span class="trimHandle hEnd" data-trim="end" title="جرّ لقص النهاية">▶</span>':"")+'</span>'}).join("")
      :'<span class="trackEmpty">خاوي — زيد من الاختصارات لتحت 👇</span>')+
    '<button class="btn" data-addclip="'+ti+'" title="زيد مقطع">＋</button></div>').join("");
  document.querySelectorAll("[data-track-hide]").forEach(b=>b.onclick=e=>{e.stopPropagation();
    const tr=current.tracks[+b.dataset.trackHide];tr.hidden=!tr.hidden;
    if(tr.hidden&&(tr.name.includes("كابشن")||tr.name.includes("نصوص")))setPreviewCaption("");
    if(tr.hidden&&tr.name.includes("فيديو"))$("preview").style.opacity=".25";
    else if(tr.name.includes("فيديو"))$("preview").style.opacity="";
    saveProjects();loadTimeline();toast(tr.hidden?"تخفى المسار 🙈":"بان المسار 👁️")});
  document.querySelectorAll("[data-track-mute]").forEach(b=>b.onclick=e=>{e.stopPropagation();
    const ti=+b.dataset.trackMute,tr=current.tracks[ti];tr.muted=!tr.muted;
    if(tr.muted)stopTimelineAudio();
    if(ti===0||tr.name.includes("فيديو"))$("preview").muted=!!tr.muted;
    saveProjects();loadTimeline();toast(tr.muted?"تكتم صوت المسار 🔇":"رجع صوت المسار 🔊")});
  document.querySelectorAll("[data-clip]").forEach(el=>el.onclick=ev=>{
    if(Date.now()<suppressClipClickUntil)return;
    if(ev.target.closest&&ev.target.closest(".trimHandle"))return;
    selClip=el.dataset.clip.split(":").map(Number);
    const c=current.tracks[selClip[0]].clips[selClip[1]];
    if(c&&(c.kind==="music"||c.kind==="sfx"||c.kind==="audio"))playClipAudio(c).catch(e=>toast("ما قدرناش نشغلو الصوت: "+e.message));
    else if(c&&c.kind==="voice")speakText(c.text||c.label);
    else if(c&&(c.kind==="caption"||c.kind==="text"))setPreviewCaption(c.text||c.label);
    else if(c&&c.kind==="keyframes")playKeyframes(c.target,c.points,c.sec);
    loadTimeline()});
  document.querySelectorAll("[data-clip]").forEach(el=>bindClipDrag(el));
  renderStrip();renderContextBar();
  const trackKinds=["feature","caption","text","effect","music","audio"];
  document.querySelectorAll("[data-addclip]").forEach(b=>b.onclick=()=>{
    const ti=+b.dataset.addclip;
    if(ti===0){$("mainVideo").click();return}
    const kind=trackKinds[ti]||"feature";
    current.tracks[ti].clips.push({label:"مقطع جديد",sec:3,kind,text:kind==="caption"||kind==="text"?"مقطع جديد":undefined,_new:true});
    saveProjects();loadTimeline()});
}
function setPreviewCaption(text){
  const el=$("previewCaption");if(!el)return;
  el.textContent=String(text||"").replace(/^[^:：]{1,30}[:：]\s*/,"");
  el.style.display=el.textContent?"block":"none";
}
/* v0.1.24: تكرار/حذف كيتحققو من أن المقطع المختار مازال كاين — قبل كان اختيار قديم
   (مثلاً من بعد استيراد فيديو جديد) كيزيد مقطع خاوي {} في الشريط */
$("dupClipBtn").onclick=()=>{const s=selClipObj();if(!s||!s.clip)return toast("اختار مقطع أولاً");
  s.tr.clips.splice(selClip[1]+1,0,{...s.clip});saveProjects();loadTimeline()};
$("delClipBtn").onclick=()=>{const s=selClipObj();if(!s||!s.clip)return toast("اختار مقطع أولاً");
  s.tr.clips.splice(selClip[1],1);selClip=null;saveProjects();loadTimeline()};
$("addTrackBtn").onclick=()=>{ensureProject();current.tracks.forEach(tr=>tr.applied=false);const n=current.tracks.filter(t=>t.name.includes("مسار جديد")).length+1;current.tracks.push({name:"🎚️ مسار جديد "+n,cls:"t"+(1+current.tracks.length%5),applied:true,own:true,clips:[]});saveProjects();loadTimeline();const det=$("timelineDetails");if(det)det.open=true;const el=document.querySelector('[data-track="'+(current.tracks.length-1)+'"]');if(el)setTimeout(()=>el.scrollIntoView({behavior:"smooth",block:"center"}),60);toast("تزاد مسار جديد خاوي 🎚️ — زيد فيه مقاطع بـ＋")};
$("undoBtn").onclick=()=>{if(!undoStack.length)return toast("ما كاين حتى حاجة للتراجع ↩️");
  redoStack.push(snapshotProject());restoreSnapshot(undoStack.pop(),"تراجعنا خطوة ↩️")};
$("redoBtn").onclick=()=>{if(!redoStack.length)return toast("ما كاين حتى حاجة للإعادة ↪️");
  undoStack.push(snapshotProject());restoreSnapshot(redoStack.pop(),"عدنا خطوة لقدام ↪️")};
$("playBtn").onclick=async()=>{const v=$("preview");
  if(mainVideoFile||v.src){$("previewPoster").style.display="none";
    if(!v.videoWidth&&mainVideoFile){previewReady=false;previewAttemptIdx=-1;retryPreview("play");
      toast("كنعاود نجهز الفيديو… اضغط ▶️ مرة أخرى بعد ثواني");return}
    const mv=mainVideoClip(),a=mv?(+mv.trimStart||0):0,b=mv?a+(+mv.sec||0):0;
    if(v.paused&&(v.currentTime<a||(b&&v.currentTime>=b-0.05))){
      try{v.currentTime=a}catch(e){}
      previewClipIdx=0}
    /* v0.1.24: ▶️ كيحترم الكتم 🔇 ديال مسار الفيديو — قبل كان كيرجع الصوت بلا ما تختار */
    const muted=!!(current&&current.tracks&&current.tracks[0]&&current.tracks[0].muted);
    try{if(v.paused){v.muted=muted;await v.play();playTimelineMusic()}else{v.pause();stopTimelineAudio()}}
    catch(e){try{v.muted=true;await v.play();setTimeout(()=>{v.muted=muted},350);playTimelineMusic()}
      catch(e2){toast("اضغط زر ▶️ في الفيديو نفسه باش يتشغل")}}}
  else{const m=timelineAudioClips()[0];
    if(m){try{await playClipAudio(m);toast("كتشغل الموسيقى ديال التايملاين 🎵")}catch(e){toast(e.message)}}
    else toast("جيب فيديو من 📁 ملفات أولاً")}};
$("edHome").onclick=()=>go("home");
$("edExport").onclick=()=>{openMoreSheet();setTimeout(()=>{const b=$("mp4ExportBtn");if(b){b.scrollIntoView({behavior:"smooth",block:"center"});setTimeout(()=>b.click(),450)}},120)};
$("prevBtn").onclick=()=>{const v=$("preview");v.currentTime=0;previewClipIdx=0;syncPlayhead()};
/* v0.1.24: ⏭️ كيرمي استثناء إلا المدة ما معروفاش (NaN/Infinity) — دابا كيتحقق قبل */
$("nextBtn").onclick=()=>{const v=$("preview");if(isFinite(v.duration)&&v.duration>0)v.currentTime=Math.max(0,v.duration-0.1);syncPlayhead()};
$("preview").addEventListener("timeupdate",()=>syncPlayhead()); /* v0.1.29: مرجع كسول حيت syncPlayhead في engine.js */
/* v0.1.24: المعاينة كتلعب الترتيب الكامل ديال مقاطع الفيديو: ملي كيسالي مقطع
   كننتقلو للمقطع اللي من بعدو (trimStart ديالو وسرعتو) بلا ما نقفو، وغير آخر
   مقطع كيوقف. أثناء التصدير هاد المعالج ما كيخدمش — كان كيحبس الفيديو في كل
   قطع (فيديو مقصوص + مقسوم) والتصدير كيتجمد من بعد المقطع الأول */
let previewClipIdx=0;
$("preview").addEventListener("timeupdate",()=>{const v=$("preview");
  if(exporting||v.paused)return;
  const clips=videoClipsInOrder();if(!clips.length)return;
  const inRange=k=>{const c=clips[k],a=+c.trimStart||0;return v.currentTime>=a-0.05&&v.currentTime<a+(+c.sec||0)};
  let i=previewClipIdx;
  if(!(i>=0&&i<clips.length&&inRange(i))){
    i=clips.findIndex((_,k)=>inRange(k));
    if(i>=0){previewClipIdx=i;return} /* المستخدم قلب/جرّ لمقطع آخر — عادي */
    i=previewClipIdx>=0&&previewClipIdx<clips.length?previewClipIdx:0;
    const c=clips[i],a=+c.trimStart||0,b=a+(+c.sec||0);
    if(v.currentTime<a-0.05){try{v.currentTime=a}catch(e){}return} /* فراغ قبل المقطع: ارجع لبدايتو */
    if(!(b>0)||v.currentTime<b-0.03)return;
    const nx=i+1<clips.length?clips[i+1]:null;
    if(!nx&&!(+c.trimStart>0)&&!c._trimmed)return; /* آخر مقطع بلا قص: كيوقف طبيعي في النهاية */
    if(nx){try{v.currentTime=+nx.trimStart||0}catch(e){}v.playbackRate=nx.speed||1;previewClipIdx=i+1;return}
    try{v.pause();v.currentTime=a}catch(e){}stopTimelineAudio()}});
$("preview").addEventListener("play",()=>syncPlayhead());
$("preview").addEventListener("pause",()=>syncPlayhead());
$("preview").addEventListener("play",()=>kfSyncLoop());
$("preview").addEventListener("seeked",()=>kfApplyAt($("preview").currentTime||0));
$("preview").addEventListener("timeupdate",()=>{if($("preview").paused)kfApplyAt($("preview").currentTime||0)});
let mainVideoFile=null,mainVideoURL=null;
