/* Reels Factory Pro — sheets.js: اللوحات: تحريك، Keyframes، مجموعات، مساعدة، modal/كلافيي، Gemini، مفاتيح، أصول IndexedDB
   وحدة كلاسيكية (بلا bundler): كتتحمل بالترتيب وكتشارك النطاق العام،
   بحال بنية المحررات الاحترافية مقسمة طبقات — كودنا الخاص، بلا نسخ من أي تطبيق. */
async function openAssetsSheet(){
  openModal("🗄️ الأصول — بلا ما تخرج من المحرر","<p>كنجيب الأصول المحفوظة في هاتفك…</p>");
  try{
    if(!db)await openDB();
    if(!db)throw new Error("قاعدة الأصول ما تفتحاتش");
    const list=await new Promise((res,rej)=>{
      const r=db.transaction("assets").objectStore("assets").getAll();
      r.onsuccess=()=>res(r.result||[]);r.onerror=()=>rej(new Error("تعذر قراءة الأصول"))});
    openModal("🗄️ الأصول — اختار وغادي يتزاد هنا",
      list.length?"<div class='sheetOptions'>"+list.slice(-20).reverse().map(a=>
        "<button data-sheet-asset='"+a.id+"'>"+esc(a.name)+"<span class='sub'>"+esc(a.type)+" · تستعمل "+a.uses+" مرة</span></button>").join("")+"</div>"
      :"<p>ما كاين حتى أصل محفوظ بعد. استورد فيديو/صوت/صورة من «ملفات» وغادي يتحفظ هنا.</p>");
    document.querySelectorAll("[data-sheet-asset]").forEach(b=>b.onclick=async()=>{
      const a=list.find(x=>x.id===+b.dataset.sheetAsset);if(!a)return;
      try{
        if(a.type==="فيديو"){
          await setMainVideo(assetVideoFile(a),false);
          closeModal();
          toast("تحمّل الفيديو من الأصول وبقيتي في المحرر ✅");
          return;
        }
        const kind=a.type==="موسيقى"?"music":a.type==="صوت"?"audio":a.type==="صورة"?"image":"effect";
        const icon=kind==="music"?"🎵":kind==="audio"?"🔊":kind==="image"?"🖼️":"✨";
        const r=addOwnTrack(icon,a.type,a.name.slice(0,48),5,{kind,assetId:a.id,volume:.85});
        closeModal();
        if(kind==="music"||kind==="audio")await playClipAudio(r.clip);
        toast("تزاد الأصل وبقيتي في المحرر ✅");
      }catch(e){toast("⚠️ "+e.message)}
    });
  }catch(e){openModal("🗄️ الأصول","<p>⚠️ "+esc(e.message)+"</p>")}
}
function openAnimateSheet(){
  openModal("🪄 تحريك العناصر — داخل المحرر",
    "<p>اختار صورة، فصلها لطبقات عبر Google Gemini، ولا حرّكها بنقاط الحركة. كلشي من هنا بلا ما تخرج من واجهة المحرر.</p>"+
    "<div class='sheetOptions'>"+
    "<button id='sheetAnimImg'>🖼️ اختار صورة<span class='sub'>من هاتفك للتحريك</span></button>"+
    "<button id='sheetAnimLayers'>🪄 فصل الطبقات<span class='sub'>عبر Google Gemini بمفتاحك</span></button>"+
    "<button id='sheetAnimKf'>◆ نقاط الحركة<span class='sub'>زوم وتحريك الصورة/العنصر</span></button>"+
    "<button id='sheetAnimApply'>✅ طبّق الحركة<span class='sub'>الحركة المختارة في قسم التحريك</span></button></div>");
  $("sheetAnimImg").onclick=()=>{$("animImgFile").click()};
  $("sheetAnimLayers").onclick=()=>{closeModal();$("geminiLayersBtn").click()};
  $("sheetAnimKf").onclick=()=>openKeyframes("image");
  $("sheetAnimApply").onclick=()=>{closeModal();$("animApplyBtn").click()};
}
/* ===== Keyframes: زوم داخل/خارج + تحريك عناصر/صورة ===== */
let kfDraft=[],kfTarget="video";
function kfTargetEl(target){
  if(target==="caption"){const el=$("previewCaption");
    if(el&&!el.textContent){el.textContent="أخبار السوق";el.style.display="block"}return el}
  if(target==="layer")return $(animLayer)||$("layerTitle");
  if(target==="image"){
    const img=$("layerImg");
    if(img&&img.style.display!=="none"&&img.src)return img;
    return $("preview");
  }
  return $("preview");
}
function kfTransform(pt){
  return "translate("+(pt.x||0)+"px,"+(pt.y||0)+"px) scale("+((pt.zoom||100)/100)+") rotate("+(pt.rot||0)+"deg)";
}
/* v0.1.24: حركات المعاينة الحية (عاين ▶️) كيتلغاو ملي كتسالي — قبل fill:"both" كان كيبقى
   مصطاد فوق المعاينة، فالفيديو كيبقى محبوس على آخر نقطة حتى في التشغيل العادي
   وكيفضي على الشاشة من بعد السد. + إعادة تطبيق نقاط الحركة المطبقة من بعد. */
let kfLiveAnims=[],kfLiveEl=null;
function kfCancelLiveAnims(){
  kfLiveAnims.forEach(a=>{try{a.cancel()}catch(e){}});kfLiveAnims=[];
  try{kfApplyAt($("preview").currentTime||0)}catch(e){}
}
function kfResetLive(){
  if(kfLiveEl){kfLiveEl.style.transform="";kfLiveEl.style.opacity="";kfLiveEl=null}
  kfCancelLiveAnims();
}
function playKeyframes(target,points,sec){
  const pts=[...(points||[])].sort((a,b)=>a.t-b.t);
  if(pts.length<2)throw new Error("خاص جوج نقاط حركة على الأقل ◆");
  const el=kfTargetEl(target||"video");
  if(!el)throw new Error("العنصر المستهدف ما تلقاش");
  const dur=Math.max(1,sec||pts[pts.length-1].t||4);
  kfCancelLiveAnims();
  el.getAnimations().forEach(a=>a.cancel());
  const frames=pts.map(pt=>({offset:Math.max(0,Math.min(1,pt.t/dur)),
    transform:kfTransform(pt),opacity:(pt.opacity??100)/100}));
  if(frames[0].offset>0)frames.unshift({...frames[0],offset:0});
  if(frames[frames.length-1].offset<1)frames.push({...frames[frames.length-1],offset:1});
  const opts={duration:dur*1000,easing:"ease-in-out",fill:"both"};
  const anim=el.animate(frames,opts);kfLiveAnims.push(anim);
  anim.onfinish=()=>{if(kfLiveAnims.includes(anim))kfCancelLiveAnims()};
  const poster=$("previewPoster");
  if(el.id==="preview"&&poster&&poster.style.display!=="none"){
    poster.getAnimations().forEach(a=>a.cancel());
    const pa=poster.animate(frames,opts);kfLiveAnims.push(pa);pa.onfinish=anim.onfinish;
  }
  return true;
}

/* Keyframes أثناء تشغيل الفيديو: تحويل المعاينة حسب وقت التشغيل */
let kfRaf=null;
function kfInterp(points,t){
  const pts=[...points].sort((a,b)=>a.t-b.t);
  if(t<=pts[0].t)return pts[0];
  if(t>=pts[pts.length-1].t)return pts[pts.length-1];
  for(let i=0;i<pts.length-1;i++){const a=pts[i],b=pts[i+1];
    if(t>=a.t&&t<=b.t){const f=(t-a.t)/Math.max(.001,b.t-a.t),e=f*f*(3-2*f);
      const L=k=>(a[k]??0)+(((b[k]??0)-(a[k]??0))*e);
      return{t,zoom:L("zoom"),x:L("x"),y:L("y"),rot:L("rot"),opacity:a.opacity==null&&b.opacity==null?100:L("opacity")}}}
  return pts[pts.length-1];
}
function kfClips(){ensureProject();return current.tracks.flatMap(tr=>tr.hidden?[]:tr.clips).filter(c=>c&&c.kind==="keyframes"&&c.points&&c.points.length>=2)}
function kfApplyAt(t){
  kfClips().forEach(c=>{const el=kfTargetEl(c.target||"video");if(!el)return;
    const pt=kfInterp(c.points,Math.min(t,c.sec||t));
    el.style.transform=kfTransform(pt);el.style.opacity=(pt.opacity??100)/100;
    if(el.id==="preview"){const poster=$("previewPoster");
      if(poster){poster.style.transform=kfTransform(pt);poster.style.opacity=(pt.opacity??100)/100}}});
}
function kfSyncLoop(){
  cancelAnimationFrame(kfRaf);
  const step=()=>{const v=$("preview");kfApplyAt(v.currentTime||0);
    if(!v.paused&&!v.ended)kfRaf=requestAnimationFrame(step)};
  kfRaf=requestAnimationFrame(step);
}
function kfReadPoint(){
  return {t:Math.max(0,+$("kfTime").value||0),zoom:+$("kfZoom").value||100,
    x:+$("kfX").value||0,y:+$("kfY").value||0,rot:+$("kfRot").value||0,
    opacity:+$("kfOpacity").value||100};
}
function kfRenderPoints(){
  const box=$("kfPoints");if(!box)return;
  box.innerHTML=kfDraft.length?kfDraft.map((pt,i)=>
    "<div class='kfPoint'>◆ "+pt.t+"ث · زوم "+pt.zoom+"% · X "+pt.x+" · Y "+pt.y+
    " <button class='btn' data-kf-del='"+i+"' style='min-height:36px;padding:4px 10px'>حذف</button></div>").join("")
    :"<p>ما كاينة حتى نقطة بعد. حرّك السلايدرات واضغط «زيد نقطة هنا».</p>";
  document.querySelectorAll("[data-kf-del]").forEach(b=>b.onclick=()=>{
    kfDraft.splice(+b.dataset.kfDel,1);kfRenderPoints()});
}
function openKeyframes(target){
  kfTarget=target||kfTarget||"video";
  kfResetLive(); /* v0.1.24: نبداو بمعاينة نظيفة */
  const cur=$("preview").currentTime||0;
  openModal("◆ نقاط الحركة Keyframes",
    "<p>حدد الزوم والبلاصة في كل لحظة: مثلاً نقطة في 0ث بزوم 100%، ونقطة في 4ث بزوم 160% وX/Y مختلفين — العنصر غادي يتحرك بيناتهم بسلاسة.</p>"+
    "<label>شنو غادي يتحرك؟<select id='kfTarget'>"+
    "<option value='video'>🎞️ الفيديو (زوم داخل/خارج)</option>"+
    "<option value='image'>🖼️ الصورة</option>"+
    "<option value='caption'>CC الكابشن / العنوان</option>"+
    "<option value='layer'>🪄 طبقة التحريك المختارة</option></select></label>"+
    "<div class='kfGrid'>"+
    "<label>الوقت بالثواني<input type='number' id='kfTime' min='0' step='0.5' value='"+cur.toFixed(1)+"'></label>"+
    "<label>المدة الكاملة<input type='number' id='kfSec' min='1' max='60' value='4'></label></div>"+
    "<label>الزوم <span id='kfZoomVal'>130</span>%<input type='range' id='kfZoom' min='50' max='250' value='130'></label>"+
    "<label>التحريك يمين/يسار X <span id='kfXVal'>0</span><input type='range' id='kfX' min='-160' max='160' value='0'></label>"+
    "<label>التحريك فوق/تحت Y <span id='kfYVal'>0</span><input type='range' id='kfY' min='-160' max='160' value='0'></label>"+
    "<label>الدوران <span id='kfRotVal'>0</span>°<input type='range' id='kfRot' min='-45' max='45' value='0'></label>"+
    "<label>الشفافية <span id='kfOpacityVal'>100</span>%<input type='range' id='kfOpacity' min='0' max='100' value='100'></label>"+
    "<div class='row'><button class='btn sky' id='kfAdd' style='flex:1'>◆ زيد نقطة هنا</button>"+
    "<button class='btn' id='kfPreview' style='flex:1'>▶️ عاين الحركة</button></div>"+
    "<div id='kfPoints' style='margin:10px 0;display:grid;gap:6px'></div>"+
    "<button class='big' id='kfApply'>✅ طبّق نقاط الحركة على المشروع</button>"+
    "<button class='btn' id='kfClear' style='width:100%;margin-top:8px'>مسح كل النقاط</button>");
  $("kfTarget").value=kfTarget;
  $("kfTarget").onchange=e=>kfTarget=e.target.value;
  [["kfZoom","kfZoomVal"],["kfX","kfXVal"],["kfY","kfYVal"],["kfRot","kfRotVal"],["kfOpacity","kfOpacityVal"]]
    .forEach(([a,b])=>{$(a).oninput=()=>{$(b).textContent=$(a).value;
      const el=kfTargetEl(kfTarget);if(el){kfLiveEl=el;el.style.transform=kfTransform(kfReadPoint());
        el.style.opacity=(kfReadPoint().opacity)/100}}});
  kfRenderPoints();
  $("kfAdd").onclick=()=>{
    const pt=kfReadPoint();
    kfDraft=kfDraft.filter(x=>Math.abs(x.t-pt.t)>.01);kfDraft.push(pt);
    kfDraft.sort((a,b)=>a.t-b.t);kfRenderPoints();
    toast("تزادت نقطة ◆ في "+pt.t+"ث بزوم "+pt.zoom+"%");
  };
  $("kfPreview").onclick=async()=>{
    const pts=[...kfDraft],sec=+$("kfSec").value||4,tgt=kfTarget;
    if(pts.length<2)return toast("⚠️ خاص جوج نقاط حركة على الأقل ◆");
    kfResetLive();closeModal();go("editor");
    /* v0.1.24: إلا العنصر المستهدف داخل «الأدوات المتقدمة» (الطبقة/الصورة) كنفتحوها
       وكنمشيو ليها — قبل كانت الحركة كتخدم في قسم مطوي وما كتبانش */
    const el=kfTargetEl(tgt);
    if(el&&el.closest&&el.closest("#advancedTools")){const d=$("advancedTools");if(d)d.open=true;
      el.scrollIntoView({behavior:"smooth",block:"center"})}
    else document.querySelector(".previewWrap").scrollIntoView({behavior:"smooth",block:"center"});
    const v=$("preview");
    try{if(v.src&&!(el&&!el.closest(".previewWrap"))){v.currentTime=0;await v.play()}}catch(e){}
    playKeyframes(tgt,pts,sec);
    toast("كتعاين الحركة ◆ شوف "+(el&&el.closest&&el.closest("#advancedTools")?"المسرار":"المعاينة")+" الفوق")};
  $("kfClear").onclick=()=>{kfDraft=[];kfRenderPoints();kfResetLive()};
  $("kfApply").onclick=()=>{
    const sec=Math.max(1,+$("kfSec").value||4),points=[...kfDraft],tgt=kfTarget;
    closeModal();
    runGeneration("نقاط الحركة ◆",["كنقرا النقاط","كنركّب الزوم والتحريك","كنزيدها للتايملاين"],async()=>{
      if(points.length<2)throw new Error("خاص جوج نقاط حركة على الأقل قبل التطبيق ◆");
      playKeyframes(tgt,points,sec);
      const names={video:"الفيديو",image:"الصورة",caption:"الكابشن",layer:"الطبقة"};
      const r=addOwnTrack("◆","نقاط الحركة",
        "Keyframes "+names[tgt]+": "+points.length+" نقاط، زوم "+points[0].zoom+"%←"+points[points.length-1].zoom+"%",
        sec,{kind:"keyframes",target:tgt,points});
      toast("تطبقات نقاط الحركة — اضغط ▶️ وغادي تتحرك مع الفيديو ◆");return r;
    });
  };
}
function openShortcut(sc){
  document.querySelectorAll(".shortcut").forEach(b=>b.classList.toggle("on",b.dataset.sc===sc.id));
  if(sc.id==="effects"){
    openModal("✨ المؤثرات — اختار النوع",
      "<h3>📱 مؤثرات داخلية — خدامة بلا إنترنت</h3><p>مدمجة في التطبيق، اضغط وغادي تتزاد في مسارها لتحت التايملاين.</p><div class='sheetOptions'>"+
      EFFECTS_LIST.map(e=>"<button data-effect='"+esc(e)+"'>"+esc(e)+"<span class='sub'>داخلي · offline</span></button>").join("")+
      "<button data-effect-import='1'>📂 مؤثر من هاتفي<span class='sub'>استورد ملف مؤثر/صوت</span></button></div>"+
      "<h3>🤖 مؤثرات بالذكاء الاصطناعي</h3><p>كتتولد بمفتاح قسم المؤثرات وكتحفظ في الأصول باش ترجع تستعملها بلا إنترنت.</p><div class='sheetOptions'>"+
      AI_EFFECTS_LIST.map(e=>"<button data-ai-effect='"+esc(e)+"'>"+esc(e)+"<span class='sub'>بالذكاء · بمفتاحك</span></button>").join("")+"</div>");
    document.querySelectorAll("[data-effect]").forEach(b=>b.onclick=()=>{closeModal();
      runGeneration("مؤثر داخلي: "+b.dataset.effect,["كنجهز المؤثر","كنطبقو على المعاينة","كنزيدو للتايملاين"],async()=>{
        applyVisualEffect(b.dataset.effect);
        const r=addClip(3,b.dataset.effect,2,"✨","مؤثرات",{kind:"effect",effect:b.dataset.effect});
        toast("تطبق المؤثر وبان في التايملاين ✨");return r})});
    document.querySelectorAll("[data-effect-import]").forEach(b=>b.onclick=()=>{
      const inp=document.createElement("input");inp.type="file";inp.accept="audio/*,video/*,image/*";
      inp.onchange=async()=>{const f=inp.files[0];if(!f)return;
        try{const assetId=await saveAsset(f,"مؤثر");
          const isAudio=f.type.startsWith("audio");
          const r=addClip(3,"من هاتفي: "+f.name,3,"✨","مؤثرات",{kind:isAudio?"audio":"effect",assetId,volume:.9});
          if(isAudio)await playClipAudio(r.clip);
          toast("تزاد مؤثرك وبان في التايملاين 📱")}catch(e){toast("⚠️ "+e.message)}};
      inp.click();closeModal()});
    document.querySelectorAll("[data-ai-effect]").forEach(b=>b.onclick=()=>{
      const name=b.dataset.aiEffect;
      openModal("🤖 "+name,"<label>وصف المؤثر<textarea id='aiFxText' rows='3' placeholder='مثال: شرر ذهبي حول الرقم…'></textarea></label>"+
        "<label>المدة بالثواني<input type='number' id='aiFxSec' value='3' min='1' max='30'></label>"+
        "<button class='btn sky' id='aiFxApply' style='width:100%'>🤖 ولّد وزيد للتايملاين</button>"+
        "<p class='small'>كيستعمل مفتاح قسم المؤثرات من مركز المفاتيح، والنتيجة كتحفظ في الأصول.</p>");
      $("aiFxApply").onclick=()=>{const txt=($("aiFxText").value||"").trim(),sec=Math.max(1,+$("aiFxSec").value||3);
        try{requireAI("effects")}catch(e){toast("⚠️ "+e.message);return}
        closeModal();runGeneration("مؤثر بالذكاء: "+name,GEN_STAGES,async()=>{
          const img=await geminiImage("effects","Create a vertical 9:16 visual effect overlay/scene for a short video: "+name+". "+(txt||"")+". Bright daylight, no text, no watermark.");
          applyVisualEffect(name);
          const r=addOwnTrack("🤖","مؤثرات بالذكاء",name+(txt?": "+txt:""),sec,{kind:"image",assetId:img.assetId,model:img.model});
          toast("تولد المؤثر بـGemini وتزاد للتايملاين 🤖");return r;
        })};
    });
    return;
  }
  openModal(sc.icon+" "+sc.name,
    "<p>اختار شنو بغيتي تدير، بلا ما تهبط لتحت تقلب.</p><div class='sheetOptions'>"+
    sc.options.map((o,i)=>"<button data-scopt='"+i+"'>"+esc(o[0])+"<span class='sub'>"+esc(o[1])+"</span></button>").join("")+"</div>");
  document.querySelectorAll("[data-scopt]").forEach(b=>b.onclick=()=>{
    const o=sc.options[+b.dataset.scopt];shortcutAction(sc,o[2],o[0])});
}
const EDITS_ORDER=["video","text","caption","music","voice","effects","cut","generate","files","animate","keyframes"];
$("shortcutRow").innerHTML=EDITS_ORDER.map(id=>SHORTCUTS.find(x=>x.id===id)).filter(Boolean)
 .map(sc=>'<button class="shortcut" data-sc="'+sc.id+'"><span class="ic">'+sc.icon+'</span>'+sc.name+'</button>').join("")
 +'<button class="shortcut" data-sc="more"><span class="ic">🛠️</span>المزيد</button>';
document.querySelectorAll(".shortcut").forEach(b=>b.onclick=()=>{
  if(b.dataset.sc==="more"){openMoreSheet();return}
  openShortcut(SHORTCUTS.find(x=>x.id===b.dataset.sc))});
/* v0.1.25: الرئيسية نظيفة — مشروع جديد + مشاريعي، والباقي مجمع في «أفكار وقوالب» */
(function(){const home=$("scr-home");if(!home)return;
  const cards=[...home.querySelectorAll(":scope > .card")];if(cards.length<3)return;
  const det=document.createElement("details");det.className="homeMore";
  det.innerHTML="<summary>💡 أفكار وقوالب واقتراحات</summary>";
  const projectsCard=cards[cards.length-1];
  cards.slice(1,-1).forEach(c=>det.appendChild(c));
  home.insertBefore(det,projectsCard);
  const sum=$("timelineDetails")&&$("timelineDetails").querySelector("summary");
  if(sum)sum.textContent="⬇️ المسارات";
})();

/* خصائص مجمعة كتنبسط */
const groups=[
 ["✍️ النص",[["السيناريو","تقسيم لمشاهد بمدة ولقطة مقترحة"],["الكابشن","كلمة بكلمة، المهم بالأخضر"],["حزمة النشر","عنوان + وصف + هاشتاغات"]]],
 ["🎙️ الصوت",[["التعليق الصوتي","توليد بمفتاح قسم الصوت"],["الموسيقى الخلفية","داخلية بلا إنترنت: هادئة/فرحة/حماسية/رمضانية"],["المؤثرات الصوتية","مرتبطة بالنص والمشاهد"],["خفض الموسيقى","Auto-ducking تحت الصوت"]]],
 ["🖼️ الصورة",[["لقطات B-Roll","مكتبة لقطاتك وبحث بالوسوم"],["المقدمة والنهاية","قوالب 3 ثواني باللوجو واسم القناة"],["موشن غرافيك الأرقام","أرقام كتنفجر وتتحرك"],["فصل الطبقات عبر Google Gemini + تحريك العناصر","Google Gemini: فصل طبقات ثم ظهور، انزلاق، تكبير، دوران، نبض ومسار مخصص"],["الغلاف","صورة عمودية 1080×1920"]]],
 ["🎚️ الاحترافي",[["نقاط الحركة Keyframes","حركة وحجم وشفافية"],["منحنى السرعة","Speed ramping"],["الألوان وLUT","عجلات لون ومناظير"],["الأقنعة والتتبع","Mask + Tracking"],["متعدد الكاميرات","Multicam + Proxy"]]]
];
$("groups").innerHTML=groups.map(g=>'<details class="group"><summary>'+g[0]+'</summary><div class="in">'+
  g[1].map(x=>'<div class="item"><div class="grow"><b>'+esc(x[0])+'</b><div class="small">'+esc(x[1])+'</div></div><button class="btn" data-feat="'+esc(x[0])+'">افتح</button></div>').join("")+'</div></details>').join("");

/* ===== مساعدة ؟ + لوحات ميزات خدامة ===== */
const HELP={
"شنو غادي تصنع اليوم؟ ☕":"هنا كتبدا أي فيديو: اضغط مشروع جديد واختار الطريقة اللي تناسبك.",
"🎭 نوع المحتوى":"اختار نوع المحتوى: إخباري، وثائقي، كوميدي، غنائي، أناشيد أطفال، تعليمي، رياضي، ديني، طبخ، سفر. كل نوع عندو قالبو وهوكو وستايل الكابشن والموسيقى ديالو، وكل بلاطة عندها ؟ كتشرحها.",
"⭐ اقتراحات كل يوم":"كل نهار اقتراح جديد على حساب محتواك، باش ما تبقاش حاصل شنو تصور.",
"🔥 أفكار رائجة على الإنترنت":"أفكار منتشرة دابا. اصنع على منوالها بنصك، ولا احفظها بـ＋ في ذكرني.",
"🧩 قوالب جاهزة":"قوالب مرتبة جاهزة: أخبار، كوميديا، رمضان… تختار وتكمل غير النص.",
"🔖 ذكرني":"الأفكار اللي عجباتك وحفظتيها، باش ترجع ليها من بعد وما تضيعش.",
"📁 مشاريعي":"جميع مشاريعك محفوظة في هاتفك. اضغط افتح باش تكمل التعديل.",
"🎞️ المحرر الاحترافي":"هنا كتعدل الفيديو: معاينة، مسارات، مقاطع. اضغط على مقطع باش تختارو وتكررو ولا تحذفو.",
"📤 التصدير":"اختار مقاس المنصة واضغط «صدّر MP4 دابا»: الفيديو كيتركب داخل هاتفك بالعنوان والكابشن، مع نسبة التقدم وإمكانية الإلغاء، ومن بعد الحفظ ولا المشاركة. خطة JSON + FFmpeg باقية كبديل.",
"🗄️ مركز حفظ الأصول":"أي صورة ولا صوت ولا فيديو تحفظ هنا مرة وحدة ويرجع للمشروع بلا إعادة صنع.",
"🔑 مركز المفاتيح":"كل قسم عندو مفتاحو بوحدو. المفاتيح كتبقى غير في هاتفك.",
"⚙️ الإعدادات":"الثيم واسم القناة. الثيم كيتبع نظام أندرويد تلقائياً.",
"محتوى بالذكاء الاصطناعي":"عطي الفكرة والذكاء يقترح السيناريو والمشاهد والمؤثرات.",
"من فيديو":"جيب فيديو من هاتفك وعدلو وزيد عليه الكابشن والمؤثرات.",
"نص إلى فيديو":"اكتب النص، والتطبيق يقسمو لمشاهد وكابشن وصوت.",
"على منوال رائج":"اختار فيديو منتشر واصنع واحد على نفس الإيقاع بنصك.",
"السيناريو":"يقسم النص لمشاهد، كل مشهد بمدتو واللقطة المقترحة ليه.",
"الكابشن":"نص كيبان كلمة بكلمة مع الصوت، والكلمات المهمة بالأخضر.",
"حزمة النشر":"عنوان ووصف وهاشتاغات وتعليق مثبّت جاهزين للنسخ.",
"التعليق الصوتي":"يحوّل النص لصوت بمفتاح قسم الصوت، ويتحفظ في الأصول.",
"الموسيقى الخلفية":"موسيقى هادئة تحت الصوت، بمفتاح قسم الموسيقى.",
"المؤثرات الصوتية":"أصوات مرتبطة بالنص: تنبيه، انفجار رقم، تصفيق… في بلاصتها.",
"خفض الموسيقى":"الموسيقى كتنقص بوحدها من كيبدا الكلام وكترجع من يسالي.",
"لقطات B-Roll":"لقطات توضيحية فوق الكلام باش الفيديو ما يبقاش جامد.",
"المقدمة والنهاية":"بداية وخاتمة قصيرة باللوجو واسم القناة ودعوة للمتابعة.",
"موشن غرافيك الأرقام":"الأرقام المهمة كتكبر وتتحرك باش العين تشدها.",
"تحريك العناصر Animate":"عبر Google Gemini بمفتاح قسم الصور: فصّل الصورة لخلفية نظيفة وعناصر شفافة، اختار حركة جاهزة: ظهور، انزلاق، تكبير، دوران، نبض، ولا ارسم مسار مخصص بالنقاط. حدد المدة والتأخير والنعومة، عاين، وطبّق — كتزيد مقطع حركة في الخط الزمني.",
"✨ تحريك العناصر Animate":"عبر Google Gemini: فصّل الصورة لطبقات، اختار حركة ولا ارسم مسارك، حدد المدة والتأخير والنعومة، عاين وطبّق في الخط الزمني.",
"الغلاف":"صورة عمودية جذابة بعنوان كبير فوقها.",
"نقاط الحركة Keyframes":"تحدد بداية ونهاية الحركة: زوم، تحريك، شفافية.",
"منحنى السرعة":"تسرّع وتبطّئ أجزاء من المقطع بسلاسة.",
"الألوان وLUT":"تصحيح الألوان بفلتر جاهز ولا تعديل يدوي.",
"الأقنعة والتتبع":"تخفي ولا تبرز جزء من الصورة وكيتبع الحركة.",
"متعدد الكاميرات":"تبديل بين زوايا كاميرات، وبروكسي للمعاينة الخفيفة."};
let modalHistoryPushed=false,suppressPopOnce=false;
function sheetHasTextInput(html){return /<textarea[\s>]/i.test(html)||/<input(?![^>]*type\s*=\s*['"]?(range|file|checkbox|radio|hidden|color|button|submit)\b)/i.test(html)}
function openModal(title,html){restoreAdvanced();$("modalTitle").textContent=title;$("modalBody").innerHTML=html;
  /* v0.1.19: أي لوحة فيها كتابة كتفتح مثبتة في الأعلى (52vh) قبل ما يطلع الكلافيي */
  $("modal").classList.toggle("topSheet",sheetHasTextInput(html));
  const wasOn=$("modal").classList.contains("on");$("modal").classList.add("on");
  $("modalBody").scrollTop=0;
  if(!wasOn){try{history.pushState({rfpModal:1},"");modalHistoryPushed=true}catch(e){}}}
function closeModal(fromPop){if(!$("modal").classList.contains("on"))return;restoreAdvanced();
  $("modal").classList.remove("on");$("modal").classList.remove("topSheet");
  /* v0.1.24: السلايدرات ديال Keyframes كانو كيخليو transform/opacity على المعاينة من بعد السد بلا تطبيق */
  if(typeof kfResetLive==="function")kfResetLive();
  document.querySelectorAll(".shortcut").forEach(b=>b.classList.remove("on"));
  /* v0.1.24: history.back() غير إلا كنا فعلاً على الحالة اللي دزناها — حماية من أي
     تخبط في التاريخ باش ما نمشيو ما قبل صفحة التطبيق */
  if(modalHistoryPushed&&!fromPop&&history.state&&history.state.rfpModal){modalHistoryPushed=false;suppressPopOnce=true;try{history.back()}catch(e){suppressPopOnce=false}}
  else modalHistoryPushed=false}
window.addEventListener("popstate",()=>{if(suppressPopOnce){suppressPopOnce=false;return}
  if($("modal").classList.contains("on"))closeModal(true)});
/* الكلافيي في Android WebView — v0.1.18 قوي عبر الأجهزة:
   1) visualViewport height/offsetTop (Samsung + Pixel ملي كيعلن)
   2) innerHeight كينكمش (adjustResize)
   3) إلا ما بان حتى انكماش والخانة مركزة في جهاز لمسي (Pixel/Android13
      كيغطي الكلافيي بلا ما يعلن) كنقدرو الكلافيي ~46% واللوحة كتطلع للفوق */
let kbBaseline=0,kbEstimated=false,kbPollTimers=[];
function kbFocusedInput(){const a=document.activeElement;
  return a&&a.matches&&a.matches("input,textarea,select")?a:null}
function kbIsTouch(){try{return window.matchMedia&&matchMedia("(pointer:coarse)").matches}catch(e){}
  return "ontouchstart" in window}
function syncVisualViewport(forceEstimate){
  const vv=window.visualViewport,layoutH=window.innerHeight||0,focused=kbFocusedInput();
  if(layoutH>kbBaseline&&!focused)kbBaseline=layoutH;
  if(!kbBaseline)kbBaseline=layoutH;
  let visH=vv&&vv.height?vv.height:layoutH;
  let visTop=vv&&vv.offsetTop?vv.offsetTop:0;
  if(layoutH&&layoutH<visH)visH=layoutH;
  const shrunk=kbBaseline&&visH<kbBaseline-100;
  if(focused&&!shrunk&&forceEstimate&&kbIsTouch()){
    visH=Math.round(kbBaseline*0.54);visTop=0;kbEstimated=true;
  }else if(shrunk){kbEstimated=false}
  if(!focused&&!shrunk){visH=layoutH||visH;visTop=0;kbEstimated=false}
  const kbOpen=!!(shrunk||kbEstimated);
  document.documentElement.style.setProperty("--vvh",visH+"px");
  document.documentElement.style.setProperty("--vv-top",visTop+"px");
  document.body.classList.toggle("kb-open",kbOpen);
  document.body.dataset.kbEstimated=kbEstimated?"1":"0";
  return{visH,visTop,kbOpen,estimated:kbEstimated,baseline:kbBaseline};
}
function kbScrollFieldIntoSheet(el){
  const body=$("modalBody");if(!body||!el||!body.contains(el))return;
  try{const r=el.getBoundingClientRect(),b=body.getBoundingClientRect();body.scrollTop=Math.max(0,body.scrollTop+(r.top-b.top)-14)}catch(e){}
}
function kbPoll(forceAtEnd){
  kbPollTimers.forEach(clearTimeout);kbPollTimers=[];
  [0,120,300,550,900].forEach((ms,i)=>{
    kbPollTimers.push(setTimeout(()=>{
      const st=syncVisualViewport(forceAtEnd&&ms>=550);
      const el=kbFocusedInput();if(el&&(st.kbOpen||ms>=300))kbScrollFieldIntoSheet(el);
    },ms))});
}
if(window.visualViewport){visualViewport.addEventListener("resize",()=>syncVisualViewport(kbEstimated));
  visualViewport.addEventListener("scroll",()=>syncVisualViewport(kbEstimated))}
window.addEventListener("resize",()=>syncVisualViewport(kbEstimated));
window.addEventListener("orientationchange",()=>{kbBaseline=0;setTimeout(()=>syncVisualViewport(false),300)});
syncVisualViewport(false);
document.addEventListener("focusin",e=>{
  if(e.target.matches&&e.target.matches("input,textarea,select"))kbPoll(true)});
document.addEventListener("focusout",()=>setTimeout(()=>{
  if(!kbFocusedInput()){kbEstimated=false;syncVisualViewport(false)}},250));
window.__rfpKb={sync:syncVisualViewport,state:()=>syncVisualViewport(kbEstimated)};
$("modalClose").onclick=()=>closeModal(); /* v0.1.24: بلا الـEvent — قبل كان كيدوز كـfromPop فما كانش history.back() وكيدخل مداخل تاريخية ميتة: زر الرجوع ديال أندرويد خاصو ضغطات زايدة */
$("modal").onclick=e=>{if(e.target.id==="modal")closeModal()};
function showHelp(t){openModal("؟ "+t,"<p>"+esc(HELP[t]||"ميزة كتساعدك تصنع الفيديو بسرعة وبجودة.")+"</p><button class='btn sky' onclick='closeModal()' style='width:100%'>فهمت ✅</button>")}
window.closeModal=closeModal;
/* حقن ؟ في العناوين والبلاطات والميزات */
document.querySelectorAll("h2").forEach(h=>{const t=h.textContent.trim();if(HELP[t]){const b=document.createElement("button");b.className="help";b.textContent="؟";b.title="شرح";b.onclick=e=>{e.stopPropagation();showHelp(t)};h.appendChild(b)}});
document.querySelectorAll(".tile").forEach(tile=>{const t=tile.textContent.trim().replace(/^[^؀-ۿ]+/,"");const key=Object.keys(HELP).find(k=>t.includes(k));if(key){const b=document.createElement("button");b.className="help";b.textContent="؟";b.onclick=e=>{e.stopPropagation();showHelp(key)};tile.appendChild(b)}});

/* مؤشر تقدم التوليد: نسبة + مراحل + إلغاء + وقت */

/* ===== Gemini حقيقي بمفتاح القسم — بلا نجاح وهمي ===== */
const AI_SECTION={text:"text",caption:"text",script:"text",voice:"voice",image:"image",music:"music",video:"video",motion:"motion",effects:"effects",layers:"image"};
const AI_DEFAULT_MODEL={text:"gemini-2.5-flash",voice:"gemini-2.5-flash-preview-tts",image:"gemini-nano-banana-3",music:"gemini-2.5-flash",video:"gemini-nano-banana-3",motion:"gemini-2.5-flash",effects:"gemini-nano-banana-3"}; /* v0.1.24: المؤثرات كتطلب صورة، فالنموذج الافتراضي نموذج صور */
function aiCfg(section){const c=(typeof keys!=="undefined"&&keys[section])||{};return{key:(c.key||"").trim(),model:(c.model||"").trim()||AI_DEFAULT_MODEL[section]||"gemini-2.5-flash"}}
function requireAI(section){const c=aiCfg(section);if(!c.key)throw new Error("ما كاينش مفتاح قسم «"+section+"» — دخلو في مركز المفاتيح واضغط «اختبر الاتصال»، عاد ولّد. ما بدا حتى تقدم وهمي.");return c}
async function geminiCall(section,prompt,opts={}){
  const c=requireAI(section);
  if(genCancelled&&genActive)throw new Error("تلغات العملية");
  if(navigator.onLine===false)throw new Error("📡 ما كاينش إنترنت — تحقق من Wi‑Fi أو بيانات الهاتف وعاود المحاولة");
  const body={contents:[{parts:[{text:prompt},...(opts.parts||[])]}]};
  if(opts.config)body.generationConfig=opts.config;
  const ctrl=new AbortController();
  const isMedia=(section==="image"||section==="video"||section==="effects"||section==="voice");
  const timeoutMs=opts.timeoutMs||(isMedia?45000:35000);
  let timedOut=false,dropped=false;
  const onParentAbort=()=>{try{ctrl.abort()}catch(e){}};
  if(genActive&&genAbort)genAbort.signal.addEventListener("abort",onParentAbort,{once:true});
  const onOffline=()=>{dropped=true;try{ctrl.abort()}catch(e){}};
  window.addEventListener("offline",onOffline);
  const tm=setTimeout(()=>{timedOut=true;try{ctrl.abort()}catch(e){}},timeoutMs);
  let resp;
  try{resp=await fetch("https://generativelanguage.googleapis.com/v1beta/models/"+encodeURIComponent(c.model)+":generateContent",
    {method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":c.key},body:JSON.stringify(body),signal:ctrl.signal})}
  catch(e){
    if(genCancelled)throw new Error("تلغات العملية");
    if(dropped||navigator.onLine===false)throw new Error("📡 انقطع الاتصال بالإنترنت أثناء العملية — عاود المحاولة ملي يرجع الاتصال");
    if(timedOut)throw new Error("🐢 الإنترنت بطيء بزاف ولا خادم Gemini تأخر في الرد — عاود المحاولة");
    throw new Error("ما وصلناش لـGemini — تحقق من الإنترنت ("+e.message+")")}
  finally{
    clearTimeout(tm);
    window.removeEventListener("offline",onOffline);
    if(genActive&&genAbort)genAbort.signal.removeEventListener("abort",onParentAbort);
  }
  /* v0.1.24: إلا تسدات العملية والجواب جا متأخر، ما كيتحفظ والو وما كيتزاد والو */
  if(genCancelled&&genActive)throw new Error("تلغات العملية");
  const json=await resp.json().catch(()=>({}));
  if(!resp.ok)throw new Error("Gemini رفض الطلب HTTP "+resp.status+": "+((json.error||{}).message||"تحقق من المفتاح/النموذج في مركز المفاتيح"));
  const parts=((json.candidates||[])[0]||{}).content?.parts||[];
  if(!parts.length)throw new Error("Gemini رجع بلا نتيجة — ما تزاد والو");
  return{parts,model:c.model,json};
}
async function geminiText(section,prompt){
  const r=await geminiCall(section,prompt);
  const t=r.parts.map(x=>x.text||"").join("").trim();
  if(!t)throw new Error("Gemini ما رجع حتى نص — ما تزاد والو");
  return{text:t,model:r.model};
}
async function geminiImage(section,prompt){
  const r=await geminiCall(section,prompt,{config:{responseModalities:["IMAGE","TEXT"]}});
  const img=r.parts.map(x=>x.inlineData||x.inline_data).find(d=>d&&d.data);
  if(!img)throw new Error("النموذج ما رجع حتى صورة — جرّب نموذج صور في مركز المفاتيح. ما تزاد والو");
  const bin=atob(img.data),arr=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)arr[i]=bin.charCodeAt(i);
  const mime=img.mimeType||img.mime_type||"image/png";
  const file=new File([arr],"gemini-"+Date.now()+".png",{type:mime});
  const assetId=await saveAsset(file,"صورة");
  return{file,assetId,model:r.model};
}
async function geminiVoice(text,voiceName){
  const c=requireAI("voice");
  const r=await geminiCall("voice","Say in clear Moroccan Darija, calm narrator: "+text,
    {config:{responseModalities:["AUDIO"],speechConfig:{voiceConfig:{prebuiltVoiceConfig:{voiceName:voiceName||"Charon"}}}}});
  const aud=r.parts.map(x=>x.inlineData||x.inline_data).find(d=>d&&d.data);
  if(!aud)throw new Error("نموذج الصوت ما رجع حتى صوت — تحقق من نموذج TTS في قسم الصوت. ما تزاد والو");
  const bin=atob(aud.data),arr=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)arr[i]=bin.charCodeAt(i);
  const mime=aud.mimeType||aud.mime_type||"audio/wav";
  let blob;
  if(mime.includes("wav")||mime.includes("mpeg")||mime.includes("mp3"))blob=new Blob([arr],{type:mime});
  else{ /* PCM 24kHz 16bit -> WAV */
    const samples=new Float32Array(arr.length/2),dv=new DataView(arr.buffer);
    for(let i=0;i<samples.length;i++)samples[i]=dv.getInt16(i*2,true)/32767;
    blob=wavBlob(samples,24000);
  }
  const file=new File([blob],"تعليق-gemini-"+Date.now()+".wav",{type:"audio/wav"});
  const assetId=await saveAsset(file,"صوت");
  return{file,assetId,model:c.model};
}

let genTimer=null,genCancelled=false,genSeq=0,genAbort=null,genActive=false;
async function runGeneration(title,stages,work){
  /* v0.1.24: لكل تشغيل رقمو (genSeq) وAbortController — الإلغاء كيقطع الـfetch فعلاً،
     وتشغيل قديم سالي ما كيومسش التقدم/اللوحة ديال تشغيل جديد */
  const my=++genSeq;genCancelled=false;let pct=1;const t0=Date.now();
  genAbort=new AbortController();genActive=true;
  $("genCancel").textContent="✖ إلغاء العملية";
  $("genOverlay").style.display="flex";
  const render=()=>{
    const el=Math.round((Date.now()-t0)/1000);
    $("genPct").textContent=pct+"%";$("genFill").style.width=pct+"%";
    const idx=Math.min(stages.length-1,Math.floor(pct/100*stages.length));
    $("genStage").textContent=title+" — "+stages[idx];
    const slowWarn=(el>=8&&pct<96)?" • 🐢 الإنترنت بطيء — تقدر تنتظر ولا تلغي":"";
    $("genMeta").textContent="الوقت المنقضي: "+el+" ثانية"+(navigator.onLine===false?" • 🔴 غير متصل":slowWarn||" • العملية خدامة، ما تسدش التطبيق")};
  render();
  genTimer=setInterval(()=>{if(my!==genSeq||genCancelled)return;
    pct=Math.min(95,pct+Math.ceil(Math.random()*5));render()},420);
  $("genCancel").onclick=()=>{if(my!==genSeq)return;
    genCancelled=true;try{genAbort.abort()}catch(e){}clearInterval(genTimer);
    $("genOverlay").style.display="none";toast("تلغات العملية — ما تزاد والو ✖")};
  try{
    const result=await work();
    if(my!==genSeq||genCancelled)return null;
    if(!result)throw new Error("العملية سالات بلا نتيجة — ما تزاد والو");
    clearInterval(genTimer);pct=100;render();
    await new Promise(r=>setTimeout(r,450));
    if(my!==genSeq||genCancelled)return null;
    $("genOverlay").style.display="none";
    return result;
  }catch(e){
    if(my!==genSeq)return null;
    clearInterval(genTimer);$("genOverlay").style.display="none";
    if(!genCancelled)toast("⚠️ "+(e&&e.message?e.message:e),5500);
    return null;
  }finally{if(my===genSeq)genActive=false}
}
const GEN_STAGES=["كنقرا النص والمشاهد","كنحلل الإيقاع","كنولّد المحتوى","كنركّب المؤثرات","كنحفظ في مركز الأصول","اللمسات الأخيرة"];
/* لوحة كل ميزة: إعدادات + تطبيق كيزيد مقطع/يحفظ نتيجة */
const FEAT={
"السيناريو":{track:1,label:"مشهد من السيناريو",ctl:"<label>النص<textarea id='fText' rows='3' placeholder='اكتب المشهد…'></textarea></label>"},
"الكابشن":{track:1,label:"كابشن جديد",ctl:"<label>نص الكابشن<input id='fText' placeholder='الكلمة المهمة بالأخضر'></label><label>الحجم<input type='range' id='fRange' min='18' max='54' value='34'></label>"},
"حزمة النشر":{track:2,label:"حزمة نشر جاهزة",ctl:"<label>العنوان<input id='fText' placeholder='عنوان جذاب بلا تضليل'></label>"},
"التعليق الصوتي":{track:5,label:"تعليق صوتي",ctl:"<label>النص<textarea id='fText' rows='3'></textarea></label><label>الصوت<select id='fSel'><option>راوٍ هادئ</option><option>صاحب القهوة</option><option>صوت نسائي</option></select></label>"},
"الموسيقى الخلفية":{track:4,label:"موسيقى خلفية",ctl:"<label>المزاج<select id='fSel'><option>هادئة</option><option>حماسية</option><option>رمضانية</option></select></label><label>العلو<input type='range' id='fRange' min='0' max='100' value='25'></label>"},
"المؤثرات الصوتية":{track:3,label:"مؤثر صوتي",ctl:"<label>المؤثر<select id='fSel'><option>تنبيه</option><option>انفجار رقم</option><option>تصفيق</option><option>صفارة</option></select></label>"},
"خفض الموسيقى":{track:4,label:"خفض تلقائي",ctl:"<label>قوة الخفض<input type='range' id='fRange' min='0' max='100' value='70'></label>"},
"لقطات B-Roll":{track:0,label:"لقطة B-Roll",ctl:"<label>شنو تقلب عليه<input id='fText' placeholder='سوق، بوطة، شارع…'></label>"},
"المقدمة والنهاية":{track:2,label:"مقدمة/نهاية",ctl:"<label>النوع<select id='fSel'><option>مقدمة 3 ثواني</option><option>نهاية متابعة ومشاركة</option><option>صاحب القهوة كيدعي للقلب</option></select></label>"},
"موشن غرافيك الأرقام":{track:3,label:"رقم متحرك",ctl:"<label>الرقم<input id='fText' placeholder='19,4 مليار'></label>"},
"الغلاف":{track:2,label:"غلاف عمودي",ctl:"<label>نص الغلاف<input id='fText' placeholder='عنوان كبير واضح'></label>"},
"نقاط الحركة Keyframes":{track:3,label:"Keyframe زوم",ctl:"<label>الزوم<input type='range' id='fRange' min='100' max='200' value='130'></label>"},
"منحنى السرعة":{track:0,label:"سرعة متغيرة",ctl:"<label>السرعة<select id='fSel'><option>بطيء ثم سريع</option><option>سريع ثم بطيء</option><option>0.5x</option><option>2x</option></select></label>"},
"الألوان وLUT":{track:3,label:"LUT سوق ذهبي",ctl:"<label>الفلتر<select id='fSel'><option>سوق ذهبي</option><option>نهاري مشرق</option><option>طبيعي</option></select></label><label>القوة<input type='range' id='fRange' min='0' max='100' value='60'></label>"},
"الأقنعة والتتبع":{track:3,label:"قناع وتتبع",ctl:"<label>الشكل<select id='fSel'><option>دائرة</option><option>مستطيل</option><option>تتبع وجه</option></select></label>"},
"متعدد الكاميرات":{track:0,label:"كاميرا 2",ctl:"<label>الزاوية<select id='fSel'><option>كاميرا 1</option><option>كاميرا 2</option><option>بروكسي خفيف</option></select></label>"}};
function openFeature(name){if(name==="نقاط الحركة Keyframes"){openKeyframes("video");return}const f=FEAT[name]||{track:3,label:name,ctl:""};
 openModal(name,"<p>"+esc(HELP[name]||"")+"</p>"+f.ctl+
 "<label>المدة بالثواني<input type='number' id='fSec' value='4' min='1' max='60'></label>"+
 "<button class='btn sky' id='fApply' style='width:100%'>✅ طبّق على المشروع</button>"+
 "<p class='small'>التطبيق كيزيد مقطع في المسار المناسب وكيتحفظ في المشروع. التوليد بمفتاح القسم من مركز المفاتيح.</p>");
 $("fApply").onclick=()=>{
  const txt=(($("fText")||{}).value||"").trim();
  const sel=(($("fSel")||{}).value||"").trim();
  /* v0.1.24: السلايدر على 0 كيعني 0 فعلاً — قبل كان 0 كيطابق القيمة الافتراضية (25/70) */
  const rangeEl=$("fRange"),range=rangeEl?+rangeEl.value:-1;
  const sec=Math.max(1,+$("fSec").value||4);
  const aiFeat={"التعليق الصوتي":"voice"}[name];
  if(aiFeat){try{requireAI(aiFeat)}catch(e){toast("⚠️ "+e.message);return}}
  closeModal();
  runGeneration("تطبيق «"+name+"»",GEN_STAGES,async()=>{
    /* v0.1.24: ميزات ما مكتملاتش ما كيزيدو مقطع ديكوري مع «تطبقات ✅» — رسالة صريحة بلا نجاح وهمي */
    if(name==="حزمة النشر"||name==="لقطات B-Roll"||name==="متعدد الكاميرات")
      throw new Error("«"+name+"» ما مكتملاتش بعد في هاد النسخة — ما تزاد حتى مقطع وهمي. خدامة دابا: الكابشن، التعليق الصوتي، الموسيقى، المؤثرات الصوتية، Keyframes، منحنى السرعة، الألوان، الغلاف");
    if(name==="الموسيقى الخلفية"){
      const mood=["حماسية","رمضانية","مرحة","هادئة"].find(m=>(sel||"").includes(m))||"هادئة",vol=Math.max(.08,(range<0?25:range)/100);
      const r=await createMusicClip({label:"موسيقى خلفية "+mood,sec:projectDurationSec(),mood,volume:vol,icon:"🎵",name:"موسيقى"});
      try{await playClipAudio(r.clip)}catch(e){}
      toast("تزادت الموسيقى وكتسمع دابا 🎵");return r;
    }
    if(name==="التعليق الصوتي"){
      if(!txt)throw new Error("اكتب نص التعليق الصوتي أولاً");
      const v=await geminiVoice(txt,sel.includes("نسائي")?"Kore":"Charon");
      const r=addOwnTrack("🎙️","تعليق صوتي","Gemini: "+txt,sec,{kind:"audio",assetId:v.assetId,text:txt,model:v.model,volume:.95});
      try{await playClipAudio(r.clip)}catch(e){}
      toast("تولد التعليق بصوت Gemini 🎙️");return r;
    }
    if(name==="المؤثرات الصوتية"){
      const r=await createSfxClip({label:"مؤثر صوتي: "+(sel||"تنبيه"),sec:Math.max(sec,2),sfx:sel||"تنبيه"});
      try{await playClipAudio(r.clip)}catch(e){}
      toast("تزاد المؤثر الصوتي وكيتسمع 🔊");return r;
    }
    if(name==="خفض الموسيقى"){
      const amount=range<0?70:range;
      const mus=timelineAudioClips().filter(c=>c.kind==="music");
      mus.forEach(c=>c.volume=Math.max(.05,.6*(1-amount/100)));
      const r=addClip(4,"خفض الموسيقى "+amount+"%",sec,"🔉","موسيقى",{kind:"ducking",amount});
      saveProjects();loadTimeline();
      toast(mus.length?"تطبق الخفض على الموسيقى 🔉":"تزاد مسار الخفض — زيد موسيقى باش يتطبق عليها 🔉");
      return r;
    }
    if(name==="الكابشن"||name==="السيناريو"){
      const text=txt||((current&&current.script)||"").split(/\n/)[0]||"كابشن جديد";
      const r=addClip(1,(name==="الكابشن"?"كابشن: ":"مشهد: ")+text,sec,"CC",name,{kind:"caption",text});
      setPreviewCaption(text);toast("تزاد الكابشن وبان في المعاينة والتايملاين CC");return r;
    }
    if(name==="الغلاف"||name==="المقدمة والنهاية"){
      const r=await createPosterClip(txt||sel||store.get("channel","أخبار السوق"),sec);
      toast("تصاوبات الصورة وتزادت للتايملاين 🖼️");return r;
    }
    if(name==="منحنى السرعة"){
      const rate=sel.includes("0.5")?.5:sel.includes("2x")?2:1.25;
      $("preview").playbackRate=rate;
      const r=addClip(0,"سرعة "+sel,sec,"⏩",name,{kind:"speed",rate});
      toast("تطبقات السرعة على المعاينة وتزادت للتايملاين ⏩");return r;
    }
    if(name==="الألوان وLUT"||name==="نقاط الحركة Keyframes"||name==="الأقنعة والتتبع"||name==="موشن غرافيك الأرقام"){
      applyVisualEffect(name==="الألوان وLUT"?"إضاءة ذهبية":name==="نقاط الحركة Keyframes"?"Zoom":"توهج");
      const lbl=f.label+((txt||sel)?": "+(txt||sel):"");
      const r=addClip(f.track,lbl,sec,"✨",name,{kind:"effect",effect:name,value:txt||sel,range});
      if(name==="موشن غرافيك الأرقام")setPreviewCaption(txt||"19,4 مليار");
      toast("تطبقات «"+name+"» وبانت في المعاينة والتايملاين ✨");return r;
    }
    const lbl=f.label+((txt||sel)?": "+(txt||sel):"");
    const r=addClip(f.track,lbl,sec,"✨",name,{kind:"feature",text:txt||sel});
    toast("تطبقات «"+name+"» وبانت في التايملاين ✅");return r;
  });
 };
}
document.querySelectorAll("[data-feat]").forEach(b=>{const name=b.dataset.feat;
 const h=document.createElement("button");h.className="help";h.textContent="؟";h.title="شرح الميزة";
 h.onclick=e=>{e.stopPropagation();showHelp(name)};b.parentElement.insertBefore(h,b);
 b.onclick=()=>openFeature(name)});



/* ؟ على كل مجموعة وقسم مفاتيح */
document.querySelectorAll("details.group > summary").forEach(sum=>{
 const t=sum.textContent.trim();const b=document.createElement("button");b.className="help";b.textContent="؟";
 b.onclick=e=>{e.preventDefault();e.stopPropagation();openModal("؟ "+t,"<p>اضغط على العنوان باش تنبسط الخصائص المتشابهة، وكل ميزة عندها ؟ ديالها وزر «افتح» خدام بلوحة إعدادات.</p><button class='btn sky' style='width:100%' onclick='closeModal()'>فهمت ✅</button>")};
 sum.appendChild(b)});

/* مركز المفاتيح المنعزل */
const keySections=[["text","✍️ النص والسيناريو"],["voice","🎙️ التعليق الصوتي"],["image","🖼️ توليد الصور"],["music","🎵 توليد الموسيقى"],["video","🎞️ توليد الفيديو"],["motion","🔢 موشن غرافيك الأرقام"],["effects","✨ المؤثرات"]];
let keys=store.get("keys",{});
$("keys").innerHTML=keySections.map(s=>'<details class="group"><summary>'+s[1]+'</summary><div class="in">'+
 '<label>المفتاح (كيبقى في هاتفك)<input type="password" data-key="'+s[0]+'" value="'+esc((keys[s[0]]||{}).key||"")+'" placeholder="الصق المفتاح هنا"></label>'+
 '<label>النموذج<input data-model="'+s[0]+'" value="'+esc((keys[s[0]]||{}).model||"")+'" placeholder="اسم النموذج"></label>'+
 '<div class="row"><button class="btn sky" data-savekey="'+s[0]+'" style="flex:1">💾 حفظ</button><button class="btn" data-testkey="'+s[0]+'" style="flex:1">🔌 اختبر الاتصال</button></div><p class="small" data-keystatus="'+s[0]+'"></p></div></details>').join("");
document.querySelectorAll("#keys summary").forEach(sum=>{const t=sum.textContent.trim();const b=document.createElement("button");b.className="help";b.textContent="؟";b.onclick=e=>{e.preventDefault();e.stopPropagation();openModal("؟ "+t,"<p>هاد القسم عندو مفتاحو ونموذجو بوحدو، منعزل على الأقسام الأخرى، وكيبقى غير في هاتفك.</p><button class='btn sky' style='width:100%' onclick='closeModal()'>فهمت ✅</button>")};sum.appendChild(b)});
function saveKeySection(s){if(!keys||typeof keys!=="object")keys={};keys[s]={key:document.querySelector('[data-key="'+s+'"]').value.trim(),model:document.querySelector('[data-model="'+s+'"]').value.trim()};store.set("keys",keys);return keys[s]}
document.querySelectorAll("[data-savekey]").forEach(b=>b.onclick=()=>{saveKeySection(b.dataset.savekey);toast("تحفظ مفتاح القسم في هاتفك 🔑")});
document.querySelectorAll("[data-testkey]").forEach(b=>b.onclick=async()=>{const s=b.dataset.testkey;saveKeySection(s);
  const st=document.querySelector('[data-keystatus="'+s+'"]');const c=aiCfg(s);
  if(!c.key){st.textContent="⚠️ ما كاينش مفتاح — الصق المفتاح أولاً";return}
  if(navigator.onLine===false){st.textContent="📡 ما كاينش إنترنت — تحقق من الاتصال وعاود المحاولة";return}
  st.textContent="⏳ كنختبر الاتصال بـGemini…";b.disabled=true;
  const ctrl=new AbortController(),tm=setTimeout(()=>ctrl.abort(),15000);
  try{const resp=await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=50",{headers:{"x-goog-api-key":c.key},signal:ctrl.signal});
    const json=await resp.json().catch(()=>({}));
    if(!resp.ok)throw new Error("HTTP "+resp.status+": "+((json.error||{}).message||"المفتاح مرفوض"));
    const models=(json.models||[]).map(m=>(m.name||"").replace("models/","")).filter(Boolean);
    if(!models.length)throw new Error("الاتصال وصل ولكن ما كاين حتى نموذج متاح لهاد المفتاح");
    const has=models.includes(c.model);
    st.textContent="✅ الاتصال خدام — "+models.length+" نموذج متاح. النموذج المختار "+c.model+(has?" موجود ✅":" ⚠️ ما بانش في القائمة، جرّب واحد من: "+models.slice(0,5).join("، "));
    toast("✅ مفتاح "+s+" خدام");
  }catch(e){const msg=e.name==="AbortError"?"انتهت مهلة الاتصال (الإنترنت بطيء)":e.message;st.textContent="❌ فشل الاتصال: "+msg;toast("❌ "+msg)}
  finally{clearTimeout(tm);b.disabled=false}});

/* مركز حفظ الأصول IndexedDB */
let db=null;
function openDB(){return new Promise(res=>{const r=indexedDB.open("rfp-assets",1);
  r.onupgradeneeded=()=>r.result.createObjectStore("assets",{keyPath:"id",autoIncrement:true});
  r.onsuccess=()=>{db=r.result;res()};r.onerror=()=>res()})}
async function saveAsset(file,type,mime){
  if(!db)await openDB();
  if(!db)throw new Error("قاعدة الأصول ما تفتحاتش في الهاتف");
  return new Promise((res,rej)=>{
    const tx=db.transaction("assets","readwrite");
    const req=tx.objectStore("assets").add({name:file.name||"أصل",type,mime:mime||file.type||"",blob:file,uses:0,date:Date.now()});
    req.onsuccess=()=>res(req.result);
    req.onerror=()=>rej(new Error("تعذر حفظ الأصل في الهاتف"));
    tx.oncomplete=()=>renderAssets();
    tx.onerror=()=>rej(new Error("تعذر حفظ الأصل في الهاتف"));
  });
}
let assetFilter="الكل";
const assetTypes=["الكل","فيديو","صوت","صورة","موسيقى","مؤثر"];
$("assetFilters").innerHTML=assetTypes.map(t=>'<button class="chip'+(t==="الكل"?" on":"")+'" data-af="'+t+'">'+t+'</button>').join("");
document.querySelectorAll("[data-af]").forEach(b=>b.onclick=()=>{assetFilter=b.dataset.af;
  document.querySelectorAll("[data-af]").forEach(x=>x.classList.toggle("on",x===b));renderAssets()});
$("assetSearch").oninput=renderAssets;
$("assetPickBtn").onclick=()=>$("assetFile").click();
/* v0.1.24: الإحصاء كيتم فعلاً قبل ما نقول «تحفظات» — قبل كانت الرسالة كتطلع فوراً والفشل ما كانش كيبان */
$("assetFile").onchange=async e=>{const fs=[...e.target.files];
  const res=await Promise.allSettled(fs.map(f=>saveAsset(f,f.type.startsWith("video")?"فيديو":f.type.startsWith("audio")?"صوت":f.type.startsWith("image")?"صورة":"مؤثر")));
  const ok=res.filter(r=>r.status==="fulfilled").length;
  toast(ok===fs.length?"تحفظات الأصول في الهاتف 🗄️":"⚠️ تحفظات "+ok+" من "+fs.length+" — ما قدرناش نحفظ الباقي (التخزين عامر؟)",6000)};
function renderAssets(){
  if(!db){$("assets").innerHTML="<p>قاعدة الأصول ما تفتحاتش في هاد البيئة.</p>";return}
  const q=($("assetSearch").value||"").trim();
  const req=db.transaction("assets").objectStore("assets").getAll();
  req.onsuccess=()=>{let list=req.result.filter(a=>(assetFilter==="الكل"||a.type===assetFilter)&&(!q||a.name.includes(q)));
    $("assets").innerHTML=list.length?list.map(a=>'<div class="item"><div class="grow"><b>'+esc(a.name)+'</b><div class="small">'+esc(a.type)+' · تستعمل '+a.uses+' مرة</div></div><button class="btn" data-use="'+a.id+'">♻️ استعمل</button><button class="btn" data-del-asset="'+a.id+'" title="حذف الأصل" aria-label="حذف الأصل">🗑️</button></div>').join(""):'<p>ما كاين حتى أصل هنا بعد.</p>';
    document.querySelectorAll("[data-del-asset]").forEach(b=>b.onclick=()=>{
      const id=+b.dataset.delAsset;const tx=db.transaction("assets","readwrite");
      tx.objectStore("assets").delete(id);
      tx.oncomplete=()=>{renderAssets();toast("تمسح الأصل 🗑️")};
    });
    document.querySelectorAll("[data-use]").forEach(b=>b.onclick=()=>{
      const id=+b.dataset.use;const tx=db.transaction("assets","readwrite");const st=tx.objectStore("assets");
      const g=st.get(id);g.onsuccess=async()=>{const a=g.result;if(!a)return;a.uses++;st.put(a);
        try{
          if(a.type==="فيديو"){await setMainVideo(assetVideoFile(a),false);go("editor");toast("تحمّل الفيديو من الأصول ♻️");renderAssets();return}
          const kind=(a.type==="موسيقى"?"music":a.type==="صوت"?"audio":a.type==="صورة"?"image":"effect");
          const icon=kind==="music"?"🎵":kind==="audio"?"🔊":kind==="image"?"🖼️":"✨";
          const r=addOwnTrack(icon,a.type,a.name.slice(0,48),5,{kind,assetId:a.id,volume:.85});
          go("editor");
          if(kind==="music"||kind==="audio")await playClipAudio(r.clip);
          toast("تزاد الأصل وبان في التايملاين ♻️");
        }catch(e){toast("⚠️ "+e.message)}
        renderAssets()};});
  };
}

/* ===== التصدير v0.1.17: MP4 مباشر داخل الهاتف + خطة JSON بديلة ===== */
