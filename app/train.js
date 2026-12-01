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
/* ============================ MY GYM (rebuilt 2026-12-01 from the approved design) ============================
   One screen of rows (where you train, each kind of kit, whether your plan fits), each kind of kit opening
   its own editor inside the same view (`gymEdit`). Everything saves at once; removals offer Undo. */
let gymEdit=null,gymFocus=null; // gymEdit: null | 'dumbbells' | 'kettlebells' | 'bands' | 'barbell' | 'stations'
const GYM_STATIONS=[['squat rack','Squat rack',/rack/i],['adjustable bench','Adjustable bench',/adjustable/i],['flat bench','Flat bench',/flat bench|^bench$/i],['pull-up bar','Pull-up bar',/pull.?up/i],['dip station','Dip station',/dip/i],['cable machine','Cable machine',/pulley|cable/i],['skipping rope','Skipping rope',/rope|skip/i],['plyo box','Plyo box',/box|plyo|step/i],['rings or TRX','Rings or TRX',/ring|trx/i],['landmine','Landmine',/landmine/i],['rower or bike','Rower or bike',/rower|bike|erg/i],['treadmill','Treadmill',/treadmill/i]];
const GYM_LIST={dumbbells:{title:'Dumbbells',intro:'The weights of the pairs you own. The coach uses these to pick your next weight, and tells you when you’ve outgrown the heaviest pair.',add:'Add a pair',unit:'kg',none:'No dumbbells yet'},
  kettlebells:{title:'Kettlebells',intro:'The kettlebells you own. The coach picks swings, goblet squats and presses to match.',add:'Add a kettlebell',unit:'kg',none:'No kettlebells yet'},
  bands:{title:'Resistance bands',intro:'Your bands, from lightest to heaviest. Name them the way you know them.',add:'Add a band',unit:'',none:'No bands yet'}};
const gymKg=n=>String(Math.round(+n*100)/100);
function gymList(a){a=a.map(String);return a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1];}
function gymType(){return (typeof PROFILE!=='undefined'&&PROFILE&&PROFILE.gymType)||(EQUIP.commercial?'commercial':'home');}
function gymLoad(){const e=EQUIP,bar=(e.bars||[]).length?Math.max(...e.bars.map(b=>+b.kg)):0,pl=(e.plates||[]).reduce((s,p)=>s+p.kg*p.n,0);return{bar,pl,max:bar+pl,
  jump:(e.plates||[]).filter(p=>p.n>=2).length?Math.min(...e.plates.filter(p=>p.n>=2).map(p=>p.kg))*2:0};}
function renderGym(){
  const el=$('#gymBody');if(!el)return;
  const title=$('#view-gym .subhead .vt');
  $('#gymAdapt').classList.toggle('hidden',!!gymEdit);
  if(gymEdit){if(title)title.textContent=gymEdit==='barbell'?'Barbell and plates':gymEdit==='stations'?'Machines and stations':GYM_LIST[gymEdit].title;renderGymEdit(el);
    requestAnimationFrame(()=>{const f=gymFocus&&$(gymFocus);gymFocus=null;(f||title).focus({preventScroll:!!f});});return;}
  if(title)title.textContent='My gym';
  const e=EQUIP,gt=gymType(),L=gymLoad();
  const KIT_WORD={dumbbells:'dumbbells',kettlebells:'kettlebells',barbell:'barbell and plates',bands:'bands'};
  const guess=(e.unsized||[]).filter(k=>KIT_WORD[k]);
  const gear=(e.gear||[]).map(g=>{const o=GYM_STATIONS.find(s=>s[2].test(g));return o?o[1]:g.charAt(0).toUpperCase()+g.slice(1);}).filter((v,i,a)=>a.indexOf(v)===i);
  const row=(kind,t,s)=>`<button type="button" class="rowitem strow rowtap" data-gyopen="${kind}" id="gyo-${kind}"><span class="rowmain"><span class="rowt">${t}</span><span class="rows">${s}</span></span><svg class="ic-s chev" aria-hidden="true"><use href="#i-next"/></svg></button>`;
  const bars=(e.bars||[]);
  el.innerHTML=`<fieldset class="gymwhere"><legend>Where you train</legend><div class="sh-mealbtns three">${[['home','At home'],['commercial','At a gym'],['both','Both']].map(([k,l])=>`<button type="button" data-gytype="${k}" aria-pressed="${gt===k}">${l}</button>`).join('')}</div></fieldset>
    ${gt!=='home'?`<p class="scr-note">A gym has everything, so the coach can use any exercise.${gt==='both'?' List what you have at home below too.':''}</p>`:''}
    ${guess.length?`<div class="gymguess"><span class="rowmain"><span class="rowt">Check your weights</span><span class="rows">Setup guessed your ${esc(gymList(guess.map(k=>KIT_WORD[k])))}. Open them to put in what you own.</span></span><button type="button" class="btn-quiet sm" data-gyconfirm>They’re right</button></div>`:''}
    <section><h3 class="scr-h">What you have</h3><div class="rowlist">
      ${row('dumbbells','Dumbbells',(e.dumbbells||[]).length?`Pairs of ${esc(gymList((e.dumbbells||[]).map(gymKg)))} kg`:'None yet')}
      ${row('kettlebells','Kettlebells',(e.kettlebells||[]).length?`${esc(gymList(e.kettlebells.map(gymKg)))} kg`:'None yet')}
      ${row('barbell','Barbell and plates',bars.length?`${esc(gymList(bars.map(b=>`${gymKg(b.kg)} kg ${b.name&&!/^barbell$/i.test(b.name)?b.name:'bar'}`)))}${L.pl?`, loads up to ${gymKg(L.max)} kg`:', no plates yet'}`:'None yet')}
      ${row('bands','Resistance bands',(e.bands||[]).length?esc(gymList(e.bands.map(b=>String(b).charAt(0).toUpperCase()+String(b).slice(1)))):'None yet')}
      ${row('stations','Machines and stations',gear.length?esc(gear.length>3?gear.slice(0,3).join(', ')+` and ${gear.length-3} more`:gymList(gear)):'None yet')}
    </div></section>`;
  renderGymPlan();
  if(gymFocus){const f=$(gymFocus);gymFocus=null;if(f)requestAnimationFrame(()=>f.focus());}
}
function renderGymPlan(){
  const el=$('#gymAdapt');if(!el)return;
  const aff=typeof planAffected==='function'?planAffected():[];
  el.innerHTML=`<section><h3 class="scr-h">Your plan</h3><div class="rowlist">${!aff.length?`<div class="rowitem strow"><span class="rowmain"><span class="rowt">Your plan fits your kit</span><span class="rows">Every exercise in ${esc(PROG.name||'your plan')} works with what you have</span></span></div>`
    :`<div class="rowitem strow"><span class="rowmain"><span class="rowt">${aff.length} exercise${aff.length===1?' needs':'s need'} kit you don’t have</span><span class="rows">${esc(aff.slice(0,3).map(a=>`${a.ex.name} needs ${a.missing.join(', ')}`).join('; '))}${aff.length>3?` and ${aff.length-3} more`:''}</span></span>${aff.some(a=>a.alt)?`<button type="button" class="btn-quiet sm" data-adaptapply>Fix</button>`:''}</div>
      <button type="button" class="rowitem strow rowtap" data-adaptcoach><span class="rowmain"><span class="rowt">Ask the coach instead</span><span class="rows">It can rework the plan around your kit</span></span><svg class="ic-s chev" aria-hidden="true"><use href="#i-next"/></svg></button>`}</div></section>`;
}
function renderGymEdit(el){
  const e=EQUIP,k=gymEdit,X='<svg class="ic-s" aria-hidden="true"><use href="#i-x"/></svg>';
  const rm=(cat,i,label)=>`<button type="button" class="iconbtn gyx" data-gyrm="${cat}:${i}" aria-label="Remove ${esc(label)}">${X}</button>`;
  if(GYM_LIST[k]){const c=GYM_LIST[k],items=(e[k]||[]),num=k!=='bands';
    el.innerHTML=`<p class="ob-lead">${c.intro}</p>
      <form class="gyadd" data-gyform="${k}"><label class="sh-fl" for="gyNew">${c.add}<span class="gyaddrow">${num?`<span class="sh-amt small"><input id="gyNew" type="number" inputmode="decimal" step="0.5" min="0.5" autocomplete="off"><span class="sh-unit">kg</span></span>`:`<input id="gyNew" list="gyBands" autocomplete="off" placeholder="e.g. medium"><datalist id="gyBands">${BAND_OPTIONS.map(b=>`<option value="${b}">`).join('')}</datalist>`}<button type="submit" class="btn-quiet">Add</button></span></label></form>
      <section><h3 class="scr-h">${k==='dumbbells'?'Your pairs':'What you have'}</h3><div class="rowlist">${items.length?items.map((v,i)=>{const lab=num?`${gymKg(v)} kg`:String(v);return `<div class="rowitem strow"><span class="rowmain"><span class="rowt">${esc(lab)}</span></span>${rm(k,i,lab)}</div>`;}).join(''):`<p class="scr-empty">${c.none}</p>`}</div></section>
      <p class="scr-note">Changes save straight away. Removing one can be undone.</p>`;return;}
  if(k==='barbell'){const L=gymLoad(),bars=e.bars||[],pl=(e.plates||[]);
    el.innerHTML=`<div class="gymload"><span class="rows">The heaviest you can load</span><b>${gymKg(L.max)} kg</b><span class="rows">${L.jump?`Smallest jump: ${gymKg(L.jump)} kg (two ${gymKg(L.jump/2)} kg plates)`:'Add plates in pairs to see your smallest jump'}</span></div>
      <section><h3 class="scr-h">Bars</h3><div class="rowlist">${bars.length?bars.map((b,i)=>`<div class="rowitem strow"><span class="rowmain"><span class="rowt">${esc(b.name||'Bar')}</span><span class="rows">${gymKg(b.kg)} kg</span></span>${rm('bars',i,(b.name||'bar')+' '+gymKg(b.kg)+' kg')}</div>`).join(''):`<p class="scr-empty">No bars yet</p>`}</div>
        <form class="gyadd hidden" data-gyform="bars" id="gyBarForm"><div class="sh-grid"><label class="sh-fl" for="gyBarName">Name<input id="gyBarName" autocomplete="off" placeholder="e.g. EZ bar"></label><label class="sh-fl" for="gyBarKg">Weight<span class="sh-amt small"><input id="gyBarKg" type="number" inputmode="decimal" step="0.5" min="1"><span class="sh-unit">kg</span></span></label></div><button type="submit" class="btn-quiet">Add bar</button></form>
        <button type="button" class="linkbtn" data-gyshow="gyBarForm">Add a bar (EZ bar, trap bar…)</button></section>
      <section><h3 class="scr-h">Plates</h3><div class="rowlist">${pl.length?pl.map((p,i)=>`<div class="rowitem strow gyplate"><span class="rowmain"><span class="rowt">${gymKg(p.kg)} kg</span></span><button type="button" class="btn-quiet gystep" data-gyplate="${i}:-1" aria-label="One fewer ${gymKg(p.kg)} kg plate">−</button><span class="gyn" aria-live="polite" aria-label="${p.n} plates of ${gymKg(p.kg)} kg">${p.n}</span><button type="button" class="btn-quiet gystep" data-gyplate="${i}:1" aria-label="One more ${gymKg(p.kg)} kg plate">+</button></div>`).join(''):`<p class="scr-empty">No plates yet</p>`}</div>
        <form class="gyadd hidden" data-gyform="plates" id="gyPlForm"><label class="sh-fl" for="gyPlKg">Plate size<span class="gyaddrow"><span class="sh-amt small"><input id="gyPlKg" type="number" inputmode="decimal" step="0.25" min="0.25"><span class="sh-unit">kg</span></span><button type="submit" class="btn-quiet">Add a pair</button></span></label></form>
        <button type="button" class="linkbtn" data-gyshow="gyPlForm">Add another plate size</button></section>`;return;}
  if(k==='stations'){const gear=e.gear||[];const known=g=>GYM_STATIONS.some(s=>s[2].test(g));const other=gear.map((g,i)=>[g,i]).filter(([g])=>!known(g));
    const TICK='<svg class="ic-s" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
    el.innerHTML=`<p class="ob-lead">Tick what you have.</p>
      <fieldset class="gymwhere"><legend class="sr-only">Machines and stations</legend><div class="obseg two ticks">${GYM_STATIONS.map(([key,lab,re],i)=>{const on=gear.some(g=>re.test(g));return `<button type="button" data-gytick="${i}" aria-pressed="${on}">${on?TICK:''}${lab}</button>`;}).join('')}</div></fieldset>
      ${other.length?`<section><h3 class="scr-h">Also</h3><div class="rowlist">${other.map(([g,i])=>`<div class="rowitem strow"><span class="rowmain"><span class="rowt">${esc(g.charAt(0).toUpperCase()+g.slice(1))}</span></span>${rm('gear',i,g)}</div>`).join('')}</div></section>`:''}
      <form class="gyadd" data-gyform="gear"><label class="sh-fl" for="gyNew">Something else<span class="gyaddrow"><input id="gyNew" autocomplete="off" placeholder="e.g. sled"><button type="submit" class="btn-quiet">Add</button></span></label></form>`;}
}
function renderGymBack(){ // Back inside My gym: an editor returns to the list (focus on its row), the list leaves
  if(gymEdit){gymFocus='#gyo-'+gymEdit;gymEdit=null;renderGym();return true;}return false;}
async function saveEquip(changed){ // `changed`: the kit category you just edited, so a setup guess for it counts as confirmed
  const kitKey={dumbbells:'dumbbells',kettlebells:'kettlebells',bands:'bands',bars:'barbell',plates:'barbell'}[changed];if(kitKey&&EQUIP.unsized)EQUIP.unsized=EQUIP.unsized.filter(k=>k!==kitKey);
  EQUIP.plateKg=(EQUIP.plates||[]).reduce((s,p)=>s+p.kg*p.n,0);
  if((EQUIP.plates||[]).length)EQUIP.microPlateKg=Math.min(...EQUIP.plates.map(p=>p.kg));
  if((EQUIP.bars||[]).length)EQUIP.barKg=Math.max(...EQUIP.bars.map(b=>b.kg));
  EQUIP.dbMaxKg=(EQUIP.dumbbells||[]).length?Math.max(...EQUIP.dumbbells):0;
  await idbPut('kv',{k:'equipment',v:EQUIP});
  if(curView==='gym')renderGym();renderCoach();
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

