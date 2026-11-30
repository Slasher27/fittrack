/* ============================ TRAIN ============================ */
async function renderTrainStart(){
  const draft=(await idbGet('kv','woDraft'))?.v;
  const workouts=await idbGetAll('workouts');
  const today=todayStr();
  const doneToday=workouts.some(w=>w.date===today&&!isActivity(w)&&doneSets((w.exercises||[]).flatMap(e=>e.sets||[])).length);
  const keys=Object.keys(PROG.days),nd=keys.length;
  const resume=draft?`<div class="row resumerow"><button class="btn" data-resumedraft>Resume ${esc(dayName(draft.title))} · unfinished session</button><button class="pillbtn" data-discarddraft>Discard</button></div>`:'';
  // the hero is the NEXT workout in the plan's sequence (not a weekday): a moved or missed day simply waits
  const nx=nextWorkout(workouts);
  let hero='';
  if(!resume&&nx){const d=PROG.days[nx.key];
    hero=`<div class="card hero"><div class="xs muted herolab">${doneToday?'Trained today · next up':'Next up'}</div>
      <div class="row between herorow"><div><div class="hero-t">${esc(dayName(d.title))}</div><div class="sm muted">${daySub(d.title)?esc(daySub(d.title))+' · ':''}${d.ex.length} exercises</div></div><button class="btn${doneToday?' ghost':''}" data-startday="${nx.key}">Start</button></div>
      <div class="xs muted herolist">${d.ex.map(e=>esc(e.name)).join(' · ')}</div>
      ${nx.last?`<div class="xs muted herolast">Last done: ${esc(dayName(nx.last.title))}, ${niceDate(nx.last.date).toLowerCase()}</div>`:''}</div>`;}
  const days=keys.map(k=>{const v=PROG.days[k];return `<div class="row dayrow"><button class="btn sec" data-startday="${k}">${esc(dayTitle(v.title))}</button><button class="pillbtn" data-editday="${k}" aria-label="Edit ${esc(dayTitle(v.title))}">Edit</button></div>`;}).join('');
  $('#dayBtns').innerHTML=sessionDoneCard()+resume+hero
    +`<button class="btn ghost otherbtn" data-otherday>Do something else today</button>`
    +`<button class="entry planpick" data-planlib><div><div class="xs muted planlab">Main plan</div><div class="n">${esc(PROG.name||'My program')}</div></div><span class="pillbtn">${PLANS.length>1?PLANS.length+' plans':'Plans'}</span></button>`
    +(nd?`<div class="grp">All workouts in this plan</div>`:`<p class="sm muted">This plan has no workouts yet. Add one below.</p>`)
    +days
    +`<div class="btnrow trainlinks"><button class="btn ghost sm" data-addday>Add workout</button><button class="btn ghost sm" id="gymBtn">My gym</button><button class="btn ghost sm" id="libBtn">Exercises</button></div>`;
  renderWeekCard(workouts);renderAdaptCard('#trainAdapt');
}
/* This week: sessions vs plan, hard sets by region, tonnage; last-4-weeks by muscle behind a disclosure. */
function renderWeekCard(workouts){
  const el=$('#trainWeek');if(!el)return;
  const weeks=weeklyVolume(workouts,4);const wk=weeks[weeks.length-1];
  const planned=plannedPerWeek();
  const REG=[['lower','Lower'],['upper-push','Upper push'],['upper-pull','Upper pull'],['core','Core'],['conditioning','Conditioning'],['mobility','Mobility']];
  const maxR=Math.max(1,...REG.map(([k])=>wk.byRegion[k]||0));
  const bars=REG.filter(([k])=>wk.byRegion[k]||weeks.some(w=>w.byRegion[k])).map(([k,l])=>`<div class="vrow"><span class="vl">${l}</span><span class="vbar"><i style="width:${Math.round(100*(wk.byRegion[k]||0)/maxR)}%"></i></span><span class="vn">${wk.byRegion[k]||0}</span></div>`).join('');
  const muscles=[...new Set(weeks.flatMap(w=>Object.keys(w.byMuscle)))].sort((a,b)=>(weeks[3].byMuscle[b]||0)-(weeks[3].byMuscle[a]||0));
  const table=muscles.length?`<table class="vtable"><thead><tr><th>Sets / week</th>${weeks.map(w=>`<th>${niceDate(w.start).replace('Today','This wk')}</th>`).join('')}</tr></thead><tbody>${muscles.map(m=>`<tr><td>${m}</td>${weeks.map(w=>`<td class="${(w.byMuscle[m]||0)>=10?'good':''}">${w.byMuscle[m]||0}</td>`).join('')}</tr>`).join('')}</tbody></table><p class="xs muted" style="margin:6px 0 0">The plan's target is 10–15 hard sets per muscle per week (highlighted when reached).</p>`:'';
  el.innerHTML=`<div class="card"><div class="row between"><b>This week</b><span class="sm muted">${wk.sessions}${planned?` of ${planned}`:''} session${wk.sessions===1&&!planned?'':'s'} · ${wk.sets} sets · ${fmtKg(wk.tonnage)}${wk.prs?` · ${wk.prs} PB${wk.prs>1?'s':''}`:''}</span></div>
    ${bars?`<div style="margin-top:8px">${bars}</div>`:'<p class="sm muted" style="margin:6px 0 0">No sets logged this week yet.</p>'}
    ${table?`<details style="margin-top:8px"><summary class="sm" style="cursor:pointer">By muscle · last 4 weeks</summary><div style="overflow-x:auto;margin-top:6px">${table}</div></details>`:''}
  </div>`;
}
async function saveProgram(){await idbPut('plans',PROG);}
async function setActivePlan(id){await idbPut('kv',{k:'activePlan',v:id});await loadProgram();}
/* My Gym is a page (not a modal): browse + manage the full inventory, auto-saved & synced. */
function renderGym(){
  const eq=EQUIP;
  const chip=(label,cat,i)=>`<span class="chip">${esc(String(label))}<button data-gyrm="${cat}:${i}" aria-label="Remove ${esc(String(label))}">✕</button></span>`;
  const none='<span class="sm muted">None yet</span>';
  const sec=(title,chipsHtml,addHtml)=>`<div class="card"><div class="meal-h" style="margin-top:0"><span>${title}</span></div><div class="chips">${chipsHtml}</div>${addHtml}</div>`;
  const plateTot=(eq.plates||[]).reduce((s,p)=>s+p.kg*p.n,0);
  const mainBar=(eq.bars||[]).length?Math.max(...eq.bars.map(b=>b.kg)):0;
  const micro=(eq.plates||[]).length?Math.min(...eq.plates.map(p=>p.kg)):0;
  const kpi=(v,lab)=>`<div style="flex:1;text-align:center"><div style="font-family:var(--font-display);font-size:var(--fs-xl);font-weight:700">${v}</div><div class="xs muted" style="text-transform:uppercase;letter-spacing:.08em">${lab}</div></div>`;
  $('#gymBody').innerHTML=`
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
async function saveEquip(){
  EQUIP.plateKg=(EQUIP.plates||[]).reduce((s,p)=>s+p.kg*p.n,0);
  if((EQUIP.plates||[]).length)EQUIP.microPlateKg=Math.min(...EQUIP.plates.map(p=>p.kg));
  if((EQUIP.bars||[]).length)EQUIP.barKg=Math.max(...EQUIP.bars.map(b=>b.kg));
  EQUIP.dbMaxKg=(EQUIP.dumbbells||[]).length?Math.max(...EQUIP.dumbbells):0;
  await idbPut('kv',{k:'equipment',v:EQUIP});
  renderGym();renderCoach();renderAdaptCard('#gymAdapt');
}
async function renderWorkoutHistory(){
  const list=(await idbGetAll('workouts')).sort((a,b)=>a.date<b.date?1:(a.date>b.date?-1:b.ts-a.ts));
  $('#workoutHistory').innerHTML=list.length?list.slice(0,60).map(w=>{const s=sessionSummary(w);const prs=(w.prs||[]).length;
    if(isActivity(w))return `<div class="card sessioncard actcard" role="button" tabindex="0" data-openact="${w.id}"><div class="row between"><div><b>${esc(w.title)}</b><div class="sm muted">${niceDate(w.date)} · ${+w.mins||0} min · ≈${+w.kcal||0} kcal</div></div><span class="pillbtn">Edit</span></div></div>`;
    return `<div class="card sessioncard" role="button" tabindex="0" data-openwo="${w.id}"><div class="row between"><div><b>${esc(dayName(w.title))}</b>${prs?` <span class="badge">🏆 ${prs} PB${prs>1?'s':''}</span>`:''}<div class="sm muted">${niceDate(w.date)} · ${s.sets} sets${s.tonnage?` · ${fmtKg(s.tonnage)}`:''}${w.mins?` · ${w.mins} min`:''}</div></div><span class="pillbtn">View</span></div></div>`;}).join(''):`<div class="empty"><span class="ic">🏋️</span>No sessions logged yet.</div>`;
}
function lastSetsMap(workouts,dayKey,planId,exceptId){ // exercise → sets from the last session of this workout (for prefill)
  const last=workouts.filter(w=>!isActivity(w)&&w.dayKey===dayKey&&(!w.planId||!planId||w.planId===planId)&&w.id!==exceptId).sort((a,b)=>a.date<b.date?1:-1)[0];
  const m={};if(last)last.exercises.forEach(e=>m[e.name]=e.sets);return m;}
// The unfinished session is self-contained (it carries its own exercises), so it can be resumed even if its plan or workout was deleted since.
async function resumeDraft(){
  const draft=(await idbGet('kv','woDraft'))?.v;if(!draft){renderTrainStart();return;}
  toast('Resumed your unfinished session');drawSession(draft,lastSetsMap(await idbGetAll('workouts'),draft.dayKey,draft.planId,draft.id),true);}
async function startSession(dayKey,existing,planId){
  const plan=planById(planId||(existing&&existing.planId))||PROG; // any plan's workout can be started, not only the main plan's
  const prog=plan.days[dayKey];if(!prog)return toast('That workout no longer exists');
  // an unfinished session? The same workout resumes it; a different one asks before discarding.
  const draft=existing?null:(await idbGet('kv','woDraft'))?.v;
  if(draft){
    const same=draft.dayKey===dayKey&&(draft.planId||PROG.id)===plan.id;
    if(same)return resumeDraft();
    if(!await uiConfirm(`You have an unfinished "${dayName(draft.title)}" session. Discard it and start ${dayName(prog.title)}?`,{ok:'Discard and start',cancel:'Resume it',danger:true}))return resumeDraft();
    await idbDel('kv','woDraft');
  }
  // last session of this workout, for prefill
  const lastMap=lastSetsMap(await idbGetAll('workouts'),dayKey,plan.id,existing&&existing.id);
  const session=existing||{id:uid(),date:todayStr(),dayKey,title:dayTitle(prog.title),notes:'',ts:Date.now(),
    planId:plan.id,
    exercises:prog.ex.map(e=>{const prev=lastMap[e.name];const n=prev?prev.length:(e.tgt&&(e.tgt.rounds||e.tgt.sets))||parseInt(e.target)||3;
      return{name:e.name,target:e.target,tgt:e.tgt,items:e.items,mode:e.mode||'reps',rest:e.rest,perSide:!!e.perSide,
        sets:Array.from({length:n},(_,i)=>e.mode==='time'||e.mode==='rounds'?{secs:''}:{weight:prev&&prev[i]?prev[i].weight:'',reps:''})};})};
  drawSession(session,lastMap,!existing);
}
/* The logger, rest timer, wake lock and exercise history live in app/session.js (v3 stage 3). */

