/* ============================ EXERCISE LIBRARY (v3 stage 2) ============================
   A full-screen view (not a modal): search + filter the catalog, open an exercise
   for its muscles, kit, cues, per-side rule, equipment-aware alternatives and your
   own history with it. Also the source of the "swap for" logic the coach will use. */
let libQ='',libPattern='',libMine=false,libOpen=null;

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
function renderLibrary(){
  const all=Object.values(EXBYID).sort((a,b)=>a.name.localeCompare(b.name));
  const q=exKey(libQ);
  const list=all.filter(c=>(!libPattern||c.pattern===libPattern||c.region===libPattern)&&(!libMine||exAvailable(c))&&(!q||exKey(c.name).includes(q)||(c.aliases||[]).some(a=>exKey(a).includes(q))||(c.primary||[]).some(m=>m.includes(q))));
  const groups={};for(const c of list)(groups[c.pattern]=groups[c.pattern]||[]).push(c);
  const patName=p=>({squat:'Squat',hinge:'Hinge',lunge:'Lunge / single-leg','horizontal-push':'Horizontal push','vertical-push':'Vertical push','horizontal-pull':'Horizontal pull','vertical-pull':'Vertical pull',carry:'Carries',core:'Core',isolation:'Isolation',conditioning:'Conditioning',mobility:'Mobility'}[p]||p);
  const chips=['', ...EX_PATTERNS].map(p=>`<button class="chip${libPattern===p?' on':''}" data-libpat="${p}">${p?patName(p):'All'}</button>`).join('');
  $('#libBody').innerHTML=`
   <input id="libQ" type="search" placeholder="Search ${all.length} exercises…" value="${esc(libQ)}" aria-label="Search exercises" autocomplete="off">
   <div class="chips" style="margin:8px 0">${chips}</div>
   <label class="pillbtn" style="display:inline-flex;align-items:center;cursor:pointer;margin-bottom:8px"><input type="checkbox" id="libMine" ${libMine?'checked':''} style="width:auto;margin-right:6px">Only what my gym can do</label>
   <div class="xs muted" style="margin-bottom:6px">${list.length} exercise${list.length===1?'':'s'}</div>
   ${Object.keys(groups).length?Object.entries(groups).map(([p,items])=>`<div class="grp">${patName(p)}</div>${items.map(c=>libRow(c)).join('')}`).join(''):'<div class="empty">Nothing matches — try another word.</div>'}`;
  const qi=$('#libQ');qi.oninput=()=>{libQ=qi.value;const pos=qi.selectionStart;renderLibrary();const n=$('#libQ');n.focus();n.setSelectionRange(pos,pos);};
  $('#libMine').onchange=e=>{libMine=e.target.checked;renderLibrary();};
  if(libOpen&&list.some(c=>c.id===libOpen))paintLibDetail(libOpen);
}
function libRow(c){
  const avail=exAvailable(c);
  return `<div class="foodrow libx${libOpen===c.id?' open':''}" role="button" tabindex="0" data-libex="${esc(c.id)}">
    <div><div class="n">${esc(c.name)}${c.unilateral?` <span class="xs muted">· per ${sideWord(c)}</span>`:''}</div>
    <div class="s">${(c.primary||[]).join(', ')}${c.equipment.filter(t=>t!=='none').length?' · '+c.equipment.join(', '):' · no kit'}${avail?'':' · <span class="warnx">missing kit</span>'}</div></div>
    <span class="chev${libOpen===c.id?' down':''}" aria-hidden="true">›</span></div>
    <div class="libdetail${libOpen===c.id?'':' hidden'}" data-libdetail="${esc(c.id)}"></div>`;
}
async function paintLibDetail(id){
  const c=EXBYID[id];const box=$(`[data-libdetail="${CSS.escape(id)}"]`);if(!c||!box)return;
  const h=await exHistory(c);
  const alts=exAlternatives(c);
  const miss=exMissing(c);
  box.innerHTML=`<div class="card" style="margin:6px 0 10px">
    ${c.cues?`<p style="margin:0 0 8px"><b>How:</b> ${esc(c.cues)}</p>`:''}
    <div class="sm"><b>Works:</b> ${(c.primary||[]).join(', ')}${(c.secondary||[]).length?` <span class="muted">(+ ${c.secondary.join(', ')})</span>`:''}</div>
    <div class="sm"><b>Kit:</b> ${c.equipment.filter(t=>t!=='none').length?c.equipment.map(t=>`<span class="${hasEquip(t)?'':'warnx'}">${esc(t)}${hasEquip(t)?'':' ✗'}</span>`).join(', '):'none needed'}</div>
    <div class="sm"><b>Logged as:</b> ${c.metric==='time'?'time':'kg × reps'}${c.unilateral?` — <b>reps are per ${sideWord(c)}</b>`:''}${c.loadType==='bw'?' · bodyweight':c.loadType==='bw+'?' · bodyweight (+ load)':c.loadType==='band'?' · band':''} · rest ${restLabel(c.defaultRest)}</div>
    <div class="sm"><b>Your history:</b> ${h.count?`${h.count} session${h.count===1?'':'s'} · last ${niceDate(h.last)}${h.best?` · best ${h.best.sec?h.best.sec+' s':`${h.best.w||'bw'} × ${h.best.r}`}`:''}`:'not logged yet'}</div>
    ${alts.length?`<div class="sm" style="margin-top:8px"><b>${miss.length?'Swap for:':'Alternatives:'}</b> ${alts.map(a=>`<button class="chip${exAvailable(a)?'':' dim'}" data-libgo="${esc(a.id)}">${esc(a.name)}</button>`).join(' ')}</div>`:''}
  </div>`;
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
