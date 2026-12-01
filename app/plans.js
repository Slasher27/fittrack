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

/* ---- plan actions ---- */
function planDayCount(p){return Object.keys((p&&p.days)||{}).length;}
async function planRename(id){const p=planById(id);if(!p)return;
  const n=await uiPrompt('Rename this plan',p.name,{label:'Plan name',ok:'Rename'});
  const q=planById(id);if(!q||!n||!n.trim())return; // re-read: a sync may have replaced the object while the dialog was open
  const old=q.name;q.name=n.trim();for(const d of Object.values(q.days||{}))if(d.title===old)d.title=q.name; // a simple plan's list is named after the plan
  await idbPut('plans',q);planRefresh();}
async function planCopy(id){const p=planById(id);if(!p)return;
  const c=JSON.parse(JSON.stringify(p));c.id='plan-'+uid();c.name=p.name+' (copy)';for(const d of Object.values(c.days||{}))if(d.title===p.name)d.title=c.name;c.source='custom';c.createdAt=Date.now();delete c.up;delete c.sharedFrom;
  await idbPut('plans',c);await loadProgram();toast('Plan copied');openPlan(c.id);}
async function planDelete(id){const p=planById(id);if(!p||p.id===PROG.id)return;
  if(!await uiConfirm(`Delete “${p.name}”? Sessions you logged with it are kept.`,{ok:'Delete plan',danger:true}))return;
  await idbDel('plans',id);await loadProgram();toast('Plan deleted');go('train');}
async function planMakeMain(id){if(!planById(id))return;await setActivePlan(id);toast('Main plan: '+PROG.name);planRefresh();renderToday();}
async function planNew(){
  const n=await uiPrompt('New plan','',{label:'Plan name',ok:'Create plan'});if(n==null)return;if(!n.trim()){toast('Give the plan a name');return;}
  const p={id:'plan-'+uid(),name:n.trim(),days:{},schedule:{},source:'custom',createdAt:Date.now()};
  await idbPut('plans',p);await loadProgram();openPlan(p.id);}
function planRefresh(){if(curView==='planview')renderPlanView();else if(curView==='dayedit')renderDayEdit();else if(curView==='train')renderTrainStart();}

/* ---- opening a plan ----
   A plan with several days opens on its list of days (#view-planview). A plan with one day,
   or none yet, opens straight on its exercises (#view-dayedit): for a simple plan like
   "Mobility" the plan IS the list of exercises, there is no "add a workout" step. */
let PV=null; // id of the multi-day plan on screen
function openPlan(id){
  const p=planById(id);if(!p)return;closeModal();const keys=Object.keys(p.days||{});
  if(keys.length>1){PV=p.id;go('planview');const h=$('#pvTitle');if(h)h.focus({preventScroll:true});}
  else openDayEdit(p.id,keys[0]||null);
}
function lastDoneDate(workouts,p,key){
  const w=sortedWorkouts(workouts.filter(x=>!isActivity(x)&&x.dayKey===key&&(x.planId?x.planId===p.id:(p.id==='plan-default'||p.id==='plan-legacy'))&&doneSets((x.exercises||[]).flatMap(e=>e.sets||[])).length)).pop();
  return w?w.date:null;
}
async function renderPlanView(){
  const p=planById(PV);if(!p){go('train');return;}
  const keys=Object.keys(p.days||{});if(keys.length<2){openPlan(p.id);return;}
  const main=p.id===PROG.id,id=esc(p.id),workouts=await idbGetAll('workouts'),nx=nextWorkout(workouts,p);
  $('#pvTitle').textContent=p.name;
  $('#pvBody').innerHTML=`
    ${p.description?`<p class="scr-note">${esc(p.description.replace(/,?\s*Mon\/Wed\/Fri/,''))}</p>`:''}
    <p class="scr-note">${main?'Your main plan. You do its days in order, whichever days of the week you train.':'You do its days in order, whichever days of the week you train.'}</p>
    <h3 class="scr-h">Days</h3>
    <div class="rowlist">${keys.map(k=>{const d=p.days[k],last=lastDoneDate(workouts,p,k),next=k===nx.key;
      return `<button type="button" class="rowitem pvday" data-editday="${esc(k)}" data-editplan="${id}"><span class="rowmain"><span class="rowt">${esc(dayTitle(d.title))}</span><span class="rows${next?' on':''}">${d.ex.length} exercise${d.ex.length===1?'':'s'}${next?' · next':last?` · done ${dateInText(last)}`:''}</span></span><span class="chev" aria-hidden="true">›</span></button>`;}).join('')}</div>
    <button type="button" class="btn-quiet" data-addday data-editplan="${id}">Add a day</button>
    ${main?'':`<button type="button" class="btn-quiet" data-planmain="${id}">Make this my main plan</button>`}
    <p class="scr-note">Tap a day to see or change its exercises.</p>`;
  const draft=(await idbGet('kv','woDraft'))?.v,mine=draft&&(draft.planId||PROG.id)===p.id&&p.days[draft.dayKey];
  $('#pvBar').innerHTML=mine?`<button type="button" class="btn" data-resumedraft>Resume ${esc(dayName(p.days[draft.dayKey].title))}</button>`
    :`<button type="button" class="btn" data-startday="${esc(nx.key)}" data-startplan="${id}">Start ${esc(dayName(p.days[nx.key].title))}</button>`;
  if(main)renderAdaptCard('#trainAdapt');else $('#trainAdapt').innerHTML='';
}

/* ---- one list of exercises (#view-dayedit): a simple plan, or one day of a bigger plan ---- */
let DE=null; // {planId,key,isNew,day}
function openDayEdit(planId,key){
  const p=planById(planId||PROG.id);if(!p)return;
  const isNew=!key||!p.days[key],n=planDayCount(p);
  DE={planId:p.id,key:isNew?nextDayKeyFor(p):key,isNew,
    day:isNew?{title:n?nextDayTitle(p):p.name,ex:[]}:JSON.parse(JSON.stringify(p.days[key]))};
  closeModal();go('dayedit');const h=$('#deTitle');if(h)h.focus({preventScroll:true});
}
function nextDayTitle(p){const ts=Object.values(p.days||{}).map(d=>dayName(d.title)),n=ts.length;
  if(n&&ts.every(t=>/^Day [A-Z]$/.test(t))){for(const c of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')if(!ts.includes('Day '+c))return 'Day '+c;}
  return 'Day '+(n+1);}
function deIsSingle(p){return planDayCount(p)===0||(planDayCount(p)===1&&!!p.days[DE.key]);} // this screen is the whole plan
function renderDayEdit(){
  const p=DE&&planById(DE.planId);if(!p){go('train');return;}
  if(p.days[DE.key]){DE.day=JSON.parse(JSON.stringify(p.days[DE.key]));DE.isNew=false;} // always from what is stored
  else if(!DE.isNew){deLeave();return;} // the day was deleted elsewhere (another device, the Coach)
  const day=DE.day,single=deIsSingle(p);
  $('#deTitle').textContent=single?p.name:dayTitle(day.title);
  $('#deBody').innerHTML=`
    ${single?(p.description?`<p class="scr-note">${esc(p.description.replace(/,?\s*Mon\/Wed\/Fri/,''))}</p>`:''):`<p class="scr-note">${esc(p.name)}</p>`}
    <h3 class="scr-h">Exercises</h3>
    ${day.ex.length?`<div class="rowlist" id="deList">${day.ex.map((e,i)=>`<button type="button" class="rowitem" data-deedit="${i}"><span class="rowmain"><span class="rowt">${esc(e.name)}</span><span class="rows">${esc(exTargetText(e))}${e.rest?` · rest ${restLabel(e.rest)}`:''}${e.items&&e.items.length?` · ${esc(itemsLabel(e.items))}`:''}</span></span><span class="chev" aria-hidden="true">›</span></button>`).join('')}</div>`
      :`<p class="scr-empty" id="deList">No exercises yet. Choose them from the library.</p>`}
    <button type="button" class="${day.ex.length?'btn-quiet':'btn'}" id="deAdd">Add exercises</button>
    ${single&&p.id!==PROG.id&&day.ex.length?`<button type="button" class="btn-quiet" data-planmain="${esc(p.id)}">Make this my main plan</button>`:''}
    ${day.ex.length?`<p class="scr-note">Tap an exercise to change its sets, reps or rest, move it, or remove it.</p>`:''}`;
  $('#deBar').innerHTML=day.ex.length?`<button type="button" class="btn" id="deStart">Start this workout</button>`:'';
  if(p.id===PROG.id&&single&&day.ex.length)renderAdaptCard('#deAdapt');else $('#deAdapt').innerHTML=''; // kit warning once per plan (multi-day plans show it on the days screen)
}
// Called after every edit (never on merely opening or leaving). Stored once the list has an exercise.
async function deSave(){
  const p=DE&&planById(DE.planId);if(!p||!DE.day.ex.length)return false;
  if(!p.days[DE.key]){const ks=Object.keys(p.days);if(ks.length===1&&p.days[ks[0]].title===p.name)p.days[ks[0]].title='Day 1';} // a simple plan gaining a second day: its list becomes "Day 1"
  p.days[DE.key]=JSON.parse(JSON.stringify(DE.day));DE.isNew=false;
  await idbPut('plans',p);return true;
}
function planExDefault(name){ // a sensible starting target for an exercise picked from the library
  const c=exFind(name);
  if(c&&c.metric==='time')return toolExToProgEx({name,sets:3,secs:30});
  if(c&&(c.pattern==='mobility'||c.region==='mobility'))return toolExToProgEx({name,sets:2,repsMin:10,repsMax:10,rest:30}); // a drill, not a lift
  return toolExToProgEx({name,sets:3,repsMin:8,repsMax:10});
}
function dePick(){if(!DE)return;exPickModal({title:'Add exercises',multi:true,exclude:DE.day.ex.map(e=>exIdOf(e.name)),onPick:deAdd,onDone:()=>{const b=$('#deAdd');if(b)b.focus({preventScroll:true});}});}
async function deAdd(name){
  if(!DE)return;const e=planExDefault(name);DE.day.ex.push(e);await deSave();renderDayEdit();
  toast(`${e.name} added · ${exTargetText(e)}`);
}
async function deMove(i,dir){const a=DE.day.ex,j=i+dir;if(j<0||j>=a.length)return;[a[i],a[j]]=[a[j],a[i]];await deSave();renderDayEdit();
  const b=$(`[data-deedit="${j}"]`);if(b)b.focus({preventScroll:true});}
async function deRemove(i){
  const p=planById(DE.planId),a=DE.day.ex,pid=DE.planId,key=DE.key,title=DE.day.title,single=deIsSingle(p);
  if(a.length===1&&!single){toastClear();toast('A day needs at least one exercise. Add another first, or delete the day from the menu.');return;} // deleting a day would change the order you train in
  const gone=a.splice(i,1)[0];let sched=null;
  if(a.length)await deSave();
  else if(p.days[key]){ // a simple plan emptied: its (only) list goes, and comes back with Undo
    sched=Object.keys(p.schedule||{}).filter(w=>p.schedule[w]===key);delete p.days[key];for(const w of sched)delete p.schedule[w];await idbPut('plans',p);DE.isNew=true;}
  renderDayEdit();{const f=$('#deAdd');if(f)f.focus({preventScroll:true});}
  toastAction(`${gone.name} removed`,'Undo',async()=>{ // restores into the STORED plan, so it works after leaving this screen too
    const q=planById(pid);if(!q)return;
    if(!q.days[key]){q.days[key]={title,ex:[]};for(const w of sched||[])q.schedule[w]=key;}
    q.days[key].ex.splice(Math.min(i,q.days[key].ex.length),0,gone);await idbPut('plans',q);
    if(DE&&DE.planId===pid&&DE.key===key)DE.isNew=false;
    planRefresh();toast(`${gone.name} is back`);});
}
async function dayRename(){
  if(!DE)return;const n=await uiPrompt('Rename this day',dayTitle(DE.day.title),{label:'Day name',ok:'Rename'});
  if(DE&&n&&n.trim()){DE.day.title=n.trim();await deSave();renderDayEdit();}
}
async function deDelete(){
  const p=DE&&planById(DE.planId);if(!p)return;
  if(!await uiConfirm(`Delete “${dayTitle(DE.day.title)}” from this plan? Sessions you logged with it are kept.`,{ok:'Delete day',danger:true}))return;
  delete p.days[DE.key];for(const a of Object.keys(p.schedule||{}))if(p.schedule[a]===DE.key)delete p.schedule[a];
  await idbPut('plans',p);toast('Day deleted');deLeave();
}
// Leaving never writes: every edit was saved when it was made, so opening and closing a plan cannot re-stamp it.
function deLeave(){const pid=DE&&DE.planId;DE=null;const p=planById(pid);if(p&&planDayCount(p)>1){PV=pid;go('planview');}else go('train');}
function deBack(){deLeave();}
function deStart(){if(!DE)return;const p=planById(DE.planId);if(!p||!p.days[DE.key])return;startSession(DE.key,null,DE.planId);}
/* one exercise: sets / reps / rest, plus move and remove */
function deEditModal(i){
  const e=DE&&DE.day.ex[i];if(!e)return;const t=e.tgt||{},mode=e.mode||'reps',n=DE.day.ex.length;
  const num=(id,label,val,ph,unit)=>`<label class="sh-fl" for="${id}">${label}<span class="sh-amt small"><input id="${id}" type="number" inputmode="numeric" min="1" value="${val??''}" placeholder="${ph||''}">${unit?`<span class="sh-unit">${unit}</span>`:''}</span></label>`;
  const itemsText=(e.items||[]).map(it=>it.name+(it.secs?` ${it.secs}s`:it.reps?` ${it.reps}${it.perSide?' per side':''}`:'')).join('\n');
  openModal(`${shHead(esc(exDisplay?exDisplay(e.name):e.name),esc(exTargetText(e)))}
    ${mode==='rounds'?`${num('exRounds','Rounds',t.rounds||3)}
        <label class="sh-fl" for="exItems">Each round, one exercise per line<textarea id="exItems" rows="4" placeholder="Plank 40s&#10;Dead bug 10 per side">${esc(itemsText)}</textarea></label>`
     :mode==='time'?`<div class="sh-grid">${num('exSets','Sets',t.sets||3)}${num('exSecs','Each set',t.secs||30,'','s')}</div>`
     :`<div class="sh-grid three">${num('exSets','Sets',t.sets||3)}${num('exMin','Fewest reps',t.reps&&t.reps!=='amrap'?t.reps.min:'','8')}${num('exMax','Most reps',t.reps&&t.reps!=='amrap'?t.reps.max:'','10')}</div>
       <div class="sh-checks"><label class="checkrow"><input type="checkbox" id="exAmrap"${t.reps==='amrap'?' checked':''}>As many reps as you can</label>
       <label class="checkrow"><input type="checkbox" id="exSide"${e.perSide?' checked':''}>Reps are for each side (one leg or arm at a time)</label></div>`}
    ${num('exRest',mode==='rounds'?'Rest between rounds':'Rest between sets',e.rest||'','','s')}
    <button type="button" class="btn sh-go" id="exSave">Save changes</button>
    <div class="exmoves"><button type="button" class="btn-quiet" id="exUp"${i===0?' disabled':''}>Move up</button><button type="button" class="btn-quiet" id="exDown"${i===n-1?' disabled':''}>Move down</button><button type="button" class="btn-quiet danger" id="exRemove">Remove</button></div>`);
  {const m=$('#modalRoot .modal');m.addEventListener('input',()=>{m.dataset.dirty='1';});}
  {const am=$('#exAmrap');if(am){const sync=()=>{$('#exMin').disabled=$('#exMax').disabled=am.checked;};am.onchange=sync;sync();}} // AMRAP has no rep range
  const move=async dir=>{if(apply()===false)return;closeModal();await deMove(i,dir);deEditModal(i+dir);const b=$(dir<0?'#exUp':'#exDown');if(b&&!b.disabled)b.focus();}; // keeps typed values; the sheet follows the exercise
  $('#exUp').onclick=()=>move(-1);
  $('#exDown').onclick=()=>move(1);
  $('#exRemove').onclick=()=>{closeModal();deRemove(i);};
  const apply=()=>{ // the fields → the exercise (false = something is missing)
    const v=(id,max)=>{const el=$('#'+id);return el?Math.min(max||999,Math.max(0,Math.round(+el.value||0))):0;}; // whole, non-negative, bounded
    let tgt,items=e.items,perSide=false;
    if(mode==='rounds'){tgt={rounds:v('exRounds',30)||3};items=parseItems($('#exItems').value);if(!items.length){toast('List the exercises in the circuit, one per line');return false;}}
    else if(mode==='time')tgt={sets:v('exSets',20)||3,secs:v('exSecs',3600)||30};
    else{perSide=$('#exSide').checked;
      if($('#exAmrap').checked)tgt={sets:v('exSets',20)||3,reps:'amrap'};
      else{const mn=v('exMin',200)||v('exMax',200)||8,mx=Math.max(v('exMax',200)||mn,mn);tgt={sets:v('exSets',20)||3,reps:{min:mn,max:mx}};}}
    const rest=v('exRest',900);
    e.tgt=tgt;e.items=items;e.perSide=perSide;e.target=targetLabel(tgt,perSide?sideWord(e.name):false);
    e.rest=rest||e.rest||defaultRest(e);return true;
  };
  $('#exSave').onclick=async()=>{
    if(apply()===false)return;
    closeModal();await deSave();renderDayEdit();
    {const b=$(`[data-deedit="${i}"]`);if(b)b.focus({preventScroll:true});}
  };
}
/* the "more" menu of the plan / day on screen: everything that is not the main action */
function planMenu(){
  const onDay=curView==='dayedit'&&DE;const p=planById(onDay?DE.planId:PV);if(!p)return;
  const main=p.id===PROG.id,id=esc(p.id),single=onDay&&deIsSingle(p),saved=onDay&&!!p.days[DE.key];
  const item=(attr,label,cls)=>`<button type="button" class="btn-quiet${cls?' '+cls:''}" ${attr}>${label}</button>`;
  const dayItems=onDay&&!single?item('data-dayren','Rename this day')+(saved?item('data-daydel','Delete this day','danger'):''):'';
  openModal(`${shHead(esc(p.name))}
    ${dayItems?`<div><h4 class="ms-h">This day: ${esc(dayTitle(DE.day.title))}</h4><div class="optlist">${dayItems}</div></div><h4 class="ms-h">The whole plan</h4>`:''}
    <div class="optlist">
      ${main?'':item(`data-planmain="${id}"`,'Make this my main plan')}
      ${item(`data-planren="${id}"`,'Rename plan')}
      ${single&&saved?item(`data-addday data-editplan="${id}"`,'Add a second day'):''}
      ${item(`data-plandup="${id}"`,'Copy plan')}
      ${item(`data-planshare="${id}"`,'Share plan')}
      ${!main&&PLANS.length>1?item(`data-plandel="${id}"`,'Delete plan','danger'):''}
    </div>`);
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
  let act=ex?ex.activity:(type||'walk'),effort=ex&&ex.effort?ex.effort:'moderate';
  if(!ACTIVITIES.some(a=>a.id===act))act='other';if(!EFFORTS.some(e=>e[0]===effort))effort='moderate'; // an unknown kind from another device
  const day0=ex?ex.date:todayStr();
  openModal(`${shHead(ex?'Change activity':'Log an activity')}
    <fieldset class="sh-meals"><legend>What you did</legend><div class="sh-mealbtns three">${ACTIVITIES.map(a=>`<button type="button" data-acact="${a.id}" aria-pressed="${a.id===act}">${a.label}</button>`).join('')}</div></fieldset>
    ${shAmount('acMins','How long',ex?ex.mins:'','min','1')}
    <fieldset class="sh-meals"><legend>How hard</legend><div class="sh-mealbtns three">${EFFORTS.map(e=>`<button type="button" data-aceff="${e[0]}" aria-pressed="${e[0]===effort}">${e[1]}</button>`).join('')}</div></fieldset>
    <label class="sh-fl" for="acKcal">Calories burnt<span class="sh-amt small"><input id="acKcal" type="number" inputmode="numeric" min="0" value="${ex?ex.kcal:''}" aria-describedby="acNote"><span class="sh-unit">kcal</span></span></label>
    <p class="sh-note" id="acNote">An estimate from your weight (${rnd(kg)} kg), how long and how hard. If your watch says otherwise, type its number.</p>
    <label class="sh-datel${day0===todayStr()?' hidden':''}" for="acDate" id="acDateWrap">Day<input id="acDate" type="date" value="${day0}" max="${todayStr()}"></label>
    <label class="sh-fl" for="acNotes">Note, if you want one<input id="acNotes" value="${esc(ex?ex.notes||'':'')}" autocomplete="off"></label>
    <button type="button" class="btn sh-go" id="acSave">${ex?'Save changes':'Save activity'}</button>
    <div class="sh-links">${day0===todayStr()?`<button type="button" class="linkbtn" id="acDayBtn">It was another day</button>`:'<span></span>'}${ex?`<button type="button" class="linkbtn danger" id="acDel">Delete this activity</button>`:''}</div>`);
  const m=$('#modalRoot .modal');
  let touched=!!ex&&!ex.kcalAuto; // a number typed by hand is kept; an estimate keeps following the time and effort
  const est=()=>{if(touched)return;const a=ACTIVITIES.find(x=>x.id===act),mins=+$('#acMins').value||0;$('#acKcal').value=mins?kcalEst(a.met,kg,mins,effort):'';};
  m.addEventListener('click',e=>{const a=e.target.closest('[data-acact]'),f=e.target.closest('[data-aceff]');const b=a||f;if(!b)return;
    const sel=a?'[data-acact]':'[data-aceff]';m.querySelectorAll(sel).forEach(x=>x.setAttribute('aria-pressed',x===b));
    if(a)act=a.dataset.acact;else effort=f.dataset.aceff;m.dataset.dirty='1';est();});
  $('#acMins').addEventListener('input',()=>{m.dataset.dirty='1';est();});
  const note=()=>{$('#acNote').textContent=touched?'Your own number. Clear it to go back to the estimate.':`An estimate from your weight (${rnd(kg)} kg), how long and how hard. If your watch says otherwise, type its number.`;};
  $('#acKcal').addEventListener('input',()=>{touched=!!$('#acKcal').value;m.dataset.dirty='1';note();});note();
  ['acDate','acNotes'].forEach(i=>$('#'+i).addEventListener('input',()=>{m.dataset.dirty='1';}));
  $('#acMins').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('#acSave').click();}});
  {const db=$('#acDayBtn');if(db)db.onclick=()=>{$('#acDateWrap').classList.remove('hidden');db.classList.add('hidden');$('#acDate').focus();};}
  if(!ex)shFocus('acMins');
  $('#acSave').onclick=async()=>{
    const a=ACTIVITIES.find(x=>x.id===act),mins=Math.min(1440,Math.max(0,Math.round(+$('#acMins').value||0)));
    const typed=Math.min(20000,Math.max(0,Math.round(+$('#acKcal').value||0)));
    if(!mins){toast('Enter how many minutes');$('#acMins').focus();return;}
    const rec={id:ex?ex.id:uid(),kind:'activity',activity:a.id,title:a.label,date:$('#acDate').value||todayStr(),ts:ex?ex.ts:Date.now(),
      mins,effort,kcal:touched&&typed?typed:kcalEst(a.met,kg,mins,effort),kcalAuto:!(touched&&typed),notes:$('#acNotes').value.trim(),exercises:[]};
    closeModal();await idbPut('workouts',rec);toast(`${a.label} saved, about ${rec.kcal} kcal`);await activityRefresh();
    {const f=$('#actLog');if(f&&curView==='train')f.focus({preventScroll:true});}
  };
  const del=$('#acDel');if(del)del.onclick=async()=>{closeModal();await idbDel('workouts',ex.id);
    toastAction('Activity deleted','Undo',async()=>{await idbPut('workouts',ex);activityRefresh();});activityRefresh();};
}
async function activityRefresh(){if(curView==='train')await renderTrainStart();if(curView==='history')await renderHistory();renderToday();}

/* ---------- Ready-made plans (2026-12-01, canvas row 12) ----------
   A short list anyone can start from. Adding one makes YOUR copy (source 'ready'), fitted to your gym:
   an exercise your kit can't do is swapped for the closest one it can (same idea as My gym's "Swap"). */
const READY_PLANS=[
 {id:'barbell',name:'Full body, barbell',freq:'3 days a week',mins:60,desc:'Three full-body days built on the squat, bench press, deadlift and overhead press.'},
 {id:'dumbbell',name:'Full body, dumbbells',freq:'3 days a week',mins:45,desc:'Three full-body days with dumbbells and a bench. Good for a home gym.',days:{
   A:['Day A',[['DB Goblet Squat','3 × 10–12',90],['DB Bench Press','3 × 8–10',90],['DB Row','3 × 10',75],['DB Romanian Deadlift','3 × 10',90],['DB Shoulder Press','3 × 10',75],['Plank','3 × 40s',45]]],
   B:['Day B',[['DB Split Squat','3 × 10',75],['Incline DB Press','3 × 10',90],['DB Row','3 × 12',75],['Glute Bridge','3 × 12',60],['DB Curl','3 × 12',60],['Triceps Kickback','3 × 12',60]]],
   C:['Day C',[['DB Squat','3 × 10',90],['DB Floor Press','3 × 10',90],['DB Romanian Deadlift','3 × 12',90],['Incline Rear-delt Fly','3 × 15',60],['DB Shrug','3 × 12',60],['Dead Bug','3 × 10',45]]]}},
 {id:'upperlower',name:'Upper and lower',freq:'4 days a week',mins:50,desc:'Two upper-body and two lower-body days. Good for building strength once full body feels easy.',days:{
   A:['Upper A',[['Bench Press','4 × 6–8',120],['Barbell Row','4 × 8–10',90],['Overhead Press','3 × 8–10',90],['Lat Pulldown','3 × 10–12',75],['DB Curl','3 × 10–12',60]]],
   B:['Lower A',[['Back Squat','4 × 5',150],['Romanian Deadlift','3 × 8–10',90],['DB Split Squat','3 × 10',75],['Calf Raise','3 × 15',45],['Hanging Leg Raise','3 × 10–15',60]]],
   C:['Upper B',[['Overhead Press','4 × 6–8',120],['Incline DB Press','3 × 8–10',90],['Pull-ups','3 × 6–10',90],['DB Row','3 × 10',75],['Triceps Pushdown','3 × 12',60]]],
   D:['Lower B',[['Deadlift','4 × 4–5',150],['Front Squat','3 × 6–8',120],['Hip Thrust','3 × 8–10',90],['Calf Raise','3 × 15',45],['Plank','3 × 45s',45]]]}},
 {id:'beginner',name:'Beginner, no equipment',freq:'3 days a week',mins:30,desc:'Three short sessions with your own bodyweight. A good start, or for when you are away from the gym.',days:{
   A:['Day A',[['Bodyweight Squat','3 × 12',60],['Push-up','3 × 8–12',60],['Glute Bridge','3 × 12',60],['Superman Hold','3 × 20s',45],['Plank','3 × 30s',45]]],
   B:['Day B',[['Wall Sit','3 × 30s',60],['Pike Push-up','3 × 6–10',60],['Single-leg Glute Bridge','3 × 10',60],['Bird Dog','3 × 10',45],['Side Plank','3 × 20s',45]]],
   C:['Day C',[['Jump Squat','3 × 10',60],['Diamond Push-up','3 × 6–10',60],['Back Extension','3 × 12',60],['Dead Bug','3 × 10',45],['Mountain Climber','3 × 30s',45]]]}},
 {id:'mobility',name:'Mobility and core',freq:'Any day',mins:20,desc:'One short session for stiff hips, back and shoulders, plus core work. Do it on rest days or after a workout.',days:{
   A:['Mobility and core',[['World’s Greatest Stretch','2 × 5',30],['90/90 Hip Switch','2 × 8',30],['Couch Stretch','2 × 40s',30],['Thoracic Rotation (open book)','2 × 8',30],['Cat–Cow','2 × 10',30],['Dead Bug','3 × 10',45],['Side Plank','3 × 20s',45],['Bird Dog','2 × 10',30]]]}},
];
let readyOpen=null;
// ticked only when this would be their first plan of their own, and never for a rest-day plan
function readyMainDefault(rp){return rp.id!=='mobility'&&!PLANS.some(p=>p.source&&p.source!=='seed'&&!/^plan-(default|legacy)$/.test(p.id));}
// a ready-made plan's days, fitted to your gym: [{key,title,ex:[…]}], plus the swaps made and anything still missing
function readyBuild(rp){
  const src=rp.days?Object.entries(rp.days).map(([k,[title,list]])=>({key:k,title,ex:list.map(([name,target,rest])=>{const e={name,target,rest,...(/\d+\s*s$/.test(target)?{mode:'time'}:{})};normalizeTarget(e);return e;})})) // fresh copies, so normalising here is safe
    :Object.entries(DEFAULT_PROGRAM.days).map(([k,d])=>({key:k,title:dayTitle(d.title),ex:JSON.parse(JSON.stringify(d.ex))}));
  const swaps=[],missing=[];let needsKit=false;
  for(const d of src){const used=new Set(d.ex.map(e=>exIdOf(e.name))); // a day never gets the same exercise twice
    for(const e of d.ex){const c=exFind(e.name);if(!c||e.mode==='rounds')continue;
      if((c.equipment||[]).some(t=>t!=='none'))needsKit=true;
      if(exAvailable(c))continue;
      const alt=exAlternatives(c,16).filter(a=>exAvailable(a)&&!used.has(a.id)&&!READY_HARD.test(a.name)).sort((a,b)=>((b.pattern===c.pattern)-(a.pattern===c.pattern))*2+((b.metric===c.metric)-(a.metric===c.metric)))[0]; // same movement, then same kind (reps/seconds); never an advanced move
      if(alt){swaps.push({from:exDisplay(c.name),to:exDisplay(alt.name),kit:exMissing(c)});e.swappedFrom=c.name;swapExTo(e,alt);used.add(alt.id);
        if(/^bw/.test(alt.loadType||'')&&e.tgt&&e.tgt.reps&&e.tgt.reps.max<8){e.tgt.reps={min:10,max:15};e.target=targetLabel(e.tgt,e.perSide?sideWord(alt):false);}} // bodyweight: higher reps than a barbell 5 × 5
      else{missing.push(exDisplay(c.name));e.needs=exMissing(c);}}}
  const seen=new Set();
  const total=src.reduce((n,d)=>n+d.ex.length,0),needKit=[...new Set(src.flatMap(d=>d.ex.flatMap(e=>e.needs||[])))];
  return{days:src,swaps:swaps.filter(x=>{const k=x.from+'>'+x.to;return !seen.has(k)&&seen.add(k);}),swapCount:swaps.length,missing:[...new Set(missing)],missingCount:missing.length,needKit,total,needsKit};
}
const READY_HARD=/handstand|archer|pistol|shrimp|nordic|dragon|crow|skin the cat|sissy|planche|muscle-up|one-arm/i; // never swapped in for a beginner
const kitWords=ks=>gymListL([...new Set(ks)].map(k=>(typeof KIT_PLAIN!=='undefined'&&KIT_PLAIN[k])||k.replace(/-/g,' ')));
function readyFitText(b){
  const n=b.swapCount,m=b.missingCount,parts=[];
  if(m)parts.push(`Needs ${kitWords(b.needKit)} for ${m} exercise${m===1?'':'s'}`);
  if(n)parts.push(`${n} swapped for you`);
  if(!parts.length)return{t:b.needsKit?'Your gym can do all of it':'Nothing needed',warn:false,score:0};
  return{t:parts.join(' · ')+((n+m)*2>b.total?'. Most of it doesn’t suit your gym':''),warn:true,score:n+m*3};
}
function readyModal(){
  const CHEV='<span class="chev" aria-hidden="true">›</span>';
  openModal(`${shHead('New plan','Start from a ready-made plan. You get your own copy to change.')}
    <div class="rowlist">${READY_PLANS.map(rp=>({rp,f:readyFitText(readyBuild(rp))})).map((x,i,a)=>({...x,best:a.every(y=>y.f.score>=x.f.score)&&a.some(y=>y.f.score>x.f.score)})).map(({rp,f,best})=>{const have=PLANS.some(p=>p.readyId===rp.id);
      return `<button type="button" class="rowitem strow rowtap" data-readyplan="${rp.id}"><span class="rowmain"><span class="rowt">${esc(rp.name)}${best?' <span class="tagpill">Best fit for your gym</span>':''}</span><span class="rows">${esc(rp.freq)} · about ${rp.mins} min${have?' · you have this one':''}</span><span class="rows${f.warn?' readywarn':''}">${f.warn?'<svg class="ic-s" aria-hidden="true"><use href="#i-alert"/></svg> ':''}${esc(f.t)}</span></span>${CHEV}</button>`;}).join('')}</div>
    <div class="sh-links"><button type="button" class="linkbtn" data-planempty>Start an empty plan</button>${coachAvailable()?`<button type="button" class="linkbtn" data-planaskcoach>Ask the coach to build one</button>`:''}</div>`);
}
function renderReady(){
  const rp=READY_PLANS.find(x=>x.id===readyOpen),root=$('#readyBody');if(!rp||!root)return;
  const b=readyBuild(rp);
  const exRow=e=>`<div class="rowitem readyex"><span class="rowmain"><span class="rowt">${esc(exDisplay(e.name))}${e.swappedFrom?` <span class="readyfrom">· instead of ${esc(exDisplay(e.swappedFrom))}</span>`:''}${e.needs?` <span class="readywarn">· needs ${esc(kitWords(e.needs))}</span>`:''}</span><span class="rows">${esc(exTargetText(e))}${e.rest?` · rest ${esc(restLabel(e.rest))}`:''}</span></span></div>`;
  const day=(d,i)=>i===0?`<section>${b.days.length>1?`<h3 class="exh-h">${esc(dayName(d.title))}</h3>`:''}<div class="rowlist">${d.ex.map(exRow).join('')}</div></section>`
    :foodFold(esc(dayName(d.title)),`${d.ex.length} exercises`,`<div class="rowlist">${d.ex.map(exRow).join('')}</div>`);
  root.innerHTML=`<h2 class="notes-h" id="readyH" tabindex="-1">${esc(rp.name)}</h2>
    <p class="ms-lead">${esc(rp.desc)} ${esc(rp.freq)}, about ${rp.mins} minutes.</p>
    ${b.swaps.length||b.missing.length?`<div class="note-box"><svg class="ic-s" aria-hidden="true"><use href="#i-info"/></svg><div><b>${b.missing.length?'Some kit is missing':'Fitted to your gym'}</b><span>${b.swaps.length&&b.swaps.length<=3?b.swaps.map(x=>`${esc(x.from)} becomes ${esc(x.to)}`).join('. ')+'. ':b.swaps.length?`${b.swapCount} exercises swapped for ones your gym can do, marked below. `:''}${b.missing.length?`${b.missingCount} need${b.missingCount===1?'s':''} ${esc(kitWords(b.needKit))}: add it in My gym, or swap them after adding.`:''}</span></div></div>`:''}
    <div class="readydays">${b.days.map(day).join('')}</div>
    ${PLANS.some(p=>p.readyId===rp.id)?`<p class="ms-empty">You already have this plan. Adding it again makes a second copy.</p>`:''}
    <label class="checkrow"><input type="checkbox" id="readyMain"${readyMainDefault(rp)?' checked':''}>Make it my main plan</label>
    <button type="button" class="btn sh-go" id="readyAdd">Add to my plans</button>
    <p class="ms-empty">Your copy is yours: change any exercise, sets or days after adding it.</p>`;
}
async function readyAdd(){
  const rp=READY_PLANS.find(x=>x.id===readyOpen);if(!rp)return;const btn=$('#readyAdd');if(btn.disabled)return;btn.disabled=true;
  try{
  const b=readyBuild(rp),main=$('#readyMain').checked,days={};
  for(const d of b.days){for(const e of d.ex){delete e.swappedFrom;normalizeTarget(e);}days[d.key]={title:d.title,ex:d.ex};}
  const n=PLANS.filter(x=>x.readyId===rp.id).length,p={id:'plan-'+uid(),name:n?`${rp.name} (${n+1})`:rp.name,description:rp.desc,days,schedule:{},source:'ready',readyId:rp.id,createdAt:Date.now()};
  await idbPut('plans',p);await loadProgram();if(main)await setActivePlan(p.id);
  readyOpen=null;await go('train');toast(main?`Now following ${p.name}`:`Added ${p.name} to your plans`);setTimeout(()=>{const r=$(`#plList [data-plan="${p.id}"]`);if(r)r.focus();},150);
  }catch(e){btn.disabled=false;toast('That didn’t save. Try again');}
}
