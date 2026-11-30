/* ============================ PLANS: open a plan, edit its workouts, flexible days, activities ============================
   A plan is a set of WORKOUTS done in sequence, not on fixed weekdays: Train shows the next
   workout after the last one you finished (`nextWorkout`), so a missed or moved day just
   waits. One plan is the MAIN plan (kv `activePlan`, `PROG`); every other plan can still be
   opened, edited and started from ("Do something else today"). Things that aren't a logged
   workout (a walk, a run, golf) are ACTIVITIES: records in the `workouts` store with
   `kind:'activity'` (so they sync) carrying minutes + an estimated calorie burn. */

/* ---- titles: weekdays are not part of a workout's name any more ---- */
const WD_RE=/\s*\((?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*(?:\s*[\/,&+]\s*(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*)*\)\s*$/i;
function dayTitle(t){return String(t||'').replace(WD_RE,'').trim();} // "Day A — Lower + Push (Mon)" → "Day A — Lower + Push"
function dayName(t){return dayTitle(t).split('—')[0].trim();}
function daySub(t){return (dayTitle(t).split('—')[1]||'').trim();}
function planById(id){return PLANS.find(p=>p.id===id)||null;}
function isActivity(w){return !!w&&w.kind==='activity';}
function nextDayKeyFor(p){let k;do{k='W'+uid();}while(p.days[k]);return k;} // never reuse a deleted workout's key: its history must not attach to a new workout

/* The next workout in a plan's sequence: the one after the last workout of that plan you
   actually did (at least one done set). Off-plan sessions and activities don't move it. */
function nextWorkout(workouts,plan){
  plan=plan||PROG;const keys=Object.keys((plan&&plan.days)||{});if(!keys.length)return null;
  const mine=sortedWorkouts((workouts||[]).filter(w=>!isActivity(w)&&keys.includes(w.dayKey)&&(w.planId?w.planId===plan.id:(plan.id==='plan-default'||plan.id==='plan-legacy')) // sessions from before plans existed belong to the original plan
    &&doneSets((w.exercises||[]).flatMap(e=>e.sets||[])).length));
  const last=mine[mine.length-1]||null;
  return{key:last?keys[(keys.indexOf(last.dayKey)+1)%keys.length]:keys[0],last};
}

/* ---- plan actions (used by the plan screen) ---- */
async function planRename(id){const p=planById(id);if(!p)return;
  const n=await uiPrompt('Rename this plan',p.name,{label:'Plan name',ok:'Rename'});
  if(n&&n.trim()){p.name=n.trim();await idbPut('plans',p);planRefresh();}}
async function planCopy(id){const p=planById(id);if(!p)return;
  const c=JSON.parse(JSON.stringify(p));c.id='plan-'+uid();c.name=p.name+' (copy)';c.source='custom';c.createdAt=Date.now();delete c.up;delete c.sharedFrom;
  await idbPut('plans',c);await loadProgram();toast('Plan copied');openPlanView(c.id);}
async function planDelete(id){const p=planById(id);if(!p||p.id===PROG.id)return;
  if(!await uiConfirm(`Delete “${p.name}”? Sessions you logged with it are kept.`,{ok:'Delete plan',danger:true}))return;
  await idbDel('plans',id);await loadProgram();toast('Plan deleted');go('train');}
async function planMakeMain(id){if(!planById(id))return;await setActivePlan(id);toast('Main plan: '+PROG.name);planRefresh();renderToday();}
async function planNew(){
  const n=await uiPrompt('New plan','',{label:'Plan name',ok:'Create plan'});if(!n||!n.trim())return;
  const p={id:'plan-'+uid(),name:n.trim(),days:{},schedule:{},source:'custom',createdAt:Date.now()};
  await idbPut('plans',p);await loadProgram();closeModal();openPlanView(p.id);}
function planRefresh(){if(curView==='planview')renderPlanView();else if(curView==='train')renderTrainStart();}

/* ---- plan list (sheet): tap a plan to OPEN it ---- */
function planLibraryModal(){
  openModal(`<div class="mh"><h3>Your plans</h3><button class="x" onclick="closeModal()">✕</button></div>
   <p class="sm muted plnote">Open a plan to see or change its workouts. Your main plan is the one Train follows.</p>
   <div id="plList">${PLANS.map(p=>{const on=p.id===PROG.id;const nd=Object.keys(p.days||{}).length;
     return `<button type="button" class="entry pickrow" data-plan="${esc(p.id)}"><div><div class="n">${esc(p.name)}${on?' <span class="badge">Main plan</span>':''}</div><div class="s">${nd} workout${nd===1?'':'s'}${p.description?' · '+esc(p.description.replace(/,?\s*Mon\/Wed\/Fri/,'')):''}</div></div><span class="chev" aria-hidden="true">›</span></button>`;}).join('')}</div>
   <button type="button" class="btn sec plnew" id="plNew">+ New plan</button>`);
}

/* ---- plan screen (#view-planview) ---- */
let PV=null; // id of the plan on screen
function openPlanView(id){PV=id;closeModal();go('planview');const h=$('#pvTitle');if(h)h.focus({preventScroll:true});}
function renderPlanView(){
  const p=planById(PV);if(!p){go('train');return;}
  const main=p.id===PROG.id;const keys=Object.keys(p.days||{});
  $('#pvTitle').textContent=p.name;
  const id=esc(p.id);
  $('#pvBody').innerHTML=`
   <div class="card pvhead">
     ${main?`<div class="row between"><span class="badge">Main plan</span><span class="sm muted">Train follows this plan</span></div>`
          :`<p class="sm muted pvnote">Not your main plan. You can still start any workout below without switching.</p><button type="button" class="btn" data-planmain="${id}">Make this my main plan</button>`}
     <div class="planacts"><button type="button" class="pillbtn" data-planren="${id}">Rename</button><button type="button" class="pillbtn" data-plandup="${id}">Copy</button><button type="button" class="pillbtn" data-planshare="${id}">Share</button>${!main&&PLANS.length>1?`<button type="button" class="pillbtn" data-plandel="${id}">Delete</button>`:''}</div>
   </div>
   <div class="grp">Workouts · done in this order</div>
   ${keys.length?keys.map((k,i)=>{const d=p.days[k];
     return `<div class="card pvday"><div class="pvday-t">${i+1}. ${esc(dayTitle(d.title))}</div>
       <ol class="pvex">${d.ex.map(e=>`<li><span>${esc(e.name)}</span><span class="muted">${esc(exTargetText(e))}</span></li>`).join('')}</ol>
       <div class="btnrow"><button type="button" class="btn sm" data-startday="${k}" data-startplan="${id}">Start</button><button type="button" class="btn ghost sm" data-editday="${k}" data-editplan="${id}">Edit</button></div></div>`;}).join('')
     :`<div class="empty">No workouts in this plan yet.<br>Add the first one below, then pick its exercises from the library.</div>`}
   <button type="button" class="btn sec pvadd" data-addday data-editplan="${id}">+ Add workout</button>`;
}

/* ---- workout editor (#view-dayedit): name, exercises from the library, edit / move / remove ---- */
let DE=null; // {planId,key,isNew,from,day}
function openDayEdit(planId,key){
  const p=planById(planId||PROG.id);if(!p)return;
  const isNew=!key||!p.days[key];
  DE={planId:p.id,key:isNew?nextDayKeyFor(p):key,isNew,from:curView==='planview'?'planview':'train',
    day:isNew?{title:'Workout '+(Object.keys(p.days).length+1),ex:[]}:JSON.parse(JSON.stringify(p.days[key]))};
  closeModal();go('dayedit');const h=$('#deTitle');if(h)h.focus({preventScroll:true});
}
function deRowHtml(e,i,n){
  return `<div class="card derow"><div class="n">${esc(e.name)}</div>
    <div class="sm muted">${esc(exTargetText(e))}${e.rest?` · rest ${restLabel(e.rest)}`:''}${e.items&&e.items.length?`<br>${esc(itemsLabel(e.items))}`:''}</div>
    <div class="deacts"><button type="button" class="pillbtn" data-deedit="${i}">Edit</button><button type="button" class="pillbtn" data-deup="${i}"${i===0?' disabled':''} aria-label="Move ${esc(e.name)} up">Up</button><button type="button" class="pillbtn" data-dedown="${i}"${i===n-1?' disabled':''} aria-label="Move ${esc(e.name)} down">Down</button><button type="button" class="pillbtn" data-derm="${i}" aria-label="Remove ${esc(e.name)}">Remove</button></div></div>`;
}
function renderDayEdit(){
  const p=DE&&planById(DE.planId);if(!p){go('train');return;}
  const day=DE.day;
  $('#deTitle').textContent=DE.isNew?'New workout':'Edit workout';
  $('#deBody').innerHTML=`
    <p class="sm muted denote">In <b>${esc(p.name)}</b>. Changes save as you make them.</p>
    <label class="fl" for="deName">Workout name</label><input id="deName" value="${esc(dayTitle(day.title))}" autocomplete="off">
    <div class="grp">Exercises</div>
    <div id="deList">${day.ex.length?day.ex.map((e,i)=>deRowHtml(e,i,day.ex.length)).join(''):`<div class="empty">No exercises yet. Add some from the library.</div>`}</div>
    <button type="button" class="btn sec deadd" id="deAdd">+ Add exercise</button>
    ${!DE.isNew&&Object.keys(p.days).length>1?`<button type="button" class="btn danger dedel" id="deDelete">Delete this workout</button>`:''}`;
  $('#deName').oninput=()=>{const v=$('#deName').value.trim();if(v)day.title=v;}; // kept even if the field never blurs or the list re-renders
  $('#deName').onchange=()=>{deSave();};
}
// A workout is stored once it has at least one exercise (an empty one is never written).
async function deSave(){
  const p=DE&&planById(DE.planId);if(!p||!DE.day.ex.length)return false;
  p.days[DE.key]=JSON.parse(JSON.stringify(DE.day));DE.isNew=false;
  await idbPut('plans',p);return true;
}
function planExDefault(name){ // a sensible starting target for an exercise picked from the library
  const c=exFind(name);
  return c&&c.metric==='time'?toolExToProgEx({name,sets:3,secs:30}):toolExToProgEx({name,sets:3,repsMin:8,repsMax:10});
}
async function deAdd(name){
  if(!DE)return;const e=planExDefault(name);DE.day.ex.push(e);await deSave();renderDayEdit();
  toast(`${e.name} added · ${exTargetText(e)}`);
}
async function deMove(i,dir){const a=DE.day.ex,j=i+dir;if(j<0||j>=a.length)return;[a[i],a[j]]=[a[j],a[i]];await deSave();renderDayEdit();
  let b=$(`[data-de${dir<0?'up':'down'}="${j}"]`);if(!b||b.disabled)b=$(`[data-de${dir<0?'down':'up'}="${j}"]`);if(b)b.focus({preventScroll:true});}
async function deRemove(i){
  const a=DE.day.ex;if(a.length===1&&!DE.isNew){toastClear();toast('A workout needs at least one exercise. Add another first, or delete the workout.');return;}
  const gone=a.splice(i,1)[0],pid=DE.planId,key=DE.key;await deSave();renderDayEdit();
  {const f=$('#deAdd');if(f)f.focus({preventScroll:true});}
  toastAction(`${gone.name} removed`,'Undo',async()=>{ // works even after leaving this screen: it restores into the stored workout
    const p=planById(pid),open=DE&&DE.planId===pid&&DE.key===key;
    const list=open?DE.day.ex:(p&&p.days[key]?p.days[key].ex:null);if(!list)return;
    list.splice(Math.min(i,list.length),0,gone);
    if(open){await deSave();renderDayEdit();}else{await idbPut('plans',p);planRefresh();}
    toast(`${gone.name} is back`);});
}
async function deDelete(){
  const p=DE&&planById(DE.planId);if(!p)return;
  if(!await uiConfirm(`Delete “${dayTitle(DE.day.title)}” from this plan? Sessions you logged with it are kept.`,{ok:'Delete workout',danger:true}))return;
  delete p.days[DE.key];for(const a of Object.keys(p.schedule||{}))if(p.schedule[a]===DE.key)delete p.schedule[a];
  await idbPut('plans',p);toast('Workout deleted');DE.day={title:'',ex:[]};deBack();
}
async function deBack(){await deSave();const from=DE&&DE.from;const pid=DE&&DE.planId;DE=null;if(from==='planview'&&planById(pid)){PV=pid;go('planview');}else go('train');}
/* sets / reps / rest for one exercise of the workout being edited */
function deEditModal(i){
  const e=DE&&DE.day.ex[i];if(!e)return;const t=e.tgt||{},mode=e.mode||'reps';
  const num=(id,label,val,ph)=>`<div><label class="fl" for="${id}">${label}</label><input id="${id}" type="number" inputmode="numeric" min="1" value="${val??''}" placeholder="${ph||''}"></div>`;
  const itemsText=(e.items||[]).map(it=>it.name+(it.secs?` ${it.secs}s`:it.reps?` ${it.reps}${it.perSide?' per side':''}`:'')).join('\n');
  openModal(`<div class="mh"><h3>${esc(e.name)}</h3><button class="x" onclick="closeModal()">✕</button></div>
    ${mode==='rounds'?`${num('exRounds','Rounds',t.rounds||3)}
        <label class="fl" for="exItems">Each round (one exercise per line)</label><textarea id="exItems" rows="4" placeholder="Plank 40s&#10;Dead bug 10 per side">${esc(itemsText)}</textarea>`
     :mode==='time'?`<div class="in2">${num('exSets','Sets',t.sets||3)}${num('exSecs','Seconds each',t.secs||30)}</div>`
     :`<div class="in3">${num('exSets','Sets',t.sets||3)}${num('exMin','Reps',t.reps&&t.reps!=='amrap'?t.reps.min:'','8')}${num('exMax','Up to',t.reps&&t.reps!=='amrap'?t.reps.max:'','10')}</div>
       <label class="checkrow"><input type="checkbox" id="exAmrap"${t.reps==='amrap'?' checked':''}>As many reps as possible (AMRAP)</label>
       <label class="checkrow"><input type="checkbox" id="exSide"${e.perSide?' checked':''}>Reps are per side (single leg / arm)</label>`}
    ${num('exRest',mode==='rounds'?'Rest between rounds (seconds)':'Rest between sets (seconds)',e.rest||'')}
    <button type="button" class="btn exsave" id="exSave">Save</button>`);
  {const am=$('#exAmrap');if(am){const sync=()=>{$('#exMin').disabled=$('#exMax').disabled=am.checked;};am.onchange=sync;sync();}} // AMRAP has no rep range
  $('#exSave').onclick=async()=>{
    const v=(id,max)=>{const el=$('#'+id);return el?Math.min(max||999,Math.max(0,Math.round(+el.value||0))):0;}; // whole, non-negative, bounded
    let tgt,items=e.items,perSide=false;
    if(mode==='rounds'){tgt={rounds:v('exRounds',30)||3};items=parseItems($('#exItems').value);if(!items.length){toast('List the exercises in the circuit, one per line');return;}}
    else if(mode==='time')tgt={sets:v('exSets',20)||3,secs:v('exSecs',3600)||30};
    else{perSide=$('#exSide').checked;
      if($('#exAmrap').checked)tgt={sets:v('exSets',20)||3,reps:'amrap'};
      else{const mn=v('exMin',200)||v('exMax',200)||8,mx=Math.max(v('exMax',200)||mn,mn);tgt={sets:v('exSets',20)||3,reps:{min:mn,max:mx}};}}
    const rest=v('exRest',900);
    e.tgt=tgt;e.items=items;e.perSide=perSide;e.target=targetLabel(tgt,perSide?sideWord(e.name):false);
    e.rest=rest||e.rest||defaultRest(e);
    closeModal();await deSave();renderDayEdit();
    {const b=$(`[data-deedit="${i}"]`);if(b)b.focus({preventScroll:true});}
  };
}

/* ---- "Do something else today": another workout (any plan) or an activity ---- */
function otherDayModal(){
  const rows=[];
  for(const p of [PROG,...PLANS.filter(x=>x.id!==PROG.id)])for(const[k,d]of Object.entries(p.days||{}))
    rows.push(`<button type="button" class="entry pickrow" data-startday="${k}" data-startplan="${esc(p.id)}"><div><div class="n">${esc(dayTitle(d.title))}</div><div class="s">${esc(p.name)} · ${d.ex.length} exercise${d.ex.length===1?'':'s'}</div></div><span class="chev" aria-hidden="true">›</span></button>`);
  openModal(`<div class="mh"><h3>Something else today</h3><button class="x" onclick="closeModal()">✕</button></div>
    <p class="sm muted plnote">Your main plan keeps its place: its next workout will still be waiting.</p>
    <div class="grp">Log an activity</div>
    <div class="chips actchips">${ACTIVITIES.map(a=>`<button type="button" class="chip" data-actnew="${a.id}">${a.label}</button>`).join('')}</div>
    <div class="grp">Or do a different workout</div>
    ${rows.join('')||'<p class="sm muted">No workouts yet. Open a plan and add one.</p>'}`);
}

/* ---- activities + calorie estimates ----
   MET values are from the Compendium of Physical Activities (typical moderate effort). The
   estimate is EXTRA energy on top of resting: (MET − 1) × body weight (kg) × hours. Rough by
   nature, so it is shown as "≈" and never changes the calorie target on its own. */
const ACTIVITIES=[
  {id:'walk',label:'Walk',met:3.5},{id:'run',label:'Run',met:9.8},{id:'cycle',label:'Cycle',met:7.5},
  {id:'swim',label:'Swim',met:6},{id:'hike',label:'Hike',met:6},{id:'golf',label:'Golf',met:4.3},
  {id:'sport',label:'Sport',met:6.5},{id:'mobility',label:'Mobility',met:2.3},{id:'other',label:'Other',met:4}];
const EFFORTS=[['easy','Easy',.8],['moderate','Moderate',1],['hard','Hard',1.25]];
const STRENGTH_MET=5; // resistance training, between "moderate" (3.5) and "vigorous" (6)
async function bodyKg(){
  const m=(await idbGetAll('measurements')).filter(x=>x.weight!=null).sort((a,b)=>a.date<b.date?1:-1)[0];
  return +(m&&m.weight)||+(SET&&SET.startWeight)||80;
}
function kcalEst(met,kg,mins,effort){const f=(EFFORTS.find(x=>x[0]===effort)||EFFORTS[1])[2];return Math.max(0,Math.round((met*f-1)*kg*mins/60));}
function workoutKcal(w,kg){ // an activity carries its own number; a strength session is estimated from its length
  if(isActivity(w))return +w.kcal||0;
  return w&&w.mins?kcalEst(STRENGTH_MET,kg,+w.mins,'moderate'):0;
}
async function burntOn(date,list){
  list=list||await idbByDate('workouts',date);if(!list.length)return 0;
  const kg=await bodyKg();return list.reduce((s,w)=>s+workoutKcal(w,kg),0);
}
async function activityModal(id,type){
  const ex=id?await idbGet('workouts',id):null;if(id&&!isActivity(ex))return;
  const kg=await bodyKg();
  const a0=ex?ex.activity:(type||'walk');
  openModal(`<div class="mh"><h3>${ex?'Edit activity':'Log an activity'}</h3><button class="x" onclick="closeModal()">✕</button></div>
    <label class="fl" for="acType">Activity</label><select id="acType">${ACTIVITIES.map(a=>`<option value="${a.id}"${a.id===a0?' selected':''}>${a.label}</option>`).join('')}</select>
    <div class="in2"><div><label class="fl" for="acMins">Minutes</label><input id="acMins" type="number" inputmode="numeric" min="1" value="${ex?ex.mins:''}" placeholder="45"></div>
      <div><label class="fl" for="acEffort">Effort</label><select id="acEffort">${EFFORTS.map(e=>`<option value="${e[0]}"${(ex?ex.effort:'moderate')===e[0]?' selected':''}>${e[1]}</option>`).join('')}</select></div></div>
    <div class="in2"><div><label class="fl" for="acDate">Date</label><input id="acDate" type="date" value="${ex?ex.date:todayStr()}"></div>
      <div><label class="fl" for="acKcal">Calories burnt</label><input id="acKcal" type="number" inputmode="numeric" min="0" value="${ex?ex.kcal:''}"></div></div>
    <p class="sm muted acnote" id="acNote">Estimated from your weight (${rnd(kg)} kg), the time and the effort. Change it if your watch says otherwise.</p>
    <label class="fl" for="acNotes">Note (optional)</label><input id="acNotes" value="${esc(ex?ex.notes||'':'')}" autocomplete="off">
    <button type="button" class="btn exsave" id="acSave">${ex?'Save changes':'Save activity'}</button>
    ${ex?`<button type="button" class="btn danger dedel" id="acDel">Delete this activity</button>`:''}`);
  let touched=!!ex&&!ex.kcalAuto; // a number typed by hand is kept; an estimate keeps following minutes / effort
  const est=()=>{if(touched)return;const a=ACTIVITIES.find(x=>x.id===$('#acType').value),m=+$('#acMins').value||0;$('#acKcal').value=m?kcalEst(a.met,kg,m,$('#acEffort').value):'';};
  ['acType','acMins','acEffort'].forEach(i=>$('#'+i).addEventListener('input',est));
  $('#acKcal').addEventListener('input',()=>{touched=true;});
  $('#acSave').onclick=async()=>{
    const a=ACTIVITIES.find(x=>x.id===$('#acType').value),mins=Math.min(1440,Math.max(0,Math.round(+$('#acMins').value||0)));
    const typed=Math.min(20000,Math.max(0,Math.round(+$('#acKcal').value||0)));
    if(!mins){toast('Enter how many minutes');$('#acMins').focus();return;}
    const rec={id:ex?ex.id:uid(),kind:'activity',activity:a.id,title:a.label,date:$('#acDate').value||todayStr(),ts:ex?ex.ts:Date.now(),
      mins,effort:$('#acEffort').value,kcal:touched&&typed?typed:kcalEst(a.met,kg,mins,$('#acEffort').value),kcalAuto:!(touched&&typed),notes:$('#acNotes').value.trim(),exercises:[]};
    closeModal();await idbPut('workouts',rec);toast(`${a.label} saved · ≈${rec.kcal} kcal`);activityRefresh();
    {const f=$('[data-otherday]');if(f&&curView==='train')f.focus({preventScroll:true});}
  };
  const del=$('#acDel');if(del)del.onclick=async()=>{closeModal();await idbDel('workouts',ex.id);
    toastAction('Activity deleted','Undo',async()=>{await idbPut('workouts',ex);activityRefresh();});activityRefresh();};
}
function activityRefresh(){if(curView==='train'){renderTrainStart();renderWorkoutHistory();}renderToday();}
