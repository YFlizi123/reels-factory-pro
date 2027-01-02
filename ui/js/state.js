/* Reels Factory Pro — state.js: الحالة: أدوات، ثيم، تنقل، أنواع محتوى، مشاريع، تاريخ تراجع/إعادة
   وحدة كلاسيكية (بلا bundler): كتتحمل بالترتيب وكتشارك النطاق العام،
   بحال بنية المحررات الاحترافية مقسمة طبقات — كودنا الخاص، بلا نسخ من أي تطبيق. */
"use strict";
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function toast(m,ms){const t=$("toast");t.textContent=m;t.style.display="block";clearTimeout(t._h);t._h=setTimeout(()=>t.style.display="none",ms||2600)}
const store={get(k,d){try{return JSON.parse(localStorage.getItem("rfp_"+k))??d}catch(e){return d}},set(k,v){try{localStorage.setItem("rfp_"+k,JSON.stringify(v));return true}catch(e){return false}}};

/* الثيم المتكيف مع نظام أندرويد */
function applyTheme(t){document.documentElement.dataset.theme=t;store.set("theme",t);$("themeSel").value=t}
applyTheme(store.get("theme","auto"));
$("themeSel").onchange=e=>applyTheme(e.target.value);
$("themeBtn").onclick=()=>{const cur=document.documentElement.dataset.theme;applyTheme(cur==="dark"?"light":cur==="light"?"auto":"dark");toast("الثيم: "+document.documentElement.dataset.theme)};

/* التنقل */
document.querySelectorAll("nav button").forEach(b=>b.onclick=()=>{
  document.querySelectorAll("nav button").forEach(x=>x.classList.toggle("on",x===b));
  document.querySelectorAll(".screen").forEach(s=>s.classList.toggle("on",s.id==="scr-"+b.dataset.scr));
  document.body.classList.toggle("in-editor",b.dataset.scr==="editor");
  window.scrollTo(0,0);
});
function go(scr){document.querySelector('nav button[data-scr="'+scr+'"]').click()}


/* ===== تنوع المحتوى: كل نوع بقوالبو وهوكو وكابشنو وموسيقاه ===== */
const CONTENT_TYPES=[
{id:"news",icon:"📰",name:"إخباري",templates:["خبر في 30 ثانية","قبل / بعد بالأرقام","سؤال وجواب قانوني"],hook:"دخول مباشر في الخبر من أول ثانية، بلا ألغاز",caption:"أبيض والمهم بالأخضر، فوق منطقة الأمان",music:"هادئة خفيفة تحت الصوت",help:"أخبار وشرح مبسط بالدارجة: هوك مباشر، خطوات، سؤال للتعليقات، ومصدر دقيق."},
{id:"doc",icon:"🎥",name:"وثائقي",templates:["حكاية مكان","يوم في حياة…","ذاكرة السوق"],hook:"لقطة واسعة وسؤال كيشد: شنو تبدل هنا؟",caption:"هادئ أسفل الشاشة بخط واضح",music:"سينمائية هادئة",help:"قصص حقيقية وأماكن وناس، بإيقاع هادئ ولقطات طويلة شوية."},
{id:"comedy",icon:"😂",name:"كوميدي",templates:["نكتة بمشهدين","شخصية كتكركب","موقف في السوق"],hook:"وجه قريب والمفاجأة من أول ثانية",caption:"كبير وملون، نفس جملة الكابشن",music:"خفيفة مرحة ومؤثرات مضحكة",help:"ضحك سريع: مفاجأة، رد فعل، وختمة بسؤال تفاعلي. هاشتاغين فقط."},
{id:"song",icon:"🎤",name:"غنائي",templates:["مقطع أغنية","كلمات على الشاشة","تحدي صوت"],hook:"أقوى سطر في الأغنية هو الأول",caption:"كلمات كتتلون مع الغناء كلمة بكلمة",music:"الأغنية هي البطل، بلا خلفية زائدة",help:"أغاني ومقاطع صوتية: الكلمات متزامنة والإيقاع هو الأساس."},
{id:"kids",icon:"🧒",name:"أناشيد أطفال",templates:["نشيد الحروف","عدّ معايا","ألوان وحيوانات"],hook:"شخصية لطيفة كتسلم وتسول الأطفال",caption:"كبير بزاف وملون وساهل للقراءة",music:"مرحة بسيطة بإيقاع ثابت",help:"أناشيد وتعليم للأطفال: تكرار، ألوان، وحركات بسيطة آمنة."},
{id:"edu",icon:"📚",name:"تعليمي",templates:["3 خطوات","غلط وصحيح","سؤال اليوم"],hook:"واش كتعرف علاش…؟ والجواب في الأخير",caption:"نقاط مرتبة والمهم بالأخضر",music:"خفيفة مركزة ما تشتتش",help:"شرح ودروس قصيرة خطوة بخطوة مع مثال وسؤال للمتابعين."},
{id:"sport",icon:"⚽",name:"رياضي",templates:["أحسن لقطة","تحليل سريع","قبل الماتش"],hook:"اللقطة الحاسمة أولاً ثم الشرح",caption:"حماسي كبير مع النتيجة والأسماء",music:"حماسية بإيقاع سريع",help:"رياضة ومباريات: لقطات قوية، أرقام، وحماس بلا مبالغة."},
{id:"religion",icon:"🕌",name:"ديني",templates:["آية وشرح مبسط","ذكر اليوم","قصة قصيرة"],hook:"آية ولا حديث صحيح بمصدره من الأول",caption:"هادئ محترم، نص واضح بلا زخرفة زائدة",music:"أناشيد هادئة بلا آلات إلا اخترتي",help:"محتوى ديني هادئ ومحترم، بمصادر صحيحة وبلا فتوى."},
{id:"cooking",icon:"🧑‍🍳",name:"طبخ",templates:["وصفة في دقيقة","3 مكونات فقط","غلطات المطبخ"],hook:"النتيجة الشهية أولاً: شوف كيفاش جات!",caption:"المقادير والخطوات فوق منطقة الأمان",music:"خفيفة دافئة",help:"وصفات سريعة: النتيجة أولاً، مقادير دقيقة، وخطوات واضحة."},
{id:"travel",icon:"✈️",name:"سفر",templates:["مدينة في يوم","أرخص طريق","بلاصة مخفية"],hook:"أجمل لقطة والسؤال: فين هادي؟",caption:"اسم البلاصة والثمن واضحين",music:"مبهجة خفيفة",help:"سفر وأماكن: لقطات جميلة، أثمنة حقيقية، ونصائح عملية."}
];
let contentType=store.get("contentType","news");
function ctById(id){return CONTENT_TYPES.find(c=>c.id===id)||CONTENT_TYPES[0]}
function renderContentTypes(){
  const html=CONTENT_TYPES.map(c=>'<div class="tile ctype'+(c.id===contentType?" sel":"")+'" data-ctype="'+c.id+'"><span class="ic">'+c.icon+'</span>'+esc(c.name)+'<span class="sub">'+esc(c.templates[0])+'</span><button class="help" data-ctype-help="'+c.id+'" title="شرح">؟</button></div>').join("");
  $("contentTypes").innerHTML=html;$("wizTypes").innerHTML=html;
  const c=ctById(contentType);
  const info=c.icon+" "+c.name+" — الهوك: "+c.hook+" · الكابشن: "+c.caption+" · الموسيقى: "+c.music;
  $("contentTypeInfo").textContent=info;$("wizTypeInfo").textContent=info;
  document.querySelectorAll("[data-ctype]").forEach(t=>t.onclick=()=>setContentType(t.dataset.ctype,true));
  document.querySelectorAll("[data-ctype-help]").forEach(b=>b.onclick=e=>{e.stopPropagation();const c=ctById(b.dataset.ctypeHelp);
    openModal("؟ "+c.icon+" "+c.name,"<p>"+esc(c.help)+"</p><p><b>القوالب:</b> "+esc(c.templates.join(" · "))+"</p><p><b>الهوك:</b> "+esc(c.hook)+"</p><p><b>الكابشن:</b> "+esc(c.caption)+"</p><p><b>الموسيقى:</b> "+esc(c.music)+"</p><button class='btn sky' style='width:100%' onclick='closeModal()'>فهمت ✅</button>")});
  renderTemplates();
}
function setContentType(id,announce){contentType=id;store.set("contentType",id);renderContentTypes();
  if(announce)toast("نوع المحتوى: "+ctById(id).name+" "+ctById(id).icon)}
function renderTemplates(){const c=ctById(contentType);
  $("templates").innerHTML=c.templates.map(t=>'<div class="tile" data-tpl="'+esc(t)+'"><span class="ic">'+c.icon+'</span>'+esc(t)+'<span class="sub">'+esc(c.name)+'</span></div>').join("");
  document.querySelectorAll("[data-tpl]").forEach(t=>t.onclick=()=>startWizard("ai","قالب "+c.name+": "+t.dataset.tpl+"\nالهوك: "+c.hook+"\n"));}

/* المشاريع */
let projects=store.get("projects",[]), reminders=store.get("reminders",[]);
let current=store.get("current",null);
function ensureProject(){
  if(!current)current={id:"p"+Date.now(),name:"مشروع تجريبي",mode:"text",script:"",tracks:defaultTracks("")};
  if(!current.id)current.id="p"+Date.now()+"_"+Math.random().toString(36).slice(2,7);
  if(!Array.isArray(current.tracks)||!current.tracks.length)current.tracks=defaultTracks(current.script||"");
  const i=projects.findIndex(x=>x&&x.id===current.id);
  if(i<0)projects.unshift(current);else projects[i]=current;
  return current;
}
let undoStack=[],redoStack=[],lastSnapshot=null,restoringHistory=false;
function snapshotProject(){return current?JSON.stringify(current):null}
function updateHistoryButtons(){
  const u=$("undoBtn"),r=$("redoBtn");if(!u||!r)return;
  u.disabled=!undoStack.length;r.disabled=!redoStack.length;
}
function restoreSnapshot(json,label){
  if(!json)return;
  restoringHistory=true;
  current=JSON.parse(json);ensureProject();
  store.set("projects",projects);store.set("current",current);
  selClip=null;loadTimeline();updateHistoryButtons();
  restoringHistory=false;lastSnapshot=snapshotProject();
  /* v0.1.24: تراجع/إعادة ديال سرعة ولا صوت كيرجع المعاينة لحالتها (قبل كانت كتبقى 2x مثلاً) */
  try{const pv=$("preview"),m=mainVideoClip();
    pv.playbackRate=m?(m.speed||1):1;
    pv.volume=(m&&m.volume!=null)?Math.max(0,Math.min(1,+m.volume)):1;
    pv.muted=!!(current.tracks[0]&&current.tracks[0].muted)}catch(e){}
  toast(label);
}
function saveProjects(){
  ensureProject();
  const snap=snapshotProject();
  if(!restoringHistory&&lastSnapshot&&snap!==lastSnapshot){
    undoStack.push(lastSnapshot);if(undoStack.length>60)undoStack.shift();
    redoStack=[];
  }
  lastSnapshot=snap;updateHistoryButtons();
  store.set("projects",projects);store.set("current",current);
  const back=store.get("current",null);
  if(!back||back.id!==current.id||JSON.stringify(back.tracks)!==JSON.stringify(current.tracks)){
    /* v0.1.24: قبل كان كيرمي خطأ ما كيتلقطش من حتى بلاصة، فالزر كيبان ميت بلا رسالة */
    toast("⚠️ ما تحفظش المشروع في الهاتف (يمكن التخزين عامر) — حاول تمسح مشاريع قدام",6000);
    return false}
  renderProjects();return true;
}
/* v0.1.24: ملي كتبدل/تخلق مشروع، الفيديو ديال المشروع القديم كيتفصل من المعاينة
   (قبل كان كيبقى فيديو المشروع A خدام في المشروع B ومدتو كتكتب في مقاطع B)،
   وتاريخ التراجع ديال المشروع القديم كيتصفى باش «تراجع» ما يرجعش للمشروع الآخر */
function detachStalePreview(){
  const v=$("preview");try{v.pause()}catch(e){}
  try{stopTimelineAudio()}catch(e){}
  if(mainVideoURL&&mainVideoURL.startsWith("blob:")){try{URL.revokeObjectURL(mainVideoURL)}catch(e){}}
  mainVideoFile=null;mainVideoInfo=null;mainVideoOrig=null;mainVideoURL=null;window.__rfpMainVideo=null;
  engineReset();enginePath=null;engineInfo=null;
  try{v.removeAttribute("src");v.load()}catch(e){}
  previewGen++;previewReady=false;previewRetry=0;previewAttemptList=[];previewAttemptIdx=0;previewClipIdx=0;
  const poster=$("previewPoster");if(poster){poster.style.display="none";poster.removeAttribute("src");poster.style.transform="";poster.style.opacity=""}
  v.style.opacity="";v.style.transform="";v.muted=false;v.playbackRate=1;
  try{if(typeof kfLiveAnims!=="undefined"){kfLiveAnims.forEach(a=>a.cancel());kfLiveAnims=[];kfLiveEl=null}}catch(e){}
  $("previewStatus").textContent="اضغط 📁 ملفات لتحت واختار «فيديو من هاتفي» وغادي يبان هنا.";
  undoStack=[];redoStack=[];lastSnapshot=null;
}
function renderProjects(){
  $("projects").innerHTML=projects.length?projects.map((p,i)=>{
    const meta=[ctById(p.contentType||'news').name,p.mode,p.date].filter(Boolean).map(esc).join(" · ");
    return '<div class="item"><div class="grow"><b>'+esc(p.name)+'</b><div class="small">'+meta+'</div></div><button class="btn" data-open="'+i+'">افتح</button><button class="btn" data-del-proj="'+i+'" title="حذف المشروع" aria-label="حذف المشروع">🗑️</button></div>';
  }).join(""):'<p>ما عندك حتى مشروع بعد. اضغط «＋ مشروع جديد».</p>';
  document.querySelectorAll("[data-open]").forEach(b=>b.onclick=()=>{const p=projects[+b.dataset.open];if(!p)return;
    if(current&&current.id!==p.id)detachStalePreview();
    current=p;saveProjects();loadTimeline();go("editor");updateHistoryButtons();lastSnapshot=snapshotProject();
    toast("تفتح مشروع: "+current.name)});
  document.querySelectorAll("[data-del-proj]").forEach(b=>b.onclick=()=>{
    const i=+b.dataset.delProj,p=projects[i];if(!p)return;
    if(projects.length<=1)return toast("ما تقدرش تمسح آخر مشروع — اصنع واحد جديد أولاً");
    const wasCur=current&&current.id===p.id;
    projects.splice(i,1);
    if(wasCur){detachStalePreview();current=projects[0];loadTimeline()}
    store.set("projects",projects);store.set("current",current);
    renderProjects();toast("تمسح المشروع 🗑️");
  });
  $("reminders").innerHTML=reminders.length?reminders.map((r,i)=>'<div class="item"><div class="grow"><b>'+esc(r)+'</b></div><button class="btn" data-rem="'+i+'">اصنع على منوالو</button></div>').join(""):'<p>حفظ أي فكرة عجباتك بـ＋ وغادي تلقاها هنا.</p>';
  document.querySelectorAll("[data-rem]").forEach(b=>b.onclick=()=>startWizard("trend",reminders[+b.dataset.rem]));
}
let wizMode="text";
function startWizard(mode,idea){wizMode=mode;$("wizard").style.display="block";$("wizSteps").style.display="block";
  if(idea)$("projScript").value="فكرة على منوال: "+idea+"\n";go("home");$("projName").focus()}
$("newProjectBtn").onclick=()=>{$("wizard").style.display="block"};
document.querySelectorAll("[data-mode]").forEach(t=>t.onclick=()=>startWizard(t.dataset.mode));
$("createProjBtn").onclick=()=>{
  const name=$("projName").value.trim()||"مشروع بلا اسم";
  detachStalePreview(); /* v0.1.24: مشروع جديد كيبدا بلا فيديو وتاريخ المشروع القديم */
  current={id:"p"+Date.now(),name,mode:wizMode,contentType,script:$("projScript").value,date:new Date().toLocaleDateString("ar-MA"),
    tracks:defaultTracks($("projScript").value)};
  projects.unshift(current);saveProjects();loadTimeline();go("editor");updateHistoryButtons();toast("تصاوب المشروع ✅");
};

/* اقتراحات + رائجة + قوالب */
const ideas=["خبر اليوم في 30 ثانية بالدارجة","قبل / بعد: ثمن البوطة","سؤال الشارع: شحال كتخلص في الشهر؟","3 أخطاء كيديروها الناس في الوراق","حكاية قصيرة من السوق"];
$("dailyIdea").innerHTML='<div class="item"><div class="grow"><b>'+esc(ideas[new Date().getDate()%ideas.length])+'</b><div class="small">اقتراح اليوم على حساب محتواك</div></div><button class="btn sky" id="ideaBtn">اصنعو</button></div>';
$("ideaBtn").onclick=()=>startWizard("ai",ideas[new Date().getDate()%ideas.length]);
const trends=["ريلز الأرقام المنفجرة 19,4 مليار","شخصية كتكركب وتتكلم","قبل وبعد في ثانيتين","سؤال واحد وجواب سريع"];
$("trends").innerHTML=trends.map((t,i)=>'<div class="item"><div class="grow"><b>'+esc(t)+'</b></div><button class="btn" data-trend="'+i+'">اصنع على منوالو</button><button class="btn" data-save="'+i+'">＋</button></div>').join("");
document.querySelectorAll("[data-trend]").forEach(b=>b.onclick=()=>startWizard("trend",trends[+b.dataset.trend]));
document.querySelectorAll("[data-save]").forEach(b=>b.onclick=()=>{reminders.unshift(trends[+b.dataset.save]);store.set("reminders",reminders);renderProjects();toast("تحفظات في ذكرني 🔖")});
renderContentTypes();

/* الخط الزمني متعدد المسارات */
