/* ============================ TRAIN ============================ */
/* Train: one thing to do next, your plans, and three quiet extras. Nothing else lives here
   (gym and exercise library are in the account menu; week stats and past sessions in History). */
async function renderTrainStart(){
  const el=$('#trainBody');if(!el)return;
  const draft=(await idbGet('kv','woDraft'))?.v;
  const workouts=await idbGetAll('workouts');
  const nx=nextWorkout(workouts),multi=planDayCount(PROG)>1,today=todayStr();
  const doneToday=workouts.some(w=>w.date===today&&!isActivity(w)&&doneSets((w.exercises||[]).flatMap(e=>e.sets||[])).length);
  const kit=planAffected().length;
  let hero;
  if(draft)hero=`<section class="hero2"><div class="hero2-l">Unfinished workout</div><div class="hero2-t">${esc(dayTitle(draft.title))}</div><div class="hero2-s">${(n=>n?`${n} set${n===1?'':'s'} done so far`:'Nothing logged yet')((draft.exercises||[]).reduce((t,e)=>t+(e.sets||[]).filter(s=>s.done).length,0))} · started ${dateInText(draft.date)}</div>
      <button type="button" class="btn" data-resumedraft>Resume workout</button><button type="button" class="btn-quiet" data-discarddraft>Discard it</button></section>`;
  else if(nx){const d=PROG.days[nx.key];
    hero=`<section class="hero2"><div class="hero2-l">${doneToday?'Trained today · next up':'Next up'}${multi?' · '+esc(PROG.name):''}</div><div class="hero2-t">${esc(multi?dayTitle(d.title):PROG.name)}</div>
      <div class="hero2-s">${d.ex.length} exercise${d.ex.length===1?'':'s'}${nx.last?` · last workout: ${esc(multi?dayName(nx.last.title):PROG.name)}, ${dateInText(nx.last.date)}`:''}</div>
      <button type="button" class="btn" data-startday="${esc(nx.key)}">Start workout</button>
      ${kit?`<button type="button" class="hero2-warn" data-plan="${esc(PROG.id)}">${kit} exercise${kit===1?' needs':'s need'} kit you don’t have. Review</button>`:''}</section>`;}
  else hero=`<section class="hero2"><div class="hero2-l">Your main plan is empty</div><div class="hero2-t">${esc(PROG.name)}</div><div class="hero2-s">Add its exercises, then start training.</div>
      <button type="button" class="btn" data-plan="${esc(PROG.id)}">Add exercises</button></section>`;
  const planRow=p=>{const n=planDayCount(p),exn=Object.values(p.days||{}).reduce((t,d)=>t+d.ex.length,0),main=p.id===PROG.id;
    return `<button type="button" class="rowitem" data-plan="${esc(p.id)}"><span class="rowmain"><span class="rowt">${esc(p.name)}</span><span class="rows${main?' on':''}">${n>1?`${n} days`:exn?`${exn} exercise${exn===1?'':'s'}`:'no exercises yet'}${main?' · main plan':''}</span></span><span class="chev" aria-hidden="true">›</span></button>`;};
  const ordered=[PROG,...PLANS.filter(p=>p.id!==PROG.id)],SHOW=4;
  const rows=ordered.slice(0,SHOW).map(planRow).join('')+(ordered.length>SHOW?`<details class="moreplans"><summary>${ordered.length-SHOW} more plan${ordered.length-SHOW===1?'':'s'}<span class="chev" aria-hidden="true">›</span></summary>${ordered.slice(SHOW).map(planRow).join('')}</details>`:'');
  el.innerHTML=`<h2 class="scr-title">Train</h2>
    ${sessionDoneCard()}${hero}
    <section><div class="scr-row"><h3 class="scr-h">My plans</h3><button type="button" class="btn-quiet sm" id="plNew">New plan</button></div>
      <div class="rowlist" id="plList">${rows}</div></section>
    <div class="quietgrid"><button type="button" class="btn-quiet wide" id="emptyStart">Start an empty workout</button><button type="button" class="btn-quiet" id="actLog">Log a walk, run or sport</button><button type="button" class="btn-quiet" data-nav="history">History</button></div>`;
}
/* This week: sessions vs plan, hard sets by region, tonnage; last-4-weeks by muscle behind a disclosure. */
function renderWeekCard(workouts){
  const el=$('#trainWeek');if(!el)return;
  const weeks=weeklyVolume(workouts,4);const wk=weeks[weeks.length-1];
  const planned=plannedPerWeek();if(!workouts.length){el.innerHTML='';return;}
  const REG=[['lower','Lower'],['upper-push','Upper push'],['upper-pull','Upper pull'],['core','Core'],['conditioning','Conditioning'],['mobility','Mobility']];
  const maxR=Math.max(1,...REG.map(([k])=>wk.byRegion[k]||0));
  const bars=REG.filter(([k])=>wk.byRegion[k]||weeks.some(w=>w.byRegion[k])).map(([k,l])=>`<div class="vrow"><span class="vl">${l}</span><span class="vbar"><i style="width:${Math.round(100*(wk.byRegion[k]||0)/maxR)}%"></i></span><span class="vn">${wk.byRegion[k]||0}</span></div>`).join('');
  const muscles=[...new Set(weeks.flatMap(w=>Object.keys(w.byMuscle)))].sort((a,b)=>(weeks[3].byMuscle[b]||0)-(weeks[3].byMuscle[a]||0));
  const table=muscles.length?`<table class="vtable"><thead><tr><th>Sets / week</th>${weeks.map(w=>`<th>${niceDate(w.start).replace('Today','This wk')}</th>`).join('')}</tr></thead><tbody>${muscles.map(m=>`<tr><td>${m}</td>${weeks.map(w=>`<td class="${(w.byMuscle[m]||0)>=10?'good':''}">${w.byMuscle[m]||0}</td>`).join('')}</tr>`).join('')}</tbody></table><p class="xs muted" style="margin:6px 0 0">The plan's target is 10–15 hard sets per muscle per week (highlighted when reached).</p>`:'';
  el.innerHTML=`<div class="card"><div class="row between"><b>This week</b><span class="sm muted">${wk.sessions}${planned?` of ${planned}`:''} session${wk.sessions===1&&!planned?'':'s'} · ${wk.sets} set${wk.sets===1?'':'s'} · ${fmtKg(wk.tonnage)}${wk.prs?` · ${wk.prs} PB${wk.prs>1?'s':''}`:''}</span></div>
    ${bars?`<div style="margin-top:8px">${bars}</div>`:'<p class="sm muted" style="margin:6px 0 0">No sets logged this week yet.</p>'}
    ${table?`<details style="margin-top:8px"><summary class="sm" style="cursor:pointer">By muscle · last 4 weeks</summary><div style="overflow-x:auto;margin-top:6px">${table}</div></details>`:''}
  </div>`;
}
async function saveProgram(){await idbPut('plans',PROG);}
async function setActivePlan(id){await idbPut('kv',{k:'activePlan',v:id});await loadProgram();}
/* My Gym is a page (not a modal): browse + manage the full inventory, auto-saved & synced. */
function renderGym(){
  const eq=EQUIP;
  const KIT_WORD={dumbbells:'dumbbells',kettlebells:'kettlebells',barbell:'barbell and plates',bands:'bands'};
  const guess=(eq.unsized||[]).filter(k=>KIT_WORD[k]);
  const chip=(label,cat,i)=>`<span class="chip">${esc(String(label))}<button data-gyrm="${cat}:${i}" aria-label="Remove ${esc(String(label))}">✕</button></span>`;
  const none='<span class="sm muted">None yet</span>';
  const sec=(title,chipsHtml,addHtml)=>`<div class="card"><div class="meal-h" style="margin-top:0"><span>${title}</span></div><div class="chips">${chipsHtml}</div>${addHtml}</div>`;
  const plateTot=(eq.plates||[]).reduce((s,p)=>s+p.kg*p.n,0);
  const mainBar=(eq.bars||[]).length?Math.max(...eq.bars.map(b=>b.kg)):0;
  const micro=(eq.plates||[]).length?Math.min(...eq.plates.map(p=>p.kg)):0;
  const kpi=(v,lab)=>`<div style="flex:1;text-align:center"><div style="font-family:var(--font-display);font-size:var(--fs-xl);font-weight:700">${v}</div><div class="xs muted" style="text-transform:uppercase;letter-spacing:.08em">${lab}</div></div>`;
  $('#gymBody').innerHTML=(guess.length?`<div class="rowlist gymguess"><div class="rowitem"><span class="rowmain"><span class="rowt">Check your weights</span><span class="rows">Setup guessed your ${esc(guess.map(k=>KIT_WORD[k]).join(', '))}. Change them below to what you own.</span></span><button type="button" class="btn-quiet sm" data-gyconfirm>They’re right</button></div></div>`:'')+`
   <div class="card">
     <div class="row" style="gap:6px">${kpi((plateTot+mainBar)+' kg','max bar load')}${kpi(plateTot+' kg','plate total')}${kpi(micro+' kg','micro plate')}</div>
     <p class="xs muted center" style="margin:10px 0 0">Changes save instantly and sync to your devices. The Coach reads this to know what's maxed and what to suggest next.</p>
   </div>
   ${sec('Bars',(eq.bars||[]).length?eq.bars.map((b,i)=>chip(`${b.name} · ${b.kg} kg`,'bars',i)).join(''):none,
     `<div class="chipadd"><input id="gyBarName" placeholder="e.g. EZ bar" aria-label="Bar name" style="flex:2"><input id="gyBarKg" type="number" step="0.5" min="1" inputmode="decimal" placeholder="kg" aria-label="Bar weight in kg" style="flex:1"><button class="btn sm sec" data-gyadd="bars">+ Add</button></div>`)}
   ${sec('Plates',(eq.plates||[]).length?eq.plates.map((p,i)=>chip(`${p.kg} kg × ${p.n}`,'plates',i)).join(''):none,
     `<div class="chipadd"><input id="gyPlKg" type="number" step="0.25" min="0.25" inputmode="decimal" placeholder="kg (e.g. 15)" aria-label="Plate weight in kg" style="flex:1"><input id="gyPlN" type="number" step="1" min="1" inputmode="numeric" placeholder="how many" aria-label="Number of plates" style="flex:1"><button class="btn sm sec" data-gyadd="plates">+ Add</button></div>`)}
   ${sec('Dumbbells (pairs)',(eq.dumbbells||[]).length?eq.dumbbells.map((v,i)=>chip(v+' kg','dumbbells',i)).join(''):none,
     `<div class="chipadd"><input id="gyDbNew" type="number" step="0.5" min="0.5" inputmode="decimal" placeholder="kg — e.g. 12.5" aria-label="New dumbbell weight in kg"><button class="btn sm sec" data-gyadd="dumbbells">+ Add</button></div>`)}
   ${sec('Kettlebells',eq.kettlebells.length?eq.kettlebells.map((v,i)=>chip(v+' kg','kettlebells',i)).join(''):none,
     `<div class="chipadd"><input id="gyKbNew" type="number" step="1" min="1" inputmode="decimal" placeholder="kg — e.g. 28" aria-label="New kettlebell weight in kg"><button class="btn sm sec" data-gyadd="kettlebells">+ Add</button></div>`)}
   ${sec('Resistance bands',(eq.bands||[]).length?eq.bands.map((v,i)=>chip(v,'bands',i)).join(''):none,
     `<div class="chipadd"><input id="gyBdNew" placeholder="e.g. extra-heavy" aria-label="New band"><button class="btn sm sec" data-gyadd="bands">+ Add</button></div>`)}
   ${sec('Machines &amp; stations',(eq.gear||[]).length?eq.gear.map((v,i)=>chip(v,'gear',i)).join(''):none,
     `<div class="chipadd"><input id="gyGrNew" placeholder="e.g. rowing machine" aria-label="New machine or station"><button class="btn sm sec" data-gyadd="gear">+ Add</button></div>`)}`;
}
async function saveEquip(changed){ // `changed`: the kit category you just edited, so a setup guess for it counts as confirmed
  const kitKey={dumbbells:'dumbbells',kettlebells:'kettlebells',bands:'bands',bars:'barbell',plates:'barbell'}[changed];if(kitKey&&EQUIP.unsized)EQUIP.unsized=EQUIP.unsized.filter(k=>k!==kitKey);
  EQUIP.plateKg=(EQUIP.plates||[]).reduce((s,p)=>s+p.kg*p.n,0);
  if((EQUIP.plates||[]).length)EQUIP.microPlateKg=Math.min(...EQUIP.plates.map(p=>p.kg));
  if((EQUIP.bars||[]).length)EQUIP.barKg=Math.max(...EQUIP.bars.map(b=>b.kg));
  EQUIP.dbMaxKg=(EQUIP.dumbbells||[]).length?Math.max(...EQUIP.dumbbells):0;
  await idbPut('kv',{k:'equipment',v:EQUIP});
  renderGym();renderCoach();renderAdaptCard('#gymAdapt');
}
/* History (#view-history): this week's summary, then every session and activity grouped by
   month with a one-line summary; older months are folded away. */
const HIST_OPEN_MONTHS=2;
let histFilter='all'; // all | workouts | activities
let histScroll=0; // scroll position to return to after opening a row
function histSort(list){return list.slice().sort((a,b)=>a.date<b.date?1:(a.date>b.date?-1:(b.ts||0)-(a.ts||0)));}
function histRowHtml(w){
  const act=isActivity(w),s=act?null:sessionSummary(w),prs=(w.prs||[]).length,d=parseD(w.date);
  const pl=act?null:planById(w.planId),plName=pl&&planDayCount(pl)>1&&PLANS.length>1?pl.name+' · ':'';
  const meta=act?`${+w.mins||0} min · ≈${+w.kcal||0} kcal`:`${plName}${s.sets} set${s.sets===1?'':'s'}${s.tonnage?` · ${fmtKg(s.tonnage)}`:''}${w.mins?` · ${w.mins} min`:''}`;
  return `<button type="button" class="rowitem histrow" ${act?'data-openact':'data-openwo'}="${esc(w.id)}">
    <span class="histday"><b>${d.getDate()}</b><span>${d.toLocaleDateString(undefined,{weekday:'short'})}</span></span>
    <span class="rowmain"><span class="rowt">${esc(act?w.title:dayTitle(w.title))}${prs?` <span class="badge">${prs} PB${prs>1?'s':''}</span>`:''}</span><span class="rows">${esc(meta)}</span></span>
    <span class="chev" aria-hidden="true">›</span></button>`;
}
async function renderHistory(){
  const all=histSort(await idbGetAll('workouts'));
  renderWeekCard(all);
  const list=all.filter(w=>histFilter==='all'||(histFilter==='activities')===isActivity(w));
  const months=[];for(const w of list){const ym=w.date.slice(0,7);let m=months[months.length-1];if(!m||m.ym!==ym){m={ym,items:[]};months.push(m);}m.items.push(w);}
  const seg=[['all','All'],['workouts','Workouts'],['activities','Activities']].map(([k,l])=>`<button type="button" class="${histFilter===k?'on':''}" data-histf="${k}" aria-pressed="${histFilter===k}">${l}</button>`).join('');
  const monthHtml=(m,i)=>{
    const label=parseD(m.ym+'-01').toLocaleDateString(undefined,{month:'long',year:'numeric'});
    const wo=m.items.filter(w=>!isActivity(w)),ac=m.items.length-wo.length,pbs=wo.reduce((n,w)=>n+(w.prs||[]).length,0);
    const sum=[wo.length?`${wo.length} workout${wo.length===1?'':'s'}`:'',ac?`${ac} activit${ac===1?'y':'ies'}`:'',pbs?`${pbs} PB${pbs===1?'':'s'}`:''].filter(Boolean).join(' · ');
    const body=`<div class="rowlist">${m.items.map(histRowHtml).join('')}</div>`;
    return i<HIST_OPEN_MONTHS
      ?`<div class="histmonth"><h3 class="scr-h">${label}</h3><span class="rows">${sum}</span></div>${body}`
      :`<details class="histfold"><summary><span class="histfold-t">${label}</span><span class="rows">${sum}</span><span class="chev" aria-hidden="true">›</span></summary>${body}</details>`;};
  $('#histBody').innerHTML=`<div class="seg" role="group" aria-label="Show">${seg}</div>`
    +(months.length?months.map(monthHtml).join('')
      :`<p class="scr-empty">${all.length?'Nothing of this kind logged yet.':'Nothing logged yet. Your workouts and activities will appear here.'}</p>`);
  if(histScroll){const y=histScroll;histScroll=0;window.scrollTo(0,y);} // coming back from a workout: where you were
}
// A workout with no plan: you add exercises as you go; at the end it can be saved as a plan.
async function startEmptySession(){
  const draft=(await idbGet('kv','woDraft'))?.v;
  if(draft){
    if(!await uiConfirm(`You have an unfinished workout (${dayTitle(draft.title)}). Discard it and start an empty one?`,{ok:'Discard and start',cancel:'Keep it',danger:true}))return;
    await idbDel('kv','woDraft');
  }
  await drawSession({id:uid(),date:todayStr(),dayKey:'free',title:'Workout',notes:'',ts:Date.now(),planId:'free',exercises:[]},{},true);
  const add=$('#woAddEx');if(add)add.click(); // straight to choosing the first exercise
}
function lastSetsMap(workouts,dayKey,planId,exceptId){ // exercise → sets from the last session of this workout (for prefill)
  const last=workouts.filter(w=>!isActivity(w)&&w.dayKey===dayKey&&(!w.planId||!planId||w.planId===planId)&&w.id!==exceptId).sort((a,b)=>a.date<b.date?1:-1)[0];
  const m={};if(last)last.exercises.forEach(e=>m[e.name]=e.sets);return m;}
// The unfinished session is self-contained (it carries its own exercises), so it can be resumed even if its plan or workout was deleted since.
async function resumeDraft(){
  const draft=(await idbGet('kv','woDraft'))?.v;if(!draft){renderTrainStart();return;}
  toast('Resumed your unfinished workout');drawSession(draft,lastSetsMap(await idbGetAll('workouts'),draft.dayKey,draft.planId,draft.id),true);}
async function startSession(dayKey,existing,planId){
  const plan=planById(planId||(existing&&existing.planId))||PROG; // any plan's workout can be started, not only the main plan's
  const prog=plan.days[dayKey];if(!prog)return toast('That workout no longer exists');
  // an unfinished session? The same workout resumes it; a different one asks before discarding.
  const draft=existing?null:(await idbGet('kv','woDraft'))?.v;
  if(draft){
    const same=draft.dayKey===dayKey&&(draft.planId||PROG.id)===plan.id;
    if(same)return resumeDraft();
    if(!await uiConfirm(`You have an unfinished workout (${dayTitle(draft.title)}). Discard it and start this one?`,{ok:'Discard and start',cancel:'Keep it',danger:true}))return; // you can resume it from Train
    await idbDel('kv','woDraft');
  }
  // last session of this workout, for prefill
  const lastMap=lastSetsMap(await idbGetAll('workouts'),dayKey,plan.id,existing&&existing.id);
  const session=existing||{id:uid(),date:todayStr(),dayKey,title:planDayCount(plan)===1?plan.name:dayTitle(prog.title),notes:'',ts:Date.now(),
    planId:plan.id,
    exercises:prog.ex.map(e=>{const prev=lastMap[e.name]&&lastMap[e.name].length?lastMap[e.name]:null,planned=(e.tgt&&(e.tgt.rounds||e.tgt.sets))||parseInt(e.target)||3;
      const n=Math.max(planned,prev?prev.length:0); // the plan's sets at least: stopping early last time (unfinished sets are not saved) must not shrink it
      return{name:e.name,target:e.target,tgt:e.tgt,items:e.items,mode:e.mode||'reps',rest:e.rest,perSide:!!e.perSide,
        sets:Array.from({length:n},(_,i)=>e.mode==='time'||e.mode==='rounds'?{secs:''}:{weight:prev?(prev[Math.min(i,prev.length-1)]||{}).weight||'':'',reps:''})};})};
  drawSession(session,lastMap,!existing);
}
/* The logger, rest timer, wake lock and exercise history live in app/session.js (v3 stage 3). */

