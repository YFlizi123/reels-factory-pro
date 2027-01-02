/* Reels Factory Pro — export.js: التصدير MP4/WebM + فصل طبقات Gemini + إعدادات + إقلاع التطبيق
   وحدة كلاسيكية (بلا bundler): كتتحمل بالترتيب وكتشارك النطاق العام،
   بحال بنية المحررات الاحترافية مقسمة طبقات — كودنا الخاص، بلا نسخ من أي تطبيق. */
const presets=[["TikTok 9:16","1080x1920"],["YT Short 9:16","1080x1920"],["YouTube 16:9","1920x1080"],["Instagram 1:1","1080x1080"],["4K HDR","2160x3840"]];
let preset=presets[0];
$("exportPresets").innerHTML=presets.map((p,i)=>'<button class="chip'+(i===0?" on":"")+'" data-preset="'+i+'">'+p[0]+'</button>').join("");
document.querySelectorAll("[data-preset]").forEach(b=>b.onclick=()=>{preset=presets[+b.dataset.preset];
  document.querySelectorAll("[data-preset]").forEach(x=>x.classList.toggle("on",x===b))});
$("exportBtn").onclick=async()=>{
  const plan={app:"Reels Factory Pro v0.1.30",project:current?current.name:"",channel:store.get("channel","أخبار السوق"),
    contentType:current?ctById(current.contentType||contentType).name:ctById(contentType).name,
    style:(()=>{const c=ctById(current?current.contentType||contentType:contentType);return{hook:c.hook,caption:c.caption,music:c.music,templates:c.templates}})(),
    preset:preset[0],export:{format:"MP4",codec:"H.264",resolution:preset[1],fps:30,audio:"AAC"},
    tracks:current?current.tracks:[],script:current?current.script:"",
    ffmpeg:'ffmpeg -i intro.mp4 -i main.mp4 -i outro.mp4 -filter_complex "[0:v][1:v][2:v]concat=n=3:v=1:a=0[v]" -map "[v]" -c:v libx264 -r 30 -s '+preset[1]+' out.mp4',
    note:"v0.1.30 Pro: تصدير MP4 مباشر داخل الهاتف (Canvas + MediaRecorder). هاد الخطة JSON + FFmpeg بديل للتركيب في الحاسوب."};
  const text=JSON.stringify(plan,null,2);$("exportOut").textContent=text;
  try{if(navigator.share)await navigator.share({title:"خطة مونتاج",text});
  else{await navigator.clipboard.writeText(text);toast("تنسخات خطة المونتاج 📋")}}catch(e){toast("الخطة باينة في التفاصيل التقنية")}
};

/* v0.1.17: انتظر seeked + إطار مرسوم فعلاً قبل ما يبدا التسجيل */
function seekVideoFrame(vid,t){
  return new Promise(res=>{
    let done=false;const fin=()=>{if(done)return;done=true;
      vid.removeEventListener("seeked",fin);
      const raf=window.requestAnimationFrame||(f=>setTimeout(f,16));
      raf(()=>raf(res))};
    vid.addEventListener("seeked",fin);
    try{
      if(Math.abs((vid.currentTime||0)-t)<0.02&&vid.readyState>=2)fin();
      else vid.currentTime=t;
    }catch(e){fin()}
    setTimeout(fin,1500);
  });
}
/* محرك MP4: رسم المشهد في Canvas والتقاطه بـ MediaRecorder.
   كنفضلو MP4/H.264 إلا دعمها الجهاز، وإلا WebM بصراحة بلا ما نسميوه MP4. */
const MP4_MIMES=["video/mp4;codecs=avc1.42E01E,mp4a.40.2","video/mp4;codecs=avc1.4d401f,mp4a.40.2","video/mp4;codecs=avc1.640028,mp4a.40.2","video/mp4;codecs=avc1","video/mp4",
  "video/webm;codecs=vp9,opus","video/webm;codecs=vp8,opus","video/webm"];
function pickMime(){if(typeof MediaRecorder==="undefined")return null;
  for(const m of MP4_MIMES){try{if(MediaRecorder.isTypeSupported(m))return m}catch(e){}}return null}
(function showExportSupport(){const m=pickMime();const el=$("exportSupport");if(!el)return;
  el.textContent=!m?"⚠️ هاد الجهاز/المتصفح ما كيدعمش التسجيل المباشر — استعمل خطة JSON + FFmpeg."
    :m.startsWith("video/mp4")?"✅ جهازك كيدعم تصدير MP4 مباشرة."
    :"⚠️ جهازك ما كيدعمش MP4 في التسجيل المباشر، غادي يتصدّر WebM (كيخدم في أغلب المنصات) — ولا استعمل خطة JSON."})();
let lastExport=null,exporting=false,audioCtx=null,mediaSrcNode=null;
function exportSize(){let[w,h]=preset[1].split("x").map(Number);
  const scale=Math.min(1,1920/Math.max(w,h)); /* سقف 1080x1920 للاستقرار داخل الهاتف */
  return[Math.max(2,Math.round(w*scale/2)*2),Math.max(2,Math.round(h*scale/2)*2)]}
function exportLayers(kind){
  ensureProject();
  const seen=new Set(),out=[];
  const stripInternal=/^(?:(?:CC|Aa|✨|🤖|🎙️)\s*)?(?:كابشن Gemini|نص Gemini|كابشن|نص|مشهد|من هاتفي|مؤثر صوتي|موسيقى)[:：]\s*/i;
  current.tracks.forEach(tr=>{
    if(tr.hidden)return;
    (tr.clips||[]).forEach(c=>{
      if(c.kind!==kind)return;
      const text=String(c.text||c.label||"").replace(stripInternal,"").trim();
      if(!text)return;
      const start=+c.start||0,sec=+c.sec||5;
      const key=text+"|"+start+"|"+sec;
      if(seen.has(key))return;seen.add(key);
      out.push({text,sec,start});
    })});
  return out;
}
function captionSegments(){
  const clips=exportLayers("caption");
  let t=0;const segs=clips.map(c=>{
    const start=c.start>0?c.start:t;
    const s={start,end:start+c.sec,text:c.text};t=Math.max(t,s.end);return s});
  if(segs.length)return segs;
  const lines=((current&&current.script)||"").split(/\n+/).filter(Boolean);
  return lines.map((l,i)=>({start:i*5,end:i*5+5,text:l}));
}
function exportTextLayers(){
  return exportLayers("text").map(c=>({start:c.start,end:c.start+c.sec,text:c.text}));
}
function wrapLines(ctx,text,maxW){const words=String(text).split(/\s+/);const lines=[];let line="";
  for(const wd of words){const test=line?line+" "+wd:wd;
    if(ctx.measureText(test).width>maxW&&line){lines.push(line);line=wd}else line=test}
  if(line)lines.push(line);return lines.slice(0,3)}
function roundRect(ctx,x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);
  ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath()}
function drawCover(ctx,vid,x,y,w,h){const vw=vid.videoWidth,vh=vid.videoHeight;if(!vw||!vh)return;
  const s=Math.max(w/vw,h/vh),dw=vw*s,dh=vh*s;ctx.drawImage(vid,x+(w-dw)/2,y+(h-dh)/2,dw,dh)}
function drawContain(ctx,vid,x,y,w,h){const vw=vid.videoWidth,vh=vid.videoHeight;if(!vw||!vh)return;
  const s=Math.min(w/vw,h/vh),dw=vw*s,dh=vh*s;ctx.drawImage(vid,x+(w-dw)/2,y+(h-dh)/2,dw,dh)}
function drawExportFrame(ctx,W,H,t,vid,segs,texts,showVid){
  const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,"#e0f2fe");g.addColorStop(.55,"#fff8ec");g.addColorStop(1,"#fde68a");
  ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  const hasVideoClips=videoClipsInOrder().length>0||!!mainVideoFile;
  const hasVid=showVid!==false&&vid&&vid.src&&vid.readyState>=2&&vid.videoWidth;
  if(hasVid){ctx.save();try{ctx.filter="blur(28px) brightness(.75)"}catch(e){}
    drawCover(ctx,vid,-40,-40,W+80,H+80);ctx.restore();
    /* Keyframes: زوم وتحريك الفيديو/الصورة في التصدير */
    const kf=current&&current.tracks?current.tracks.flatMap(tr=>tr.hidden?[]:tr.clips)
      .find(c=>c.kind==="keyframes"&&(c.target==="video"||c.target==="image")):null;
    ctx.save();
    if(kf&&kf.points&&kf.points.length>=2){
      const pts=[...kf.points].sort((a,b)=>a.t-b.t);
      let a=pts[0],b=pts[pts.length-1];
      for(let i=0;i<pts.length-1;i++)if(t>=pts[i].t&&t<=pts[i+1].t){a=pts[i];b=pts[i+1];break}
      const span=Math.max(.001,b.t-a.t),k=Math.max(0,Math.min(1,(t-a.t)/span));
      const zoom=((a.zoom||100)+(b.zoom-a.zoom)*k)/100;
      const dx=((a.x||0)+((b.x||0)-(a.x||0))*k)/540*W;
      const dy=((a.y||0)+((b.y||0)-(a.y||0))*k)/540*W;
      const rot=((a.rot||0)+((b.rot||0)-(a.rot||0))*k)*Math.PI/180;
      ctx.translate(W/2+dx,H*.47+dy);ctx.scale(zoom,zoom);ctx.rotate(rot);
      ctx.translate(-W/2,-H*.47);
      ctx.globalAlpha=Math.max(0,Math.min(1,(((a.opacity??100)+(((b.opacity??100)-(a.opacity??100))*k))/100)));
    }
    drawContain(ctx,vid,0,H*.11,W,H*.72);ctx.restore();
  }else if(hasVideoClips){
    /* كاين فيديو: حتى فراغ قبل أول مقطع كيبان أول إطار/أسود + العنوان،
       عمر مشهد القهوة ما يدخل في أي جزء */
    ctx.fillStyle="#0b1c2a";ctx.fillRect(0,0,W,H);
    if(vid&&vid.readyState>=2&&vid.videoWidth)drawContain(ctx,vid,0,H*.11,W,H*.72);
  }else{
    ctx.textAlign="center";ctx.font=Math.round(W*.30)+"px system-ui";
    const bounce=Math.abs(Math.sin(t*2.2))*H*.012;
    ctx.fillText("☕",W/2,H*.52-bounce);
    ctx.font="800 "+Math.round(W*.045)+"px system-ui";ctx.fillStyle="#173042";
    ctx.fillText(store.get("channel","أخبار السوق"),W/2,H*.60);
  }
  /* العنوان في الفوق — v0.1.24: تحريك «العنوان» من لوحة التحريك كيت رسم في التصدير
     في وقتو (بداية + تأخير + مدة) على حساب الحركة ديالو، بلا نبض دائم على طول الفيديو */
  const activeTexts=(texts||[]).filter(x=>t>=x.start&&t<x.end);
  const title=(activeTexts[0]&&activeTexts[0].text)||(current&&current.name)||$("layerTitle").textContent||"أخبار السوق";
  const anims=current&&current.tracks?current.tracks.flatMap(tr=>tr.hidden?[]:tr.clips)
    .filter(c=>c&&c.anim&&c.anim.preset&&c.anim.layer==="✍️ العنوان"):[];
  const ac=anims.find(c=>{const s=+c.start||0;return t>=s&&t<s+(+c.anim.delay||0)+(c.anim.duration||c.sec||2)})||null;
  let pulse=1,slide=0,rot=0,zoom=1,fade=1,px=0,py=0;
  if(ac){const s=+ac.start||0,dur=Math.max(.2,ac.anim.duration||2),dl=+ac.anim.delay||0;
    if(t<s+dl)fade=(ac.anim.preset==="ظهور"||ac.anim.preset==="انزلاق"||ac.anim.preset==="دوران")?0:1;
    else{const q=Math.max(0,Math.min(1,(t-s-dl)/dur)),p=ac.anim.preset;
      if(p==="ظهور")fade=q;else if(p==="انزلاق")slide=(1-q)*W*.5;else if(p==="تكبير")zoom=.6+.4*q;
      else if(p==="دوران")rot=(1-q)*2*Math.PI;else if(p==="نبض")pulse=1+Math.sin(q*Math.PI*6)*.08;
      else if(p==="مسار مخصص"&&ac.anim.path&&ac.anim.path.length>1){
        const path=ac.anim.path,u=q*(path.length-1),i=Math.min(path.length-2,Math.floor(u)),f=u-i;
        const lerp=(k)=>path[i][k]+(((path[i+1]||path[i])[k]-path[i][k])*f);
        px=(lerp(0)-path[0][0])/100*W*.5;py=(lerp(1)-path[0][1])/100*H*.25;
        fade=1-Math.max(0,(q-.85)/.15)}}}
  ctx.save();ctx.globalAlpha=fade;ctx.translate(W/2+slide+px,H*.065+py);ctx.scale(zoom*pulse,zoom*pulse);ctx.rotate(rot);
  ctx.font="900 "+Math.round(W*.052)+"px system-ui";
  const tw=Math.min(W*.92,ctx.measureText(title).width+W*.09);
  ctx.fillStyle="rgba(10,30,50,.88)";roundRect(ctx,-tw/2,-H*.032,tw,H*.064,Math.round(W*.03));ctx.fill();
  ctx.fillStyle="#fff";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(title,0,0);
  ctx.fillStyle="#22c55e";ctx.fillRect(-tw*.22,H*.020,tw*.44,Math.max(3,H*.004));ctx.restore();
  activeTexts.slice(1,3).forEach((x,i)=>{
    ctx.font="800 "+Math.round(W*.042)+"px system-ui";ctx.textAlign="center";ctx.textBaseline="middle";
    const w2=Math.min(W*.92,ctx.measureText(x.text).width+W*.08),y2=H*(.115+i*.05);
    ctx.fillStyle="rgba(10,30,50,.78)";roundRect(ctx,W/2-w2/2,y2-H*.024,w2,H*.048,Math.round(W*.025));ctx.fill();
    ctx.fillStyle="#fff";ctx.fillText(x.text,W/2,y2)});
  /* الكابشن فوق منطقة الأمان، والأسفل يبقى خاوي.
     v0.1.24: الكابشن كيبان غير في مدتو هو — قبل كان آخر كابشن كيبان من البداية وفي الفراغات */
  const seg=segs.find(s=>t>=s.start&&t<s.end)||null;
  if(seg&&seg.text){ctx.font="800 "+Math.round(W*.048)+"px system-ui";
    const lines=wrapLines(ctx,seg.text,W*.86);const lh=H*.036,bh=lines.length*lh+H*.028;
    const by=H*.845-bh;ctx.fillStyle="rgba(10,30,50,.82)";
    roundRect(ctx,W*.05,by,W*.90,bh,Math.round(W*.028));ctx.fill();
    ctx.fillStyle="#fff";ctx.textAlign="center";ctx.textBaseline="middle";
    lines.forEach((l,i)=>ctx.fillText(l,W/2,by+H*.014+lh*(i+.5)));}
  ctx.textBaseline="alphabetic";
}
function setExportProgress(pct,stage,elapsed){$("genPct").textContent=pct+"%";
  $("genFill").style.width=pct+"%";$("genStage").textContent=stage;
  $("genMeta").textContent="الوقت المنقضي: "+elapsed+" ثانية • ما تسدش التطبيق حتى يسالي التصدير"}
$("mp4ExportBtn").onclick=async()=>{
  if(exporting)return;
  /* التقدم كيبان فوراً عند الضغط: حتى خطوة ما كتخدم في الصمت (v0.1.13) */
  exporting=true;
  const overlay=$("genOverlay");overlay.style.display="flex";overlay.style.zIndex="999";
  overlay.style.visibility="visible";void overlay.offsetWidth;
  let cancelled=false,lastProgress=Date.now(),watchdog=null;
  const tStart=Date.now();
  const progress=(pct,stage)=>{lastProgress=Date.now();
    setExportProgress(Math.max(1,Math.min(99,pct)),stage,Math.round((Date.now()-tStart)/1000))};
  const fail=(msg)=>{clearInterval(watchdog);exporting=false;
    $("genPct").textContent="⚠️";$("genFill").style.width="0%";
    $("genStage").textContent=msg;
    $("genMeta").textContent="ما تصدّر حتى بديل صامت. صلح المشكل وعاود المحاولة.";
    $("genCancel").textContent="✖ سد";
    $("genCancel").onclick=()=>{overlay.style.display="none";$("genCancel").textContent="✖ إلغاء العملية"};
    toast(msg)};
  $("genCancel").textContent="✖ إلغاء العملية";
  $("genCancel").onclick=()=>{cancelled=true};
  progress(1,"تصدير MP4 — كنبدا…");
  watchdog=setInterval(()=>{
    if(Date.now()-lastProgress>15000&&!cancelled){
      cancelled=true;
      fail("⚠️ التصدير وقف بلا تقدم 15 ثانية — عاود المحاولة، وإلا بقى المشكل عاود اختار الفيديو من 📁 ملفات.");
    }},1000);
  const withTimeout=(pr,ms,label)=>Promise.race([pr,
    new Promise((_,rej)=>setTimeout(()=>rej(new Error(label||"timeout")),ms))]);
  try{
    const mime=pickMime();
    if(!mime||typeof HTMLCanvasElement==="undefined"||!HTMLCanvasElement.prototype.captureStream)
      return fail("هاد الجهاز ما كيدعمش التصدير المباشر — استعمل خطة JSON + FFmpeg ⚠️");
    if(!current)loadTimeline();
    /* v0.1.24: إلا كانو مقاطع فيديو في التايملاين والملف ما كاينش في الذاكرة (مشروع
       محلول من جديد)، ما كيتصدرش مشهد خاوي بلا فيديو مع «بنجاح» — رسالة واضحة */
    if(!mainVideoFile&&videoClipsInOrder().length)
      throw new Error("الفيديو الرئيسي ما كاينش في الذاكرة — عاود اختارو من 📁 ملفات ولا من مركز الأصول قبل ما تصدّر ⚠️");
    /* v0.1.24: مسار الفيديو المخفي 🙈/المكتوم 🔇 كيتحترم في التصدير */
    const vtr=current&&current.tracks?current.tracks[0]:null,vHidden=!!(vtr&&vtr.hidden),vMuted=!!(vtr&&vtr.muted);
    const vid=$("preview"),hasVid=!!mainVideoFile&&!vHidden;
    const plan=exportTimelinePlan();
    const segs=plan.segs,texts=plan.texts;
    const mv=plan.clips[0]||mainVideoClip();
    const trimStart=mv?(+mv.trimStart||0):0;
    if(hasVid){
      progress(3,"تصدير MP4 — كنتحقق من الفيديو الرئيسي…");
      /* تحقق بلا مسح معالجات المعاينة وبلا إعادة تحميل إلا لزم */
      if(vid.readyState<2||!vid.videoWidth){
        if(!vid.src&&mainVideoURL){vid.src=mainVideoURL;vid.load()}
        await withTimeout(new Promise((res,rej)=>{
          const ok=()=>{cleanup();res()},bad=()=>{cleanup();rej(new Error("decode"))};
          const cleanup=()=>{vid.removeEventListener("loadeddata",ok);
            vid.removeEventListener("canplay",ok);vid.removeEventListener("error",bad,true)};
          vid.addEventListener("loadeddata",ok);vid.addEventListener("canplay",ok);
          vid.addEventListener("error",bad,true);
          if(vid.readyState>=2&&vid.videoWidth)ok();
        }),6000,"verify-timeout").catch(e=>{
          throw new Error("ما قدرناش نقراو الفيديو الرئيسي للتصدير — عاود اختارو من 📁 ملفات ولا جرّب MP4 آخر.")});
      }
      if(cancelled)throw new Error("__cancelled");
      vid.pause();
      progress(6,"تصدير MP4 — كنجهز أول إطار…");
      await seekVideoFrame(vid,firstFrameSeekTime(trimStart,vid.duration));
      if(!vid.videoWidth||!isFinite(vid.duration)||vid.duration<=0)
        throw new Error("ما قدرناش نقراو الفيديو الرئيسي للتصدير — عاود اختارو من 📁 ملفات ولا جرّب MP4 آخر.");
    }
    let duration=hasVid?plan.duration
      :(segs.length?Math.max(...segs.map(x=>x.end)):15);
    duration=Math.min(Math.max(0.5,duration),180);
    if(!hasVid)duration=Math.max(3,duration);
    const[W,H]=exportSize();
    const canvas=document.createElement("canvas");canvas.width=W;canvas.height=H;
    const ctx=canvas.getContext("2d");
    if(!ctx)throw new Error("تعذر تجهيز لوحة التصدير في هاد الجهاز.");
    /* v0.1.17: ارسم أول إطار قبل captureStream باش أول إطار مسجل ما يكونش أسود */
    drawExportFrame(ctx,W,H,0,hasVid?vid:null,segs,texts,hasVid);
    let exportPoster="";try{exportPoster=canvas.toDataURL("image/jpeg",0.85)}catch(e){}
    const stream=canvas.captureStream(30);
    let audioNote="بلا صوت";
    const musicClips=timelineAudioClips();
    let musicSources=[];
    progress(9,"تصدير MP4 — كنجهز الصوت…");
    if(musicClips.length){
      try{
        audioCtx=audioCtx||new(window.AudioContext||window.webkitAudioContext)();
        await withTimeout(audioCtx.resume(),3000,"audio-resume");
        const dest=audioCtx.createMediaStreamDestination();
        if(hasVid&&!mediaSrcNode)mediaSrcNode=audioCtx.createMediaElementSource(vid);
        /* v0.1.24: كل تصدير كيربط الصوت الأصلي من جديد — والكتم كيقطعو من التسجيل */
        if(mediaSrcNode){try{mediaSrcNode.disconnect()}catch(e){}
          if(hasVid&&!vMuted){mediaSrcNode.connect(dest);mediaSrcNode.connect(audioCtx.destination)}}
        for(const c of musicClips.slice(0,4)){
          progress(11,"تصدير MP4 — كنقرا الموسيقى…");
          const blob=await withTimeout(getClipAudioBlob(c),5000,"music-blob");
          const buf=await withTimeout(audioCtx.decodeAudioData(await blob.arrayBuffer()),5000,"music-decode");
          /* v0.1.24: غير الموسيقى كتكرر؛ المؤثر الصوتي/التعليق كيتشغلو مرة وحدة
             في بلاصتهم في التايملاين (قبل كانو كيكررو على طول التصدير من 0) */
          const isMusic=c.kind==="music",playLen=Math.max(+c.sec||0,buf.duration);
          const off=Math.max(0,Math.min(duration,+c.start||0));
          const src=audioCtx.createBufferSource();src.buffer=buf;src.loop=isMusic&&buf.duration<playLen;
          const gn=audioCtx.createGain();gn.gain.value=Math.max(.05,Math.min(1,c.volume??.5));
          src.connect(gn);gn.connect(dest);gn.connect(audioCtx.destination);
          musicSources.push({src,off,playLen});
        }
        dest.stream.getAudioTracks().forEach(tr=>stream.addTrack(tr));
        audioNote=hasVid?"بالصوت الأصلي + موسيقى التايملاين":"بموسيقى التايملاين";
      }catch(e){
        musicSources=[];audioNote="بلا موسيقى (تعذر قراءتها)";
        if(mediaSrcNode&&audioCtx){try{mediaSrcNode.connect(audioCtx.destination)}catch(_){}}
      }
    }
    if(hasVid&&!vMuted&&audioNote.startsWith("بلا")){
      try{
        if(!mediaSrcNode){
          const vs=vid.captureStream?vid.captureStream():null;
          const at=vs?vs.getAudioTracks():[];
          if(at.length){at.forEach(tr=>stream.addTrack(tr));
            audioNote="بالصوت الأصلي"+(musicClips.length?" (بلا موسيقى)":"")}
        }
      }catch(e){}
      if(audioNote.startsWith("بلا")&&!vMuted){try{
        audioCtx=audioCtx||new(window.AudioContext||window.webkitAudioContext)();
        await withTimeout(audioCtx.resume(),3000,"audio-resume").catch(()=>{});
        if(!mediaSrcNode){mediaSrcNode=audioCtx.createMediaElementSource(vid)}
        try{mediaSrcNode.disconnect()}catch(_){}
        mediaSrcNode.connect(audioCtx.destination);
        const dest=audioCtx.createMediaStreamDestination();mediaSrcNode.connect(dest);
        dest.stream.getAudioTracks().forEach(tr=>stream.addTrack(tr));
        audioNote="بالصوت الأصلي"+(musicClips.length?" (بلا موسيقى)":"");
      }catch(e){}}
    }
    if(cancelled)throw new Error("__cancelled");
    let recorder;try{recorder=new MediaRecorder(stream,{mimeType:mime,
      videoBitsPerSecond:Math.min(6000000,Math.max(2500000,W*H*3)),audioBitsPerSecond:128000})}
    catch(e){throw new Error("تعذر بدء التسجيل في هاد الجهاز ⚠️")}
    const chunks=[];
    recorder.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data)};
    $("genCancel").onclick=()=>{cancelled=true;try{recorder.stop()}catch(e){}};
    progress(14,"تصدير MP4 — كنركّب الفيديو والكابشن");
    if(hasVid){vid.pause();
      await seekVideoFrame(vid,firstFrameSeekTime(trimStart,vid.duration));
      drawExportFrame(ctx,W,H,0,vid,segs,texts,true);
      try{exportPoster=canvas.toDataURL("image/jpeg",0.85)}catch(e){}
      vid.muted=vMuted;
    }
    const t0=Date.now();recorder.start(250);
    drawExportFrame(ctx,W,H,0,hasVid?vid:null,segs,texts,hasVid);
    if(hasVid)await vid.play().catch(async()=>{vid.muted=true;await vid.play().catch(()=>{})});
    /* v0.1.24: كل مقطع صوتي كيبدا في وقتو في التايملاين (offset) وما يكملش على مدتو هو */
    musicSources.forEach(({src,off,playLen})=>{try{
      const when=audioCtx.currentTime+off,len=Math.min(playLen,Math.max(0.05,duration-off));
      src.start(when);src.stop(when+len)}catch(e){try{src.start()}catch(_){}}});
    const stages=["كنجهز المشهد","كنركّب الفيديو والكابشن","كنسجّل MP4","اللمسات الأخيرة"];
    let activeClip=-2;
    await new Promise(resolve=>{
      const tick=()=>{const t=(Date.now()-t0)/1000;
        let showVid=false;
        if(hasVid){
          const idx=plan.clips.findIndex(c=>t>=c.start&&t<c.start+c.sec);
          if(idx>=0){
            showVid=true;const c=plan.clips[idx];
            if(idx!==activeClip){activeClip=idx;
              try{vid.currentTime=c.trimStart+Math.max(0,t-c.start)*(c.speed||1)}catch(e){}
              vid.playbackRate=c.speed||1;
              if(vid.paused)vid.play().catch(()=>{});
            }else if(Math.abs(vid.currentTime-(c.trimStart+(t-c.start)*(c.speed||1)))>0.45){
              try{vid.currentTime=c.trimStart+(t-c.start)*(c.speed||1)}catch(e){}
            }
          }else if(activeClip!==-1){activeClip=-1;vid.pause()}
        }
        drawExportFrame(ctx,W,H,t,hasVid?vid:null,segs,texts,showVid);
        const pct=Math.min(99,Math.max(15,Math.round(t/duration*100)));
        progress(pct,"تصدير MP4 — "+stages[Math.min(3,Math.floor(pct/28))]+" ("+t.toFixed(1)+"/"+duration.toFixed(1)+"ث)");
        if(cancelled||t>=duration){resolve();return}
        requestAnimationFrame(tick)};
      tick()});
    if(recorder.state!=="inactive")
      await withTimeout(new Promise(r=>{recorder.onstop=r;recorder.stop()}),5000,"stop")
        .catch(()=>{});
    musicSources.forEach(({src})=>{try{src.stop()}catch(e){}});
    stopTimelineAudio();
    if(hasVid)vid.pause();
    /* v0.1.24: المعاينة كترجع لحالة المسار من بعد التصدير (كتم/سرعة) */
    if(mediaSrcNode&&audioCtx){try{mediaSrcNode.disconnect();mediaSrcNode.connect(audioCtx.destination)}catch(_){}}
    vid.playbackRate=1;vid.muted=vMuted;try{loadTimeline()}catch(e){}
    stream.getTracks().forEach(tr=>{try{tr.stop()}catch(e){}});
    if(cancelled)throw new Error("__cancelled");
    const baseMime=mime.split(";")[0],ext=baseMime==="video/mp4"?"mp4":"webm";
    const blob=new Blob(chunks,{type:baseMime});
    if(!blob.size)throw new Error("التصدير خرج خاوي — جرب مرة أخرى ولا استعمل خطة JSON ⚠️");
    const safeName=((current&&current.name)||"reels-factory-pro").replace(/[\\/:*?"<>|]/g,"-").slice(0,60);
    const file=new File([blob],safeName+"."+ext,{type:baseMime});
    /* v0.1.24: حيّد URL التصدير القديم قبل ما نعوضو — كان كيتعوض قبل التحقق،
       فكل تصدير كان كيبقي الـBlob ديالو عالق في الذاكرة */
    if(lastExport&&lastExport.url)URL.revokeObjectURL(lastExport.url);
    lastExport={file,blob,ext,url:URL.createObjectURL(blob)};
    const ep=$("exportPreview");
    if(exportPoster)ep.poster=exportPoster;
    ep.preload="auto";ep.src=lastExport.url;$("exportResult").style.display="block";
    ep.onloadeddata=()=>{try{ep.pause();if(ep.currentTime<0.04)ep.currentTime=0.05}catch(e){}};
    const showInfo=actual=>{
      /* v0.1.24: ملفات MediaRecorder كتقرا Infinity كمدة حتى كيتقلب الفيديو —
         كنبينو مدة التصدير الحقيقية بلا «Infinity ثانية» */
      const d=(isFinite(actual)&&actual>0.05)?actual:duration;
      $("exportInfo").textContent="✅ وجد الفيديو: "+ext.toUpperCase()+" · "+W+"×"+H+" · "+
        d.toFixed(1)+" ثانية · "+(blob.size/1048576).toFixed(1)+"MB · "+audioNote+
        (hasVid?" · فيه "+plan.clips.length+" مقطع فيديو بالترتيب 🎞️":" · مشهد عنوان/كابشن")+" · تحفظ حتى في مركز الأصول."};
    showInfo(0);
    $("exportPreview").ondurationchange=()=>showInfo($("exportPreview").duration);
    saveAsset(file,"فيديو").catch(()=>{});
    clearInterval(watchdog);exporting=false;overlay.style.display="none";
    if(!$("modal").classList.contains("on"))openMoreSheet();
    $("exportResult").scrollIntoView({behavior:"smooth",block:"center"});
    toast("تصدّر الفيديو بنجاح 🎬✅");
  }catch(e){
    clearInterval(watchdog);
    if(mediaSrcNode&&audioCtx){try{mediaSrcNode.connect(audioCtx.destination)}catch(_){}}
    if(e&&e.message==="__cancelled"){
      exporting=false;overlay.style.display="none";toast("تلغى التصدير ✖");return}
    fail("⚠️ "+((e&&e.message)||e));
  }
};
$("exportShareBtn").onclick=async()=>{if(!lastExport)return toast("صدّر الفيديو أولاً");
  try{if(navigator.canShare&&navigator.canShare({files:[lastExport.file]}))
      await navigator.share({files:[lastExport.file],title:lastExport.file.name});
    else if(navigator.share)await navigator.share({title:lastExport.file.name,text:"فيديو من Reels Factory Pro"});
    else toast("المشاركة ما مدعوماش هنا — استعمل الحفظ/التحميل")}
  catch(e){if(e.name!=="AbortError")toast("تعذرت المشاركة — جرب الحفظ")}};
$("exportSaveBtn").onclick=()=>{if(!lastExport)return toast("صدّر الفيديو أولاً");
  const a=document.createElement("a");a.href=lastExport.url;a.download=lastExport.file.name;
  document.body.appendChild(a);a.click();a.remove();
  toast("إلا ما نزلش الملف في أندرويد، استعمل «شارك الفيديو» واحفظو من تما 📤")};


/* ===== فصل الطبقات عبر Google Gemini + تحريك العناصر ===== */
const ANIM_PRESETS=[["ظهور","anFade"],["انزلاق","anSlide"],["تكبير","anZoom"],["دوران","anSpin"],["نبض","anPulse"],["مسار مخصص","path"]];
let animLayer="layerTitle",animPreset="anFade",animPath=[],animDrawing=false;
const layerIds=[["layerBg","🏞️ الخلفية"],["layerImg","🖼️ الصورة"],["layerTitle","✍️ العنوان"],["layerBadge","🏷️ الشارة"],["layerChar","☕ الشخصية"]];
function animSel(id){animLayer=id;document.querySelectorAll(".animLayer").forEach(el=>el.classList.toggle("sel",el.id===id));
 document.querySelectorAll("#animLayers .chip").forEach(c=>c.classList.toggle("on",c.dataset.layer===id))}
$("animLayers").innerHTML=layerIds.map(l=>'<button class="chip" data-layer="'+l[0]+'">'+l[1]+'</button>').join("");
document.querySelectorAll("#animLayers .chip").forEach(c=>c.onclick=()=>animSel(c.dataset.layer));
document.querySelectorAll(".animLayer").forEach(el=>el.addEventListener("click",e=>{if(animDrawing)return;e.stopPropagation();animSel(el.id)}));
$("animPresets").innerHTML=ANIM_PRESETS.map((a,i)=>'<button class="chip'+(i===0?" on":"")+'" data-anim="'+a[1]+'">'+a[0]+'</button>').join("");
document.querySelectorAll("#animPresets .chip").forEach(c=>c.onclick=()=>{animPreset=c.dataset.anim;
 document.querySelectorAll("#animPresets .chip").forEach(x=>x.classList.toggle("on",x===c));previewAnim()});
let animImgURL=null,animImgBlob=null;
$("animImgBtn").onclick=()=>$("animImgFile").click();
$("animImgFile").onchange=e=>{const f=e.target.files[0];if(!f)return;$("animImgName").textContent="✅ "+f.name;animImgBlob=f;const img=$("layerImg");
 if(animImgURL)URL.revokeObjectURL(animImgURL);
 animImgURL=URL.createObjectURL(typedBlob(f,"image"));
 img.onload=()=>{img.style.display="block";$("animStage").classList.add("hasImg");animSel("layerImg");toast("بانت الصورة كاملة، دابا اختار الحركة 🖼️")};
 img.onerror=()=>toast("ما قدرناش نقراو هاد الصورة ⚠️");
 img.src=animImgURL;saveAsset(f,"صورة").catch(()=>{})};
$("animDur").oninput=e=>$("animDurVal").textContent=e.target.value;
$("animDelay").oninput=e=>$("animDelayVal").textContent=e.target.value;
$("animPathBtn").onclick=()=>{animDrawing=!animDrawing;animPreset="path";
 document.querySelectorAll("#animPresets .chip").forEach(x=>x.classList.toggle("on",x.dataset.anim==="path"));
 $("animPathInfo").textContent=animDrawing?"✏️ اضغط نقاط في المعاينة باش ترسم المسار…":"المسار واجد: "+animPath.length+" نقطة. عاين الحركة.";
 toast(animDrawing?"اضغط نقاط في المعاينة ✏️":"ساليتي رسم المسار")};
$("animPathClear").onclick=()=>{animPath=[];document.querySelectorAll(".pathDot").forEach(d=>d.remove());
 $("animPathInfo").textContent="تمسح المسار."};
$("animStage").addEventListener("click",e=>{if(!animDrawing)return;const r=$("animStage").getBoundingClientRect();
 const x=Math.round((e.clientX-r.left)/r.width*100),y=Math.round((e.clientY-r.top)/r.height*100);
 animPath.push([x,y]);const d=document.createElement("div");d.className="pathDot";d.style.left=x+"%";d.style.top=y+"%";
 $("animStage").appendChild(d);$("animPathInfo").textContent="المسار: "+animPath.length+" نقطة"});
function previewAnim(){const el=$(animLayer);if(!el)return;const dur=+$("animDur").value,delay=+$("animDelay").value,ease=$("animEase").value;
 el.getAnimations().forEach(a=>a.cancel());el.style.animation="none";void el.offsetWidth;
 if(animPreset==="path"){if(animPath.length<2){toast("ارسم جوج نقاط على الأقل للمسار ✏️");return}
  const frames=animPath.map(pt=>({left:"calc("+pt[0]+"% - 30px)",top:"calc("+pt[1]+"% - 30px)",opacity:1}));
  el.animate(frames,{duration:dur*1000,delay:delay*1000,easing:ease,fill:"both"});}
 else{el.style.animation=animPreset+" "+dur+"s "+ease+" "+delay+"s both";
  if(animPreset==="anPulse")el.style.animationIterationCount="3";}}
$("animPreviewBtn").onclick=previewAnim;
$("animApplyBtn").onclick=()=>{const presetName=(ANIM_PRESETS.find(a=>a[1]===animPreset)||[])[0]||animPreset;
 const layerName=($(animLayer)||{}).dataset?$(animLayer).dataset.layer:animLayer;
 runGeneration("تحريك «"+layerName+"» — "+presetName,["كنفصل الطبقات","كنركّب الحركة","كنضبط المدة والنعومة","كنحفظ في مركز الأصول","اللمسات الأخيرة"],async()=>{
  ensureProject();const dur=+$("animDur").value;
  const animData={layer:layerName,preset:presetName,duration:dur,delay:+$("animDelay").value,easing:$("animEase").value,path:animPreset==="path"?animPath:[]};
  const lbl=(presetName+": "+layerName).slice(0,42);
  const r=addClip(3,lbl,Math.max(1,Math.round(dur)),"🪄","تحريك",{anim:animData,kind:"effect"});
  previewAnim();toast("تطبقات الحركة وبانت في التايملاين ✨");return r})};

/* ===== فصل الطبقات عبر Google Gemini (BYOK) ===== */
let gemAbort=null;
function blobToB64(blob){return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result).split(",")[1]);r.onerror=rej;r.readAsDataURL(blob)})}
function localLayersFallback(msg){$("geminiLayersInfo").textContent="⚠️ "+msg+" — بقات الطبقات المحلية (خلفية/صورة/عنوان/شارة/شخصية) وتقدر تحركها عادي.";toast(msg+" — الطبقات المحلية خدامة",5500)}
function showGeminiLayers(parts){
 document.querySelectorAll(".gemLayer").forEach(e=>e.remove());
 ["layerBg","layerImg","layerTitle","layerBadge","layerChar"].forEach(id=>{const e=$(id);if(e)e.style.display="none"});
 const names=["الخلفية النظيفة","عنصر 1","عنصر 2","عنصر 3","عنصر 4","عنصر 5","عنصر 6"];
 parts.forEach((part,i)=>{
  const img=document.createElement("img");img.className="animLayer gemLayer";img.id="gemLayer"+i;
  img.dataset.layer=names[i]||("طبقة "+(i+1));img.alt=img.dataset.layer;img.style.zIndex=i+1;img.draggable=false;
  img.src="data:"+(part.mime||"image/png")+";base64,"+part.data;
  img.addEventListener("click",e=>{if(animDrawing)return;e.stopPropagation();animSel(img.id)});
  /* جرّ الطبقة بصباعك */
  img.addEventListener("pointerdown",e=>{if(animDrawing)return;animSel(img.id);
   try{img.setPointerCapture(e.pointerId)}catch(_){}
   const st=$("animStage").getBoundingClientRect(),sx=e.clientX,sy=e.clientY;
   const cur=img.dataset.off?img.dataset.off.split(",").map(Number):[0,0];
   const mv=ev=>{const dx=cur[0]+(ev.clientX-sx)/Math.max(1,st.width)*100,dy=cur[1]+(ev.clientY-sy)/Math.max(1,st.height)*100;
    img.dataset.off=dx+","+dy;img.style.transform="translate("+dx+"%,"+dy+"%)"};
   const up=()=>{window.removeEventListener("pointermove",mv);window.removeEventListener("pointerup",up);window.removeEventListener("pointercancel",up)};
   window.addEventListener("pointermove",mv);window.addEventListener("pointerup",up);window.addEventListener("pointercancel",up)});
  $("animStage").appendChild(img);
  const chip=document.createElement("button");chip.className="chip";chip.dataset.layer=img.id;chip.textContent="🪄 "+img.dataset.layer;
  chip.onclick=()=>animSel(img.id);$("animLayers").appendChild(chip);
  /* حفظ في مركز الأصول */
  try{const cleanB64=String(part.data||"").replace(/^data:[^;]+;base64,/,"");
   const bin=atob(cleanB64),arr=new Uint8Array(bin.length);for(let j=0;j<bin.length;j++)arr[j]=bin.charCodeAt(j);
   saveAsset(new File([arr],"طبقة-gemini-"+(i+1)+".png",{type:part.mime||"image/png"}),"صورة")}catch(e){}
 });
 animSel("gemLayer"+(parts.length>1?1:0));
}
$("geminiLayersBtn").onclick=async()=>{
 if(!animImgBlob)return toast("اختار صورة أولاً 🖼️");
 const cfg=(typeof keys!=="undefined"&&keys.image)||{};
 if(!cfg.key)return localLayersFallback("ما كاينش مفتاح قسم الصور في مركز المفاتيح");
 if(navigator.onLine===false)return localLayersFallback("📡 ما كاينش إنترنت — تحقق من الاتصال");
 const model=(cfg.model||"").trim()||"gemini-nano-banana-3";
 let pct=1,timedOut=false,dropped=false;const t0=Date.now();gemAbort=new AbortController();
 const onOffline=()=>{dropped=true;try{gemAbort.abort()}catch(e){}};
 window.addEventListener("offline",onOffline);
 const reqTm=setTimeout(()=>{timedOut=true;try{gemAbort.abort()}catch(e){}},45000);
 $("genCancel").textContent="✖ إلغاء العملية";
 $("genOverlay").style.display="flex";
 const render=st=>{const el=Math.round((Date.now()-t0)/1000);
  $("genPct").textContent=pct+"%";$("genFill").style.width=pct+"%";
  $("genStage").textContent="فصل الطبقات عبر Google Gemini — "+st;
  const slow=(el>=8&&pct<95)?" • 🐢 الإنترنت بطيء — تقدر تلغي ولا تنتظر":"";
  $("genMeta").textContent="النموذج: "+model+" • "+el+" ثانية"+slow};
 render("كنجهز الصورة");
 const tick=setInterval(()=>{pct=Math.min(92,pct+Math.ceil(Math.random()*5));render(pct<35?"كنصيفط الصورة لـGemini":pct<70?"Gemini كيفصل الخلفية والعناصر":"كنركّب الطبقات الشفافة")},600);
 $("genCancel").onclick=()=>{if(gemAbort)gemAbort.abort()};
 try{
  const b64=await blobToB64(animImgBlob);
  const prompt="Decompose this image into aligned layers for animation. Return SEPARATE images, all with the exact same canvas size and alignment as the original: (1) a clean background with all foreground elements and text removed and the gaps naturally filled; then (2..n) each main foreground element, character, object, badge and title text as its own transparent PNG layer, positioned exactly where it was in the original, everything else fully transparent. Do not add new elements, do not change colors or style.";
  const resp=await fetch("https://generativelanguage.googleapis.com/v1beta/models/"+encodeURIComponent(model)+":generateContent",{
   method:"POST",signal:gemAbort.signal,
   headers:{"Content-Type":"application/json","x-goog-api-key":cfg.key},
   body:JSON.stringify({contents:[{parts:[{text:prompt},{inline_data:{mime_type:animImgBlob.type||"image/jpeg",data:b64}}]}],
    generationConfig:{responseModalities:["IMAGE","TEXT"]}})});
  if(!resp.ok)throw new Error("HTTP "+resp.status);
  const json=await resp.json();
  const parts=[];
  ((json.candidates||[])[0]?.content?.parts||[]).forEach(pt=>{
   const d=pt.inlineData||pt.inline_data;if(d&&d.data)parts.push({data:d.data,mime:d.mimeType||d.mime_type})});
  if(!parts.length)throw new Error("no-image");
  clearInterval(tick);pct=100;render("وجدات الطبقات");
  setTimeout(()=>{$("genOverlay").style.display="none";
   showGeminiLayers(parts);
   $("geminiLayersInfo").textContent="✅ تفصلات الصورة لـ"+parts.length+" طبقة عبر Google Gemini وتحفظات في مركز الأصول. اختار طبقة، جرّها، وطبّق الحركة.";
   addOwnTrack("🪄","فصل طبقات","Gemini: "+parts.length+" طبقة",4,{layers:parts.length,model});
   toast("وجدات "+parts.length+" طبقة 🪄")},500);
 }catch(e){clearInterval(tick);$("genOverlay").style.display="none";
  const reason=dropped||navigator.onLine===false?"انقطع الاتصال بالإنترنت":timedOut?"الإنترنت بطيء بزاف (انتهت المهلة)":e.name==="AbortError"?"تلغات العملية":"النموذج/المفتاح ما جاوبش ("+e.message+")";
  localLayersFallback(reason)}
 finally{clearTimeout(reqTm);window.removeEventListener("offline",onOffline)}
};
animSel("layerTitle");
/* فتح الميزة من المجموعة كيمرر لقسم التحريك */
document.querySelectorAll("[data-feat]").forEach(b=>{if(b.dataset.feat.startsWith("فصل الطبقات عبر")){
 b.onclick=()=>{openMoreSheet();setTimeout(()=>{$("animStage").scrollIntoView({behavior:"smooth",block:"center"});previewAnim()},120)}}});

/* الإعدادات */
$("channelName").value=store.get("channel","أخبار السوق");
$("saveSettingsBtn").onclick=()=>{store.set("channel",$("channelName").value.trim());toast("تحفظات الإعدادات ✅")};

ensureProject();cleanLegacyDefaults();renderProjects();loadTimeline();lastSnapshot=snapshotProject();updateHistoryButtons();openDB().then(renderAssets);
