/* ============================ PROFILE, ONBOARDING & PLAN GENERATION (v3 stage 5) ============================
   The user's original coaching prompt, as a 6-step conversation the app runs itself:
   you · goal · training · where you train (structured equipment) · food · lifestyle.
   Answers → kv `profile` (synced) + EQUIP + deterministic nutrition targets (Mifflin-St Jeor)
   → the coach generates a structured plan through ONE forced tool call (create_plan) which
   the app VALIDATES against the exercise catalog + equipment before showing a preview the
   user accepts. Offline / no coach: the deterministic targets + the default plan still work. */
let PROFILE=null;   // kv.profile.v
let OB={step:0,data:{},editing:false,gen:null};
const OB_STEPS=[['you','About you'],['goal','Your goal'],['training','Training now'],['background','Your training so far'],['gym','Where you train'],['food','Food'],['lifestyle','Lifestyle'],['health','Health check']];
const OB_SINCE=[['<1m','Under 1 month'],['1-3m','1 to 3 months'],['3-12m','3 to 12 months'],['1-3y','1 to 3 years'],['3y+','3+ years']];
const obExp=t=>{t.experience=t.lifting==='never'||t.years==='<0.5'?'beginner':t.years==='0.5-2'?'intermediate':'advanced';}; // the coach's level follows the answers
const OB_YEARS=[['<0.5','Under 6 months'],['0.5-2','6 to 24 months'],['2-5','2 to 5 years'],['5+','5+ years']],OB_PAIN=[['shoulder','Shoulder'],['back','Low back'],['knee','Knee'],['hip','Hip'],['elbow','Elbow or wrist'],['other','Other']];
const OB_HEALTH=[['cond','Has a doctor said you have a heart condition, high blood pressure, diabetes or kidney disease?'],['symptoms','In the last 12 months, any chest pain, fainting or dizziness, or unexplained breathlessness?'],['limit','Are you pregnant, recently gave birth, had recent surgery, or been told by a doctor to limit exercise?']];
const healthFlag=h=>!!h&&OB_HEALTH.some(([k])=>h[k]==='yes'); // any yes: see a doctor before hard training
const healthDue=p=>!!p&&(!p.health||!p.health.at||Date.now()-p.health.at>365*864e5); // asked once a year
const GEAR_OPTIONS=['squat rack','adjustable bench','flat bench','pull-up bar','dip station','high-to-low pulley','low pulley','skipping rope','plyo box','rings','TRX','EZ bar','trap bar','landmine','ab wheel','med ball','rower','bike','treadmill'];
const BAND_OPTIONS=['thin','light','medium','medium-large','large','heavy'];

async function loadProfile(){PROFILE=(await idbGet('kv','profile'))?.v||null;}
async function saveProfile(p){PROFILE=p;await idbPut('kv',{k:'profile',v:p});}
function needsOnboarding(hasData){return !PROFILE&&!hasData;}

/* ---------- deterministic nutrition (mirrors the original plan's method) ---------- */
function nutritionTargets(p){
  const w=+p.weightKg||80,h=+p.heightCm||175,a=+p.age||40,male=(p.sex||'male')!=='female';
  const bmr=Math.round(10*w+6.25*h-5*a+(male?5:-161));
  const act={low:1.3,moderate:1.45,active:1.6,very:1.75}[p.lifestyle?.activity||'moderate']||1.45;
  const tdee=Math.round(bmr*act);
  const goal=p.goal?.type||'recomp';
  let delta={fatloss:-500,recomp:-300,health:0,strength:0,muscle:+200}[goal]??-300;
  if(healthFlag(p.health)&&!p.health.cleared)delta=Math.max(0,delta); // see a doctor first: no deficit until cleared
  const kcal=Math.max(1400,Math.ceil(bmr/10)*10,Math.round((tdee+delta)/10)*10); // never below the resting burn
  const protein=Math.round(Math.min(2.4,2.2)*w);
  const fat=Math.round(Math.max(0.7,0.9)*w);
  const carbs=Math.max(80,Math.round((kcal-protein*4-fat*9)/4));
  const kcalTrain=(goal==='recomp'||goal==='fatloss')&&delta<0?kcal+150:null;
  let goalWeight=p.goal?.goalWeight?+p.goal.goalWeight:null;
  if(!goalWeight&&p.bodyFat&&p.goal?.goalBodyFat){const lean=w*(1-p.bodyFat/100);goalWeight=Math.round(lean/(1-p.goal.goalBodyFat/100)*2)/2;}
  return{bmr,tdee,kcal,protein,carbs,fat,kcalTrain,goalWeight};
}
function profileSummary(p){ // compact text the coach reads instead of the owner's baseline plan
  if(!p)return '';
  const t=nutritionTargets(p);
  return `PROFILE: ${p.age}y ${p.sex}, ${p.heightCm} cm, ${p.weightKg} kg${p.bodyFat?`, ~${p.bodyFat}% body fat`:''}. Goal: ${p.goal?.type||'recomp'}${p.goal?.target?` — ${p.goal.target}`:''}${p.goal?.goalWeight?` (goal weight ${p.goal.goalWeight} kg)`:''}${p.goal?.timeframe?`, timeframe ${p.goal.timeframe}`:''}. Injuries/limits: ${p.injuries||'none'}.
TRAINING: ${p.training?.daysPerWeek||3} days/week (${(p.training?.days||[]).join('/')||'flexible'}), ~${p.training?.sessionMin||60} min, experience ${p.training?.experience||'intermediate'}. Currently: ${p.training?.current||'—'}. Gym: ${p.gymType||'home'}.
FOOD: protein preference ${p.diet?.protein||'meat'}; restrictions ${p.diet?.restrictions||'none'}; dislikes ${p.diet?.dislikes||'none'}; rules ${p.diet?.rules||'none'}; cooking ${p.diet?.cooking||'—'}; budget ${p.diet?.budget||'—'}.
LIFESTYLE: sleep ${p.lifestyle?.sleep||'?'} h, activity ${p.lifestyle?.activity||'moderate'}, alcohol ${p.lifestyle?.alcohol||'?'}, stress ${p.lifestyle?.stress||'?'}.
BACKGROUND: ${obBackground(p.training)}.
HEALTH CHECK: ${obHealthText(p.health)}.
NUMBERS: BMR ${t.bmr} kcal, TDEE ~${t.tdee} kcal, target ${t.kcal} kcal (P ${t.protein} g · C ${t.carbs} g · F ${t.fat} g${t.kcalTrain?`, training days ${t.kcalTrain}`:''}). Weekly review day: ${p.reviewDay||'Sun'}.`;
}

function obBackground(t){t=t||{};const yrs=(OB_YEARS.find(y=>y[0]===t.years)||[])[1];
  if(!t.lifting)return `self-rated ${t.experience||'intermediate'}`;
  return t.lifting==='never'?'never lifted weights regularly (untrained)':t.lifting==='past'?`lifted before (${yrs||'?'} consistently), stopped ${((OB_SINCE.find(x=>x[0]===t.since)||[])[1]||'?').toLowerCase()} ago (returning lifter)`
    :`lifts now, ${yrs||'?'} of consistent lifting${t.best?`; recent best set: ${t.best}`:''}`;}
function obHealthText(h){if(!h||!h.at)return 'not answered yet';const yn=k=>h[k]==='yes'?'YES':'no';
  return `answered ${dstr(new Date(h.at))}: heart/blood pressure/diabetes/kidney ${yn('cond')}; chest pain, fainting or breathlessness in the last 12 months ${yn('symptoms')}; pregnant, postpartum, recent surgery or told to limit exercise ${yn('limit')}; pain made worse by activity: ${(h.pain||[]).join(', ')||'none'}${healthFlag(h)?(h.cleared?'; says a doctor has cleared them':'; NOT cleared by a doctor yet: keep training light to moderate and no calorie deficit until they say they are'):''}`;}
/* ---------- onboarding UI ---------- */
/* fresh=true → brand-new person: the kit step starts EMPTY (the seeded default gym is the owner's, not theirs).
   Otherwise (owner setting up a profile later, or editing) the existing gym is kept. */
function startOnboarding(editing,fresh){
  OB={step:0,editing:!!editing,gen:null,data:editing&&PROFILE?JSON.parse(JSON.stringify(PROFILE)):{goal:{type:'recomp'},training:{daysPerWeek:3,days:['Mon','Wed','Fri'],sessionMin:60},gymType:'home',diet:{protein:'meat'},lifestyle:{activity:'moderate'},reviewDay:'Sun',equip:null}};
  OB.fresh=!!fresh&&!editing;obDefaults(OB.data);
  if(!OB.data.equip)OB.data.equip=fresh?{bars:[],barKg:0,plates:[],dumbbells:[],kettlebells:[],bands:[],gear:[]}:JSON.parse(JSON.stringify(EQUIP));
  go('onboard');
}
function obDefaults(d){ // what the screens show as picked is what gets saved
  d.goal=d.goal||{};d.goal.type=d.goal.type||'recomp';
  const t=d.training=d.training||{};t.daysPerWeek=t.daysPerWeek||3;t.sessionMin=t.sessionMin||60;t.experience=t.experience||'intermediate';if(!t.days||!t.days.length)t.days=OB_DAYS[t.daysPerWeek]||['Mon','Wed','Fri'];
  d.gymType=d.gymType||'home';
  const f=d.diet=d.diet||{};f.protein=f.protein||'mixed';f.cooking=f.cooking||'some';f.budget=f.budget||'normal';
  const l=d.lifestyle=d.lifestyle||{};l.activity=l.activity||'moderate';l.sleep=l.sleep||'7';l.alcohol=l.alcohol||'occasional';l.stress=l.stress||'normal';
  d.reviewDay=d.reviewDay||'Sun';
  const h=d.health=d.health||{};h.pain=h.pain||[];
}
function renderOnboard(){
  /* Rebuilt 2026-12-01 from the approved design: six short steps, big buttons in plain words,
     one "Next" button, the bottom menu hidden. Answers keep the profile's existing fields. */
  document.body.classList.add('ob-mode');
  const d=OB.data,i=OB.step,[key]=OB_STEPS[i]||['done'];
  if(!d.equip)d.equip=JSON.parse(JSON.stringify(EQUIP)); // the kit was moved into EQUIP when the profile was saved: show (and edit) that
  const v=x=>x==null?'':esc(String(x));
  const TICK='<svg class="ic-s" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
  const opt=(name,val,label,sub,on)=>`<button type="button" class="obopt" data-obchip="${name}" data-val="${esc(String(val))}" aria-pressed="${!!on}"><span class="obopt-t"><span class="obopt-l">${label}</span>${sub?`<span class="obopt-s">${sub}</span>`:''}</span>${on?TICK:''}</button>`;
  const seg=(name,opts,isOn,cls)=>`<div class="obseg ${cls||''}">${opts.map(([val,label])=>`<button type="button" data-obchip="${name}" data-val="${esc(String(val))}" aria-pressed="${!!isOn(val)}">${isOn(val)&&cls&&cls.includes('ticks')?TICK:''}${label}</button>`).join('')}</div>`;
  const group=(legend,inner,hide)=>`<fieldset class="obgrp"><legend${hide?' class="sr-only"':''}>${legend}</legend>${inner}</fieldset>`;
  const big=(id,label,val,unit,ph,mode)=>`<label class="obbig" for="${id}">${label}<span class="sh-amt"><input id="${id}" type="number" inputmode="${mode||'decimal'}" value="${v(val)}"${ph?` placeholder="${ph}"`:''}>${unit?`<span class="sh-unit">${unit}</span>`:''}</span></label>`;
  const text=(id,label,val,ph,area)=>`<label class="sh-fl" for="${id}">${label}${area?`<textarea id="${id}" rows="2"${ph?` placeholder="${ph}"`:''}>${v(val)}</textarea>`:`<input id="${id}" autocomplete="off" value="${v(val)}"${ph?` placeholder="${ph}"`:''}>`}</label>`;
  const more=(title,sub,inner)=>`<details class="sh-more obmore"${OB.moreOpen?' open':''}><summary><span><span class="sh-mt">${title}</span><span class="sh-sub">${sub}</span></span><svg class="ic-s" aria-hidden="true"><use href="#i-next"/></svg></summary>${inner}</details>`;
  let title='',lead='',body='';
  if(key==='you'){title='About you';lead='Your daily calories and protein are worked out from these. Only you and your coach see them. We picked common answers on the next steps: change any that don\u2019t fit.';
    body=group('I am a',seg('sex',[['male','Man'],['female','Woman']],x=>d.sex===x,'two centred'))
      +`<div class="obgrid">${big('ob_age','Age',d.age,'years','','numeric')}${big('ob_h','Height',d.heightCm,'cm')}${big('ob_w','Weight',d.weightKg,'kg')}${big('ob_bf','Body fat (optional)',d.bodyFat,'%','Skip')}</div>`
      +`<p class="ob-err hidden" id="obErr" role="alert"></p>`
      +text('ob_inj','Any injuries the coach should work around?',d.injuries,'e.g. left knee, no deep lunges');}
  else if(key==='goal'){title='What do you want most?';const g=d.goal?.type||'recomp';
    body=group('Main goal',[['fatloss','Lose fat','Eat a little less, keep training'],['recomp','Lose fat and keep muscle','Slowly leaner while getting stronger'],['muscle','Build muscle','Eat a little more, train for size'],['strength','Get stronger','Lift heavier, weight stays about the same'],['health','Feel fitter and healthier','Move well, sleep and eat better']].map(([k,l,s])=>opt('goalType',k,l,s,g===k)).join(''),true)
      +`<label class="sh-fl" for="ob_gw">Goal weight, if you have one<span class="sh-amt small"><input id="ob_gw" type="number" inputmode="decimal" step="0.5" value="${v(d.goal?.goalWeight)}"><span class="sh-unit">kg</span></span></label>`;}
  else if(key==='training'){title='How do you like to train?';const t=d.training||{};const sm=+t.sessionMin||60;
    body=group('Workouts a week',seg('daysPerWeek',[2,3,4,5,6].map(n=>[n,n]),x=>(+t.daysPerWeek||3)===x,'five nums'))
      +group('Time for each workout',seg('sessionMin',[[30,'30 min'],[45,'45 min'],[60,'1 hour'],[90,'Longer']],x=>x===90?sm>60:sm===x,'four'))
      +more('More about your training','What you do now',text('ob_cur','What training you do now',t.current,'e.g. skipping, kettlebell swings, squats',true));}
  else if(key==='background'){title='Your training so far';const t=d.training||{},lf=t.lifting;
    body=group('Do you lift weights regularly? (twice a week or more, for 3+ months)',[['never','Never have'],['past','I did, but stopped'],['now','Yes, I do now']].map(([k,l])=>opt('lifting',k,l,'',lf===k)).join(''))
      +(lf==='past'?group('How long since you last trained regularly?',seg('since',OB_SINCE,x=>t.since===x,'two'))
        +group('Before you stopped, how long had you lifted?',seg('years',OB_YEARS,x=>t.years===x,'two'))+`<p class="scr-note">Strength comes back quickly. The coach starts you a little lighter and builds up over a few weeks, because joints and tendons take longer than muscles.</p>`
      :lf==='now'?group('In total, how long have you lifted consistently?',seg('years',OB_YEARS,x=>t.years===x,'two'))+text('ob_best','Optional: a recent best set, so your first weights fit you',t.best,'e.g. Squat 100 kg × 5'):'')+`<p class="ob-err hidden" id="obErr" role="alert"></p>`;}
  else if(key==='health'){title='A quick health check';lead='Four questions, so the coach keeps its advice safe for you. Asked again once a year.';const h=d.health||{};
    body=OB_HEALTH.map(([k,q])=>group(q,seg('h_'+k,[['no','No'],['yes','Yes']],x=>h[k]===x,'two'))).join('')
      +group('Any pain or injury that activity makes worse? Tick all that apply',seg('pain',[['none','None'],...OB_PAIN],x=>x==='none'?!(h.pain||[]).length:(h.pain||[]).includes(x),'two ticks'))+`<p class="ob-err hidden" id="obErr" role="alert"></p>`;}
  else if(key==='gym'){title='Where do you train?';const gt=d.gymType||'home';
    body=group('Where you train',seg('gymType',[['home','At home'],['commercial','At a gym'],['both','Both']],x=>gt===x,'three big'),true)
      +(gt==='commercial'?`<p class="ob-lead">A gym has everything, so the coach can use any exercise. If you also train at home, choose Both.</p>`
      :group(`What do you have${gt==='both'?' at home':''}? Tick all that apply`,`<div class="obseg two ticks">${OB_KIT.map(([k,l])=>{const on=kitOn(d.equip,k);return `<button type="button" data-obkit="${k}" aria-pressed="${on}">${on?TICK:''}${l}</button>`;}).join('')}</div>`)
        +`<p class="scr-note">We assume a typical set of weights for what you tick. My gym will ask you to check them. The coach only picks exercises you can do with what you have.</p>`);}
  else if(key==='food'){title='How do you eat?';const df=d.diet||{};const pr=df.protein==='meat'?'mixed':(df.protein||'mixed');
    body=group('I eat',seg('protein',[['mixed','Everything'],['fish','Fish, no meat'],['vegetarian','Vegetarian'],['vegan','Vegan']],x=>pr===x,'two ticks'))
      +text('ob_dis','Anything you don\u2019t eat or can\u2019t have? Include allergies',[df.dislikes,df.restrictions].filter(Boolean).join(', '),'e.g. mushrooms, lactose, halal only')
      +group('Cooking',seg('cooking',[['minimal','Keep it quick'],['some','Some cooking'],['love it','I love cooking']],x=>(df.cooking||'some')===x,'three'))
      +more('More about food','Budget, where you shop, your own rules',
        group('Budget',seg('budget',[['tight','Tight'],['normal','Normal'],['flexible','Flexible']],x=>(df.budget||'normal')===x,'three'))
        +text('ob_shops','Where you shop',df.shops,'e.g. Woolworths, Checkers')
        +text('ob_rules','Your own rules',df.rules,'e.g. no eating after 20:00'));}
  else if(key==='lifestyle'){title='What is a normal day like?';const l=d.lifestyle||{};
    const sl={'<6':'<6','6':'6','7':'7','8':'8','9+':'8'}[l.sleep||'7']||'7';
    body=group('Outside of training, I am',[['low','Mostly sitting','Desk job, drive most places'],['moderate','On my feet some of the day','Walks, errands, some standing'],['active','Active most of the day','On my feet at work, lots of walking'],['very','Very active','Physical job or sport most days']].map(([k,lb,s])=>opt('activity',k,lb,s,(l.activity||'moderate')===k)).join(''))
      +group('Sleep, most nights',seg('sleep',[['<6','Under 6 h'],['6','6 to 7 h'],['7','7 to 8 h'],['8','Over 8 h']],x=>sl===x,'four'))
      +more('More for the coach','Alcohol, stress, anything else',
        group('Alcohol',seg('alcohol',[['none','None'],['occasional','Now and then'],['weekly','Weekly'],['most days','Most days']],x=>(l.alcohol||'occasional')===x,'four'))
        +group('Stress',seg('stress',[['low','Low'],['normal','Normal'],['high','High']],x=>(l.stress||'normal')===x,'three'))
        +text('ob_target','Your goal in your own words',d.goal?.target,'e.g. 15% body fat and a double-bodyweight squat')
        +text('ob_notes','Anything else the coach should know?',d.notes,'',true));}
  const n=OB_STEPS.length,last=i===n-1;
  $('#obBody').innerHTML=`<div class="obtop">${i>0?`<button type="button" class="iconbtn" data-obprev aria-label="Back"><svg class="ic-s" aria-hidden="true"><use href="#i-back"/></svg></button>`:''}<span class="obstep">Step ${i+1} of ${n}${OB.editing?' · editing your profile':''}</span><button type="button" class="linkbtn" data-obcancel>${OB.editing?'Cancel':'Do this later'}</button></div>
    <div class="obbar" role="progressbar" aria-label="Setup progress" aria-valuemin="1" aria-valuemax="${n}" aria-valuenow="${i+1}">${OB_STEPS.map((s,ix)=>`<i class="${ix<=i?'on':''}"></i>`).join('')}</div>
    <h1 class="scr-title obtitle" tabindex="-1">${title}</h1>${lead?`<p class="ob-lead">${lead}</p>`:''}
    <div class="obform">${body}</div>
    <div class="obgo"><button type="button" class="btn" data-obnext>${last?(OB.editing?'Save profile':'See my targets'):'Next'}</button></div>`;
  OB.moreOpen=false;
  $('#obBody .obform').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT'){e.preventDefault();obNext();}});
  const det=$('#obBody .obmore');if(det)det.addEventListener('toggle',()=>{OB.moreOpen=det.open;});
}
/* equipment you tick in setup: the real weights are added later in My gym (marked `unsized` until then) */
const OB_KIT=[['dumbbells','Dumbbells'],['kettlebells','Kettlebells'],['barbell','Barbell and plates'],['bench','Bench'],['rack','Squat rack'],['pullup','Pull-up bar'],['bands','Resistance bands'],['rope','Skipping rope']];
const OB_GEAR={bench:['adjustable bench',/bench/i],rack:['squat rack',/rack/i],pullup:['pull-up bar',/pull.?up/i],rope:['skipping rope',/rope|skip/i]};
function kitOn(e,k){e=e||{};if(OB_GEAR[k])return (e.gear||[]).some(g=>OB_GEAR[k][1].test(g));
  return k==='barbell'?(e.bars||[]).some(b=>!/ez|trap|hex/i.test(b.name||'')):(e[k]||[]).length>0;}
function obKit(k){
  obCollect();OB.kitPrev=OB.kitPrev||{};const e=OB.data.equip=OB.data.equip||{};const on=kitOn(e,k);e.unsized=e.unsized||[];
  if(OB_GEAR[k]){const[name,re]=OB_GEAR[k];e.gear=on?(e.gear||[]).filter(g=>!re.test(g)):[...(e.gear||[]),name];}
  else if(k==='barbell'){const other=(e.bars||[]).filter(b=>/ez|trap|hex/i.test(b.name||''));
    if(on){OB.kitPrev.barbell={bars:(e.bars||[]).filter(b=>!other.includes(b)),barKg:e.barKg,plates:e.plates};e.bars=other;e.barKg=other.length?Math.max(...other.map(b=>b.kg)):0;e.plates=other.length?e.plates:[];}
    else if(OB.kitPrev.barbell){const p=OB.kitPrev.barbell;e.bars=[...p.bars,...other];e.barKg=p.barKg;e.plates=p.plates;}
    else{e.bars=[{name:'Barbell',kg:20},...other];e.barKg=20;e.plates=(e.plates||[]).length?e.plates:[{kg:5,n:4},{kg:10,n:4},{kg:20,n:2}];e.unsized.push('barbell');}}
  else{if(on){OB.kitPrev[k]=e[k];e[k]=[];}else if(OB.kitPrev[k]&&OB.kitPrev[k].length)e[k]=OB.kitPrev[k];else{e[k]={dumbbells:[5,10,15,20],kettlebells:[12,16,24],bands:['light','medium','heavy']}[k];e.unsized.push(k);}}
  if(on)e.unsized=e.unsized.filter(x=>x!==k);
  OB.moreOpen=false;renderOnboard();
  const b=$(`#obBody [data-obkit="${k}"]`);if(b)b.focus({preventScroll:true}); // keyboard focus stays on the tick
}
function obCollect(){
  const d=OB.data,g=id=>{const el=$('#'+id);return el?el.value.trim():undefined;};
  const key=OB_STEPS[OB.step][0];
  if(key==='you'){d.age=+g('ob_age')||undefined;d.heightCm=+g('ob_h')||undefined;d.weightKg=+g('ob_w')||undefined;d.bodyFat=+g('ob_bf')||undefined;d.injuries=g('ob_inj');}
  if(key==='goal'){d.goal=d.goal||{};const gw=+g('ob_gw')||undefined;if(gw!==d.goal.goalWeight)delete d.goal.goalBodyFat;d.goal.goalWeight=gw;} // you changed the goal weight: an old body-fat goal (no longer shown) must not bring a different one back
  if(key==='food'){d.diet=d.diet||{};const dis=g('ob_dis');if(dis!==undefined){d.diet.dislikes=dis;d.diet.restrictions='';}d.diet.rules=g('ob_rules');d.diet.shops=g('ob_shops');}
  if(key==='training'){d.training=d.training||{};d.training.current=g('ob_cur');}
  if(key==='background'&&g('ob_best')!==undefined)d.training.best=g('ob_best');
  if(key==='lifestyle'){d.goal=d.goal||{};d.goal.target=g('ob_target');d.notes=g('ob_notes');}
}
const OB_DAYS={2:['Mon','Thu'],3:['Mon','Wed','Fri'],4:['Mon','Tue','Thu','Fri'],5:['Mon','Tue','Wed','Fri','Sat'],6:['Mon','Tue','Wed','Thu','Fri','Sat']};
function obChip(name,val){
  const d=OB.data;
  const det=$('#obBody .obmore');OB.moreOpen=!!(det&&det.open);
  const single={sex:v=>d.sex=v,goalType:v=>(d.goal=d.goal||{}).type=v,daysPerWeek:v=>{const t=d.training=d.training||{};t.daysPerWeek=+v;t.days=OB_DAYS[+v]||t.days;},sessionMin:v=>(d.training=d.training||{}).sessionMin=+v,gymType:v=>d.gymType=v,protein:v=>(d.diet=d.diet||{}).protein=v,cooking:v=>(d.diet=d.diet||{}).cooking=v,budget:v=>(d.diet=d.diet||{}).budget=v,sleep:v=>(d.lifestyle=d.lifestyle||{}).sleep=v,activity:v=>(d.lifestyle=d.lifestyle||{}).activity=v,alcohol:v=>(d.lifestyle=d.lifestyle||{}).alcohol=v,stress:v=>(d.lifestyle=d.lifestyle||{}).stress=v,lifting:v=>{d.training.lifting=v;obExp(d.training);},years:v=>{d.training.years=v;obExp(d.training);},since:v=>d.training.since=v,
    pain:v=>{const h=d.health;h.pain=v==='none'?[]:h.pain.includes(v)?h.pain.filter(x=>x!==v):[...h.pain,v];}};
  for(const[k]of OB_HEALTH)single['h_'+k]=v=>{d.health[k]=v;};
  obCollect();
  if(single[name])single[name](val);
  const keep=document.activeElement&&document.activeElement.dataset?{n:document.activeElement.dataset.obchip,v:document.activeElement.dataset.val}:null;
  renderOnboard();
  if(keep&&keep.n){const b=$(`#obBody [data-obchip="${keep.n}"][data-val="${CSS.escape(keep.v)}"]`);if(b)b.focus({preventScroll:true});} // keyboard focus stays on the answer you picked
}
async function obNext(){
  obCollect();
  const d=OB.data,key=OB_STEPS[OB.step][0];
  if(key==='you'){ // 10. needed, and in a sensible range (cm not m, kg not lb), said next to the field
    const bad=!d.sex?['sex','Choose Man or Woman: the calorie formula differs']:!d.age||d.age<13||d.age>100?['ob_age','Enter your age in years (13 to 100)']:!d.heightCm||d.heightCm<120||d.heightCm>230?['ob_h','Enter your height in centimetres, e.g. 172']:!d.weightKg||d.weightKg<30||d.weightKg>300?['ob_w','Enter your weight in kilograms, e.g. 83']:null;
    if(bad){const m=$('#obErr');if(m){m.textContent=bad[1];m.classList.remove('hidden');}
      if(bad[0]==='sex'){const b=$('#obBody [data-obchip="sex"]');if(b)b.focus();}else{const f=$('#'+bad[0]);if(f){f.setAttribute('aria-invalid','true');f.setAttribute('aria-describedby','obErr');f.focus();}}return;}}
  if(key==='background'){const t=d.training,miss=!t.lifting?['lifting','Choose one of the three answers']:t.lifting!=='never'&&!t.years?['years','Choose how long you have lifted']:t.lifting==='past'&&!t.since?['since','Choose how long ago you stopped']:null;
    if(miss){const m=$('#obErr');if(m){m.textContent=miss[1];m.classList.remove('hidden');}const b=$(`#obBody [data-obchip="${miss[0]}"]`);if(b)b.focus();return;}}
  if(key==='health'){const h=d.health,miss=OB_HEALTH.find(([k])=>!h[k]);
    if(miss){const m=$('#obErr');if(m){m.textContent='Answer each question with No or Yes';m.classList.remove('hidden');}const b=$(`#obBody [data-obchip="h_${miss[0]}"]`);if(b)b.focus();return;}
    const prev=PROFILE&&PROFILE.health,same=OB.editing&&!OB.healthOnly&&prev&&prev.at&&OB_HEALTH.every(([k])=>prev[k]===h[k]);
    if(!same){h.at=Date.now();h.cleared=false;
    if(healthFlag(h))h.cleared=await uiConfirm('Check with your doctor first. Because of what you answered, get a doctor\u2019s OK before hard training. You can still use everything: until you\u2019re cleared, the coach keeps workouts light to moderate and won\u2019t push a calorie cut. If symptoms happen during exercise, stop and get help.',{ok:'My doctor has cleared me',cancel:'OK, continue',safe:true})===true;}}
  if(OB.step<OB_STEPS.length-1){OB.step++;OB.moreOpen=false;renderOnboard();requestAnimationFrame(()=>{const h=$('#obBody .obtitle');if(h)h.focus({preventScroll:true});});return;}
  await finishOnboarding();
}
async function finishOnboarding(){
  const d=OB.data;if(SET.setupLater&&!OB.editing)d.notesMine=false; // setup put off on this device: someone new, not the person the July notes were written for
  delete SET.setupLater;d.updatedAt=Date.now();if(!d.createdAt)d.createdAt=Date.now();
  // equipment → EQUIP (commercial: everything available)
  const e=d.equip||{};
  const both=d.gymType==='both'||d.gymType==='commercial'; // a gym has everything; "Both" includes a gym
  if(OB.fresh)for(const k of Object.keys(EQUIP))delete EQUIP[k]; // a new person's kit is theirs alone: none of the seeded gym's settings carry over
  Object.assign(EQUIP,{bars:e.bars||EQUIP.bars,barKg:e.barKg??EQUIP.barKg,plates:e.plates||EQUIP.plates,dumbbells:e.dumbbells||EQUIP.dumbbells,kettlebells:e.kettlebells||EQUIP.kettlebells,bands:e.bands||EQUIP.bands,gear:e.gear||EQUIP.gear,unsized:e.unsized||EQUIP.unsized||[],commercial:both});
  if(OB.fresh)EQUIP.plateKg=(EQUIP.plates||[]).reduce((s,p)=>s+p.kg*p.n,0);
  delete d.equip; // lives in EQUIP, not the profile
  await idbPut('kv',{k:'equipment',v:EQUIP});
  // targets (deterministic) → settings; the coach may refine them in the generated plan
  const t=nutritionTargets(d),before=OB.editing&&PROFILE?nutritionTargets(PROFILE):null;
  const moved=!before||['kcal','protein','carbs','fat','kcalTrain','goalWeight'].some(k=>before[k]!==t[k]);
  if(moved){SET.targets={kcal:t.kcal,protein:t.protein,carbs:t.carbs,fat:t.fat,kcalTrain:t.kcalTrain||null};if(t.goalWeight)SET.goalWeight=t.goalWeight;} // editing without changing size, activity or goal keeps targets you or the coach set
  if(!OB.editing||!SET.startWeight)SET.startWeight=d.weightKg;
  if(!SET.reviewDay||d.reviewDay)SET.reviewDay=d.reviewDay||'Sun';
  await saveSettings();
  if(OB.fresh)d.notesMine=false; // the July coaching notes were written for someone else
  await saveProfile(d);
  $('#calTarget').textContent=SET.targets.kcal;
  if(OB.editing){toast('Profile saved');go(OB.from||'coach');
    if(OB.healthOnly&&!healthFlag(d.health))return; // the yearly check: nothing for the coach to review
    if(await confirmAsync('Your profile changed. Ask the coach to check whether your plan should change?'))coachOpenWith('My profile just changed — please review whether my plan or targets should change, and propose updates.');
    return;}
  renderGenerate();
}
function confirmAsync(msg){return uiConfirm(msg,{ok:'Ask the coach',cancel:'Not now'});}

/* ---------- plan generation (one forced tool call, validated) ---------- */
const CREATE_PLAN_TOOL={name:'create_plan',description:'Create the user\'s complete training plan and nutrition targets from their profile. Use ONLY exercise names from the AVAILABLE EXERCISES list.',input_schema:{type:'object',properties:{
  planName:{type:'string'},description:{type:'string',description:'one line'},
  targets:{type:'object',properties:{kcal:{type:'integer'},protein:{type:'integer'},carbs:{type:'integer'},fat:{type:'integer'},kcalTrain:{type:'integer'}},required:['kcal','protein','carbs','fat']},
  goalWeight:{type:'number'},
  schedule:{type:'object',description:'weekday → day key, e.g. {"Mon":"A","Wed":"B","Fri":"C"}',additionalProperties:{type:'string'}},
  days:{type:'array',items:{type:'object',properties:{key:{type:'string',description:'A, B, C…'},title:{type:'string',description:'e.g. "Day A — Lower + Push (Mon)"'},exercises:{type:'array',items:{type:'object',properties:{name:{type:'string'},sets:{type:'integer'},repsMin:{type:'integer'},repsMax:{type:'integer'},amrap:{type:'boolean'},secs:{type:'integer'},rounds:{type:'integer'},items:{type:'array',items:{type:'object',properties:{name:{type:'string'},reps:{type:'integer'},secs:{type:'integer'},perSide:{type:'boolean'}},required:['name']}},perSide:{type:'boolean'},rest:{type:'integer'}},required:['name']}}},required:['key','title','exercises']}},
  rationale:{type:'string',description:'3–6 short sentences the user will read: why this plan, how to progress, what to watch'},
  weeklyFocus:{type:'array',items:{type:'string'},description:'up to 4 one-line habits'}
},required:['planName','targets','schedule','days','rationale']}};
function generateSystem(){
  const avail=Object.values(EXBYID).filter(c=>exAvailable(c)&&c.pattern!=='mobility').map(c=>c.name+(c.unilateral?' (per side)':'')+(c.metric==='time'?' (timed)':''));
  return `You are an evidence-based strength & nutrition coach building a plan inside FitTrack. Produce it with the create_plan tool — nothing else. Rules:
- Use ONLY names from AVAILABLE EXERCISES (they match the user's equipment). If commercial gym, the list is the full catalog.
- Days per week and weekdays exactly as the profile says; session length respected (roughly 5–7 exercises for 60 min).
- Full-body or upper/lower splits for ≤3 days; 4+ days may split further. Compound first, then accessories, a core/conditioning finisher where sensible.
- Structured targets: sets + repsMin/repsMax (strength 4–6, hypertrophy 8–12, accessories 12–15), or sets + secs for intervals, or rounds + items for circuits. Set rest (heavy compounds 150–180 s, presses/rows 90–120 s, isolation 60 s, intervals 20–30 s). Unilateral exercises: perSide true.
- Respect injuries/limitations. Experience sets volume and intensity, never age alone: beginners get full-body work, 1-3 sets, 2-4 reps in reserve and fewer exercises; an advanced lifter of any age gets an advanced plan. From about 40 add a ramp-up set before heavy compounds; no 1RM tests for beginners or 50+; from 55 include some fast-intent power work, from 65 balance work. Only beginners and people returning after a break start at the lower end of volume, and returning lifters build loads back over about 4 weeks.
- Aim for about 10 hard sets per major muscle per week, each muscle trained 2+ times a week; most sets 1-3 reps in reserve, failure optional.
- Nutrition targets: start from the deterministic numbers in the profile (Mifflin-St Jeor) and adjust only with a reason; protein at least 1.6 g/kg, about 2 g/kg or more in a deficit; never calories below the BMR.
- Rationale in plain, direct language addressed to the user; no fluff.
AVAILABLE EXERCISES: ${avail.join('; ')}`;
}
const GOAL_WORDS={fatloss:'lose fat',recomp:'lose fat and keep muscle',muscle:'build muscle',strength:'get stronger',health:'feel fitter and healthier'};
function renderGenerate(){
  document.body.classList.add('ob-mode');
  const t=nutritionTargets(OB.data),d=OB.data,on=coachAvailable(),f=n=>Number(n).toLocaleString('en-ZA').replace(/ /g,',');
  const w=+d.weightKg,gw=t.goalWeight,gt=d.goal?.type||'recomp';
  const rate=gw&&w?(gw<w&&(gt==='fatloss'||gt==='recomp')?(gt==='fatloss'?0.5:0.35):gw>w&&gt==='muscle'?0.25:0):0;
  const weeks=rate?Math.round(Math.abs(w-gw)/rate):0;
  const gwText=gw&&Math.abs(w-gw)<0.5?'You are there already: the aim is to hold it':weeks?`About ${rate} kg a week, so roughly ${weeks} week${weeks===1?'':'s'}`:'The coach will help you get there';
  $('#obBody').innerHTML=`<div class="obtop"><button type="button" class="iconbtn" data-obresback aria-label="Back"><svg class="ic-s" aria-hidden="true"><use href="#i-back"/></svg></button><span class="obstep">All set</span></div>
    <h1 class="scr-title obtitle" tabindex="-1">Your daily targets</h1>
    <p class="ob-lead">Worked out from your size, your day and your goal: ${esc(GOAL_WORDS[d.goal?.type||'recomp']||'')}.</p>
    <div class="obkcal"><b>${f(t.kcal)}</b><span>calories a day${t.kcalTrain?`, ${f(t.kcalTrain)} on days you train`:''}</span></div>
    <div class="obmacros"><div><b>${t.protein} g</b><span>protein</span></div><div><b>${t.carbs} g</b><span>carbs</span></div><div><b>${t.fat} g</b><span>fat</span></div></div>
    ${gw?`<div class="rowlist"><div class="rowitem"><span class="rowmain"><span class="rowt">Goal weight ${gw} kg</span><span class="rows">${gwText}</span></span></div></div>`:''}
    <p class="scr-note">You can change any of this later in Settings. The coach checks how it’s going every week.</p>
    ${on?'':'<div id="obGenOut" aria-live="polite"></div>'}
    <div class="obgo obplan"><h2 class="scr-h">Now, a training plan</h2>
      ${on?`<details class="sh-more"><summary><span><span class="sh-mt">Add a note for the coach</span><span class="sh-sub">Optional, e.g. keep workouts short</span></span><svg class="ic-s" aria-hidden="true"><use href="#i-next"/></svg></summary><label class="sh-fl" for="obNote">Note<input id="obNote" autocomplete="off" placeholder="e.g. keep sessions under 45 min; I love kettlebells"></label></details>
      <button type="button" class="btn" id="obGen">Make my plan with the coach</button><div id="obGenOut" aria-live="polite"></div><button type="button" class="btn-quiet" id="obDefault">Choose a ready-made plan</button><p class="scr-note">Five plans for different kit and time, each fitted to your equipment.</p>`
      :`<button type="button" class="btn" id="obDefault">Choose a ready-made plan</button><p class="scr-note">Five plans for different kit and time, each fitted to your equipment. ${navigator.onLine?'Sign in from the account menu and the coach can make a plan just for you.':'The coach needs an internet connection: ask it later from the Coach screen.'}</p>`}</div>`;
  if(on)$('#obGen').onclick=()=>generatePlan(($('#obNote')||{value:''}).value.trim());
  $('#obDefault').onclick=async()=>{await adoptDefaultPlan();};
  window.scrollTo(0,0);requestAnimationFrame(()=>{const h=$('#obBody .obtitle');if(h)h.focus({preventScroll:true});});
}
async function adoptDefaultPlan(){
  // keep whatever plan is active (fresh devices already have plan-default); make sure it exists
  if(!PLANS.length){await loadProgram();}
  // the starter plan is the owner's barbell plan: swap what this person's kit can't do (sets, reps and rest kept)
  finishToApp('train');readyModal(); // they pick from the ready-made list; nothing is saved until they do (closing it keeps the starter plan as it is)
}
function finishToApp(view){OB.gen=null;document.body.classList.remove('ob-mode');go(view||'coach');renderCoachTab();setTimeout(()=>{if(typeof checkPlanShares!=='function')return;const m=$('#modalRoot .modal');if(!m){checkPlanShares();return;}const od=m.onDismiss;m.onDismiss=()=>{if(od)od();setTimeout(checkPlanShares,300);};},600);} // a shared plan waits until the ready-made list is closed
async function generatePlan(note){
  const out=$('#obGenOut'),token=OB.genToken=uid(),gb=$('#obGen');gb.disabled=true;gb.textContent='Making your plan\u2026';
  out.innerHTML='<p class="scr-note">This takes 20 to 60 seconds. <button type="button" class="linkbtn" id="obGenStop">Stop</button></p>';
  $('#obGenStop').onclick=()=>{OB.genToken=null;OB.genBusy=false;renderGenerate();};const dflt=$('#obDefault');if(dflt)dflt.disabled=true;const bk=$('#obBody [data-obresback]');if(bk)bk.disabled=true;
  OB.genBusy=true;const still=()=>curView==='onboard'&&document.contains(out)&&OB.genToken===token; // the targets screen is still the one showing
  try{
    const prof=profileSummary(PROFILE||OB.data);
    const res=await coachRequest({kind:'onboard',effort:'high',max_tokens:8000,system:[{type:'text',text:generateSystem()}],
      messages:[{role:'user',content:`${prof}\n${note?`EXTRA FROM THE USER: ${note}\n`:''}Create my plan now with create_plan.`}],
      tools:[CREATE_PLAN_TOOL],tool_choice:{type:'tool',name:'create_plan'}});
    const use=(res.content||[]).find(b=>b.type==='tool_use');
    if(!use)throw new Error('The coach did not return a plan — try again.');
    const v=validateGeneratedPlan(use.input);
    OB.gen=v;if(still())renderPlanPreview(v);
  }catch(e){if(still()){const busy=/overload|529|503|rate|429|timeout|fetch|network/i.test(e.message);
      out.innerHTML=`<p class="scr-note err" tabindex="-1">${busy?'The coach is busy right now.':'The coach couldn\u2019t make a plan this time.'} Try again, or choose a ready-made plan and ask the coach later.</p>`;
      for(const s of ['#obGen','#obDefault','#obBody [data-obresback]']){const b=$(s);if(b)b.disabled=false;}gb.textContent='Try again';out.querySelector('p').focus();}}
  finally{if(OB.genToken===token)OB.genBusy=false;}
}
/* Resolve names to the catalog, fix per-side, flag anything the gym can't do. Never trust the model blindly. */
function validateGeneratedPlan(inp){
  const warnings=[];const days={};const order=[];
  for(const d of inp.days||[]){const key=String(d.key||'').trim().toUpperCase()||nextFreeKey(days);order.push(key);
    const ex=(d.exercises||[]).map(x=>{const e=toolExToProgEx(x);const c=exFind(e.name);
      if(!c)warnings.push(`${e.name} isn\u2019t in the exercise list, so it\u2019s kept as your own exercise`);
      else if(!exAvailable(c))warnings.push(`${c.name} needs ${exMissing(c).join(', ')}, which you didn\u2019t tick. Swap it later in the plan if you don\u2019t have it`);
      return e;});
    days[key]={title:d.title||`Day ${key}`,ex};}
  const schedule={};for(const[wd,k]of Object.entries(inp.schedule||{})){const K=String(k).toUpperCase();if(DAY_ORDER.includes(wd)&&days[K])schedule[wd]=K;}
  if(!Object.keys(schedule).length){const want=(OB.data.training?.days||['Mon','Wed','Fri']);order.forEach((k,i)=>{if(want[i])schedule[want[i]]=k;});}
  const t=inp.targets||{};const base=nutritionTargets(PROFILE||OB.data);
  const targets={kcal:+t.kcal||base.kcal,protein:+t.protein||base.protein,carbs:+t.carbs||base.carbs,fat:+t.fat||base.fat,kcalTrain:t.kcalTrain?+t.kcalTrain:base.kcalTrain||null};
  if(healthFlag(PROFILE&&PROFILE.health)&&!PROFILE.health.cleared&&targets.kcal<base.tdee)warnings.push(`Coach set a calorie cut (${targets.kcal} kcal), but your health check says to see a doctor first: keep about ${base.kcal} until you are cleared`);
  if(Math.abs(targets.kcal-base.kcal)>400)warnings.push(`Coach set ${targets.kcal} kcal vs ${base.kcal} from the formula — check the reasoning`);
  return{name:inp.planName||'My plan',description:inp.description||'',days,schedule,targets,goalWeight:inp.goalWeight?+inp.goalWeight:base.goalWeight,rationale:inp.rationale||'',weeklyFocus:inp.weeklyFocus||[],warnings};
}
function nextFreeKey(days){for(const c of 'ABCDEFGH')if(!days[c])return c;return 'X';}
function renderPlanPreview(v){
  $('#obBody').innerHTML=`<div class="obtop"><button type="button" class="iconbtn" data-obtargets aria-label="Back to your targets"><svg class="ic-s" aria-hidden="true"><use href="#i-back"/></svg></button><span class="obstep">Your plan</span></div>
    <h1 class="scr-title obtitle" tabindex="-1">${esc(v.name)}</h1>${v.description?`<p class="ob-lead">${esc(v.description)}</p>`:''}
    ${v.warnings.length?`<section class="obwarn"><h2 class="scr-h">Worth checking</h2><ul>${v.warnings.map(w=>`<li>${esc(w)}</li>`).join('')}</ul></section>`:''}
    <section><h2 class="scr-h">Why this plan</h2><div class="obwhy">${mdLite(v.rationale)}</div>${v.weeklyFocus.length?`<ul class="obfocus">${v.weeklyFocus.map(f=>`<li>${esc(f)}</li>`).join('')}</ul>`:''}</section>
    <section><h2 class="scr-h">Targets</h2><p class="ob-lead">${v.targets.kcal} kcal · ${v.targets.protein} g protein · ${v.targets.carbs} g carbs · ${v.targets.fat} g fat${v.targets.kcalTrain?` · ${v.targets.kcalTrain} kcal on training days`:''}${v.goalWeight?` · goal ${v.goalWeight} kg`:''}</p></section>
    ${Object.entries(v.days).map(([k,d])=>`<section><h2 class="scr-h">${esc(dayTitle(d.title))}</h2><div class="rowlist">${d.ex.map(e=>`<div class="rowitem"><span class="rowmain"><span class="rowt">${esc(e.name)}</span><span class="rows">${esc(exTargetText(e))} · rest ${restLabel(e.rest)}${e.items?` · ${esc(itemsLabel(e.items))}`:''}</span></span></div>`).join('')}</div></section>`).join('')}
    <div id="obRedoBox" class="hidden"><label class="sh-fl" for="obRedoNote">What should change?<input id="obRedoNote" autocomplete="off" placeholder="e.g. no deadlifts, shorter workouts"></label><button type="button" class="btn-quiet" id="obRedoGo">Make it again</button></div>
    <div class="obgo"><button type="button" class="btn" id="obAccept">Use this plan</button><button type="button" class="btn-quiet" id="obRedo">Change something</button></div>`;
  window.scrollTo(0,0);requestAnimationFrame(()=>{const h=$('#obBody .obtitle');if(h)h.focus({preventScroll:true});});
  $('#obAccept').onclick=()=>acceptGeneratedPlan(v);
  $('#obRedo').onclick=()=>{$('#obRedoBox').classList.toggle('hidden');if(!$('#obRedoBox').classList.contains('hidden'))$('#obRedoNote').focus();};
  $('#obRedoGo').onclick=()=>{const n=$('#obRedoNote').value.trim();renderGenerate();const o=$('#obNote');if(o)o.value=n;generatePlan(n);};
}
async function acceptGeneratedPlan(v){
  const plan={id:'plan-'+uid(),name:v.name,description:v.description,days:v.days,schedule:v.schedule,source:'ai',createdAt:Date.now(),rationale:v.rationale,weeklyFocus:v.weeklyFocus};
  await idbPut('plans',plan);await setActivePlan(plan.id);
  SET.targets={...v.targets};if(v.goalWeight)SET.goalWeight=v.goalWeight;await saveSettings();$('#calTarget').textContent=SET.targets.kcal;
  toast('Plan saved — it’s your active plan');finishToApp();
}
function coachOpenWith(text){go('coach');setTimeout(()=>coachSend(text),50);}
