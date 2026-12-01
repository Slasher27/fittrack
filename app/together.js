/* ============================ TRAIN TOGETHER (2026-12-01) ============================
   Partners are added once, by their exact sign-in email, and must accept (table `partners`).
   You then invite an accepted partner to the workout your Train screen shows (table `together`,
   one row per partner, for today only). Each person logs THEIR OWN workout in their own
   recorder, prefilled from their own history; when each finishes, a short summary of their
   own side is written to the row, and "Day B, with Sam" shows both once both have finished.
   The partner's numbers are only ever shown, never stored in your workouts.
   Trust: the database stamps who sent a row and from which email, only allows invites
   between accepted partners and only lets each person write their own side
   (supabase-schema.sql, TRAIN TOGETHER). Everything read from a row about the other person
   is still rebuilt from known fields here (cleanPlanEx / cleanStr / cleanNum from share.js)
   and escaped when shown. A partner is named by the part of their server-stamped email
   before the @, never by anything their app sends. There is no user search or listing. */
let TOG={partners:[],rows:[],at:0,busy:null,sig:''}; // rows: today's `together` rows I can see (sent or received)
let togCtx=null,togPick=new Set(),togPickFor=''; // the invite sheet: which workout, who is ticked
let togDoneId=null,togDoneFrom='history';
const TOG_EMAIL=/^[^@\s]+@[^@\s]+\.[^@\s]+$/;
function togOn(){return !!(window.authSignedIn&&authSignedIn());}
function togMe(){return (((window.authUser&&authUser())||{}).email||'').toLowerCase();}
function togEmail(v){return cleanStr(v,120).toLowerCase();}
function togName(email){const n=cleanStr(String(email||'').split('@')[0],40)||'Your partner';return n.charAt(0).toUpperCase()+n.slice(1);}
function togNames(emails){const n=[...new Set((emails||[]).map(togEmail))].filter(Boolean).map(togName);return n.length<3?n.join(' and '):n.slice(0,-1).join(', ')+' and '+n[n.length-1];}
function togId(v){return cleanStr(v,64).replace(/[^A-Za-z0-9-]/g,'');}

/* ---------- loading (at most every 30 s unless forced; offline or signed out = nothing) ---------- */
async function togLoad(force){
  if(!togOn()||!navigator.onLine){TOG.partners=[];TOG.rows=[];return false;}
  if(TOG.busy)return TOG.busy;
  if(!force&&Date.now()-TOG.at<30000)return false;
  TOG.at=Date.now();
  TOG.busy=(async()=>{try{
    await togFlush();
    const [p,t]=await Promise.all([sb('/rest/v1/partners?select=id,from_email,to_email,status&order=created_at.asc'),
      sb('/rest/v1/together?select=id,from_email,to_email,day,workout,status&day=eq.'+todayStr()+'&order=created_at.asc')]);
    const P=p.ok?await p.json():[],T=t.ok?await t.json():[];
    TOG.partners=Array.isArray(P)?P:[];TOG.rows=Array.isArray(T)?T:[];
    const sig=JSON.stringify([TOG.partners.map(r=>[r&&r.id,r&&r.status]),TOG.rows.map(r=>[r&&r.id,r&&r.status])]);
    const changed=sig!==TOG.sig;TOG.sig=sig;return changed;
  }catch(e){return false;}finally{TOG.busy=null;}})();
  return TOG.busy;
}
function togRefresh(){ // in the background; repaints Home or Train once if anything changed
  togLoad().then(ch=>{if(!ch)return;if(curView==='today')renderToday();else if(curView==='train')renderTrainStart();});}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&(curView==='today'||curView==='train')){TOG.at=0;togRefresh();}});

function togPartners(){ // accepted (either direction), waiting for them, asking me
  const me=togMe(),acc=new Map(),waiting=[],asking=[];
  for(const r of TOG.partners){if(!r||typeof r!=='object')continue;
    const from=togEmail(r.from_email),to=togEmail(r.to_email),mine=from===me,other=mine?to:from;
    if(!other||other===me||(!mine&&to!==me))continue;
    const p={id:togId(r.id),email:other,name:togName(other)};
    if(r.status==='accepted')acc.set(other,p);
    else if(r.status==='pending')(mine?waiting:asking).push(p);}
  return{accepted:[...acc.values()],waiting:waiting.filter(w=>!acc.has(w.email)),asking:asking.filter(a=>!acc.has(a.email))};
}
/* The other person's workout, rebuilt from known fields only (never used as sent). */
function togCleanWorkout(w){w=w&&typeof w==='object'&&!Array.isArray(w)?w:{};
  const ex=(Array.isArray(w.ex)?w.ex:[]).slice(0,40).map(cleanPlanEx).filter(Boolean);ex.forEach(e=>normalizeTarget(e));
  return{title:dayTitle(cleanStr(w.title,80))||'Workout',ex};}
/* Today's invites to me that are still open, and not already being done (draft) or done on this device. */
async function togIncoming(){
  if(!togOn()||!navigator.onLine)return [];
  const me=togMe(),today=todayStr(),busy=new Set();
  const draft=(await idbGet('kv','woDraft'))?.v;if(draft&&draft.together)(draft.together.ids||[]).forEach(i=>busy.add(i));
  for(const w of await idbByDate('workouts',today))if(w.together)(w.together.ids||[]).forEach(i=>busy.add(i));
  return TOG.rows.filter(r=>r&&r.status==='pending'&&r.day===today&&togEmail(r.to_email)===me&&togEmail(r.from_email)!==me&&!busy.has(togId(r.id)))
    .map(r=>{const from=togEmail(r.from_email);return{id:togId(r.id),from,name:togName(from),...togCleanWorkout(r.workout)};}).filter(v=>v.id&&v.ex.length);
}
/* Invites I sent today (kept on this device), minus any the partner turned down. */
async function togSentToday(planId,dayKey){
  const s=(await idbGet('kv','togSent'))?.v;if(!s||s.day!==todayStr())return [];
  const no=new Set(TOG.rows.filter(r=>r&&r.status==='declined').map(r=>togId(r.id)));
  return (s.list||[]).filter(x=>!no.has(x.id)&&(!planId||x.planId===planId)&&(!dayKey||x.dayKey===dayKey));
}
async function togWithText(planId,dayKey){const l=await togSentToday(planId,dayKey);return l.length?`With ${togNames(l.map(x=>x.email))} today`:'';}
/* The sender's session remembers the invites for the workout they start (startSession calls this). */
async function togAttach(session){if(session.together)return;const l=await togSentToday(session.planId,session.dayKey);
  if(l.length)session.together={ids:l.map(x=>x.id),with:[...new Set(l.map(x=>x.email))],role:'from'};}

/* ---------- Home and Train ---------- */
async function togHome(){ // {html, inv}: the invite tile(s) and partner requests for the top of Home
  if(!togOn()||!navigator.onLine)return{html:'',inv:null};
  const inv=await togIncoming(),ask=togPartners().asking;
  return{inv:inv[0]||null,html:inv.map(v=>`<section class="dtile togtile" aria-label="Train together"><span class="dlab togl">Train together</span>
      <p class="togt">${esc(v.name)} invited you to do ${esc(v.title)} today</p>
      <span class="rows">${v.ex.length} exercise${v.ex.length===1?'':'s'} · you log your own sets</span>
      <div class="togbtns"><button type="button" class="btn" data-togstart="${esc(v.id)}">Start together</button><button type="button" class="btn-quiet" data-togno="${esc(v.id)}">Not today</button></div></section>`).join('')
    +ask.map(a=>`<div class="dtile togask"><span class="rowmain"><span class="rowt">${esc(a.name)} wants to train with you</span><span class="rows">${esc(a.email)}</span></span><span class="togask-b"><button type="button" class="btn-quiet sm" data-togyes="${esc(a.id)}">Accept</button><button type="button" class="btn-quiet sm" data-togdecline="${esc(a.id)}">Decline</button></span></div>`).join('')};
}
function togTrainHero(v){return `<section class="hero2"><div class="hero2-l">Train together · ${esc(v.name)} invited you</div><div class="hero2-t">${esc(v.title)}</div>
  <div class="hero2-s">${v.ex.length} exercise${v.ex.length===1?'':'s'} · you log your own sets</div>
  <button type="button" class="btn" data-togstart="${esc(v.id)}">Start together</button><button type="button" class="btn-quiet" data-togno="${esc(v.id)}">Not today</button></section>`;}

/* ---------- the "Train together" sheet ---------- */
async function togInviteModal(planId,dayKey){
  if(!togOn())return toast('Sign in to train together');
  const plan=planById(planId)||PROG,d=plan&&plan.days[dayKey];if(!d)return toast('That workout no longer exists');
  const key=plan.id+'/'+dayKey;if(togPickFor!==key){togPick=new Set();togPickFor=key;togPick.init=false;}
  togCtx={planId:plan.id,dayKey};
  openModal(`${shHead('Train together',esc((planDayCount(plan)>1?dayTitle(d.title):plan.name)+' · today'))}
    <p class="ms-lead">They get the same exercises. Each of you logs your own sets, starting from your own last weights.</p>
    <div id="togPeople" class="togpeople"><p class="ms-empty">${navigator.onLine?'Loading your training partners…':'You’re offline. Connect to invite a partner.'}</p></div>`);
  if(!navigator.onLine)return;
  await togLoad(true);togPaintInvite();
}
const TOG_TICK='<svg class="ic-s" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
async function togPaintInvite(){
  const box=$('#togPeople');if(!box||!togCtx)return;
  const P=togPartners(),all=await idbGetAll('workouts');
  const times=e=>all.filter(w=>w.together&&(w.together.with||[]).includes(e)).length;
  const sent=new Set((await togSentToday(togCtx.planId,togCtx.dayKey)).map(x=>x.email));
  const acc=P.accepted.map(p=>({...p,n:times(p.email),sent:sent.has(p.email)})).sort((a,b)=>b.n-a.n||a.name.localeCompare(b.name));
  for(const e of [...togPick])if(!acc.some(p=>p.email===e&&!p.sent))togPick.delete(e);
  if(!togPick.init){const first=acc.find(p=>!p.sent);if(first){togPick.add(first.email);togPick.init=true;}} // the partner you train with most is ticked (once)
  const av=n=>`<span class="togav" aria-hidden="true">${esc(n.charAt(0))}</span>`;
  const rows=P.asking.map(a=>`<div class="rowitem togrow">${av(a.name)}<span class="rowmain"><span class="rowt">${esc(a.name)} wants to train with you</span><span class="rows">${esc(a.email)}</span></span><span class="togask-b"><button type="button" class="btn-quiet sm" data-togyes="${esc(a.id)}">Accept</button><button type="button" class="btn-quiet sm" data-togdecline="${esc(a.id)}">Decline</button></span></div>`)
    .concat(acc.map(p=>p.sent?`<div class="rowitem togrow">${av(p.name)}<span class="rowmain"><span class="rowt">${esc(p.name)}</span><span class="rows">Invited today</span></span></div>`
      :`<button type="button" class="rowitem togrow" data-togpick="${esc(p.email)}" aria-pressed="${togPick.has(p.email)}">${av(p.name)}<span class="rowmain"><span class="rowt">${esc(p.name)}</span><span class="rows">${p.n?`Trained with you ${p.n} time${p.n===1?'':'s'}`:'Not yet'}</span></span><span class="togtick">${togPick.has(p.email)?TOG_TICK:''}</span></button>`))
    .concat(P.waiting.map(w=>`<div class="rowitem togrow"><span class="togav" aria-hidden="true">…</span><span class="rowmain"><span class="rowt">${esc(w.name)}</span><span class="rows">Waiting for ${esc(w.name)} to accept you as a partner</span></span></div>`));
  const open=acc.filter(p=>!p.sent),picked=open.filter(p=>togPick.has(p.email));
  const main=open.length?`<button type="button" class="btn sh-go" id="togSend"${picked.length?'':' disabled'}>${picked.length?esc('Invite '+togNames(picked.map(p=>p.email))):'Tick who to invite'}</button>`
    :!acc.length?`<button type="button" class="btn sh-go" data-togadd>Add a training partner</button>`:'';
  box.innerHTML=(rows.length?`<fieldset class="sh-meals"><legend>Your training partners</legend><div class="rowlist">${rows.join('')}</div></fieldset>`:`<p class="ms-empty">No training partners yet. Add one with the email they use for FitTrack.</p>`)
    +(acc.length&&!open.length?`<p class="ms-empty">Invited. They’ll see it at the top of their Home screen today.</p>`:'')
    +main+(acc.length?`<div class="sh-links"><button type="button" class="linkbtn" data-togadd>Add a training partner</button></div>`:'');
}
async function togSend(){
  const btn=$('#togSend');if(!btn||btn.disabled||!togCtx)return;
  const plan=planById(togCtx.planId),d=plan&&plan.days[togCtx.dayKey];if(!d){closeModal();return toast('That workout no longer exists');}
  const to=[...togPick];if(!to.length)return;
  if(!navigator.onLine)return toast('You’re offline. Connect to send the invite');
  btn.disabled=true;btn.textContent='Sending…';
  const workout={title:cleanStr(planDayCount(plan)>1?dayTitle(d.title):plan.name,80),ex:d.ex.slice(0,40).map(cleanPlanEx).filter(Boolean)};
  const done=[];
  for(const email of to){try{const res=await sb('/rest/v1/together',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify({to_email:email,day:todayStr(),workout})});
    const row=res.ok?(await res.json())[0]:null;if(row&&togId(row.id))done.push({id:togId(row.id),email,planId:plan.id,dayKey:togCtx.dayKey});}catch(e){}}
  if(done.length){const s=(await idbGet('kv','togSent'))?.v,list=s&&s.day===todayStr()?s.list||[]:[];
    await idbPut('kv',{k:'togSent',v:{day:todayStr(),list:[...list,...done]}});} // this device only (not a synced kv key)
  const failed=to.filter(e=>!done.some(x=>x.email===e));
  if(!done.length){btn.disabled=false;btn.textContent='Invite '+togNames(to);return toast('The invite didn’t go through. Check your connection and try again');}
  togPick=new Set();togPick.init=true;closeModal();TOG.at=0;togLoad(true);
  toast(failed.length?`Invited ${togNames(done.map(x=>x.email))}. ${togNames(failed)} could not be invited`:`Invited ${togNames(done.map(x=>x.email))}. Start when you’re ready`);
  if(curView==='train')renderTrainStart();
}
/* ---------- adding a partner ---------- */
function togPartnerModal(){
  openModal(`${shHead('Add a training partner')}
    <p class="ms-lead">Type the email they sign in to FitTrack with. They’ll be asked to accept. Partners only ever see the workouts you do together, never your food, weight or other workouts.</p>
    <label class="sh-fl" for="togEmail">Their FitTrack email<input id="togEmail" type="email" inputmode="email" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="name@example.com"></label>
    <p class="ob-err hidden" id="togErr" role="alert"></p>
    <button type="button" class="btn sh-go" id="togAsk">Send partner request</button>
    <p class="ms-empty">Not on FitTrack yet? Invite them first: account menu, then Invite someone.</p>`);
  shFocus('togEmail');
  $('#togEmail').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();togAsk();}});
}
async function togAsk(){
  const btn=$('#togAsk'),inp=$('#togEmail');if(!btn||btn.disabled||!inp)return;
  const to=inp.value.trim().toLowerCase();
  const err=m=>{const e=$('#togErr');if(!e)return;e.textContent=m||'';e.classList.toggle('hidden',!m);
    if(m){inp.setAttribute('aria-invalid','true');inp.setAttribute('aria-describedby','togErr');inp.focus();}else inp.removeAttribute('aria-invalid');};
  if(!TOG_EMAIL.test(to))return err('Enter their email, like name@example.com');
  if(to===togMe())return err('That’s your own email. Type your partner’s');
  const P=togPartners();
  if(P.accepted.some(p=>p.email===to))return err(`${togName(to)} is already your training partner`);
  if(P.waiting.some(p=>p.email===to))return err(`You already asked ${togName(to)}. Waiting for them to accept`);
  if(!navigator.onLine)return err('You’re offline. Connect to send the request');
  err('');btn.disabled=true;
  const asking=P.asking.find(a=>a.email===to); // they already asked you: adding them is saying yes
  if(asking){btn.disabled=false;await togAnswer(asking.id,'accepted');if(togCtx)togInviteModal(togCtx.planId,togCtx.dayKey);else closeModal();return;}
  let res;try{res=await sb('/rest/v1/partners',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({to_email:to})});}catch(e){res={ok:false,status:0};}
  btn.disabled=false;
  if(!res.ok)return err(res.status===409?`You already asked ${togName(to)}`:'The request didn’t go through. Check your connection and try again');
  await togLoad(true);toast(`Request sent to ${togName(to)}. They’ll see it next time they open FitTrack`);
  if(togCtx&&$('#modalRoot .modal'))togInviteModal(togCtx.planId,togCtx.dayKey);else closeModal();
}
async function togAnswer(id,status){
  const p=togPartners().asking.find(a=>a.id===id);if(!p)return;
  if(!navigator.onLine)return toast('You’re offline. Connect to answer');
  let res;try{res=await sb('/rest/v1/partners?id=eq.'+encodeURIComponent(id),{method:'PATCH',headers:{Prefer:'return=minimal'},body:JSON.stringify({status})});}catch(e){res={ok:false};}
  if(!res.ok)return toast('That didn’t go through. Try again');
  await togLoad(true);
  toast(status==='accepted'?`You and ${p.name} are training partners`:`Declined ${p.name}’s request`);
  if($('#togPeople'))togPaintInvite();
  if(curView==='today')renderToday();else if(curView==='train')renderTrainStart();
}
/* ---------- receiving ---------- */
async function togNo(id){
  const r=TOG.rows.find(x=>x&&togId(x.id)===id);if(!r)return;
  if(!navigator.onLine)return toast('You’re offline. Connect to answer');
  let res;try{res=await sb('/rest/v1/together?id=eq.'+encodeURIComponent(id),{method:'PATCH',headers:{Prefer:'return=minimal'},body:JSON.stringify({status:'declined'})});}catch(e){res={ok:false};}
  if(!res.ok)return toast('That didn’t go through. Try again');
  r.status='declined';toast(`Told ${togName(togEmail(r.from_email))} not today`);
  if(curView==='today')renderToday();else if(curView==='train')renderTrainStart();
}
/* Start together: your own recorder with their exercises, every weight from YOUR last time.
   The invite is marked 'started' only when you FINISH (togFinish), in the same request that
   writes your result. Not at the first draft save: a draft is only on this device and can
   be discarded, so "started" would then be a promise nobody keeps; until you finish, the
   invite simply stays open (Home hides it while its draft exists, and it runs out at midnight). */
async function togStart(id){
  const v=(await togIncoming()).find(x=>x.id===id);if(!v)return toast('That invite is no longer open');
  const draft=(await idbGet('kv','woDraft'))?.v;
  if(draft){if(!await uiConfirm(`You have an unfinished workout (${dayTitle(draft.title)}). Discard it and start this one?`,{ok:'Discard and start',cancel:'Keep it',danger:true}))return;await idbDel('kv','woDraft');}
  const workouts=await idbGetAll('workouts'),lastMap={};
  const exercises=v.ex.map(e=>{const h=exerciseHistory(workouts,e.name),prev=h.length?h[h.length-1].sets:null;if(prev)lastMap[e.name]=prev;
    const n=Math.max((e.tgt&&(e.tgt.rounds||e.tgt.sets))||3,prev?prev.length:0);
    return{name:e.name,target:e.target,tgt:e.tgt,items:e.items,mode:e.mode||'reps',rest:e.rest,perSide:!!e.perSide,
      sets:Array.from({length:n},(_,i)=>e.mode==='time'||e.mode==='rounds'?{secs:''}:{weight:prev?(prev[Math.min(i,prev.length-1)]||{}).weight||'':'',reps:''})};});
  drawSession({id:uid(),date:todayStr(),dayKey:'together',title:v.title,notes:'',ts:Date.now(),planId:'together',together:{ids:[v.id],with:[v.from],role:'to'},exercises},lastMap,true);
}
/* ---------- results ---------- */
function togKg(v){v=+v;return Number.isFinite(v)?Math.min(1000,Math.max(0,Math.round(v*100)/100)):0;}
function togCleanResult(r){ // also used on the other person's summary: known fields, numbers in range
  if(!r||typeof r!=='object'||Array.isArray(r))return null;
  return{sets:cleanNum(r.sets,0,999,0),prs:cleanNum(r.prs,0,99,0),mins:cleanNum(r.mins,0,600,0),
    ex:(Array.isArray(r.ex)?r.ex:[]).slice(0,40).map(e=>{if(!e||typeof e!=='object')return null;const name=cleanStr(e.name,80);if(!name)return null;
      return{name,mode:['reps','time','rounds'].includes(e.mode)?e.mode:'reps',sets:(Array.isArray(e.sets)?e.sets:[]).slice(0,30).map(x=>x&&typeof x==='object'?{w:togKg(x.w),r:cleanNum(x.r,0,1000,0),s:cleanNum(x.s,0,36000,0)}:null).filter(Boolean)};}).filter(Boolean)};
}
function togResult(s){return togCleanResult({sets:sessionSummary(s).sets,prs:(s.prs||[]).length,mins:+s.mins||0,
  ex:(s.exercises||[]).map(e=>({name:e.name,mode:e.mode,sets:doneSets(e.sets).map(x=>({w:x.weight,r:x.reps,s:x.secs}))}))});}
/* Finishing (or re-saving) a together workout: queue my side's result, then send it. */
async function togFinish(session){
  const t=session.together;if(!t||!Array.isArray(t.ids)||!t.ids.length)return;
  const res=togResult(session),jobs=t.ids.map(id=>({id:togId(id),body:t.role==='to'?{status:'started',to_result:res}:{from_result:res}}));
  const q=((await idbGet('kv','togQueue'))?.v||[]).filter(j=>!jobs.some(x=>x.id===j.id));
  await idbPut('kv',{k:'togQueue',v:[...q,...jobs]}); // this device only; retried on the next load if offline now
  togFlush();
}
async function togFlush(){
  if(!togOn()||!navigator.onLine)return;
  const q=(await idbGet('kv','togQueue'))?.v||[];if(!q.length)return;
  const key=j=>j.id+JSON.stringify(j.body),gone=new Set();
  for(const j of q){try{const r=await sb('/rest/v1/together?id=eq.'+encodeURIComponent(j.id),{method:'PATCH',headers:{Prefer:'return=minimal'},body:JSON.stringify(j.body)});
    if(r.ok||(r.status>=400&&r.status<500))gone.add(key(j));}catch(e){}} // refused (e.g. the invite was declined): drop it, never retry forever
  const now=(await idbGet('kv','togQueue'))?.v||[];await idbPut('kv',{k:'togQueue',v:now.filter(j=>!gone.has(key(j)))});
}
/* ---------- "Day B, with Sam" (#view-togdone) ---------- */
function togSetsText(e){return e&&e.sets.length?exhSets({mode:e.mode,sets:e.sets.map(x=>({weight:x.w,reps:x.r,secs:x.s}))},false):'';}
function openTogDone(woId){togDoneId=woId;if(curView!=='togdone')togDoneFrom=curView;go('togdone');}
async function renderTogDone(){
  const body=$('#tdBody'),id=togDoneId,w=id&&await idbGet('workouts',id);
  if(!w||!w.together){$('#tdTitle').textContent='Together';$('#tdSub').textContent='';body.innerHTML='<p class="scr-empty">That workout is no longer here.</p>';return;}
  const t=w.together,names=togNames(t.with);
  $('#tdTitle').textContent=`${dayTitle(w.title)}, with ${names}`;$('#tdSub').textContent=niceDate(w.date);
  body.innerHTML='<p class="scr-empty">Loading…</p>';
  let rows=null;const ids=(t.ids||[]).map(togId).filter(Boolean);
  if(togOn()&&navigator.onLine&&ids.length){await togFlush();try{const res=await sb('/rest/v1/together?select=id,from_email,to_email,status,from_result,to_result&id=in.('+ids.join(',')+')');if(res.ok)rows=await res.json();}catch(e){}}
  if(togDoneId!==id||curView!=='togdone')return; // left meanwhile
  const me=togMe(),mine=togResult(w);
  const them=(Array.isArray(rows)?rows:[]).map(r=>{if(!r||typeof r!=='object')return null;const from=togEmail(r.from_email),to=togEmail(r.to_email),iSent=from===me,other=iSent?to:from;
    return other&&other!==me?{email:other,name:togName(other),declined:r.status==='declined',res:togCleanResult(iSent?r.to_result:r.from_result)}:null;}).filter(Boolean);
  const done=them.filter(p=>p.res),waiting=them.filter(p=>!p.res);
  const tile=(lab,r)=>`<div class="dtile"><span class="dlab">${esc(lab)}</span><span class="dtile-n">${r.sets} set${r.sets===1?'':'s'}</span><span class="rows">${[`${r.prs} PB${r.prs===1?'':'s'}`,r.mins?`${r.mins} min`:''].filter(Boolean).join(' · ')}</span></div>`;
  if(done.length&&!waiting.length)$('#tdSub').textContent=`${niceDate(w.date)} · you ${them.length>1?'all':'both'} finished`;
  const notes=rows==null?[`Connect to the internet to see how ${names} did.`]
    :waiting.map(p=>p.declined?`${p.name} couldn’t make it today.`:`Waiting for ${p.name} to finish. Their numbers show here once they do.`);
  let byEx='';
  if(done.length){const list=[];const add=e=>{if(!list.some(x=>exIdOf(x)===exIdOf(e.name)))list.push(e.name);};mine.ex.forEach(add);done.forEach(p=>p.res.ex.forEach(add));
    const pick=(r,name)=>r.ex.find(e=>exIdOf(e.name)===exIdOf(name));
    byEx=`<section><h3 class="scr-h">Exercise by exercise</h3><div class="rowlist">${list.map(name=>`<div class="rowitem togexrow"><span class="rowmain"><span class="rowt">${esc(exDisplay(name))}</span>
      <span class="togcols">${[['You',mine],...done.map(p=>[p.name,p.res])].map(([n,r])=>`<span class="rows">${esc(n)}: ${esc(togSetsText(pick(r,name))||'not done')}</span>`).join('')}</span></span></div>`).join('')}</div></section>`;}
  body.innerHTML=`<div class="togtiles">${tile('You',mine)}${done.map(p=>tile(p.name,p.res)).join('')}</div>
    ${notes.map(n=>`<p class="scr-note">${esc(n)}</p>`).join('')}${byEx}
    <p class="scr-note">Only this workout is shared, and you each see the other’s numbers once you have both finished. ${esc(names)}’s numbers never go into your history.</p>
    <button type="button" class="btn-quiet" data-openwo="${esc(w.id)}">Open my workout</button>`;
}
/* ---------- taps (called first by the delegated click handler in events.js) ---------- */
function togClick(t){ // synchronous: the rest of the click handler must not be delayed
  let b;const g=s=>t.closest(s);
  if((b=g('[data-togopen]'))){togInviteModal(b.dataset.togplan,b.dataset.togopen);return true;}
  if((b=g('[data-togpick]'))){const e=b.dataset.togpick;if(togPick.has(e))togPick.delete(e);else togPick.add(e);togPaintInvite().then(()=>{const r=$(`[data-togpick="${CSS.escape(e)}"]`);if(r)r.focus();});return true;}
  if(g('#togSend')){togSend();return true;}
  if(g('[data-togadd]')){togPartnerModal();return true;}
  if(g('#togAsk')){togAsk();return true;}
  if((b=g('[data-togyes]'))){togAnswer(b.dataset.togyes,'accepted');return true;}
  if((b=g('[data-togdecline]'))){togAnswer(b.dataset.togdecline,'declined');return true;}
  if((b=g('[data-togstart]'))){togStart(b.dataset.togstart);return true;}
  if((b=g('[data-togno]'))){togNo(b.dataset.togno);return true;}
  if((b=g('[data-togdone]'))){if(curView==='history')histScroll=window.scrollY;openTogDone(b.dataset.togdone);return true;}
  if(g('#tdBack')){go(togDoneFrom&&!['togdone','session','exhist'].includes(togDoneFrom)&&$('#view-'+togDoneFrom)?togDoneFrom:'history');return true;}
  return false;
}
