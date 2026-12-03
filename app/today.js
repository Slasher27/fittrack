/* ============================ HOME (rebuilt 2026-12-03 as a summary, canvas row 13) ============================
   Calories left, four quick buttons, one line each for eating / training / water / weight, this week, the coach.
   No lists: what you ate lives on Food (renderDiary). Home is always today. Only the newest render paints. */
let todaySeq=0,todayOpenNext=null; // todayOpenNext: the meal just logged, opened on Food
const SLOTS=['breakfast','lunch','snack','dinner'];
function dayAdd(ds,n){const d=parseD(ds);d.setDate(d.getDate()+n);return dstr(d);}
async function dayFood(date){ // one day's food against its target: shared by Home, Food and "Build my next meal"
  const entries=(await idbByDate('log',date)).sort((a,b)=>a.ts-b.ts),wos=await idbByDate('workouts',date);
  const tot={kcal:0,protein:0,carbs:0,fat:0};entries.forEach(e=>{for(const k in tot)tot[k]+=+e[k]||0;});
  const setsDone=w=>(w.exercises||[]).reduce((n,e)=>n+(e.sets||[]).filter(s=>s.done||+s.reps||+s.secs).length,0);
  const strength=wos.filter(w=>!isActivity(w)&&setsDone(w)>0),train=strength.length>0; // a training day is a day you trained
  const T={...SET.targets};for(const k of['kcal','protein','carbs','fat'])T[k]=+T[k]||0; // a missing target reads 0, never NaN
  if(train&&SET.targets.kcalTrain)T.kcal=SET.targets.kcalTrain; // optional training-day target (Settings)
  const bySlot={};entries.forEach(e=>{const k=String(e.meal||'').toLowerCase(),g=SLOTS.includes(k)?k:'other';(bySlot[g]=bySlot[g]||[]).push(e);});
  return{entries,tot,T,train,wos,strength,setsDone,bySlot};}
async function planFor(date){ // the meal plan for that weekday, one per slot
  const dayAbbr=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][parseD(date).getDay()],plan={};
  for(const m of planMealsOnce((await idbGetAll('meals')).filter(m=>m.day===dayAbbr)))if(!plan[SLOT_KEY[m.slot]])plan[SLOT_KEY[m.slot]]=m;return plan;}
function nextSlot(bySlot,date){ // the first empty meal from now on (today), else the first empty one
  const empty=SLOTS.filter(k=>!(bySlot[k]||[]).length);if(!empty.length)return null;
  const from=date===todayStr()?SLOTS.indexOf(mealNow()):0;return empty.find(k=>SLOTS.indexOf(k)>=from)||empty[0];}
function slotLate(ns,date){return !!ns&&date===todayStr()&&SLOTS.indexOf(ns)<SLOTS.indexOf(mealNow());} // an earlier meal still empty
const strow=(attrs,lab,t,sub)=>`<button type="button" class="rowitem strow rowtap" ${attrs}><span class="rowmain"><span class="dlab">${lab}</span><span class="rowt">${t}</span>${sub?`<span class="rows">${sub}</span>`:''}</span><span class="chev" aria-hidden="true">›</span></button>`;
async function renderToday(){if(curView==='diary')return renderDiary(); // a change made on Food repaints Food
  const seq=++todaySeq,stale=()=>seq!==todaySeq,day=todayStr();if(curView==='today')curDate=day; // on Home, everything its buttons log goes to today (a repaint from Add food keeps its day)
  $('#todayDate').textContent=parseD(day).toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long'});
  const F=await dayFood(day),{tot,T}=F;
  $('#tgtMode').textContent=(F.train&&SET.targets.kcalTrain)?' (training day)':'';
  const remain=Math.round(T.kcal-tot.kcal),over=remain<0;
  countUp($('#calRemain'),Math.abs(remain));
  $('#calLab').textContent=over?'calories over':'calories left';
  $('#calRemain').classList.toggle('over',over);
  $('#calEaten').textContent=nfmt(tot.kcal);
  {const b=await burntOn(day,F.wos);$('#calBurnt').textContent=rnd(b);$('#burntWrap').classList.toggle('hidden',!b);} // ≈ extra kcal from today's workouts (information only)
  $('#calTarget').textContent=nfmt(T.kcal);
  $('#calBar').style.width=Math.min(100,T.kcal?tot.kcal/T.kcal*100:0)+'%';$('#calBar').classList.toggle('over',over);
  $('#calBarWrap').setAttribute('aria-label',`${rnd(tot.kcal)} of ${T.kcal} calories eaten`);
  for(const[id,val,tg]of[['p',tot.protein,T.protein],['c',tot.carbs,T.carbs],['f',tot.fat,T.fat]]){$('#'+id+'Txt').textContent=rnd(val);$('#'+id+'Tgt').textContent=tg;$('#'+id+'Bar').style.width=Math.min(100,tg?val/tg*100:0)+'%';}
  $('#todaySetup').innerHTML=!PROFILE&&SET.setupLater?`<div class="dtile setuptile"><span class="rowmain"><span class="rowt">Finish setting up</span><span class="rows">About 2 minutes. Until then these are example targets</span></span><button type="button" class="btn-quiet sm" data-obstart>Finish</button></div>`:'';
  // eating: the next meal
  const plan=await planFor(day),ns=nextSlot(F.bySlot,day),logged=SLOTS.filter(k=>(F.bySlot[k]||[]).length).length;
  const eatT=ns?`${slotLate(ns,day)?'Still to log':'Next'} · ${MEAL_LABEL[ns]}${plan[ns]?' · '+esc(plan[ns].name):''}`:'All four meals logged';
  // training: done today, the next workout, or nothing planned
  const nxw=!F.strength.length?nextWorkout(await idbGetAll('workouts')):null;
  const togHtml=await togHome(),togWith=nxw?(await togHeroInfo(PROG.id,nxw.key)).line:'';
  let trT,trS,quickTr;
  if(F.strength.length){const w=F.strength[0],n=F.setsDone(w);trT=`Trained: ${esc(dayTitle(w.title))}`;trS=`${n} set${n===1?'':'s'}${w.mins?` · ${w.mins} min`:''}`;quickTr=`data-openwo="${esc(w.id)}"`;}
  else if(nxw){const d=PROG.days[nxw.key],multi=planDayCount(PROG)>1;trT=esc(multi?dayTitle(d.title):PROG.name);trS=togWith?esc(togWith.charAt(0).toUpperCase()+togWith.slice(1)):`Next in your plan · ${d.ex.length} exercise${d.ex.length===1?'':'s'}`;quickTr=`data-startday="${esc(nxw.key)}"`;}
  else{trT='Nothing planned';trS='Rest, or pick a workout';quickTr='data-nav="train"';}
  const acts=F.wos.filter(isActivity);if(acts.length)trS+=` · ${acts.map(a=>`${esc(a.title)} ${+a.mins||0} min`).join(', ')}`;
  // water and weight
  const waterMl=(await idbByDate('water',day)).reduce((s,w)=>s+w.ml,0),litres=(waterMl/1000).toFixed(2).replace(/\.?0+$/,'')||'0';
  const st=await computeStats(),meas=(await idbByDate('measurements',day))[0],has=meas&&+meas.weight>0,lw=st.lastWeigh;
  const tr7=st.trend!=null?(Math.abs(st.trend)<0.05?'steady this week':`${Math.abs(st.trend).toFixed(1)} kg ${st.trend<0?'down':'up'} a week`):'';
  const wT=lw?`${kgTxt(+lw.weight)} kg${tr7?' · '+tr7:''}`:'Not weighed yet',wS=has?'Weighed in today':lw?`Last weighed ${esc(dateInText(lw.date))}`:'';
  if(stale())return;
  const qa=(attrs,icon,label,cls)=>`<button type="button" class="qa${cls?' '+cls:''}" ${attrs}><svg class="ic-s" aria-hidden="true"><use href="#i-${icon}"/></svg><span>${label}</span></button>`;
  $('#todayQuick').innerHTML=qa('data-addfood','plus','Add food','main')+qa('data-waterquick="250"','drop','+250 ml water')
    +qa(quickTr,'dumbbell',F.strength.length?'Trained<span aria-hidden="true"> ✓</span>':nxw?'Train now':'Train')+qa(`data-weighin${has?`="${esc(meas.id)}"`:''}`,'scale',has?'Change weight':'Weigh in');
  $('#todayRows').innerHTML=strow('data-nav="diary"','Eating',eatT,`${logged} of 4 meals logged`)
    +strow(F.strength.length?quickTr:'data-nav="train"','Training',trT,trS)
    +strow('data-wateradd','Water',`${litres} of ${WATER_TARGET_ML/1000} litres${waterMl>=WATER_TARGET_ML?' · done':''}`,'')
    +strow('data-nav="body"','Weight',wT,wS);
  $('#todayTog').innerHTML=togHtml;
  // this week: three numbers (they open the coach's week)
  const wk=weeklyVolume(await idbGetAll('workouts'),1)[0]||{sessions:0},ppw=plannedPerWeek();
  if(stale())return;
  const wn=(lab,n,unit)=>`<span class="wkn"><span class="dlab">${lab}</span><span class="dtile-n">${n}${unit?`<small>${unit}</small>`:''}</span></span>`;
  $('#todayWeek').innerHTML=`<button type="button" class="dtile wkgrid" data-coachweek aria-label="This week: ${wk.sessions||0}${ppw?' of '+ppw:''} workouts${st.kcal7!=null?`, ${nfmt(st.kcal7)} calories a day`:''}${st.prot7!=null?`, ${rnd(st.prot7)} g protein a day`:''}. Open the coach">`
    +wn('Workouts',wk.sessions||0,ppw?` / ${ppw}`:'')+wn('Avg kcal',st.kcal7!=null?nfmt(st.kcal7):'–','')+wn('Avg protein',st.prot7!=null?rnd(st.prot7):'–',st.prot7!=null?' g':'')+`<span class="chev" aria-hidden="true">›</span></button>`;
  renderCoach();togRefresh();
}

/* ============================ FOOD: the day's diary (2026-12-03, canvas row 13) ============================
   Days across the top, what's left, one search box, the next meal, then the four meals (each folds open; tap a
   food to change it). Finding foods is the search screen (#view-food, renderFood). */
let diarySeq=0,diaryEnd=null,diaryToday=null; // diaryEnd: the last day in the strip (null = today); diaryToday: today when last shown
async function renderDiary(){const seq=++diarySeq,stale=()=>seq!==diarySeq,td=todayStr();
  if(diaryToday&&diaryToday!==td){if(curDate===diaryToday)curDate=td;diaryEnd=null;}diaryToday=td; // left open overnight: today moves on
  if(curDate>td)curDate=td;
  let end=diaryEnd||td;if(curDate>end||curDate<=dayAdd(end,-7))end=[dayAdd(curDate,3),td].sort()[0];diaryEnd=end;
  const days=[];for(let i=6;i>=0;i--)days.push(dayAdd(end,-i));
  const loggedDays=new Set((await idbGetAll('log')).filter(e=>e.date>=days[0]&&e.date<=end).map(e=>e.date));
  const F=await dayFood(curDate),{tot,T,bySlot,entries}=F,plan=await planFor(curDate),fmap=foodMap(await idbGetAll('foods'));
  const remain=Math.round(T.kcal-tot.kcal),pLeft=Math.round(T.protein-tot.protein);
  const ns=curDate===td?nextSlot(bySlot,curDate):null; // the next meal (today only) gets its own card
  // the four meals: open one to see and change what's in it
  let meals='';
  for(const slot of [...SLOTS,'other']){const list=bySlot[slot]||[],pm=plan[slot],lab=slot==='other'?'Other':MEAL_LABEL[slot];
    if(!list.length&&slot==='other')continue;
    if(list.length){const k=list.reduce((t,e)=>t+(+e.kcal||0),0),p=list.reduce((t,e)=>t+(+e.protein||0),0);
      meals+=`<details class="histfold mealfold" name="diarymeals" data-slot="${slot}"><summary><span class="rowmain"><span class="rowt">${lab}</span><span class="rows">${list.length} food${list.length===1?'':'s'} · ${rnd(p)} g protein</span></span><span class="mealk">${nfmt(k)}<span class="sr-only"> kcal</span></span><span class="chev" aria-hidden="true">›</span></summary>
        <div class="rowlist mealitems">${list.map(e=>`<div class="rowitem todayrow"><button type="button" class="rowmain rowtap" data-editlog="${esc(e.id)}" aria-label="Change ${esc(e.name)}: amount, meal or day"><span class="rowt">${esc(e.name)}${e.estimated?' · estimate':''}</span><span class="rows">${esc(qtyLabel(e.serving,+e.servings))} · ${rnd(e.protein)} g protein</span></button><span class="rowk">${rnd(e.kcal)}<span class="sr-only"> kcal</span></span><button type="button" class="iconbtn" data-dellog="${esc(e.id)}" aria-label="Remove ${esc(e.name)}" title="Remove"><svg class="ic-s" aria-hidden="true"><use href="#i-x"/></svg></button></div>`).join('')}</div>
        <div class="mealacts">${slot==='other'?'':`<button type="button" class="btn-quiet sm" data-addfood="${slot}">Add to ${lab.toLowerCase()}</button>`}<button type="button" class="btn-quiet sm" data-mealmove="${slot}" aria-haspopup="dialog">Move or copy…</button></div></details>`;continue;}
    meals+=`<div class="rowitem mealrow"><button type="button" class="rowmain rowtap" data-addfood="${slot}" aria-label="${lab}: ${pm?`planned, ${esc(pm.name)}. `:''}Add food"><span class="rowt">${lab}</span><span class="rows">${pm?`Planned: ${esc(pm.name)}`:'Nothing yet'}</span></button>${pm&&slot!==ns?`<button type="button" class="btn-quiet sm" data-logmeal="${esc(pm.id)}">Log it</button>`:''}<button type="button" class="iconbtn" data-addfood="${slot}" tabindex="-1" aria-hidden="true"><svg class="ic-s" aria-hidden="true"><use href="#i-plus"/></svg></button></div>`;} // the next meal's plan is logged from its card; the + repeats the row (one tab stop)
  // the next meal (today only): the plan's meal, and "Build my next meal"
  let next='';
  if(ns){const pm=plan[ns],t=pm?await mealMacros(pm,fmap):null;
    next=`<section class="dtile nextcard" aria-label="Next meal"><span class="dlab">${slotLate(ns,curDate)?'Still to log':'Next'} · ${MEAL_LABEL[ns]}</span>
      ${pm?`<div class="rowitem"><span class="rowmain"><span class="rowt">${esc(pm.name)}</span><span class="rows">On your plan · ${rnd(t.kcal)} kcal · ${rnd(t.protein)} g protein</span></span><button type="button" class="btn-quiet sm" data-logmeal="${esc(pm.id)}" data-logslot="${ns}">Log it</button></div>`:''}
      <button type="button" class="linkbtn" data-nextmeal="${ns}" aria-haspopup="dialog">${pm?'Something else? Build my next meal':'Build my next meal'}</button></section>`;}
  if(stale())return;
  const narrow=innerWidth<360;
  $('#diaryWeek').innerHTML=`<button type="button" class="iconbtn" data-diaryweek="-1" aria-label="Previous day"><svg class="ic-s" aria-hidden="true"><use href="#i-prev"/></svg></button><button type="button" class="iconbtn" data-diaryweek="1" aria-label="Next day"${curDate>=td?' disabled':''}><svg class="ic-s" aria-hidden="true"><use href="#i-next"/></svg></button>`;
  $('#diaryDays').innerHTML=days.map(d=>{const x=parseD(d),on=d===curDate;
      return `<button type="button" class="dday${on?' on':''}" data-diaryday="${d}" aria-pressed="${on}" aria-label="${esc(niceDate(d))}${loggedDays.has(d)?', food logged':''}"><span aria-hidden="true">${x.toLocaleDateString(undefined,{weekday:narrow?'narrow':'short'})}</span><b aria-hidden="true">${x.getDate()}</b><i class="ddot${loggedDays.has(d)?' on':''}" aria-hidden="true"></i></button>`;}).join('');
  $('#diaryLeft').innerHTML=`<div class="dleft"><span><span class="dleft-n">${nfmt(Math.abs(remain))}</span> ${remain<0?'calories over':'calories left'}</span><span class="rows">${pLeft>0?`${pLeft} g protein to go`:'Protein reached'}</span></div><div class="minibar"><i></i></div>`;
  $('#diaryLeft .minibar i').style.width=Math.min(100,T.kcal?tot.kcal/T.kcal*100:0)+'%';
  {const sb=$('#view-diary .searchbox');sb.dataset.addfood=ns||nextSlot(bySlot,curDate)||'';} // search adds to the meal you're on
  $('#diaryHint').classList.toggle('hidden',!entries.length);
  $('#diaryLive').textContent=`${niceDate(curDate)}: ${nfmt(tot.kcal)} calories, ${entries.length} food${entries.length===1?'':'s'}`;
  $('#diaryNext').innerHTML=next;
  $('#diaryEatenH').textContent=`Eaten ${curDate===td?'today':dateInText(curDate)}`;
  const openSlot=($('#diaryFood details[open]')||{}).dataset?.slot;
  $('#diaryFood').innerHTML=meals+(entries.length?'':`<button type="button" class="linkbtn mealadd" data-repeatday>Repeat ${esc(dateInText(dayAdd(curDate,-1)))}’s food</button>`);
  {const want=todayOpenNext||openSlot,d=want&&$(`#diaryFood details[data-slot="${want}"]`);if(d){d.open=true;if(todayOpenNext){const sm=d.querySelector('summary');setTimeout(()=>sm.focus({preventScroll:true}),60);}}todayOpenNext=null;}
}

async function diaryMoreModal(){const empty=!(await idbByDate('log',curDate)).length;const opt=(attrs,t,sub)=>`<button type="button" class="rowitem strow rowtap" ${attrs}><span class="rowmain"><span class="rowt">${t}</span><span class="rows">${sub}</span></span><span class="chev" aria-hidden="true">›</span></button>`;
  openModal(`${shHead('Food')}<div class="rowlist">${opt('data-diarynew','New food, recipe or meal','From a label, something you cook, or foods you have together')}${opt('data-foodbrowse','Your foods and meals','See, change or delete the ones you made, and your meal plan')}${opt('data-mealplan',`Meal plan: ${MEALPLAN_ON?'active':'inactive'}`,MEALPLAN_ON?'Turn off: planned meals stop showing on Home and Food':'Turn on: each day shows its planned meals, with Log it')}${empty?opt('data-repeatday',`Repeat ${esc(dateInText(dayAdd(curDate,-1)))}’s food`,`Copies all of it to ${esc(dateInText(curDate))}`):''}</div>`);} // only on a day with nothing logged yet
async function setMealPlan(on){await idbPut('kv',{k:'mealPlan',v:on});MEALPLAN_ON=on;renderToday();if(curView==='food')renderFood();} // synced: every device follows
/* a whole meal to another meal or day, or copied (e.g. yesterday's lunch to today) */
async function mealMoveModal(slot){
  const from=curDate,list=(await idbByDate('log',from)).filter(e=>(SLOTS.includes(String(e.meal||'').toLowerCase())?String(e.meal).toLowerCase():'other')===slot);if(!list.length)return;
  const lab=slot==='other'?'these foods':MEAL_LABEL[slot].toLowerCase(),isToday=from===todayStr();
  openModal(`${shHead(`Move or copy ${esc(lab)}`,`${list.length} food${list.length===1?'':'s'}, ${esc(dateInText(from))}`)}
    ${shMeals('mmSlot',SLOTS.includes(slot)?slot:mealNow())}
    <label class="sh-datel" for="mmDate">Day<input id="mmDate" type="date" value="${from===todayStr()?from:todayStr()}" max="${todayStr()}"></label>
    ${isToday?'<button type="button" class="btn sh-go" id="mmMove">Move</button><div class="sh-links"><button type="button" class="linkbtn" id="mmCopy">Copy instead</button></div>'
      :'<button type="button" class="btn sh-go" id="mmCopy">Copy</button><div class="sh-links"><button type="button" class="linkbtn" id="mmMove">Move instead</button></div>'}`);
  shWireMeals();
  let busy=false;
  const run=async copy=>{if(busy)return;const to=$('#mmSlot').value,date=$('#mmDate').value||from;
    if(to===slot&&date===from){toastClear();toast('Pick another meal or day');return;}busy=true;
    let ts=Date.now();const made=list.map(e=>copy?{...e,id:uid(),meal:to,date,ts:ts++}:{...e,meal:to,date});
    for(const r of made)await idbPut('log',r);
    closeModal();buzz();if(date!==curDate){curDate=date;diaryEnd=null;}todayOpenNext=to;renderToday();
    toastAction(`${copy?'Copied':'Moved'} ${list.length} food${list.length===1?'':'s'} to ${MEAL_LABEL[to].toLowerCase()}, ${dateInText(date)}`,'Undo',async()=>{
      if(copy)for(const r of made)await idbDel('log',r.id);else for(const e of list)await idbPut('log',e);renderToday();});};
  $('#mmCopy').onclick=()=>run(true);$('#mmMove').onclick=()=>run(false);
}

/* "Build my next meal": your own meals and plan meals, ranked by how well they fill what's left (offline) */
async function nextMealModal(slot){
  const date=curDate,F=await dayFood(date),fm=foodMap(await idbGetAll('foods')),all=await idbGetAll('meals');
  const seen=new Set(),cands=[];
  for(const m of [...all.filter(m=>!m.day),...planMealsOnce(all)]){const k=m.name.trim().toLowerCase();if(seen.has(k)||!(m.items||[]).some(it=>fm[it.foodId]))continue;seen.add(k);cands.push({m,t:await mealMacros(m,fm)});}
  openModal(`${shHead('Your next meal','From your own meals and your plan')}${shMeals('nmSlot',slot)}<div class="sh-res" id="nmLeft"></div><div class="rowlist" id="nmList"></div>
    ${coachAvailable()?'<button type="button" class="btn-quiet sh-wide" id="nmCoach">Ask the coach for something new</button>':''}`);
  const paint=()=>{const empty=SLOTS.filter(k=>k===slot||!(F.bySlot[k]||[]).length),n=Math.max(1,empty.length);
    const left={kcal:Math.max(0,F.T.kcal-F.tot.kcal),protein:Math.max(0,F.T.protein-F.tot.protein)},goal={kcal:left.kcal/n,protein:left.protein/n};
    const score=c=>Math.abs(c.t.kcal-goal.kcal)/Math.max(goal.kcal,300)+Math.abs(c.t.protein-goal.protein)/Math.max(goal.protein,20)-(SLOT_KEY[c.m.slot]===slot?0.2:0);
    const top=cands.slice().sort((a,b)=>score(a)-score(b)).slice(0,3),bestP=top.length?top.reduce((a,b)=>b.t.protein>a.t.protein?b:a):null;
    $('#nmLeft').innerHTML=`<b>${nfmt(left.kcal)} kcal · ${rnd(left.protein)} g protein left</b><span>${n>1?`About ${nfmt(goal.kcal)} kcal for each of your ${n} meals still to come`:'All of it for this meal'}</span>`;
    $('#nmList').innerHTML=top.length?top.map(c=>`<div class="rowitem"><span class="rowmain"><span class="rowt">${esc(c.m.name)}</span><span class="rows">${c.m.day?'On your plan':'Your meal'} · ${rnd(c.t.kcal)} kcal · ${rnd(c.t.protein)} g protein</span>${c===bestP&&top.filter(x=>x.t.protein===bestP.t.protein).length===1&&top.length>1?'<span class="rows nmbest">Most protein</span>':''}</span><button type="button" class="btn-quiet sm" data-logmeal="${esc(c.m.id)}" data-logslot="${slot}">Log it</button></div>`).join('')
      :`<p class="scr-empty">No saved meals yet. Make one with New meal on Food, or ask the coach.</p>`;};
  shWireMeals(k=>{slot=k;paint();});paint();
  {const c=$('#nmCoach');if(c)c.onclick=()=>{const l=$('#nmLeft b').textContent;closeModal();coachOpenWith(`What should I have for ${MEAL_LABEL[slot].toLowerCase()}? I have ${l} for today.`);};}
}

/* water: one tap for a usual size, or type any amount */
async function waterModal(){
  const last=(await idbByDate('water',curDate)).sort((a,b)=>b.ts-a.ts)[0];
  openModal(`${shHead('Add water',curDate!==todayStr()?esc('For '+niceDate(curDate)):'')}
    <fieldset class="sh-meals"><legend>Usual sizes</legend><div class="sh-mealbtns">${[100,250,330,500].map(v=>`<button type="button" data-waterq="${v}">${v} ml</button>`).join('')}</div></fieldset>
    ${shAmount('waterMl','Or type how much','','ml','10')}
    <button type="button" class="btn sh-go" id="waterGo">Add</button>
    ${last?`<div class="sh-links"><button type="button" class="linkbtn danger" id="waterOff">Remove the last ${last.ml} ml</button></div>`:''}`);
  {const o=$('#waterOff');if(o)o.onclick=async()=>{await idbDel('water',last.id);closeModal();renderToday();toastAction(`Removed ${last.ml} ml of water`,'Undo',async()=>{await idbPut('water',last);renderToday();});};}
  const add=async ml=>{ml=Math.round(+ml||0);if(!(ml>0&&ml<=3000)){toast('Enter an amount between 1 and 3000 ml');$('#waterMl').focus();return;}
    const rec={id:uid(),date:curDate,ml,ts:Date.now()};await idbPut('water',rec);closeModal();renderToday();
    toastAction(`Added ${ml} ml of water`,'Undo',async()=>{await idbDel('water',rec.id);renderToday();});};
  $('#modalRoot .modal').addEventListener('click',e=>{const q=e.target.closest('[data-waterq]');if(q)add(q.dataset.waterq);});
  $('#waterGo').onclick=()=>add($('#waterMl').value);
  $('#waterMl').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();add($('#waterMl').value);}});
}
