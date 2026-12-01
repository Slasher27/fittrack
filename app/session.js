/* ============================ WORKOUT RECORDER (rebuilt 2026-11-30) ============================
   A session is a VIEW (#view-session): the app header and bottom nav hide, the top bar
   carries back · title · Finish, the screen stays awake, and every change auto-saves to
   kv.woDraft. ONE exercise is open at a time: its done sets are plain lines, the next set
   has two large fields and one "Set N done" button, later sets are listed as planned.
   Finished exercises and the ones coming up are single rows; tap one to open it.
   The session object is the single source of truth (inputs write into it as you type);
   renderSes() repaints from it. */
let SES=null; // {session,lastMap,drafting,bests:{name→bests},workouts,flush(),act:{add,swap,remove,move}}
let SESDONE=null; // summary of the session just finished, shown as a card on Train until closed
let sesFrom='train';

function exitSession(){restHide();clearInterval(sesClock);wakeOff();document.body.classList.remove('session-mode');}

function sesPlanRowHtml(ex,ei,si){return `<div class="setrow plan" data-si="${si}"><span class="setn">${si+1}</span><span class="setv">${esc(planText(ex,si))}</span></div>`;}
// what a past workout looks like, to tell whether Back has anything to save (re-opening a set and saving it unchanged is not a change)
function sesSig(s){return JSON.stringify([s.date,(s.notes||'').trim(),s.exercises.map(e=>[e.name,e.sets.map(x=>[String(x.weight??''),String(x.reps??''),String(x.secs??''),String(x.rest??''),!!x.done])])]);}
async function drawSession(session,lastMap,drafting){
  wakeOn();SESDONE=null;lastMap=lastMap||Object.create(null);
  restHide(); // a rest from an earlier workout never shows on this one
  const workouts=await idbGetAll('workouts');
  // sessions saved before modes existed: pull mode/rest/items from today's program
  session.exercises.forEach(ex=>{const pe=progEx(ex.name);if(!ex.mode)ex.mode=pe?.mode||'reps';if(ex.rest==null&&pe)ex.rest=pe.rest;
    if(ex.perSide==null)ex.perSide=pe?pe.perSide:isUnilateral(ex.name);
    if(!ex.items&&pe&&pe.items)ex.items=pe.items;if(pe&&pe.mode==='rounds'&&ex.mode!=='rounds'&&!ex.sets.some(s=>s.weight||s.reps))ex.mode='rounds';});
  const bests=Object.create(null);
  const bestsFor=name=>{if(!bests[name])bests[name]=exerciseBests(exerciseHistory(workouts,name,{before:session.date,excludeId:session.id,ts:session.ts}));return bests[name];};
  // a workout saved by the old recorder (or typed but never ticked) has values without a done flag: when you open a
  // PAST workout those are what you did, so they show as done lines, not as "planned"
  if(!drafting)session.exercises.forEach(ex=>ex.sets.forEach(s=>{if(!s.done&&(+s.reps||+s.secs))s.done=true;}));
  SES={session,lastMap,drafting,bests,workouts,bestsFor,cur:0,edit:null,touched:new Set(),wBase:new WeakMap(),from:sesFrom,orig:sesSig(session)};
  SES.cur=Number.isInteger(session.cur)&&session.exercises[session.cur]?session.cur
    :drafting?sesFirstOpen():Math.max(0,session.exercises.findIndex(ex=>ex.sets.length)); // a past workout opens on the first exercise you did
  document.body.classList.add('session-mode');
  $('#sesFinish').textContent=drafting?'Finish':'Save'; // the same word top and bottom
  $('#sesBody').innerHTML=`<div id="woBody"></div>
    <button type="button" class="btn-quiet sesadd" id="woAddEx">Add an exercise</button>
    <details class="sesmore"><summary>Date and notes</summary>
      <label class="fl" for="woDate">Date</label><input id="woDate" type="date" value="${esc(session.date)}">
      <label class="fl" for="woNotes">Notes</label><textarea id="woNotes" placeholder="Energy, niggles, how it felt">${esc(session.notes||'')}</textarea></details>
    <button type="button" class="btn-quiet" id="woSave">${drafting?'Finish':'Save'}</button>`;
  go('session');
  wireSession();renderSes();
  clearInterval(sesClock);sesClock=setInterval(()=>{const m=$('#sesMeta');if(m&&SES)m.textContent=sesMetaText();},30000); // keeps "· 14 min" current
}
let sesClock=null;
function sesFirstOpen(){const xs=SES.session.exercises;const i=xs.findIndex(ex=>ex.sets.some(s=>!s.done));return i<0?Math.max(0,xs.length-1):i;}
function sesActiveSet(ei){ // the set that has the input fields: the one being edited, else the first not done
  const ex=SES.session.exercises[ei];if(!ex)return -1;
  if(SES.edit&&SES.edit.ei===ei&&ex.sets[SES.edit.si])return SES.edit.si;
  return ex.sets.findIndex(s=>!s.done);
}
function sesMetaText(){
  const{session,drafting}=SES,n=session.exercises.length;
  const mins=drafting&&session.ts&&session.date===todayStr()?Math.max(0,Math.round((Date.now()-session.ts)/60000)):null;
  return (n?`Exercise ${Math.min(SES.cur+1,n)} of ${n}`:'No exercises yet')+(mins!=null&&mins>=1&&mins<600?` · ${mins} min`:'')+(session.together?` · with ${togNames(session.together.with)}`:'')+(drafting?'':` · ${niceDate(session.date)}`);
}
function phFor(ex,si){ // what last time suggests for this set (shown as the plan; used when a field is left empty)
  const prev=((SES.lastMap&&SES.lastMap[ex.name])||[])[si]||{};
  const n=v=>+v>0?+v:''; // these go into attributes: numbers only
  if(ex.mode==='rounds')return{secs:n(prev.secs)};
  if(ex.mode==='time')return{secs:n(prev.secs)||+((String(ex.target).match(/(\d+)\s*s/)||[])[1])||'',rest:n(prev.rest)||n(ex.rest)};
  let reps=n(prev.reps);
  if(!reps){const before=ex.sets.slice(0,si).reverse().find(x=>x.done&&+x.reps);reps=before?+before.reps:(ex.tgt&&ex.tgt.reps&&ex.tgt.reps!=='amrap'?+ex.tgt.reps.min||'':'');}
  return{reps};
}
function setText(ex,s){ // a finished set, in words
  if(ex.mode==='time')return `${+s.secs||0} s${+s.rest?` · rest ${+s.rest} s`:''}`;
  if(ex.mode==='rounds')return +s.secs?`${+s.secs} s`:'done';
  return +s.weight?`${+s.weight} kg × ${+s.reps||0}`:`${+s.reps||0} reps`;
}
function planText(ex,si){ // a set still to come
  const ph=phFor(ex,si),s=ex.sets[si];
  if(ex.mode==='time')return ph.secs?`${ph.secs} s planned`:'to do';
  if(ex.mode==='rounds')return 'to do';
  const w=+s.weight,r=+s.reps||+ph.reps;return w?`${w} kg${r?' × '+r:''} planned`:r?`${r} reps planned`:'to do';
}
function lastLine(ex){ // "Last time: 40 kg for 8, 7, 6"
  const all=SES.lastMap&&SES.lastMap[ex.name];const last=all&&all.filter(s=>+s.weight||+s.reps||+s.secs||s.done);
  if(!last||!last.length)return '';
  if(ex.mode==='rounds'){const d=last.filter(s=>s.secs||s.done);return `Last time: ${d.length} round${d.length===1?'':'s'}${d.some(s=>s.secs)?` (${d.map(s=>s.secs?s.secs+' s':'–').join(', ')})`:''}`;}
  if(ex.mode==='time'){const w=[...new Set(last.map(s=>+s.secs||0))];return w.length===1?`Last time: ${last.length} × ${w[0]} s`:`Last time: ${last.map(s=>(+s.secs||0)+' s').join(', ')}`;}
  const ws=[...new Set(last.map(s=>+s.weight||0))];
  return ws.length===1?`Last time: ${ws[0]?ws[0]+' kg for ':''}${last.map(s=>+s.reps||0).join(', ')}${ws[0]?'':' reps'}`:`Last time: ${last.map(s=>`${+s.weight||0}×${+s.reps||0}`).join(', ')}`;
}
const SES_CHECK='<svg class="ic-s sescheck" role="img" aria-label="Done" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
function sesRowHtml(ex,ei,heading){ // an exercise that is not open: one line
  const n=ex.sets.length,done=ex.sets.filter(s=>s.done).length,all=n>0&&done===n;
  const u=ex.mode==='rounds'?'round':ex.mode==='time'?'interval':'set';
  return `${heading&&!all?'<div class="seshead">Coming up</div>':''}<button type="button" class="rowitem sesrow${all?' done':''}" data-ex="${ei}" data-sescur="${ei}">
    ${all?SES_CHECK:''}<span class="rowmain"><span class="rowt en">${esc(ex.name)}</span></span><span class="rows">${all?`${done} ${u}${done===1?'':'s'} done`:done?`${done} of ${n} done`:esc(exTargetText(ex))}</span></button>`;
}
function sesCardHtml(ex,ei){ // the open exercise
  const timed=ex.mode==='time',rounds=ex.mode==='rounds',mode=timed?'time':'reps';
  const b=SES.bestsFor(ex.name),act=sesActiveSet(ei),editing=!!(SES.edit&&SES.edit.ei===ei&&act===SES.edit.si);
  const last=lastLine(ex),all=SES.lastMap&&SES.lastMap[ex.name],lastDone=all&&all.filter(s=>+s.weight||+s.reps||+s.secs||s.done);
  const adv=lastDone&&lastDone.length&&!rounds?(timed?timedAdvice(ex,lastDone):progressionAdvice(ex.name,ex.target,lastDone)):null;
  const c=exFind(ex.name),unit=rounds?'Round':timed?'Interval':'Set',anyDone=ex.sets.some(x=>x.done);
  const drill=c&&(c.pattern==='mobility'||c.region==='mobility'),bw=c&&(c.loadType==='bw'||c.loadType==='bw+'); // a mobility drill has no load; bodyweight moves take ADDED weight
  const shown=(v,p)=>v!==''&&v!=null?v:(p||''); // an untouched field shows what will be logged
  let topPR=null;
  const rows=ex.sets.map((s,si)=>{
    if(si===act){const ph=phFor(ex,si);
      const f=(key,label,val,phv,mode2)=>`<label class="sesfield">${label}<input type="number" inputmode="${mode2}" data-f="${key}" value="${esc(shown(val,phv))}" aria-label="${unit} ${si+1} ${label.toLowerCase()}"></label>`;
      const fields=rounds?f('secs','Round time, seconds (optional)',s.secs,'','numeric')
        :timed?f('secs','Work (seconds)',s.secs,ph.secs,'numeric')+f('rest','Rest (seconds)',s.rest,ph.rest,'numeric')
        :`${drill&&!+s.weight?'':`<label class="sesfield">${bw?'Added weight (kg)':'Weight (kg)'}<input type="number" inputmode="decimal" data-f="weight" value="${esc(s.weight??'')}" placeholder="0" aria-label="Set ${si+1} weight, kg"></label>`}
          <label class="sesfield">${ex.perSide?'Reps per '+sideWord(ex.name):'Reps'}<input type="number" inputmode="numeric" data-f="reps" value="${esc(shown(s.reps,ph.reps))}" aria-label="Set ${si+1} reps${ex.perSide?' per '+sideWord(ex.name):''}"></label>`;
      const steps=!timed&&!rounds&&!drill?`<div class="sessteps"><button type="button" class="btn-quiet sm" data-step="-2.5" aria-label="2.5 kg less">− 2.5 kg</button><button type="button" class="btn-quiet sm" data-step="2.5" aria-label="2.5 kg more">+ 2.5 kg</button></div>`:'';
      const go=timed&&!editing&&SES.drafting?`<button type="button" class="btn sesgo" data-setwork>Start ${+shown(s.secs,ph.secs)||40} s</button><button type="button" class="btn-quiet" data-setdone data-tickset>Interval ${si+1} done</button>`
        :`<button type="button" class="btn sesgo" data-setdone data-tickset>${editing?`Save ${unit.toLowerCase()} ${si+1}`:`${unit} ${si+1} done`}</button>`;
      return `<div class="setrow active" data-si="${si}"><span class="setn">${si+1}</span><div class="sesfields">${fields}</div>${steps}
        ${go}
        <div class="sesacts setdel">${editing?`<button type="button" class="btn-quiet sm" data-setundone>Not done yet</button>`:''}<button type="button" class="linkbtn" data-delset>Remove ${unit.toLowerCase()} ${si+1}</button></div></div>`;}
    if(s.done){const k=rounds||!b.sessions?null:setPR(s,b,mode);const pr=!!k&&k!=='first';
      if(pr){const rank={weight:3,e1rm:2,time:2,reps:1}[k]||0;if(!topPR||rank>topPR.rank)topPR={rank,k,s};}
      return `<button type="button" class="setrow done${pr?' pr':''}" data-setedit="${si}" aria-label="${unit} ${si+1}: ${esc(setText(ex,s))}. Tap to change"><span class="setn">${si+1}</span><span class="setv">${esc(setText(ex,s))}</span>${pr?'<span class="badge">PB</span>':''}${SES_CHECK}</button>`;}
    return sesPlanRowHtml(ex,ei,si);
  }).join('');
  return `<section class="sescard" data-ex="${ei}">
    <div class="sescard-h"><div class="sescard-t">
        <h3 class="sesname-h"><button type="button" class="en exlink sesname" data-exhist="${esc(ex.name)}" aria-label="History for ${esc(ex.name)}">${esc(ex.name)}&nbsp;<span class="chev" aria-hidden="true">›</span></button></h3>
        <div class="sesmeta et">${ex.target?esc(exTargetText(ex)):''}${ex.rest?`${ex.target?' · ':''}rest ${restLabel(ex.rest)}`:''}</div>
        ${rounds&&ex.items&&ex.items.length?`<div class="sesmeta">Each round: ${esc(itemsLabel(ex.items))}</div>`:''}
        ${last?`<div class="sesmeta lasthint">${esc(last)}${adv&&!anyDone?`. ${esc(adv.charAt(0).toUpperCase()+adv.slice(1))}`:''}</div>`:!rounds&&!anyDone&&b&&(timed?b.bestSec:b.bestW)?`<div class="sesmeta">Your best: ${timed?b.bestSec.secs+' s':(b.bestW.w?b.bestW.w+' kg × ':'')+b.bestW.r+(b.bestW.w?'':' reps')}</div>`:''}
      </div><button type="button" class="iconbtn" data-exopts="${ei}" aria-label="Swap, move or remove ${esc(ex.name)}" title="Swap, move or remove"><svg class="ic-s" aria-hidden="true"><use href="#i-more"/></svg></button></div>
    ${!last&&c&&c.cues?`<details class="sescue"><summary>How to do it<span class="chev" aria-hidden="true">›</span></summary><ol>${String(c.cues).split(/(?<=[.!])\s+|;\s+/).map(x=>x.trim()).filter(Boolean).map(x=>`<li>${esc((x.charAt(0).toUpperCase()+x.slice(1)).replace(/[.;]$/,''))}</li>`).join('')}</ol></details>`:''}
    <div class="sets">${rows}</div>
    <div class="prline${topPR?'':' hidden'}" data-prline="${ei}">${topPR?'New personal best · '+esc(prLabel(topPR.k,topPR.s)):''}</div>
    ${act<0&&ex.sets.length?`<p class="sesalldone">All ${unit.toLowerCase()}s done.</p>`:''}
    <button type="button" class="btn-quiet sm" data-addset="${ei}">Add ${unit==='Interval'?'an':'a'} ${unit.toLowerCase()}</button>
  </section>`;
}
function renderSes(){
  if(!SES)return;const xs=SES.session.exercises,root=$('#woBody');if(!root)return;
  if(SES.cur>=xs.length)SES.cur=Math.max(0,xs.length-1);
  $('#sesTitle').innerHTML=`<h2 class="sestitle-h">${esc(dayName(SES.session.title))}</h2><span class="xs muted" id="sesMeta">${esc(sesMetaText())}</span>`;
  const firstLeft=xs.findIndex((ex,i)=>i>SES.cur&&ex.sets.some(s=>!s.done)); // "Coming up" sits above the first later exercise with something left
  root.innerHTML=xs.length?xs.map((ex,ei)=>ei===SES.cur?sesCardHtml(ex,ei):sesRowHtml(ex,ei,ei===firstLeft)).join('')
    :`<p class="scr-empty">No exercises yet. Add the first one below.</p>`;
  const allDone=xs.length>0&&xs.every(ex=>ex.sets.length>0&&ex.sets.every(s=>s.done));
  const sv=$('#woSave');if(sv)sv.className=allDone?'btn':'btn-quiet'; // Finish becomes the main button once everything is done
}
function wireSession(){
  const{session,lastMap,drafting}=SES;
  const root=$('#woBody');
  const live=()=>SES&&SES.session===session;
  const collect=()=>{session.date=$('#woDate').value||session.date;session.notes=$('#woNotes').value.trim();}; // sets are written as you type
  let draftT=null,dirty=false;
  const saveDraft=async()=>{if(!drafting||!live())return;collect();session.cur=SES.cur;dirty=false;await idbPut('kv',{k:'woDraft',v:session});};
  SES.isChanged=()=>{if(!live())return false;collect();return sesSig(session)!==SES.orig;};
  const saveDraftSoon=()=>{if(!drafting)return;session.lastAct=Date.now();dirty=true;clearTimeout(draftT);draftT=setTimeout(saveDraft,400);}; // a past workout is saved by Save, not by a draft
  // leaving the screen (back, tab hidden) must not lose the last 400 ms of typing
  SES.flush=async()=>{clearTimeout(draftT);if(dirty)await saveDraft();};
  const redraw=()=>{renderSes();saveDraftSoon();};
  const focusOn=sel=>requestAnimationFrame(()=>{const el=$(sel,$('#view-session'));if(el)el.focus({preventScroll:true});});
  const showActive=()=>requestAnimationFrame(()=>{const el=root.querySelector('.setrow.active')||$('#woSave');if(el)el.scrollIntoView({block:'center',behavior:reducedMotion()?'auto':'smooth'});}); // the next thing to do stays in view
  const showCur=()=>requestAnimationFrame(()=>{const el=root.querySelector('.sescard');if(el)el.scrollIntoView({block:'start',behavior:reducedMotion()?'auto':'smooth'});});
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
    add:name=>{collect();const ex=newEx(name);session.exercises.push(ex);SES.cur=session.exercises.length-1;SES.edit=null;redraw();toast(`${ex.name} added`);showCur();},
    swap:(ei,name)=>{collect();const old=session.exercises[ei];if(!old)return;const ex=newEx(name,old);session.exercises[ei]=ex;SES.cur=ei;SES.edit=null;redraw();focusOn('[data-exopts]');
      toastAction(`Swapped to ${ex.name}`,'Undo',()=>{if(!live())return;const i=session.exercises.indexOf(ex);if(i<0)return;session.exercises[i]=old;SES.cur=i;SES.edit=null;redraw();});},
    remove:ei=>{collect();const old=session.exercises.splice(ei,1)[0];if(!old)return;if(SES.cur>ei||SES.cur>=session.exercises.length)SES.cur=Math.max(0,SES.cur-1);SES.edit=null;redraw();focusOn('.sescard [data-exopts], #woAddEx');
      toastAction(`${old.name} removed`,'Undo',()=>{if(!live())return;const i=Math.min(ei,session.exercises.length);session.exercises.splice(i,0,old);SES.cur=i;SES.edit=null;redraw();showCur();});},
    move:(ei,dir)=>{const j=ei+dir,a=session.exercises;if(j<0||j>=a.length)return;collect();[a[ei],a[j]]=[a[j],a[ei]];if(SES.cur===ei)SES.cur=j;else if(SES.cur===j)SES.cur=ei;SES.edit=null;redraw();showCur();focusOn('[data-exopts]');},
  };
  const blank=ex=>ex.mode==='time'?{secs:'',rest:''}:ex.mode==='rounds'?{secs:''}:{weight:'',reps:''};
  let lastDone=0;
  const markDone=()=>{
    if(Date.now()-lastDone<350)return; // a double tap must not tick the next set too (the button re-renders under the same finger)
    lastDone=Date.now();
    const ei=SES.cur,ex=session.exercises[ei],si=sesActiveSet(ei);if(!ex||si<0)return;
    const s=ex.sets[si],ph=phFor(ex,si),wasEdit=!!(SES.edit&&SES.edit.ei===ei)||!drafting; // correcting a set, or a past workout: no rest, no moving on
    const empty=v=>v===''||v==null; // an explicit 0 is a value (a failed set), only a blank field takes the planned number
    if(ex.mode==='time'){if(empty(s.secs)&&+ph.secs)s.secs=String(ph.secs);if(empty(s.rest)&&+ph.rest)s.rest=String(ph.rest);}
    else if(ex.mode==='reps'&&empty(s.reps)&&+ph.reps)s.reps=String(ph.reps);
    if(ex.mode==='reps'&&empty(s.reps)){toast('Enter the reps you did');focusOn('.setrow.active input[data-f="reps"]');return;}
    s.done=true;SES.edit=null;
    if(!wasEdit){
      const left=session.exercises.some(e=>e.sets.some(x=>!x.done));
      if(left){ // timed exercises rest for THIS interval's rest value (so cutting 20 → 15 s takes effect at once)
        const rsec=ex.mode==='time'?(empty(s.rest)?(ex.rest||30):+s.rest):ex.mode==='rounds'?(ex.rest||45):(ex.rest||90);
        if(rsec>0)startRest(rsec);}
      buzz();
      // every set of this exercise done → the next exercise with sets left, later ones first, then any you skipped
      if(ex.sets.every(x=>x.done)){const xs=session.exercises,has=e=>e.sets.some(x=>!x.done);
        let n=xs.findIndex((e,i)=>i>ei&&has(e));if(n<0)n=xs.findIndex(has);if(n>=0)SES.cur=n;}
    }
    redraw();
    if(session.exercises.every(e=>e.sets.length&&e.sets.every(x=>x.done))){showActive();focusOn('#woSave');}
    else{showActive();focusOn('[data-setdone]');}
  };
  // a timed interval can run its own clock: Start → counts the work down → marks it done → rest
  const startWork=()=>{
    const ei=SES.cur,ex=session.exercises[ei],si=sesActiveSet(ei);if(!ex||si<0||ex.mode!=='time')return;
    const set=ex.sets[si],secs=+set.secs||+phFor(ex,si).secs||40;
    startRest(secs,'Working',()=>{ // only if that very interval is still the one open (not removed, moved or already done)
      if(!live()||SES.cur!==ei||session.exercises[ei]!==ex||ex.sets[sesActiveSet(ei)]!==set)return;
      set.secs=String(secs);lastDone=0;markDone();});
  };
  root.addEventListener('click',e=>{
    const t=e.target;
    if(t.closest('[data-setwork]')){startWork();return;}
    if(t.closest('[data-setdone]')){markDone();return;}
    const st=t.closest('[data-step]');if(st){const inp=root.querySelector('.setrow.active input[data-f="weight"]');if(inp){inp.value=String(Math.max(0,Math.round(((+inp.value||0)+ +st.dataset.step)*100)/100));inp.dispatchEvent(new Event('input',{bubbles:true}));}return;}
    const cur=t.closest('[data-sescur]');if(cur){SES.cur=+cur.dataset.sescur;SES.edit=null;renderSes();showCur();focusOn('.sesname');return;}
    const ed=t.closest('[data-setedit]');if(ed){SES.edit={ei:SES.cur,si:+ed.dataset.setedit};renderSes();focusOn('.setrow.active input');return;}
    if(t.closest('[data-setundone]')){const ex=session.exercises[SES.cur],si=sesActiveSet(SES.cur);if(ex&&si>=0){ex.sets[si].done=false;SES.edit=null;redraw();focusOn('[data-setdone]');}return;}
    const a=t.closest('[data-addset]');
    if(a){const ex=session.exercises[+a.dataset.addset];const lastS=ex.sets[ex.sets.length-1],ns=blank(ex);
      if(ex.mode==='reps'&&lastS&&+lastS.weight)ns.weight=lastS.weight;ex.sets.push(ns);SES.edit=null;redraw();focusOn('[data-setdone]');return;}
    if(t.closest('[data-delset]')){ // remove at once, offer Undo (no confirm dialog)
      const ei=SES.cur,ex=session.exercises[ei],si=sesActiveSet(ei);if(!ex||si<0)return;
      const gone=ex.sets.splice(si,1)[0],unit=ex.mode==='time'?'Interval':ex.mode==='rounds'?'Round':'Set';SES.edit=null;redraw();focusOn('[data-setdone], [data-addset]');
      toastAction(`${unit} ${si+1} removed`,'Undo',()=>{if(!live()||!session.exercises.includes(ex))return;ex.sets.splice(Math.min(si,ex.sets.length),0,gone);SES.cur=session.exercises.indexOf(ex);SES.edit=null;redraw();});
      return;}
    const o=t.closest('[data-exopts]');if(o){exOptionsModal(+o.dataset.exopts);return;}
  });
  root.addEventListener('input',e=>{ // typing writes straight into the session
    const inp=e.target.closest('.setrow.active input[data-f]');if(!inp)return;
    const ei=SES.cur,ex=session.exercises[ei],si=sesActiveSet(ei);if(!ex||si<0)return;
    const f=inp.dataset.f,cs=ex.sets[si];if(f==='weight'&&!SES.wBase.has(cs))SES.wBase.set(cs,cs.weight);const old=SES.wBase.get(cs);cs[f]=inp.value;SES.touched.add(cs);
    // a new weight carries to the sets still to come that had the same weight (a ramp like 40/45/50 is left alone),
    // unless you already changed those yourself
    if(f==='weight'&&ex.mode==='reps')ex.sets.forEach((x,j)=>{if(j>si&&!x.done&&!SES.touched.has(x)&&(String(x.weight??'')===String(old??'')||x.weight==='')){x.weight=inp.value;
      const pl=root.querySelector(`.setrow.plan[data-si="${j}"]`);if(pl)pl.outerHTML=sesPlanRowHtml(ex,ei,j);}});
    saveDraftSoon();
  });
  root.addEventListener('focusin',e=>{const inp=e.target.closest('.setrow.active input[data-f]');if(inp)requestAnimationFrame(()=>{try{inp.select();}catch(err){}});}); // typing replaces the number
  root.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.closest('.setrow.active input[data-f]')){e.preventDefault();e.target.blur();markDone();}}); // Enter on the keyboard = Set done
  $('#woDate').addEventListener('change',saveDraftSoon);
  $('#woNotes').addEventListener('input',saveDraftSoon);
  $('#woAddEx').onclick=()=>exPickModal({title:'Add exercise',onPick:name=>{if(live())SES.act.add(name);}});
  const finish=async()=>{
    collect();
    const all=session.exercises.flatMap(e=>e.sets||[]),left=all.filter(x=>!x.done&&!(+x.reps||+x.secs)).length,any=doneSets(all).length;
    if(session.planId==='free'&&!any){ // an empty workout with nothing logged leaves no trace
      clearTimeout(draftT);dirty=false;if(drafting)await idbDel('kv','woDraft');toastClear();toast('Nothing logged, so nothing was saved');SES=null;go('train');return;}
    if(drafting&&left&&!await uiConfirm(any?`Finish with ${left} set${left===1?'':'s'} not done? They are left out.`:'Nothing is logged yet. Finish this workout anyway?',{ok:'Finish workout',cancel:'Keep going',safe:true}))return;
    clearTimeout(draftT);dirty=false; // a pending draft save must not resurrect the draft after Finish
    if(drafting)session.exercises.forEach(e=>{e.sets=e.sets.filter(x=>x.done||+x.reps||+x.secs);}); // sets you never did are not part of what you did
    const prs=sessionPRs(session,SES.workouts);session.prs=prs;
    // length (for the calorie estimate) = start → the last set you logged, so a session left open overnight doesn't count as hours of training
    if(drafting&&session.ts&&session.lastAct&&any){const m=Math.round((session.lastAct-session.ts)/60000);if(m>0)session.mins=Math.min(m,180);}
    delete session.lastAct;delete session.cur;
    await idbPut('workouts',session);
    if(drafting)await idbDel('kv','woDraft');
    if(session.together)togFinish(session); // my side's summary for the partner (app/together.js); never blocks the finish
    buzz();toastClear();
    toast(prs.length?`Workout saved · ${prs.length} PB${prs.length>1?'s':''}`:'Workout saved');
    SESDONE=sessionDoneInfo(session,prs,drafting); // summary on Train (sets, load, PBs, plan changes)
    const back=SES.from;SES=null; /* Home stays on the day it was showing (saving an old workout used to move it there) */go(drafting?'train':(back&&$('#view-'+back)?back:'history'));renderToday();};
  SES.finish=finish;
  $('#woSave').onclick=finish;$('#sesFinish').onclick=finish;
  // NOTE: deliberately no saveDraft() here. Merely opening a workout used to write a draft, so an
  // accidental tap left a phantom "unfinished session". The draft is created by the first real input.
}
/* ---------- Exercise options + picker (bottom sheets opened from the logger) ---------- */
function exOptionsModal(ei){
  const ex=SES&&SES.session.exercises[ei];if(!ex)return;const n=SES.session.exercises.length;
  openModal(`${shHead(esc(exDisplay(ex.name)))}
    <div class="optlist">
      <button type="button" class="btn-quiet" data-opt="swap">Swap for another exercise</button>
      <button type="button" class="btn-quiet" data-opt="up"${ei===0?' disabled':''}>Move up</button>
      <button type="button" class="btn-quiet" data-opt="down"${ei===n-1?' disabled':''}>Move down</button>
      <button type="button" class="btn-quiet danger" data-opt="remove">Remove from this workout</button>
    </div>`);
  $('#modalRoot .modal').addEventListener('click',e=>{
    const b=e.target.closest('[data-opt]');if(!b||!SES)return;const o=b.dataset.opt;
    if(o==='swap'){exPickModal({title:`Swap ${exDisplay(ex.name).replace(/^./,c=>c.toLowerCase())}`,forEx:ex,onPick:name=>{if(SES)SES.act.swap(SES.session.exercises.indexOf(ex),name);}});return;}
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
    if(was||now)return `<div class="entry pickrow picked"><div><div class="n">${esc(exDisplay(c.name))}</div><div class="s">${now?'Added':'Already in this list'}</div></div><span class="pickmark">${TICK}</span></div>`;
    return `<button type="button" class="entry pickrow" data-pick="${esc(c.name)}"><div><div class="n">${esc(exDisplay(c.name))}</div><div class="s">${sub}${miss.length?`${sub?' · ':''}<span class="warnx">needs ${esc(miss.join(', '))}</span>`:''}</div></div><span class="pickmark">${PLUS}</span></button>`;};
  const byName=(a,b)=>(exAvailable(b)-exAvailable(a))||a.name.localeCompare(b.name);
  const list=q=>{
    q=exKey(q);
    if(!q&&!pat){
      if(c0){const alts=exAlternatives(c0,8).filter(c=>!inSes.has(c.id));
        return alts.length?`<h4 class="ms-h">Close swaps</h4>${alts.map(row).join('')}`:`<p class="ms-empty">No close swaps found. Search, or pick a type above.</p>`;}
      return `<p class="ms-empty">Search, or pick a type above to browse ${Object.keys(EXBYID).length} exercises. What your kit allows comes first.</p>`;
    }
    const toks=q?q.split(' '):[];
    const hits=pool.filter(c=>{if(pat&&c.pattern!==pat&&c.region!==pat)return false;
        const hay=exKey(c.name+' '+(c.aliases||[]).join(' ')+' '+(c.primary||[]).join(' '));return toks.every(t=>hay.includes(t));})
      .sort((a,b)=>byName(a,b)).sort((a,b)=>q?(exKey(b.name).startsWith(q)-exKey(a.name).startsWith(q)):0).slice(0,60);
    const exact=!q||pool.some(c=>exKey(c.name)===q)||inSes.has('name:'+q)||addedNow.has('name:'+q); // a name already there is not offered again
    return (hits.length?hits.map(row).join(''):`<p class="ms-empty">Nothing in the library matches.</p>`)
      +(exact?'':`<button type="button" class="entry pickrow" data-pickraw><div><div class="n">Use “<span id="pickRawName"></span>”</div><div class="s">Add it under your own name</div></div><span class="pickmark">${PLUS}</span></button>`);
  };
  openModal(`${shHead(esc(title))}
    <label class="sh-fl" for="pickQ">Search exercises<input id="pickQ" type="search" autocomplete="off" placeholder="e.g. row, squat, biceps"></label>
    <div class="pickpats" role="group" aria-label="Type of exercise">${PAT.map(([k,l])=>`<button type="button" class="chip${k===''?' on':''}" data-pickpat="${k}" aria-pressed="${k===''}">${l}</button>`).join('')}</div>
    <div id="pickList" class="picklist"></div>
    ${multi?`<button type="button" class="btn pickdone" id="pickDone">Done</button>`:''}`);
  const m=$('#modalRoot .modal'),inp=$('#pickQ'),box=$('#pickList');
  const paint=()=>{box.innerHTML=list(inp.value);const r=$('#pickRawName');if(r)r.textContent=inp.value.trim();};
  inp.addEventListener('input',paint);paint();shFocus('pickQ');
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
  return{id:session.id,together:!!session.together,title:dayTitle(session.title),planId:drafting?session.planId:null,dayKey:session.dayKey,exercises:session.exercises,sets:sum.sets,tonnage:sum.tonnage,prs,mins:mins>0&&mins<360?mins:0,diff};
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
    ${d.together?`<button type="button" class="linkbtn" data-togdone="${esc(d.id)}">See how you did together</button>`:''}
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
function restHide(){clearInterval(restInt);const el=$('#restTimer');if(el)el.classList.add('hidden');}
function startRest(sec,label,onEnd){ // the bar at the bottom: "Resting 1:32" + Skip; `label`/`onEnd` let a timed interval use it as its work clock
  clearInterval(restInt);const el=$('#restTimer');if(!el)return;
  const end=Date.now()+sec*1000; // timestamp-based: survives the phone freezing timers while locked
  const fmt=t=>`${Math.floor(t/60)}:${String(t%60).padStart(2,'0')}`;
  let over=false;
  const paint=()=>{
    const t=Math.round((end-Date.now())/1000);
    if(t<=0&&!over){over=true;try{if(navigator.vibrate&&!reducedMotion())navigator.vibrate([200,100,200]);}catch(e){}
      if(onEnd){restHide();onEnd();return;}
      el.classList.add('over');$('#restLabel').textContent='Rest over';$('#restSkip').textContent='Hide';}
    $('#restClock').textContent=over?'+'+fmt(Math.min(-t,3599)):fmt(t);
    if(over&&-t>600)restHide(); // ten minutes past: stop counting
  };
  el.classList.remove('hidden','over');$('#restLabel').textContent=label||'Resting';$('#restSkip').textContent=onEnd?'Stop':'Skip rest';paint();
  restInt=setInterval(paint,500);
  $('#restSkip').onclick=restHide;
}
async function openWorkout(id){const w=await idbGet('workouts',id);if(!w)return toast('That workout no longer exists');if(isActivity(w))return activityModal(id);
  if(SES&&SES.drafting&&(curView==='session'||curView==='exhist')){toast('Finish or leave your current workout first');return;} // never swap out a live workout
  if(SES&&!SES.drafting&&SES.session.id!==id&&SES.isChanged&&SES.isChanged()){toast('Save or discard your changes to this workout first');return;} // nor unsaved corrections to a past one
  if(curView==='exhist')exhistKeep=exhistFrom; // Back from this workout returns to the history, which keeps its own way back
  sesFrom=curView==='session'?'history':curView;const all=(await idbGetAll('workouts')).filter(x=>!isActivity(x)&&x.dayKey===w.dayKey&&(!x.planId||!w.planId||x.planId===w.planId)&&x.date<w.date).sort((a,b)=>a.date<b.date?1:-1);const lastMap=w.together?togLastMap(await idbGetAll('workouts'),w):Object.create(null);if(!w.together&&all[0])all[0].exercises.forEach(e=>lastMap[e.name]=e.sets);drawSession(w,lastMap,false);}
// Screen wake lock: keep the phone awake while a session is open.
// The OS releases the lock whenever the tab is hidden, so re-acquire on return.
let wakeLock=null,wantWake=false;
async function wakeOn(){wantWake=true;if(!('wakeLock'in navigator)||wakeLock)return;try{wakeLock=await navigator.wakeLock.request('screen');wakeLock.addEventListener('release',()=>{wakeLock=null;});}catch(e){wakeLock=null;}}
function wakeOff(){wantWake=false;try{if(wakeLock)wakeLock.release();}catch(e){}wakeLock=null;}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&wantWake)wakeOn();});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&SES&&SES.flush)SES.flush();}); // phones freeze timers when locked

/* ---------- Exercise history screen (#view-exhist) ---------- */
let exhistName=null,exhistFrom='train';
/* ---------- Exercise history (rebuilt 2026-12-01 from the approved design, canvas row 9) ----------
   One big number (your best), a chart of the heaviest set (or longest interval) each time, then one
   plain row per session. No stat boxes; the 1-rep max is said in words. Mid-workout it is a peek:
   rows are read-only and nothing here leaves the workout. */
let exhLimit=6,exhistKeep=null,exhRT=null;
const exhKg=n=>String(Math.round((+n||0)*100)/100); // 80, 77.5 (never 80.0)
function exhDate(d){const x=parseD(d);return x.toLocaleDateString(undefined,{day:'numeric',month:'short'})+(x.getFullYear()!==new Date().getFullYear()?' '+x.getFullYear():'');}
function exhDay(d){return parseD(d).toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short'});}
function exhMode(h){return h.mode==='rounds'?'rounds':h.sets.some(s=>+s.reps>0)?'reps':h.sets.some(s=>+s.secs>0)?'time':'reps';}
function exhSets(h,bwType){ // one session's sets, in words: "80 kg × 5, 5, 5, 4" · "45 s × 5, then 40 s × 3, rest 20 s"
  const m=exhMode(h);
  if(m==='reps'){const S=h.sets.filter(s=>+s.reps>0),kg=w=>`${bwType?'+':''}${exhKg(w)} kg`;const ws=[...new Set(S.map(s=>+s.weight||0))];
    if(ws.length===1)return ws[0]?`${kg(ws[0])} × ${S.map(s=>+s.reps).join(', ')}`:`${S.map(s=>+s.reps).join(', ')} reps`;
    return S.map(s=>+s.weight?`${kg(+s.weight)} × ${+s.reps}`:`${+s.reps} reps`).join(', ');}
  const secs=h.sets.map(s=>+s.secs||0).filter(Boolean);if(!secs.length)return `${h.sets.length} round${h.sets.length===1?'':'s'} done`;
  const runs=[];for(const x of secs){const r=runs[runs.length-1];if(r&&r.s===x)r.n++;else runs.push({s:x,n:1});}
  const rests=[...new Set(h.sets.map(s=>+s.rest||0))],rest=rests.length===1&&rests[0]?`, rest ${rests[0]} s`:'';
  return (runs.length===1?`${runs[0].n} × ${runs[0].s} s`:runs.slice(0,3).map(r=>`${r.s} s × ${r.n}`).join(', then ')+(runs.length>3?'…':''))+rest;
}
async function renderExHist(name){
  if(name)exhistName=name;name=exhistName;if(!name)return;
  const workouts=await idbGetAll('workouts');
  const hist=exerciseHistory(workouts,name);
  const c=exFind(name),bwType=!!(c&&/^bw/.test(c.loadType||''));
  const mode=hist.length?exhMode(hist[hist.length-1]):(c&&c.metric==='time'?'time':'reps');
  const same=hist.filter(h=>exhMode(h)===mode),b=exerciseBests(same); // a session logged another way never skews the numbers
  const title=typeof exDisplay==='function'?exDisplay(c?c.name:name):(c?c.name:name);
  $('#exhTitle').textContent=title;
  const live=exhistFrom==='session'&&SES&&SES.drafting;
  {const bk=$('#exhBack');const lab=exhistFrom==='session'&&SES?'Back to the workout':'Back';bk.setAttribute('aria-label',lab);bk.title=lab;}
  const libBtn=c&&!live&&exhistFrom!=='library'?`<button type="button" class="btn-quiet exh-lib" data-exlib="${esc(c.id)}">How to do it, and what to swap it for</button>`:'';
  if(!hist.length){
    $('#exhBody').innerHTML=`<section class="exh-empty"><h3 class="exh-h">Not logged yet</h3><p>After your first session, your best set and every time you did it show here, with a chart once there are two.</p></section>${libBtn}`;
    return;}
  const pbBy={};for(const w of workouts)if((w.prs||[]).some(p=>exIdOf(p.name)===exIdOf(name)))pbBy[w.id]=true;
  const weighted=same.some(h=>h.sets.some(s=>+s.weight>0&&+s.reps>0));
  let hero,pts=null,chartTitle='',unit='';
  if(mode==='rounds'){const most=Math.max(...same.map(h=>h.sets.length));hero={lab:'Most rounds',big:`${most} round${most===1?'':'s'}`,date:(same.find(h=>h.sets.length===most)||{}).date};}
  else if(mode==='time'){hero={lab:'Your longest',big:`${b.bestSec?b.bestSec.secs:0} s`,date:b.bestSec&&b.bestSec.date};
    pts=same.map(h=>({x:h.date,y:Math.max(0,...h.sets.map(s=>+s.secs||0))}));chartTitle='Longest interval each time';unit=' s';}
  else{const allW=weighted&&same.every(h=>h.sets.some(s=>+s.weight>0&&+s.reps>0));
    hero={lab:'Your best',big:b.bestW&&b.bestW.w?`${bwType?'+':''}${exhKg(b.bestW.w)} kg × ${b.bestW.r}`:`${b.bestW?b.bestW.r:0} reps`,date:b.bestW&&b.bestW.date};
    if(allW){pts=same.map(h=>({x:h.date,y:Math.max(0,...h.sets.filter(s=>+s.reps>0).map(s=>+s.weight||0))}));chartTitle=bwType?'Most added weight each time':'Heaviest set each time';unit=' kg';}
    else{pts=same.map(h=>({x:h.date,y:Math.max(0,...h.sets.map(s=>+s.reps||0))}));chartTitle='Most reps each time';unit=' reps';}}
  if(pts&&(pts.length<2||pts.every(p=>!p.y)))pts=null;
  const n=hist.length,first=hist[0].date,other=n-same.length;
  const e1=!bwType&&weighted&&b.bestE&&b.bestE.r>1?`<span class="exh-note">That is like lifting about ${exhKg(b.bestE.e1rm)} kg once</span>`:'';
  const rows=hist.slice().reverse(),shown=rows.slice(0,exhLimit),more=rows.length-shown.length;
  const row=h=>{const inner=`<span class="rowmain"><span class="rowt">${esc(niceDate(h.date))}${pbBy[h.woId]?' <span class="exh-pb"><span aria-hidden="true">PB</span><span class="sr-only">personal best</span></span>':''}</span><span class="rows">${esc(exhSets(h,bwType))}</span></span>`;
    return live?`<div class="rowitem strow">${inner}</div>`:`<button type="button" class="rowitem strow rowtap" data-openwo="${esc(h.woId)}">${inner}<span class="chev" aria-hidden="true">›</span></button>`;};
  $('#exhBody').innerHTML=`<section class="exh-hero"><span class="exh-lab">${hero.lab}</span><span class="exh-big">${esc(hero.big)}</span>
      <span class="exh-sub">${hero.date?`On ${esc(exhDay(hero.date))} · `:''}${n} session${n===1?'':'s'}${n>1?` since ${esc(exhDate(first))}`:''}</span>${e1}</section>
    ${pts?`<section class="exh-sec"><h3 class="exh-h">${chartTitle}</h3><canvas id="exhChart" role="img"></canvas>${other?`<p class="exh-note">${other} session${other===1?' was':'s were'} logged another way and ${other===1?'is':'are'} left out of the chart.</p>`:''}</section>`:''}
    <section class="exh-sec"><h3 class="exh-h">Each time</h3><div class="rowlist">${shown.map(row).join('')}</div>
      ${more?`<button type="button" class="linkbtn" data-exhmore>Show ${more} earlier</button>`:''}</section>
    ${libBtn}`;
  if(pts){const cv=$('#exhChart'),f=v=>unit===' kg'?exhKg(v):Math.round(v);
    cv.setAttribute('aria-label',`${chartTitle}, from ${f(pts[0].y)}${unit} on ${exhDate(pts[0].x)} to ${f(pts[pts.length-1].y)}${unit} on ${exhDate(pts[pts.length-1].x)}`);
    drawExhChart(cv,pts);}
}
window.addEventListener('resize',()=>{clearTimeout(exhRT);exhRT=setTimeout(()=>{if(curView==='exhist')renderExHist();},200);});
function drawExhChart(canvas,pts){ // drawn like the weight chart: round numbers on the right, dates below, dots, the latest larger
  if(!canvas||!pts.length)return;
  const dpr=window.devicePixelRatio||1,W=canvas.clientWidth||330,H=Math.max(190,Math.min(260,Math.round(W*0.55)));canvas.width=W*dpr;canvas.height=H*dpr;canvas.style.height=H+'px';
  const ctx=canvas.getContext('2d');ctx.scale(dpr,dpr);
  const cs=getComputedStyle(document.documentElement),line=cs.getPropertyValue('--line').trim()||'#333',brand=cs.getPropertyValue('--brand').trim()||'#D6F62F',muted=cs.getPropertyValue('--muted').trim()||'#888';
  const ys=pts.map(p=>p.y),y0=Math.min(...ys),y1=Math.max(...ys);let lo,hi,step=1;
  for(let k=0;k<12;k++){const st=[1,2,2.5,5][k%4]*Math.pow(10,Math.floor(k/4));step=st;lo=Math.floor(y0/st)*st;hi=Math.ceil(y1/st)*st;if(hi===lo){lo-=st;hi+=st;}if((hi-lo)/st<=3)break;} // at most 4 evenly spaced round numbers; a flat series sits in the middle
  lo=Math.max(0,lo);
  const pad={l:6,r:44,t:12,b:28},x=i=>pad.l+6+(pts.length===1?0:(W-pad.l-pad.r-12)*i/(pts.length-1)),y=v=>pad.t+(H-pad.t-pad.b)*(1-(v-lo)/(hi-lo));
  const ticks=[];for(let v=lo;v<=hi+1e-9;v+=step)ticks.push(v);
  ctx.strokeStyle=line;ctx.lineWidth=1;ctx.beginPath();for(const v of ticks){ctx.moveTo(pad.l,Math.round(y(v))+.5);ctx.lineTo(W-pad.r+4,Math.round(y(v))+.5);}ctx.stroke();
  ctx.fillStyle=muted;ctx.font='14px sans-serif';ctx.textAlign='left';for(const v of ticks)ctx.fillText(String(Math.round(v*10)/10),W-pad.r+8,y(v)+5);
  ctx.fillText(exhDate(pts[0].x),pad.l,H-6);ctx.textAlign='right';if(pts.length>1)ctx.fillText(exhDate(pts[pts.length-1].x),W-pad.r+4,H-6);
  ctx.strokeStyle=brand;ctx.lineWidth=2.5;ctx.lineJoin='round';ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(x(i),y(p.y)):ctx.moveTo(x(i),y(p.y)));ctx.stroke();
  ctx.fillStyle=brand;pts.forEach((p,i)=>{ctx.beginPath();ctx.arc(x(i),y(p.y),i===pts.length-1?5.5:4,0,Math.PI*2);ctx.fill();});
}
