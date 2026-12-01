/* ============================ EXERCISE LIBRARY (v3 stage 2) ============================
   A full-screen view (not a modal): search + filter the catalog, open an exercise
   for its muscles, kit, cues, per-side rule, equipment-aware alternatives and your
   own history with it. Also the source of the "swap for" logic the coach will use. */
let libBackTo=null,libScroll=0;
let libQ='',libPattern='',libMine=true,libOpen=null; // the switch starts on: show what your kit can do

/* Which catalog equipment tokens the user's gym satisfies (see DEFAULT_EQUIPMENT / My gym). */
function hasEquip(tok){
  const eq=EQUIP||{};if(eq.commercial)return true;
  const has=re=>(eq.gear||[]).some(g=>re.test(String(g))); // each gear item on its own, so words never run together
  switch(tok){
    case 'none':return true;
    case 'barbell':return (eq.bars||[]).length>0;
    case 'plate':return (eq.plates||[]).length>0;
    case 'dumbbell':return (eq.dumbbells||[]).length>0;
    case 'kettlebell':return (eq.kettlebells||[]).length>0;
    case 'band':return (eq.bands||[]).length>0;
    case 'rack':return has(/squat rack|power rack|half rack|squat stand|^rack$/i); // a dumbbell rack is not a squat rack
    case 'bench':return has(/bench/i);
    case 'pull-up-bar':return has(/pull.?up|chin.?up/i);
    case 'dip-station':return has(/dip (station|bar|stand)|^dips?$/i);
    case 'pulley':return has(/pulley|cable/i);
    case 'box':return has(/\bbox\b|plyo/i);
    case 'rope':return has(/skip|jump.?rope|^rope$/i);
    case 'machine':return (eq.gear||[]).some(g=>/\bmachine\b|leg press|hack squat|smith|pec deck|leg (curl|extension)/i.test(g)&&!/cable|pulley|row(ing|er)?\b/i.test(g)); // a weight-stack machine; a cable pulley or rowing machine doesn't count
    case 'rower':return has(/rower|rowing|\berg\b/i);
    case 'ez-bar':return has(/\bez\b/i)||(eq.bars||[]).some(b=>/\bez\b/i.test(b.name||''));
    case 'trap-bar':return has(/trap|hex/i)||(eq.bars||[]).some(b=>/trap|hex/i.test(b.name||''));
    default:{const re=new RegExp('\\b'+tok.replace(/-/g,'[ -]?')+'s?\\b','i');return has(re);}
  }
}
function exAvailable(ex){return (ex.equipment||[]).every(hasEquip);}
function exMissing(ex){return (ex.equipment||[]).filter(t=>!hasEquip(t));}
/* Same job, different kit: same pattern (or same primary muscle for isolation/core), shares the
   main muscle; available-with-my-gym first, then same load type, then name. */
function exAlternatives(ex,n=6){
  const all=Object.values(EXBYID).filter(c=>c.id!==ex.id&&c.pattern!=='mobility');
  const p0=(ex.primary||[])[0];
  const cands=all.filter(c=>{
    const shares=(c.primary||[]).some(m=>(ex.primary||[]).includes(m));
    if(!shares)return false;
    if(ex.pattern==='isolation'||ex.pattern==='core'||ex.pattern==='conditioning'||ex.pattern==='carry')return (c.primary||[])[0]===p0||c.pattern===ex.pattern&&shares;
    return c.pattern===ex.pattern;
  });
  cands.sort((a,b)=>(exAvailable(b)-exAvailable(a))||((b.loadType===ex.loadType)-(a.loadType===ex.loadType))||a.name.localeCompare(b.name));
  return cands.slice(0,n);
}
async function exHistory(ex){ // sessions that logged this exercise (by name/alias), best set, last date
  const wos=await idbGetAll('workouts');
  const rows=[];
  for(const w of wos)for(const e of w.exercises||[]){const c=exFind(e.name);if((c&&c.id===ex.id)||exKey(e.name)===exKey(ex.name))rows.push({date:w.date,sets:e.sets||[],mode:e.mode});}
  rows.sort((a,b)=>a.date<b.date?1:-1);
  let best=null;
  for(const r of rows)for(const s of r.sets){const wgt=+s.weight||0,rep=+s.reps||0,sec=+s.secs||0;
    if(rep&&(!best||wgt>best.w||(wgt===best.w&&rep>best.r)))best={w:wgt,r:rep,date:r.date};
    if(!rep&&sec&&(!best||(best.sec||0)<sec))best={sec,date:r.date};}
  return{count:rows.length,last:rows[0]?.date||null,best};
}
/* ---------- The library screen (rebuilt 2026-12-01 from the approved design) ----------
   Search, an "Only what I can do" switch (on), one Filter button (a sheet of movements), plain rows by
   movement. An exercise opens its own page in the same view (`libOpen`): what you need, how to do it,
   your history, alternatives, and "Add to a plan". */
let libPats=[],libLimit=60;
const LIB_PAT={squat:'Squat',hinge:'Hinge',lunge:'Lunge and one leg','horizontal-push':'Push forward','vertical-push':'Push overhead','horizontal-pull':'Pull towards you','vertical-pull':'Pull down',carry:'Carries',core:'Core',isolation:'Single muscle',conditioning:'Fitness and cardio',mobility:'Mobility'};
function exDisplay(n){ // "Back Squat" -> "Back squat"; short all-caps words (DB, KB, EZ, RDL, TRX) stay
  return String(n||'').split(' ').map((w,i)=>i===0||(/^[A-Z0-9-]{2,4}$/.test(w))||/[a-z][A-Z]/.test(w)?w:w.toLowerCase()).join(' ');}
const libCap=s=>{s=String(s||'');return s.charAt(0).toUpperCase()+s.slice(1);};
function libKit(c){const t=(c.equipment||[]).filter(x=>x!=='none');return t.map(x=>(typeof KIT_PLAIN!=='undefined'&&KIT_PLAIN[x]||x.replace(/-/g,' ')).replace(/^(a|an) /,''));}
function libList(){
  const all=Object.values(EXBYID).sort((a,b)=>a.name.localeCompare(b.name));
  const q=exKey(libQ);
  return all.filter(c=>(!libPats.length||libPats.includes(c.pattern)||libPats.includes(c.region))&&(!libMine||exAvailable(c))&&(!q||exKey(c.name).includes(q)||(c.aliases||[]).some(a=>exKey(a).includes(q))||(c.primary||[]).some(m=>m.includes(q))));
}
let libCounts=null; // how often you've done each exercise (by catalog id), built once per visit
async function libDone(){if(libCounts)return libCounts;const m={};for(const w of await idbGetAll('workouts'))for(const e of w.exercises||[]){const c=exFind(e.name);if(c&&(e.sets||[]).some(s=>s.done||+s.reps||+s.secs)){m[c.id]=(m[c.id]||0)+1;}}libCounts=m;return m;}
async function renderLibrary(){
  if(libOpen&&EXBYID[libOpen])return renderLibDetail(EXBYID[libOpen]);
  libOpen=null;
  const title=$('#view-library .subhead .vt');if(title)title.textContent='Exercises';
  const done=await libDone();
  const total=Object.keys(EXBYID).length,list=libList();
  const shown=list.slice(0,libLimit);
  const groups={};for(const c of shown)(groups[c.pattern]=groups[c.pattern]||[]).push(c);
  const order=EX_PATTERNS.filter(p=>groups[p]).concat(Object.keys(groups).filter(p=>!EX_PATTERNS.includes(p)));
  const row=c=>{const avail=exAvailable(c),kit=libKit(c),n=done[c.id];
    const sub=[(c.primary||[]).map((m,i)=>i?m:libCap(m)).join(', ')||null,kit.length?gymListL(kit):'no kit',c.unilateral?`per ${sideWord(c)}`:null,n?`done ${n} time${n===1?'':'s'}`:null,!avail?`needs ${gymListL(exMissing(c).map(x=>(typeof KIT_PLAIN!=='undefined'&&KIT_PLAIN[x])||x))}`:null].filter(Boolean).join(' · ');
    return `<button type="button" class="rowitem strow rowtap libx" data-libex="${esc(c.id)}"><span class="rowmain"><span class="rowt n">${esc(exDisplay(c.name))}</span><span class="rows">${esc(sub)}</span></span><svg class="ic-s chev" aria-hidden="true"><use href="#i-next"/></svg></button>`;};
  const keep=document.activeElement&&document.activeElement.id==='libQ'?document.activeElement.selectionStart:null;
  $('#libBody').innerHTML=`<div class="libsearch"><svg class="ic-s" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><label for="libQ" class="sr-only">Search exercises</label><input id="libQ" type="search" placeholder="Search ${total} exercises, or a muscle" value="${esc(libQ)}" autocomplete="off"></div>
    <div class="libbar"><span class="libbar-t" id="libMineL">Only what I can do</span><button type="button" class="stswitch" role="switch" id="libMine" aria-checked="${libMine}" aria-labelledby="libMineL"><i></i></button>
      <button type="button" class="btn-quiet sm" data-libfilter aria-haspopup="dialog"><svg class="ic-s" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 6h18"/><path d="M7 12h10"/><path d="M10 18h4"/></svg>Filter${libPats.length?` · ${libPats.length}`:''}</button></div>
    <p class="scr-note libcount" id="libCount" aria-live="polite">${list.length} exercise${list.length===1?'':'s'}${libMine?' you can do with your kit':''}${libPats.length?`, ${gymListL(libPats.map(p=>LIB_PAT[p]||p))}`:''}</p>
    ${list.length?order.map(p=>`<section><h3 class="scr-h">${esc(LIB_PAT[p]||libCap(p))}</h3><div class="rowlist">${groups[p].map(row).join('')}</div></section>`).join('')
      :`<p class="scr-empty">Nothing matches.${libMine?' Turn off “Only what I can do” to see exercises that need other kit.':' Try another word.'}</p>`}
    ${list.length>libLimit?`<button type="button" class="btn-quiet libmore" data-libmore>Show ${Math.min(60,list.length-libLimit)} more</button>`:''}`;
  const qi=$('#libQ');qi.oninput=()=>{libQ=qi.value;libLimit=60;renderLibrary();};
  if(keep!=null){qi.focus();try{qi.setSelectionRange(keep,keep);}catch(e){}}
  const f=libFocus&&$(libFocus);libFocus=null;if(f)f.focus();
}
let libFocus=null;
function gymListL(a){a=a.map(String);return a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1];}
async function renderLibDetail(c){
  const title=$('#view-library .subhead .vt');if(title)title.textContent=LIB_PAT[c.pattern]||libCap(c.pattern);
  const h=await exHistory(c),alts=exAlternatives(c),avail=exAvailable(c);
  const toks=(c.equipment||[]).filter(t=>t!=='none');
  const steps=String(c.cues||'').split(/(?<=[.!])\s+|;\s+/).map(s=>s.trim()).filter(Boolean).map(s=>libCap(s.replace(/[.;]$/,'')));
  const best=h.best?(h.best.sec?`${h.best.sec} s`:`${h.best.w?h.best.w+' kg':'bodyweight'} × ${h.best.r}`):null;
  const altRow=a=>`<button type="button" class="rowitem strow rowtap" data-libgo="${esc(a.id)}"><span class="rowmain"><span class="rowt">${esc(exDisplay(a.name))}</span><span class="rows">${exAvailable(a)?'You have the kit':esc('Needs '+gymListL(exMissing(a).map(x=>(typeof KIT_PLAIN!=='undefined'&&KIT_PLAIN[x])||x)))}${a.unilateral?' · one side at a time':''}</span></span><svg class="ic-s chev" aria-hidden="true"><use href="#i-next"/></svg></button>`;
  $('#libBody').innerHTML=`<h2 class="scr-title libname" tabindex="-1">${esc(exDisplay(c.name))}</h2>
    <p class="ob-lead">Works your ${esc(gymListL(c.primary||[]))}${(c.secondary||[]).length?`, and also ${esc(gymListL(c.secondary))}`:''}.</p>
    <section><h3 class="scr-h">What you need</h3><div class="rowlist">${toks.length?toks.map(t=>{const ok=hasEquip(t),w=(typeof KIT_PLAIN!=='undefined'&&KIT_PLAIN[t])||t.replace(/-/g,' ');
      return `<div class="rowitem strow libneed${ok?'':' miss'}"><svg class="ic-s" aria-hidden="true"><use href="#${ok?'i-check':'i-x'}"/></svg><span class="rowmain"><span class="rowt">${esc(libCap(w))} <span class="rows">· ${ok?'you have this':'not in My gym'}</span></span></span></div>`;}).join('')
      :`<div class="rowitem strow"><span class="rowmain"><span class="rowt">No kit needed</span></span></div>`}</div></section>
    ${steps.length?`<section><h3 class="scr-h">How to do it</h3><ol class="libsteps">${steps.map(s=>`<li>${esc(s)}</li>`).join('')}</ol></section>`:''}
    <p class="scr-note">Logged as ${c.metric==='time'?'time':'kg × reps'}${c.unilateral?`, reps per ${sideWord(c)}`:''}${c.loadType==='bw'?' (bodyweight)':c.loadType==='bw+'?' (bodyweight, add weight when it gets easy)':''} · rest ${restLabel(c.defaultRest)} between sets</p>
    <section><h3 class="scr-h">Your history</h3><div class="rowlist">${h.count?`<button type="button" class="rowitem strow rowtap" data-libhist="${esc(c.name)}"><span class="rowmain"><span class="rowt">${best?`Best ${esc(best)}`:'Done before'}</span><span class="rows">${h.count} session${h.count===1?'':'s'} · last on ${esc(niceDate(h.last))}</span></span><svg class="ic-s chev" aria-hidden="true"><use href="#i-next"/></svg></button>`
      :`<div class="rowitem strow"><span class="rowmain"><span class="rowt">Not done yet</span></span></div>`}</div></section>
    ${alts.length?`<section><h3 class="scr-h">${avail?'Similar exercises':'Instead, try'}</h3><div class="rowlist">${alts.map(altRow).join('')}</div></section>`:''}
    <button type="button" class="btn libadd" data-libadd="${esc(c.id)}">Add to a plan</button>`;
  requestAnimationFrame(()=>{const f=libFocus&&$(libFocus);libFocus=null;(f||$('#libBody .libname')).focus({preventScroll:!!f});});
}
function libFilterSheet(){
  const draw=()=>{const n=libList().length;
    openModal(`${shHead('Filter exercises')}
      <fieldset class="obgrp"><legend>Movement</legend><div class="obseg two ticks">${EX_PATTERNS.map(p=>{const on=libPats.includes(p);return `<button type="button" data-lpat="${p}" aria-pressed="${on}">${on?'<svg class="ic-s" aria-hidden="true"><use href="#i-check"/></svg>':''}${LIB_PAT[p]||p}</button>`;}).join('')}</div></fieldset>
      <button type="button" class="btn sh-go" id="lfGo">Show ${n} exercise${n===1?'':'s'}</button>
      ${libPats.length?`<button type="button" class="linkbtn lfclear" id="lfClear">Clear the filter</button>`:''}`);
    const m=$('#modalRoot .modal');
    m.addEventListener('click',e=>{const b=e.target.closest('[data-lpat]');if(b){const p=b.dataset.lpat;libPats=libPats.includes(p)?libPats.filter(x=>x!==p):[...libPats,p];libLimit=60;draw();const nb=$(`#modalRoot [data-lpat="${p}"]`);if(nb)nb.focus();return;}
      if(e.target.closest('#lfClear')){libPats=[];draw();return;}
      if(e.target.closest('#lfGo')){closeModal();renderLibrary();}});};
  draw();
}
function libAddSheet(id){
  const c=EXBYID[id];if(!c)return;
  const rows=PLANS.slice().sort((a,b)=>(b.id===PROG.id)-(a.id===PROG.id)).map(p=>{const keys=Object.keys(p.days||{});
    if(keys.length<=1)return `<button type="button" class="rowitem strow rowtap" data-libaddto="${esc(p.id)}:${esc(keys[0]||'A')}"><span class="rowmain"><span class="rowt">${esc(p.name)}</span><span class="rows">${p.id===PROG.id?'Your main plan':'A plan'}</span></span><svg class="ic-s chev" aria-hidden="true"><use href="#i-next"/></svg></button>`;
    return `<h4 class="libplan">${esc(p.name)}${p.id===PROG.id?' · your main plan':''}</h4>`+keys.map(k=>`<button type="button" class="rowitem strow rowtap" data-libaddto="${esc(p.id)}:${esc(k)}"><span class="rowmain"><span class="rowt">${esc(dayName(p.days[k].title)||'Day '+k)}</span><span class="rows">${esc(daySub(p.days[k].title)||`${(p.days[k].ex||[]).length} exercises`)}</span></span><svg class="ic-s chev" aria-hidden="true"><use href="#i-next"/></svg></button>`).join('');}).join('');
  openModal(`${shHead('Add to a plan',esc(exDisplay(c.name)))}<div class="rowlist libaddlist">${rows||'<p class="scr-empty">No plans yet. Make one on the Train screen.</p>'}</div>`);
}
async function libAddTo(id,ref){
  const c=EXBYID[id];const[pid,key]=ref.split(':');const p=await idbGet('plans',pid);if(!c||!p||!p.days||!p.days[key]){toast('That plan has changed. Try again');return;}
  const d=p.days[key];
  if((d.ex||[]).some(e=>exIdOf(e.name)===c.id)){closeModal();toast(`${exDisplay(c.name)} is already in ${planDayCount(p)>1?dayName(d.title):p.name}`);return;}
  const e=planExDefault(c.name);(d.ex=d.ex||[]).push(e);await idbPut('plans',p);await loadProgram();closeModal();
  const where=planDayCount(p)>1?`${p.name}, ${dayName(d.title)}`:p.name;
  toastAction(`Added to ${where} · ${exTargetText(e)}`,'Undo',async()=>{const q=await idbGet('plans',pid);if(!q||!q.days[key])return;const i=q.days[key].ex.findIndex(x=>x.name===e.name);if(i<0)return;q.days[key].ex.splice(i,1);await idbPut('plans',q);await loadProgram();toast('Taken out again');});
  libFocus='[data-libadd]';
}

/* ---------- Adaptation: kit changed → which plan exercises no longer fit, and what to swap in ----------
   Deterministic (catalog alternatives that fit the remaining kit) so it works offline; the coach
   is one tap away for judgement calls. Shown on My gym and on the main plan's screen; Train carries a one-line pointer. */
function planAffected(){
  const out=[];
  for(const[k,d]of Object.entries(PROG.days||{}))d.ex.forEach((e,i)=>{const c=exFind(e.name);if(c&&!exAvailable(c)){const alt=exAlternatives(c,6).find(a=>exAvailable(a))||null;out.push({dayKey:k,idx:i,ex:e,cat:c,missing:exMissing(c),alt});}});
  return out;
}
function renderAdaptCard(targetSel){
  if(targetSel==='#gymAdapt'){if(typeof renderGymPlan==='function'&&!gymEdit)renderGymPlan();return;} // My gym draws its own plan rows
  const el=$(targetSel);if(!el)return;
  const aff=planAffected();
  if(!aff.length){el.innerHTML='';return;}
  const open=targetSel==='#gymAdapt'; // on My gym it is the point of the screen; on a plan it is one line until opened
  el.innerHTML=`<details class="kitwarn"${open?' open':''}><summary><span>${aff.length} exercise${aff.length===1?' needs':'s need'} kit you don’t have</span><span class="chev" aria-hidden="true">›</span></summary>
    <ul>${aff.map(a=>`<li><b>${esc(a.ex.name)}</b> <span class="muted">(${esc(planDayCount(PROG)>1?dayName(PROG.days[a.dayKey].title)+', ':'')}needs ${esc(a.missing.join(', '))})</span>${a.alt?` → <b>${esc(a.alt.name)}</b>`:' → no fitting alternative found'}</li>`).join('')}</ul>
    <div class="kitwarn-b"><button type="button" class="btn-quiet" data-adaptapply ${aff.some(a=>a.alt)?'':'disabled'}>Apply swaps</button><button type="button" class="btn-quiet" data-adaptcoach>Ask the coach</button>${open?'':`<button type="button" class="btn-quiet" id="kitGym">Open My gym</button>`}</div></details>`;
}
async function applyAdaptSwaps(){
  const aff=planAffected().filter(a=>a.alt);if(!aff.length)return;
  const lines=aff.map(a=>`${a.ex.name} → ${a.alt.name}`);
  if(!await uiConfirm(`Swap ${aff.length} exercise${aff.length>1?'s':''} for what your gym can do?\n\n${lines.join('\n')}\n\nSets, reps and rest are kept.`,{ok:'Swap exercises'}))return;
  for(const a of aff){const e=PROG.days[a.dayKey].ex[a.idx];e.name=a.alt.name;e.perSide=a.alt.unilateral;if(a.alt.metric==='time'&&e.mode==='reps'){e.mode='time';e.tgt={sets:e.tgt?.sets||8,secs:40};}e.target=targetLabel(e.tgt,e.perSide?sideWord(a.alt):false);}
  await saveProgram();toast('Plan adapted to your kit');
  renderAdaptCard('#gymAdapt');planRefresh();if(curView==='gym'){const h=$('#gymAdapt .scr-h');if(h){h.tabIndex=-1;h.focus();}} // whichever plan screen is open repaints from the stored plan
}
function askCoachAboutKit(){
  const aff=planAffected();
  coachOpenWith(aff.length?`My gym changed. These exercises need kit I don't have: ${aff.map(a=>`${a.ex.name} (${dayName(PROG.days[a.dayKey].title)})`).join(', ')}. Please suggest the best substitutes for my equipment and update the plan.`:'My gym just changed — please look at my equipment and suggest any exercises I should add or upgrade in my plan.');
}
