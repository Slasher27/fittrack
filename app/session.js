/* ============================ SESSION LOGGER (v3 stage 3 — full screen) ============================
   Replaces the bottom-sheet logger. A session is a VIEW (#view-session): the bottom nav
   hides, the top bar carries ‹ Train · title · Finish, the rest timer is sticky, the
   screen stays awake, and progress auto-saves to kv.woDraft on every input.
   Each exercise block shows: target (with per leg/arm), rest, "Last" and "Best / e1RM"
   from your history, rows in the exercise's own metric (kg × reps · work/rest s ·
   circuit rounds), live beat-last highlighting and PB detection, and a tap-through to
   the exercise's history screen. Finish computes the session's PRs and stores them. */
let SES=null; // {session,lastMap,drafting,bests:{name→bests},workouts,flush(),act:{add,swap,remove,move}}
let SESDONE=null; // summary of the session just finished, shown as a card on Train until closed
let sesFrom='train';

function exitSession(){clearInterval(restInt);const r=$('#restTimer');if(r){r.classList.add('hidden');r.textContent='';}wakeOff();document.body.classList.remove('session-mode');}

async function drawSession(session,lastMap,drafting){
  wakeOn();SESDONE=null;lastMap=lastMap||{};
  clearInterval(restInt);{const r=$('#restTimer');if(r){r.classList.add('hidden');r.textContent='';}} // a rest from an earlier session never shows on this one
  const workouts=await idbGetAll('workouts');
  // sessions saved before modes existed: pull mode/rest/items from today's program
  session.exercises.forEach(ex=>{const pe=progEx(ex.name);if(!ex.mode)ex.mode=pe?.mode||'reps';if(ex.rest==null&&pe)ex.rest=pe.rest;
    if(ex.perSide==null)ex.perSide=pe?pe.perSide:isUnilateral(ex.name);
    if(!ex.items&&pe&&pe.items)ex.items=pe.items;if(pe&&pe.mode==='rounds'&&ex.mode!=='rounds'&&!ex.sets.some(s=>s.weight||s.reps))ex.mode='rounds';});
  const bests={};
  const bestsFor=name=>{if(!bests[name])bests[name]=exerciseBests(exerciseHistory(workouts,name,{before:session.date,excludeId:session.id,ts:session.ts}));return bests[name];};
  SES={session,lastMap,drafting,bests,workouts,bestsFor};
  document.body.classList.add('session-mode');
  $('#sesTitle').innerHTML=`<b>${esc(dayName(session.title))}</b><span class="xs muted">${esc(daySub(session.title))}</span>`;
  $('#sesFinish').textContent=drafting?'Finish':'Save';
  $('#sesBody').innerHTML=`
    <div class="row between" style="gap:10px;margin:2px 0 4px">
      <label class="fl" style="margin:0" for="woDate">Date</label><input id="woDate" type="date" value="${session.date}" style="max-width:190px">
    </div>
    <p class="xs muted" style="margin:0 0 4px">Tick a set when done — it fills in "same as last time", starts the rest, and lights up when you beat it${drafting?' · auto-saves':''}.</p>
    <div id="woBody">${sesBodyHtml()}</div>
    <button type="button" class="btn ghost sesadd" id="woAddEx">+ Add exercise</button>
    <label class="fl" for="woNotes">Session notes</label><textarea id="woNotes" placeholder="Energy, niggles, how it felt…">${esc(session.notes||'')}</textarea>
    <button class="btn" style="margin-top:14px;width:100%" id="woSave">${drafting?'Finish session':'Save changes'}</button>`;
  go('session');
  wireSession();
}
function phFor(ex,si){
  const prev=((SES.lastMap&&SES.lastMap[ex.name])||[])[si]||{};
  const n=v=>+v>0?+v:''; // placeholders are written into attributes: numbers only
  if(ex.mode==='rounds')return{secs:n(prev.secs)};
  if(ex.mode==='time')return{secs:n(prev.secs)||+((String(ex.target).match(/(\d+)\s*s/)||[])[1])||'',rest:n(prev.rest)||n(ex.rest)};
  return{reps:n(prev.reps)};
}
function bestText(b,mode){
  if(!b)return '';
  if(mode==='reps'){if(b.bestW)return `Best: ${b.bestW.w||'bw'} × ${b.bestW.r}${b.bestE?` · e1RM ${b.bestE.e1rm} kg`:''}`;return '';}
  return b.bestSec?`Best: ${b.bestSec.secs} s`:'';
}
function sesBodyHtml(){
  const{session,lastMap,bestsFor}=SES;
  return session.exercises.map((ex,ei)=>{
    const timed=ex.mode==='time',rounds=ex.mode==='rounds';
    const lastAll=lastMap&&lastMap[ex.name];
    const last=lastAll&&lastAll.filter(s=>+s.weight||+s.reps||+s.secs||s.done); // only sets actually done
    let lastTxt='';
    if(last&&last.length){
      if(rounds){const done=last.filter(s=>s.secs||s.done);lastTxt=`Last: ${done.length} round${done.length===1?'':'s'}${done.some(s=>s.secs)?` (${done.map(s=>s.secs?s.secs+'s':'–').join(', ')})`:''}`;}
      else if(timed){const w=[...new Set(last.map(s=>s.secs||'–'))],r=[...new Set(last.map(s=>s.rest||''))].filter(Boolean);
        lastTxt=w.length===1&&r.length<=1?`Last: ${last.length} × ${w[0]}s work${r.length?` / ${r[0]}s rest`:''}`:`Last: ${last.map(s=>`${s.secs||'–'}s${s.rest?`/${s.rest}r`:''}`).join(', ')}`;}
      else lastTxt=`Last: ${last.map(s=>`${s.weight||'–'}×${s.reps||'–'}`).join(', ')}`;
    }
    const b=bestsFor(ex.name);const bt=rounds?'':bestText(b,timed?'time':'reps');
    const adv=last&&!rounds?(timed?timedAdvice(ex,last):progressionAdvice(ex.name,ex.target,last)):null;
    const c=exFind(ex.name);
    return `<div class="exblock" data-ex="${ei}">
      <div class="exhead"><button type="button" class="en exlink" data-exhist="${esc(ex.name)}" aria-label="History for ${esc(ex.name)}">${esc(ex.name)}&nbsp;<span class="chev">›</span></button><button type="button" class="pillbtn exopts" data-exopts="${ei}" aria-label="Options for ${esc(ex.name)}">Options</button><span class="et">${ex.target?`${esc(exTargetText(ex))}`:''}${ex.rest?` · rest ${restLabel(ex.rest)}`:''}</span></div>
      ${rounds&&ex.items&&ex.items.length?`<div class="lasthint">Each round: ${esc(itemsLabel(ex.items))}</div>`:''}
      ${c&&c.cues&&!(last&&last.length)?`<div class="xs muted" style="margin:0 0 6px 34px">${esc(c.cues)}</div>`:''}
      ${lastTxt||bt?`<div class="lasthint">${esc(lastTxt)}${lastTxt&&bt?' · ':''}${esc(bt)}${adv?` — <b>↑ ${esc(adv)}</b>`:''}</div>`:''}
      <div class="setrow${timed?' time':rounds?' rounds':''} sethead"><span class="si">#</span>${timed?'<span>WORK S</span><span>REST S</span>':rounds?'<span>ROUND TIME S (optional)</span>':`<span>KG</span><span>REPS${ex.perSide?' / '+sideWord(ex.name).toUpperCase():''}</span>`}<span></span></div>
      <div class="sets">${ex.sets.map((s,si)=>setRow(ei,si,s,ex,phFor(ex,si))).join('')}</div>
      <div class="prline hidden" data-prline="${ei}"></div>
      <button class="addset" data-addset="${ei}">+ ${timed?'interval':rounds?'round':'set'}</button></div>`;
  }).join('');
}
function setRow(ei,si,s,ex,ph){
  const tick=`<button type="button" class="si${s.done?' on':''}" data-tickset aria-label="Mark set ${si+1} done (starts rest timer)">${si+1}</button>`;
  if(ex&&ex.mode==='rounds')return `<div class="setrow rounds">${tick}<input type="number" inputmode="numeric" placeholder="${ph&&ph.secs?ph.secs:'time s'}" aria-label="Round ${si+1} time, seconds (optional)" value="${s.secs??''}"><button class="del" data-delset aria-label="Remove round ${si+1}">✕</button></div>`;
  if(ex&&ex.mode==='time')return `<div class="setrow time">${tick}<input type="number" inputmode="numeric" placeholder="${ph&&ph.secs?ph.secs:'0'}" aria-label="Interval ${si+1}, work seconds" value="${s.secs??''}"><input type="number" inputmode="numeric" placeholder="${ph&&ph.rest?ph.rest:'0'}" aria-label="Interval ${si+1}, rest seconds" value="${s.rest??''}"><button class="del" data-delset aria-label="Remove interval ${si+1}">✕</button></div>`;
  return `<div class="setrow">${tick}<input type="number" inputmode="decimal" placeholder="0" aria-label="Set ${si+1} weight, kg" value="${s.weight??''}"><input type="number" inputmode="numeric" placeholder="${ph&&ph.reps?ph.reps:'0'}" aria-label="Set ${si+1} reps${ex&&ex.perSide?' per '+sideWord(ex.name):''}" value="${s.reps??''}"><button class="del" data-delset aria-label="Remove set ${si+1}">✕</button></div>`;
}
/* PR check for one row against the exercise's pre-session bests; paints the row + the PR line. */
function paintPR(row,ex,ei){
  const ins=row.querySelectorAll('input');const mode=ex.mode||'reps';
  const s=mode==='time'?{secs:ins[0].value,rest:ins[1].value}:mode==='rounds'?{secs:ins[0].value}:{weight:ins[0].value,reps:ins[1].value};
  const b=SES.bestsFor(ex.name);
  const k=mode==='rounds'||!b.sessions?null:setPR(s,b,mode==='time'?'time':'reps');
  row.classList.toggle('pr',!!k&&k!=='first');
  const line=$(`[data-prline="${ei}"]`);if(!line)return;
  const prs=[...row.parentElement.querySelectorAll('.setrow.pr')];
  if(prs.length){let best=null;for(const r of prs){const i2=r.querySelectorAll('input');const s2=mode==='time'?{secs:i2[0].value}:{weight:i2[0].value,reps:i2[1].value};const k2=setPR(s2,b,mode==='time'?'time':'reps');const rank={weight:3,e1rm:2,time:2,reps:1}[k2]||0;if(!best||rank>best.rank)best={rank,k:k2,s:s2};}
    line.textContent='🏆 PB — '+prLabel(best.k,best.s);line.classList.remove('hidden');}
  else line.classList.add('hidden');
}
function wireSession(){
  const{session,lastMap,drafting}=SES;
  const root=$('#woBody');
  const live=()=>SES&&SES.session===session;
  const collect=()=>{ // DOM → session (single source of truth for save, draft, and redraws)
    session.date=$('#woDate').value;session.notes=$('#woNotes').value.trim();
    session.exercises.forEach((ex,ei)=>{const rows=$$(`[data-ex="${ei}"] .sets .setrow`,root);
      ex.sets=rows.map(r=>{const ins=r.querySelectorAll('input');const done=r.querySelector('[data-tickset]').classList.contains('on');
        return ex.mode==='time'?{secs:ins[0].value,rest:ins[1].value,done}:ex.mode==='rounds'?{secs:ins[0].value,done}:{weight:ins[0].value,reps:ins[1].value,done};});});
  };
  let draftT=null,dirty=false;
  const saveDraft=async()=>{if(!drafting||!live()||!document.body.contains(root))return;collect();dirty=false;await idbPut('kv',{k:'woDraft',v:session});};
  const saveDraftSoon=()=>{if(!drafting)return;session.lastAct=Date.now();dirty=true;clearTimeout(draftT);draftT=setTimeout(saveDraft,400);};
  // leaving the screen (‹ Train, tab hidden) must not lose the last 400 ms of typing
  SES.flush=async()=>{clearTimeout(draftT);if(dirty)await saveDraft();};
  const paintBeat=(row,ex)=>{ // beat-last-session highlight: volt row when this set beats last time's same set
    const sets=row.parentElement;if(!sets.classList.contains('sets'))return;
    const si=[...sets.children].indexOf(row);
    const prev=((lastMap&&lastMap[ex.name])||[])[si];
    const ins=row.querySelectorAll('input');
    if(ex.mode==='time'){const sv=+ins[0].value||0,rv=+ins[1].value||0;
      row.classList.toggle('beat',!!(prev&&sv&&(sv>+(prev.secs||0)||(sv===+(prev.secs||0)&&rv&&+(prev.rest||0)&&rv<+prev.rest))));return;}
    if(ex.mode==='rounds')return;
    const w=+ins[0].value||0,r=+ins[1].value||0;
    row.classList.toggle('beat',!!(prev&&w&&r&&(w>+prev.weight||(w===+prev.weight&&r>+prev.reps))));
  };
  // structural changes (swap / remove / move / delete a set) go: collect → mutate session → redraw
  const redraw=()=>{root.innerHTML=sesBodyHtml();
    session.exercises.forEach((ex,ei)=>$$(`[data-ex="${ei}"] .sets .setrow`,root).forEach(row=>{if(row.querySelector('[data-tickset]').classList.contains('on')){paintBeat(row,ex);paintPR(row,ex,ei);}}));
    saveDraftSoon();};
  const showEx=i=>requestAnimationFrame(()=>{const el=root.querySelector(`[data-ex="${i}"]`);if(!el)return;el.scrollIntoView({block:'center',behavior:reducedMotion()?'auto':'smooth'});
    const b=el.querySelector('[data-exopts]');if(b)b.focus({preventScroll:true});});
  const lastSetsOf=name=>{const h=exerciseHistory(SES.workouts,name,{before:session.date,excludeId:session.id,ts:session.ts});return h.length?h[h.length-1].sets:null;};
  // a session exercise for `name`: from the plan if it is there, else from the catalog; a swap keeps the
  // target/rest/set count of the exercise it replaces; weights prefill from that exercise's own last session
  const newEx=(name,like)=>{
    const c=exFind(name);let pe=progEx(c?c.name:name);
    if(!pe){const k=exKey(name);for(const d of Object.values(PROG.days))for(const e of d.ex)if(!pe&&exKey(e.name)===k)pe=e;}
    const nm=pe?pe.name:c?c.name:name;
    const mode=pe?.mode||(c&&c.metric==='time'?'time':'reps');
    const perSide=pe?!!pe.perSide:isUnilateral(nm);
    let tgt=pe?.tgt,target=pe?.target||'',rest=pe?.rest||(c?c.defaultRest:undefined);const items=pe?.items;
    if(!pe&&like&&like.mode===mode&&mode!=='rounds'){tgt=like.tgt;rest=like.rest||rest;target=tgt?targetLabel(tgt,perSide&&mode==='reps'?sideWord(nm):false):(like.target||'');}
    const prev=lastSetsOf(nm);if(prev&&!lastMap[nm])lastMap[nm]=prev;
    const n=like?Math.max(1,like.sets.length):prev?prev.length:(tgt&&(tgt.rounds||tgt.sets))||3;
    return{name:nm,target,tgt,items,mode,rest,perSide,
      sets:Array.from({length:n},(_,i)=>mode==='time'?{secs:'',rest:''}:mode==='rounds'?{secs:''}:{weight:prev&&prev[i]?prev[i].weight:'',reps:''})};
  };
  SES.act={
    add:name=>{collect();const ex=newEx(name);session.exercises.push(ex);redraw();toast(`${ex.name} added`);showEx(session.exercises.length-1);},
    swap:(ei,name)=>{collect();const old=session.exercises[ei];if(!old)return;const ex=newEx(name,old);session.exercises[ei]=ex;redraw();showEx(ei);
      toastAction(`Swapped to ${ex.name}`,'Undo',()=>{if(!live())return;collect();const i=session.exercises.indexOf(ex);if(i<0)return;session.exercises[i]=old;redraw();});},
    remove:ei=>{collect();const old=session.exercises.splice(ei,1)[0];if(!old)return;redraw();
      toastAction(`${old.name} removed`,'Undo',()=>{if(!live())return;collect();session.exercises.splice(Math.min(ei,session.exercises.length),0,old);redraw();showEx(Math.min(ei,session.exercises.length-1));});},
    move:(ei,dir)=>{const j=ei+dir,a=session.exercises;if(j<0||j>=a.length)return;collect();[a[ei],a[j]]=[a[j],a[ei]];redraw();showEx(j);},
  };
  root.addEventListener('click',e=>{
    const a=e.target.closest('[data-addset]');
    if(a){const ei=+a.dataset.addset;const ex=session.exercises[ei];const setsDiv=root.querySelector(`[data-ex="${ei}"] .sets`);
      const si=setsDiv.children.length;
      setsDiv.insertAdjacentHTML('beforeend',setRow(ei,si,ex.mode==='time'?{secs:'',rest:''}:ex.mode==='rounds'?{secs:''}:{weight:'',reps:''},ex,phFor(ex,si)));
      saveDraftSoon();return;}
    const tk=e.target.closest('[data-tickset]');
    if(tk){const on=tk.classList.toggle('on');
      const row=tk.closest('.setrow');const ex=session.exercises[+tk.closest('[data-ex]').dataset.ex];
      if(on){ // tick = "done as planned": materialize the greyed-in suggestion, then rest
        row.querySelectorAll('input').forEach(inp=>{if(!inp.value&&+inp.placeholder)inp.value=inp.placeholder;});
        // timed exercises rest for THIS interval's rest value (so cutting 20 → 15 s takes effect immediately)
        const rsec=ex.mode==='time'?(+row.querySelectorAll('input')[1].value||ex.rest||30):ex.mode==='rounds'?(ex.rest||45):(ex.rest||90);
        buzz();startRest(rsec);
        paintBeat(row,ex);paintPR(row,ex,+tk.closest('[data-ex]').dataset.ex);}
      saveDraftSoon();return;}
    const d=e.target.closest('[data-delset]');
    if(d){ // remove immediately, offer Undo (no confirm dialog)
      const ei=+d.closest('[data-ex]').dataset.ex,si=[...d.closest('.sets').children].indexOf(d.closest('.setrow'));
      collect();const ex=session.exercises[ei];const gone=ex.sets.splice(si,1)[0];redraw();
      {const ab=root.querySelector(`[data-addset="${ei}"]`);if(ab)ab.focus({preventScroll:true});}
      toastAction(`${ex.mode==='time'?'Interval':ex.mode==='rounds'?'Round':'Set'} ${si+1} removed`,'Undo',()=>{if(!live()||!session.exercises.includes(ex))return;collect();ex.sets.splice(Math.min(si,ex.sets.length),0,gone);redraw();});
      return;}
    const o=e.target.closest('[data-exopts]');if(o){exOptionsModal(+o.dataset.exopts);return;}
  });
  root.addEventListener('input',e=>{
    if(!e.target.matches('.setrow input'))return;
    saveDraftSoon();
    const exEl=e.target.closest('[data-ex]');if(!exEl)return;
    const row=e.target.closest('.setrow');const ex=session.exercises[+exEl.dataset.ex];
    paintBeat(row,ex);paintPR(row,ex,+exEl.dataset.ex);
  });
  $('#woDate').addEventListener('change',saveDraftSoon);
  $('#woNotes').addEventListener('input',saveDraftSoon);
  $('#woAddEx').onclick=()=>exPickModal({title:'Add exercise',onPick:name=>{if(live())SES.act.add(name);}});
  const finish=async()=>{
    clearTimeout(draftT);dirty=false; // a pending draft save must not resurrect the draft after Finish
    collect();
    if(session.planId==='free'&&!doneSets(session.exercises.flatMap(e=>e.sets||[])).length){ // an empty workout with nothing logged leaves no trace
      if(drafting)await idbDel('kv','woDraft');toastClear();toast('Nothing logged, so nothing was saved');SES=null;go('train');return;}
    const prs=sessionPRs(session,SES.workouts);session.prs=prs;
    // length (for the calorie estimate) = start → the last set you logged, so a session left open overnight doesn't count as hours of training
    if(drafting&&session.ts&&session.lastAct&&doneSets(session.exercises.flatMap(e=>e.sets||[])).length){const m=Math.round((session.lastAct-session.ts)/60000);if(m>0)session.mins=Math.min(m,180);}
    delete session.lastAct;
    await idbPut('workouts',session);
    if(drafting)await idbDel('kv','woDraft');
    buzz();toastClear();
    toast(prs.length?`Workout saved · ${prs.length} PB${prs.length>1?'s':''}`:'Workout saved');
    SESDONE=sessionDoneInfo(session,prs,drafting); // summary card on Train (sets, load, PBs, plan changes)
    curDate=session.date;SES=null;go(drafting?'train':'history');renderToday();};
  $('#woSave').onclick=finish;$('#sesFinish').onclick=finish;
  // NOTE: deliberately no saveDraft() here. Merely *opening* a day used to write a
  // draft, so an accidental tap left a phantom "unfinished session" that nagged you.
  // The draft is created by the first real input (keystroke, tick, added set).
}
/* ---------- Exercise options + picker (bottom sheets opened from the logger) ---------- */
function exOptionsModal(ei){
  const ex=SES&&SES.session.exercises[ei];if(!ex)return;const n=SES.session.exercises.length;
  openModal(`<div class="mh"><h3>${esc(ex.name)}</h3><button class="x" onclick="closeModal()">✕</button></div>
    <div class="optlist">
      <button type="button" class="btn ghost" data-opt="swap">Swap for another exercise</button>
      <button type="button" class="btn ghost" data-opt="up"${ei===0?' disabled':''}>Move up</button>
      <button type="button" class="btn ghost" data-opt="down"${ei===n-1?' disabled':''}>Move down</button>
      <button type="button" class="btn danger" data-opt="remove">Remove from this session</button>
    </div>`);
  $('#modalRoot .modal').addEventListener('click',e=>{
    const b=e.target.closest('[data-opt]');if(!b||!SES)return;const o=b.dataset.opt;
    if(o==='swap'){exPickModal({title:`Swap ${ex.name}`,forEx:ex,onPick:name=>{if(SES)SES.act.swap(SES.session.exercises.indexOf(ex),name);}});return;}
    closeModal();
    if(o==='up')SES.act.move(ei,-1);else if(o==='down')SES.act.move(ei,1);else if(o==='remove')SES.act.remove(ei);
  });
}
/* Search the catalog (name, aliases, muscles); what your gym can do comes first. With `forEx`
   and an empty search it lists close alternatives (same pattern + muscle). */
function exPickModal({title,forEx,onPick,exclude,multi,onDone}){ // multi: stays open so several exercises can be added in a row
  const c0=forEx?exFind(forEx.name):null;
  const inSes=new Set(exclude||(SES?SES.session.exercises.map(e=>exIdOf(e.name)):[])); // already in the list being edited
  const addedNow=new Set();let pat='',added=0;
  const pool=Object.values(EXBYID).slice(); // catalog + exercises that exist only in a plan (e.g. a circuit)
  for(const pl of (typeof PLANS!=='undefined'&&PLANS.length?PLANS:[PROG]))for(const d of Object.values((pl&&pl.days)||{}))for(const e of d.ex)if(!exFind(e.name)&&!pool.some(c=>exKey(c.name)===exKey(e.name)))pool.push({id:'name:'+exKey(e.name),name:e.name,primary:[],aliases:[],equipment:[],fromPlan:true});
  const PAT=[['','All'],['squat','Squat'],['hinge','Hinge'],['lunge','Lunge'],['horizontal-push','Push'],['vertical-push','Overhead'],['horizontal-pull','Row'],['vertical-pull','Pull-up'],['core','Core'],['isolation','Isolation'],['carry','Carry'],['conditioning','Conditioning'],['mobility','Mobility']];
  const PLUS='<svg class="ic-s" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>';
  const TICK='<svg class="ic-s" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
  const row=c=>{const miss=exMissing(c),was=inSes.has(c.id),now=addedNow.has(c.id);
    const sub=c.fromPlan?'from your plans':esc((c.primary||[]).join(', '));
    if(was||now)return `<div class="entry pickrow picked"><div><div class="n">${esc(c.name)}</div><div class="s">${now?'Added':'Already in this list'}</div></div><span class="pickmark">${TICK}</span></div>`;
    return `<button type="button" class="entry pickrow" data-pick="${esc(c.name)}"><div><div class="n">${esc(c.name)}</div><div class="s">${sub}${miss.length?`${sub?' · ':''}<span class="warnx">needs ${esc(miss.join(', '))}</span>`:''}</div></div><span class="pickmark">${PLUS}</span></button>`;};
  const byName=(a,b)=>(exAvailable(b)-exAvailable(a))||a.name.localeCompare(b.name);
  const list=q=>{
    q=exKey(q);
    if(!q&&!pat){
      if(c0){const alts=exAlternatives(c0,8).filter(c=>!inSes.has(c.id));
        return alts.length?`<div class="grp">Suggested swaps</div>${alts.map(row).join('')}`:`<p class="sm muted">No close alternatives found. Search, or pick a type above.</p>`;}
      return `<p class="sm muted">Search, or pick a type above to browse ${Object.keys(EXBYID).length} exercises. What your gym can do comes first.</p>`;
    }
    const toks=q?q.split(' '):[];
    const hits=pool.filter(c=>{if(pat&&c.pattern!==pat&&c.region!==pat)return false;
        const hay=exKey(c.name+' '+(c.aliases||[]).join(' ')+' '+(c.primary||[]).join(' '));return toks.every(t=>hay.includes(t));})
      .sort((a,b)=>byName(a,b)).sort((a,b)=>q?(exKey(b.name).startsWith(q)-exKey(a.name).startsWith(q)):0).slice(0,60);
    const exact=!q||pool.some(c=>exKey(c.name)===q)||inSes.has('name:'+q)||addedNow.has('name:'+q); // a name already there is not offered again
    return (hits.length?hits.map(row).join(''):`<p class="sm muted">Nothing in the library matches.</p>`)
      +(exact?'':`<button type="button" class="entry pickrow" data-pickraw><div><div class="n">Use “<span id="pickRawName"></span>”</div><div class="s">Add it under your own name</div></div><span class="pickmark">${PLUS}</span></button>`);
  };
  openModal(`<div class="mh"><h3>${esc(title)}</h3><button class="x" onclick="closeModal()">✕</button></div>
    <label class="fl" for="pickQ">Search exercises</label><input id="pickQ" type="search" autocomplete="off" placeholder="e.g. row, squat, biceps">
    <div class="pickpats" role="group" aria-label="Type of exercise">${PAT.map(([k,l])=>`<button type="button" class="chip${k===''?' on':''}" data-pickpat="${k}" aria-pressed="${k===''}">${l}</button>`).join('')}</div>
    <div id="pickList" class="picklist"></div>
    ${multi?`<button type="button" class="btn pickdone" id="pickDone">Done</button>`:''}`);
  const m=$('#modalRoot .modal'),inp=$('#pickQ'),box=$('#pickList');
  const paint=()=>{box.innerHTML=list(inp.value);const r=$('#pickRawName');if(r)r.textContent=inp.value.trim();};
  inp.addEventListener('input',paint);paint();
  m.addEventListener('click',e=>{
    const pc=e.target.closest('[data-pickpat]');
    if(pc){pat=pc.dataset.pickpat;m.querySelectorAll('[data-pickpat]').forEach(b=>{const on=b===pc;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);});paint();return;}
    const p=e.target.closest('[data-pick]'),raw=e.target.closest('[data-pickraw]');
    if(!p&&!raw)return;const name=p?p.dataset.pick:inp.value.trim();if(!name)return;
    if(!multi){closeModal();onPick(name);return;}
    addedNow.add(exIdOf(name));added++;onPick(name); // the row stays, ticked, so you can see what you added
    $('#pickDone').textContent=`Done · ${added} added`;if(raw)inp.value='';paint();
  });
  if(multi)$('#pickDone').onclick=()=>{closeModal();if(onDone)onDone();};
}
/* ---------- Finish summary (card on Train) + "save today's changes to my plan?" ---------- */
function sessionDoneInfo(session,prs,drafting){
  const sum=sessionSummary(session);
  const mins=+session.mins||0;
  const day=drafting&&PROG&&session.planId===PROG.id&&PROG.days[session.dayKey];
  let diff=null;
  if(day){
    const plan=day.ex.map(e=>exIdOf(e.name)),ses=session.exercises.map(e=>exIdOf(e.name));
    const added=session.exercises.filter(e=>!plan.includes(exIdOf(e.name))).map(e=>e.name);
    const removed=day.ex.filter(e=>!ses.includes(exIdOf(e.name))).map(e=>e.name);
    const reordered=!added.length&&!removed.length&&plan.join('|')!==ses.join('|');
    if(session.exercises.length&&(added.length||removed.length||reordered))diff={added,removed,reordered};
  }
  return{title:dayTitle(session.title),planId:drafting?session.planId:null,dayKey:session.dayKey,exercises:session.exercises,sets:sum.sets,tonnage:sum.tonnage,prs,mins:mins>0&&mins<360?mins:0,diff};
}
function sesDonePlanDay(d){return d&&PROG&&d.planId&&PROG.id===d.planId&&PROG.days[d.dayKey]||null;} // the plan day a finished session belongs to
function sessionDoneCard(){
  const d=SESDONE;if(!d)return '';
  const facts=[`${d.sets} set${d.sets===1?'':'s'}`,d.tonnage?`${fmtKg(d.tonnage)} lifted`:'',d.prs.length?`${d.prs.length} PB${d.prs.length===1?'':'s'}`:'',d.mins?`${d.mins} min`:''].filter(Boolean).join(' · ');
  const df=sesDonePlanDay(d)?d.diff:null; // only while that plan is still the active one
  const parts=df?[df.added.length?`added ${df.added.map(esc).join(', ')}`:'',df.removed.length?`left out ${df.removed.map(esc).join(', ')}`:'',df.reordered?'changed the order':''].filter(Boolean).join('; '):'';
  return `<section class="sesdone" id="sesDone">
    <div class="scr-row"><h3 class="scr-h">Workout saved</h3><button type="button" class="btn-quiet sm" data-sesdone="close">Close</button></div>
    <p class="sesdone-s">${esc(d.title)} · ${facts}</p>
    ${d.prs.length?`<ul class="sesdone-pb">${d.prs.map(p=>`<li><b>${esc(p.name)}</b> · ${esc(p.text)}</li>`).join('')}</ul>`:''}
    ${d.planId==='free'&&d.exercises.length?`<div class="sesdone-plan"><p><b>Want to repeat this workout?</b> Save it as a plan.</p><div class="btnrow"><button type="button" class="btn-quiet" data-sesdone="saveplan">Save as a new plan</button><button type="button" class="btn-quiet" data-sesdone="close">No thanks</button></div></div>`:''}
    ${df?`<div class="sesdone-plan"><p><b>Save today's changes to your plan?</b> You ${parts}.</p><div class="btnrow"><button type="button" class="btn-quiet" data-sesdone="update">Update my plan</button><button type="button" class="btn-quiet" data-sesdone="keep">Keep plan as is</button></div></div>`:''}
  </section>`;
}
async function sessionDoneAction(act){
  const d=SESDONE;if(!d)return;
  if(act==='update'&&d.diff&&sesDonePlanDay(d)){
    const day=sesDonePlanDay(d);const have={};day.ex.forEach(e=>have[exIdOf(e.name)]=e);
    day.ex=d.exercises.map(e=>have[exIdOf(e.name)]||planExFromSession(e)); // kept exercises keep their plan target
    await saveProgram();d.diff=null;toast('Plan updated');
  }else if(act==='saveplan'&&d.planId==='free'){
    const n=await uiPrompt('Save as a new plan','',{label:'Plan name',ok:'Save plan'});if(n==null)return;if(!n.trim()){toast('Give the plan a name');return;}
    const p={id:'plan-'+uid(),name:n.trim(),days:{},schedule:{},source:'custom',createdAt:Date.now()};
    p.days[nextDayKeyFor(p)]={title:n.trim(),ex:d.exercises.map(planExFromSession)};
    await idbPut('plans',p);await loadProgram();d.planId=null;toast('Saved as a plan');
  }else if(act==='keep')d.diff=null;
  else if(act==='close')SESDONE=null;
  renderTrainStart();
}
function planExFromSession(e){ // a plan exercise from what was just logged (target carried over, or derived from the done sets)
  const c=exFind(e.name);const mode=e.mode||'reps';const done=doneSets(e.sets);const n=Math.max(1,e.sets.length);
  let tgt=e.tgt;
  if(!tgt){
    if(mode==='rounds')tgt={rounds:n};
    else if(mode==='time')tgt={sets:n,secs:+(done[0]||{}).secs||30};
    else{const r=done.map(s=>+s.reps).filter(Boolean);tgt={sets:n,reps:{min:r.length?Math.min(...r):8,max:r.length?Math.max(...r):10}};}
  }
  const perSide=mode==='reps'&&!!e.perSide;const eq=c?c.equipment:[];
  const type=c?(eq.includes('barbell')?(c.region==='lower'?'barbell-lower':'barbell-upper'):eq.includes('dumbbell')?'dumbbell':eq.includes('kettlebell')?'kettlebell':eq.includes('band')?'band':c.loadType==='bw'||c.loadType==='bw+'?'bodyweight':'other'):'other';
  const out={name:e.name,tgt,mode,perSide,items:e.items,type,target:targetLabel(tgt,perSide?sideWord(e.name):false)};
  out.rest=e.rest||(c?c.defaultRest:defaultRest(out));
  return out;
}
function restLabel(sec){sec=Math.max(0,Math.round(+sec||0)); // always a number: this text goes into the page unescaped
  return sec>=60?`${Math.floor(sec/60)}:${String(sec%60).padStart(2,'0')}`:`${sec} s`;}
let restInt=null;
function startRest(sec){
  clearInterval(restInt);const el=$('#restTimer');if(!el)return;
  const end=Date.now()+sec*1000; // timestamp-based: survives the phone freezing timers while locked
  const paint=()=>{
    const t=Math.max(0,Math.round((end-Date.now())/1000));
    if(t<=0){clearInterval(restInt);el.classList.add('hidden');buzz();toast('Rest done — next set 💪');return;}
    el.textContent=`⏱ Rest ${Math.floor(t/60)}:${String(t%60).padStart(2,'0')} — tap to skip`;
  };
  el.classList.remove('hidden');paint();
  restInt=setInterval(paint,500);
  el.onclick=()=>{clearInterval(restInt);el.classList.add('hidden');};
}
async function openWorkout(id){const w=await idbGet('workouts',id);if(!w)return toast('That session no longer exists');if(isActivity(w))return activityModal(id);const all=(await idbGetAll('workouts')).filter(x=>!isActivity(x)&&x.dayKey===w.dayKey&&(!x.planId||!w.planId||x.planId===w.planId)&&x.date<w.date).sort((a,b)=>a.date<b.date?1:-1);const lastMap={};if(all[0])all[0].exercises.forEach(e=>lastMap[e.name]=e.sets);drawSession(w,lastMap,false);}
// Screen wake lock: keep the phone awake while a session is open.
// The OS releases the lock whenever the tab is hidden, so re-acquire on return.
let wakeLock=null,wantWake=false;
async function wakeOn(){wantWake=true;if(!('wakeLock'in navigator)||wakeLock)return;try{wakeLock=await navigator.wakeLock.request('screen');wakeLock.addEventListener('release',()=>{wakeLock=null;});}catch(e){wakeLock=null;}}
function wakeOff(){wantWake=false;try{if(wakeLock)wakeLock.release();}catch(e){}wakeLock=null;}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&wantWake)wakeOn();});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&SES&&SES.flush)SES.flush();}); // phones freeze timers when locked

/* ---------- Exercise history screen (#view-exhist) ---------- */
let exhistName=null,exhistFrom='train';
async function renderExHist(name){
  if(name)exhistName=name;name=exhistName;if(!name)return;
  const workouts=await idbGetAll('workouts');
  const hist=exerciseHistory(workouts,name);
  const b=exerciseBests(hist);
  const c=exFind(name);
  const mode=hist.length?hist[hist.length-1].mode:(c&&c.metric==='time'?'time':'reps');
  $('#exhTitle').textContent=c?c.name:name;
  const kpi=(v,l)=>`<div class="kpi"><div class="v">${v}</div><div class="l">${l}</div></div>`;
  const stats=mode==='reps'
    ?[kpi(b.bestW?`${b.bestW.w||'bw'}×${b.bestW.r}`:'–','heaviest set'),kpi(b.bestE?b.bestE.e1rm+' kg':'–','est. 1RM'),kpi(b.bestVol?`${b.bestVol.w}×${b.bestVol.r}`:'–','best volume set'),kpi(hist.length,'sessions')]
    :[kpi(b.bestSec?b.bestSec.secs+' s':'–','longest'),kpi(hist.length,'sessions'),kpi(hist.length?niceDate(hist[hist.length-1].date):'–','last done')];
  const rows=hist.slice().reverse().slice(0,12).map(h=>`<div class="entry" role="button" tabindex="0" data-openwo="${esc(h.woId)}"><div><div class="n">${niceDate(h.date)}</div><div class="s">${h.sets.map(fmtSet).join(' · ')}${h.tonnage?` · ${fmtKg(h.tonnage)}`:''}</div></div><span class="pillbtn">${h.top?(h.top.e1rm!=null?`e1RM ${h.top.e1rm}`:h.top.secs!=null?`${h.top.secs}s`:'✓'):''}</span></div>`).join('');
  $('#exhBody').innerHTML=`
    ${c?`<p class="sm muted" style="margin:0 0 10px">${(c.primary||[]).join(', ')}${c.equipment.filter(t=>t!=='none').length?' · '+c.equipment.join(', '):''}${c.unilateral?` · reps per ${sideWord(c)}`:''}${c.cues?`<br>${esc(c.cues)}`:''}</p>`:''}
    <div class="kpis k${stats.length}">${stats.join('')}</div>
    ${hist.length>1?`<div class="card" style="margin-top:12px"><div class="row between"><b>${mode==='reps'?'Estimated 1RM':'Longest interval'} over time</b><span class="xs muted">${hist.length} sessions</span></div><canvas id="exhChart" height="150" style="width:100%;margin-top:6px"></canvas></div>`:''}
    <h3 style="font-size:var(--fs-body);margin:16px 0 6px">Sessions</h3>
    ${rows||'<div class="empty">Not logged yet — it will show up here after your first session.</div>'}`;
  if(hist.length>1)drawSimpleLine($('#exhChart'),hist.map(h=>({x:h.date,y:h.top?(h.top.e1rm!=null?h.top.e1rm:h.top.secs||0):0})),mode==='reps'?' kg':' s');
}
function drawSimpleLine(canvas,pts,unit){
  if(!canvas||!pts.length)return;
  const dpr=window.devicePixelRatio||1,W=canvas.clientWidth||300,H=150;canvas.width=W*dpr;canvas.height=H*dpr;
  const ctx=canvas.getContext('2d');ctx.scale(dpr,dpr);
  const cs=getComputedStyle(document.documentElement);const line=cs.getPropertyValue('--line').trim()||'#333',brand=cs.getPropertyValue('--brand').trim()||'#D6F62F',muted=cs.getPropertyValue('--muted').trim()||'#888';
  const ys=pts.map(p=>p.y);let lo=Math.min(...ys),hi=Math.max(...ys);if(hi===lo){hi=lo+1;lo=Math.max(0,lo-1);}
  const pad={l:34,r:8,t:8,b:20};const x=i=>pad.l+(pts.length===1?0:(W-pad.l-pad.r)*i/(pts.length-1));const y=v=>pad.t+(H-pad.t-pad.b)*(1-(v-lo)/(hi-lo));
  ctx.strokeStyle=line;ctx.lineWidth=1;ctx.beginPath();for(const v of [lo,(lo+hi)/2,hi]){ctx.moveTo(pad.l,y(v));ctx.lineTo(W-pad.r,y(v));}ctx.stroke();
  ctx.fillStyle=muted;ctx.font='11px system-ui';ctx.textAlign='right';for(const v of [lo,(lo+hi)/2,hi])ctx.fillText(rnd(v)+unit,pad.l-4,y(v)+4);
  ctx.textAlign='center';ctx.fillText(niceDate(pts[0].x),x(0)+20,H-4);ctx.fillText(niceDate(pts[pts.length-1].x),x(pts.length-1)-20,H-4);
  ctx.strokeStyle=brand;ctx.lineWidth=2;ctx.beginPath();pts.forEach((p,i)=>{i?ctx.lineTo(x(i),y(p.y)):ctx.moveTo(x(i),y(p.y));});ctx.stroke();
  ctx.fillStyle=brand;pts.forEach((p,i)=>{ctx.beginPath();ctx.arc(x(i),y(p.y),3,0,Math.PI*2);ctx.fill();});
}
