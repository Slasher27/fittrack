/* ============================ TRAIN TOGETHER (2026-12-01) ============================
   Partners are added once, by their exact sign-in email, and must accept (table `partners`;
   answering binds the row to the addressee's ACCOUNT, so identity is the account id, never the
   email). You then invite an accepted partner to the workout your Train screen shows (table
   `together`, one row per partner per day). Each person logs THEIR OWN workout in their own
   recorder, prefilled from their own history; when each finishes, a short summary of their
   own side is written to the row, and "Day B, with Sam" shows both once both have finished.
   The partner's numbers are only ever shown, never stored in your workouts.
   Trust: the database stamps who sent a row, to which account, only allows invites between
   accepted partners and only lets each person write their own side (supabase-schema.sql,
   TRAIN TOGETHER). Everything read from a row about the other person is still rebuilt from
   known fields here (cleanPlanEx / cleanStr / cleanNum / protoName from share.js) and escaped
   when shown. A partner's name is either what YOU typed for them (kv partnerNames, your own
   synced data) or the part of their server-stamped email before the @; never anything their
   app sends. There is no user search or listing. */
let TOG={partners:[],rows:[],at:0,busy:null,sig:'',hold:new Map(),acting:new Set()}; // rows: today's `together` rows I can see
let togCtx=null,togPick=new Set(),togPickFor='',togFail=[]; // the invite sheet: which workout, who is ticked, who failed last time
let togDoneId=null,togDoneFrom='history';
let PNAMES=Object.create(null); // email → the name you call them (kv partnerNames)
const TOG_EMAIL=/^[^@\s]+@[^@\s]+\.[^@\s]+$/;
function togOn(){return !!(window.authSignedIn&&authSignedIn());}
function togMe(){return (((window.authUser&&authUser())||{}).email||'').toLowerCase();}
function togUid(){return ((window.authUser&&authUser())||{}).uid||'';}
function togEmail(v){return cleanStr(v,254).toLowerCase();}
function togName(email){email=togEmail(email);if(PNAMES[email])return PNAMES[email];const n=cleanStr(email.split('@')[0],40)||'Your partner';return n.charAt(0).toUpperCase()+n.slice(1);}
function togNames(emails){const n=[...new Set((emails||[]).map(togEmail))].filter(Boolean).map(togName);return n.length<3?n.join(' and '):n.slice(0,-1).join(', ')+' and '+n[n.length-1];}
function togId(v){return cleanStr(v,64).replace(/[^A-Za-z0-9-]/g,'');}
async function togNamesLoad(){const v=(await idbGet('kv','partnerNames'))?.v;PNAMES=Object.create(null);
  if(v&&typeof v==='object')for(const[k,n]of Object.entries(v)){const name=cleanStr(n,40);if(name&&k.includes('@'))PNAMES[togEmail(k)]=name;}}
async function togSaveName(email,name){email=togEmail(email);name=cleanStr(name,40);if(!email||!name||name===togName(email))return;
  PNAMES[email]=name;await idbPut('kv',{k:'partnerNames',v:{...PNAMES}});} // synced kv: your own words for your own partners
/* every request makes sure the token is fresh first (a phone resumed after an hour holds an expired one) */
async function togSb(path,opts){if(!togOn()||!navigator.onLine)return null;try{await ensureToken();}catch(e){togSignedOut(e);return null;}try{return await sb(path,opts);}catch(e){return null;}}
function togSignedOut(e){if(e&&e.signedOut&&window.appShowAuth)appShowAuth();} // a dead session goes back to the sign-in gate, like everywhere else
const togJson=async r=>{try{const j=r&&r.ok?await r.json():null;return Array.isArray(j)?j:[];}catch(e){return [];}};

/* ---------- loading (at most every 30 s unless forced; offline or signed out = nothing) ---------- */
async function togLoad(force){
  if(!togOn()||!navigator.onLine){TOG.partners=[];TOG.rows=[];return false;}
  if(TOG.busy)return TOG.busy;
  if(!force&&Date.now()-TOG.at<30000)return false;
  TOG.at=Date.now();
  TOG.busy=(async()=>{try{
    await togNamesLoad();await togFlush();
    const [p,t]=await Promise.all([togSb('/rest/v1/partners?select=id,from_user,to_user,from_email,to_email,status&order=created_at.asc&limit=100'),
      togSb('/rest/v1/together?select=id,from_user,to_user,from_email,to_email,day,plan_id,day_key,workout,status,to_result&day=eq.'+todayStr()+'&order=created_at.asc&limit=20')]);
    if(!p&&!t)return false; // no token or no network: keep what we had
    TOG.partners=await togJson(p);TOG.rows=await togJson(t);
    const sig=JSON.stringify([TOG.partners.map(r=>[r&&r.id,r&&r.status]),TOG.rows.map(r=>[r&&r.id,r&&r.status])]);
    const changed=sig!==TOG.sig;TOG.sig=sig;return changed;
  }catch(e){return false;}finally{TOG.busy=null;}})();
  return TOG.busy;
}
function togRepaint(){if(curView==='today')return renderToday();if(curView==='train')return renderTrainStart();}
function togRefresh(){togLoad().then(ch=>{if(ch)togRepaint();});} // in the background; repaints Home or Train once if anything changed
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='hidden'){togCommitHolds();return;} // an answer waiting for its Undo is sent before the phone sleeps
  if(curView==='today'||curView==='train'){TOG.at=0;togRefresh();}else if(curView==='togdone')renderTogDone();});

function togPartners(){ // accepted (either direction), waiting for them, asking me, turned me down
  const me=togMe(),uid=togUid(),acc=new Map(),waiting=[],asking=[],declinedMe=[];
  for(const r of TOG.partners){if(!r||typeof r!=='object')continue;
    const mine=!!uid&&r.from_user===uid,toMe=(!!uid&&r.to_user===uid)||(!r.to_user&&togEmail(r.to_email)===me);
    if(!mine&&!toMe)continue;
    const other=togEmail(mine?r.to_email:r.from_email);if(!other||other===me)continue;
    const p={id:togId(r.id),email:other,name:togName(other)};
    if(r.status==='accepted'){const a=acc.get(other)||{...p,ids:[]};a.ids.push(p.id);acc.set(other,a);}
    else if(r.status==='pending'){if(mine)waiting.push(p);else if(!TOG.hold.has('p'+p.id))asking.push(p);}
    else if(r.status==='declined'&&mine)declinedMe.push(p);}
  return{accepted:[...acc.values()],waiting:waiting.filter(w=>!acc.has(w.email)),asking:asking.filter(a=>!acc.has(a.email)),declinedMe:declinedMe.filter(d=>!acc.has(d.email))};
}
/* The other person's workout, rebuilt from known fields only (never used as sent). */
function togCleanWorkout(w){w=w&&typeof w==='object'&&!Array.isArray(w)?w:{};
  const ex=(Array.isArray(w.ex)?w.ex:[]).slice(0,40).map(cleanPlanEx).filter(Boolean);ex.forEach(e=>normalizeTarget(e));
  return{title:dayTitle(cleanStr(w.title,60))||'Workout',ex};}
/* Today's invites to me that are still open, and not already being done (draft) or done on this device. At most 3. */
async function togIncoming(){
  if(!togOn()||!navigator.onLine)return [];
  const uid=togUid(),today=todayStr(),busy=new Set();
  const draft=(await idbGet('kv','woDraft'))?.v;if(draft&&draft.together)(draft.together.ids||[]).forEach(i=>busy.add(i));
  for(const w of await idbByDate('workouts',today))if(w.together)(w.together.ids||[]).forEach(i=>busy.add(i));
  return TOG.rows.filter(r=>r&&r.status==='pending'&&r.day===today&&uid&&r.to_user===uid&&r.from_user!==uid&&!busy.has(togId(r.id))&&!TOG.hold.has('t'+togId(r.id)))
    .map(r=>{const from=togEmail(r.from_email);return{id:togId(r.id),from,name:togName(from),...togCleanWorkout(r.workout)};}).filter(v=>v.id&&v.ex.length).slice(0,3);
}
/* Invites I sent today: the server rows (any device), plus this device's note for when they haven't loaded. */
async function togSent(planId,dayKey){
  const uid=togUid(),today=todayStr(),out=new Map();
  for(const r of TOG.rows)if(r&&uid&&r.from_user===uid&&r.day===today)out.set(togId(r.id),{id:togId(r.id),email:togEmail(r.to_email),planId:cleanStr(r.plan_id,80),dayKey:cleanStr(r.day_key,40),status:r.status,finished:!!r.to_result});
  const s=(await idbGet('kv','togSent'))?.v;
  if(s&&s.day===today)for(const x of s.list||[])if(!out.has(x.id)&&!TOG.rows.length)out.set(x.id,{...x,status:'pending'});
  return [...out.values()].filter(x=>(!planId||x.planId===planId)&&(!dayKey||x.dayKey===dayKey));
}
/* The line and the quiet button on Train's hero (and the line on Home's Next workout tile). */
async function togHeroInfo(planId,dayKey){
  await togNamesLoad();
  const l=await togSent(planId,dayKey),on=l.filter(x=>x.status!=='declined'),no=l.filter(x=>x.status==='declined');
  const line=on.length?`with ${togNames(on.map(x=>x.email))} today`:no.length?`${togNames(no.map(x=>x.email))} can’t make it today`:'';
  const btn=togOn()&&navigator.onLine?`<button type="button" class="btn-quiet" data-togopen="${esc(dayKey)}" data-togplan="${esc(planId)}">${on.length?esc('Invited: '+togNames(on.map(x=>x.email))):'Train together'}</button>`:'';
  return{line,btn};
}
/* The sender's session remembers the invites for the workout they start (startSession calls this). */
async function togAttach(session){if(session.together)return;const l=(await togSent(session.planId,session.dayKey)).filter(x=>x.status!=='declined');
  if(l.length)session.together={ids:l.map(x=>x.id),with:[...new Set(l.map(x=>x.email))],role:'from'};}
/* "Last time" for a together session: each exercise's own last time (not the last 'together' workout). */
function togLastMap(workouts,s){const m=Object.create(null);
  for(const e of s.exercises||[]){const h=exerciseHistory(workouts,e.name,{before:s.date,excludeId:s.id,ts:s.ts});if(h.length)m[e.name]=h[h.length-1].sets;}return m;}

/* ---------- Home and Train tiles ---------- */
function togInviteTiles(inv){return inv.map(v=>`<section class="dtile togtile" aria-label="Train together"><span class="dlab togl">Train together</span>
    <p class="togt">${esc(v.name)} invited you to do ${esc(v.title)} today</p>
    <span class="rows">${v.ex.length} exercise${v.ex.length===1?'':'s'} · you log your own sets</span>
    <div class="togbtns"><button type="button" class="btn" data-togstart="${esc(v.id)}">Start together</button><button type="button" class="btn-quiet" data-togno="${esc(v.id)}">Not today</button></div></section>`).join('');}
async function togHome(){ // the invite tile(s) and partner requests for the top of Home (Train shows the invites only)
  if(!togOn()||!navigator.onLine)return '';
  await togNamesLoad();
  const inv=await togIncoming(),ask=togPartners().asking.slice(0,3);
  const items=inv.map(v=>({html:togInviteTiles([v]),said:`${v.name} invited you to train`,inv:true}))
    .concat(ask.map(a=>({said:`${a.name} wants to train with you`,html:`<section class="dtile togtile" aria-label="Train together: partner request"><span class="dlab togl">Train together</span>
      <p class="togt">${esc(a.name)} wants to train with you</p><span class="rows togmail">${esc(a.email)}</span>
      <span class="rows">You’ll only see each other’s workouts you do together.</span>
      <div class="togbtns"><button type="button" class="btn" data-togyes="${esc(a.id)}">Accept</button><button type="button" class="btn-quiet" data-togdecline="${esc(a.id)}">Decline</button></div></section>`})));
  if(items.length<2)return items.map(i=>i.html).join('');
  const rest=items.slice(1); // on a narrow phone only the first shows in full; the rest fold into one row
  return items[0].html+rest.map(i=>i.html.replace('class="dtile togtile"','class="dtile togtile togextra"')).join('')
    +`<button type="button" class="dtile dtile-link togmorerow" ${rest.some(i=>i.inv)?'data-nav="train"':'data-togsheet'}><span class="rowmain"><span class="rowt">${rest.length} more: ${esc(rest[0].said)}</span></span><span class="chev" aria-hidden="true">›</span></button>`;
}
async function togOpenSheet(){const nx=nextWorkout(await idbGetAll('workouts'));if(nx)togInviteModal(PROG.id,nx.key);else go('train');}
async function togTrainTiles(){return togOn()&&navigator.onLine?togInviteTiles(await togIncoming()):'';}
/* after answering a tile: the next tile, else the screen's own heading / main button */
async function togAfterAnswer(){await togRepaint();
  const next=curView==='today'?($('#todayTog button')||$('#dayLabel')):($('#trainBody .togtile .btn')||$('#trainBody .hero2 .btn'));
  if(next){if(!next.matches('button'))next.setAttribute('tabindex','-1');next.focus({preventScroll:false});}}
/* "Not today" / "Decline": hidden at once, sent when the Undo runs out (or the app goes to the background) */
function togHold(key,msg,run){
  const h={run:()=>{clearTimeout(h.t);if(TOG.hold.get(key)!==h)return;TOG.hold.delete(key);run();}};h.t=setTimeout(h.run,8000);TOG.hold.set(key,h);
  togAfterAnswer();
  toastAction(msg,'Undo',()=>{clearTimeout(h.t);TOG.hold.delete(key);togAfterAnswer();});
}
function togCommitHolds(){for(const h of [...TOG.hold.values()])h.run();}

/* ---------- the "Train together" sheet ---------- */
async function togInviteModal(planId,dayKey){
  if(!togOn())return toast('Sign in to train together');
  const plan=planById(planId)||PROG,d=plan&&plan.days[dayKey];if(!d)return toast('That workout no longer exists');
  const key=plan.id+'/'+dayKey;if(togPickFor!==key){togPick=new Set();togPickFor=key;togPick.init=false;togFail=[];}
  togCtx={planId:plan.id,dayKey};
  openModal(`${shHead('Train together',esc((planDayCount(plan)>1?dayTitle(d.title):plan.name)+' · today'))}
    <p class="ms-lead">They get the same exercises. Each of you logs your own sets, starting from your own last weights.</p>
    <div id="togPeople" class="togpeople"><p class="ms-empty">${navigator.onLine?'Loading your training partners…':'You’re offline. Connect to invite a partner.'}</p></div>`);
  if(!navigator.onLine)return;
  await togLoad(true);togPaintInvite();
}
const TOG_TICK='<svg class="ic-s" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
async function togPaintInvite(focusSel){
  const box=$('#togPeople');if(!box||!togCtx)return;
  await togNamesLoad();
  const P=togPartners(),all=await idbGetAll('workouts');
  const times=e=>all.filter(w=>w.together&&(w.together.with||[]).includes(e)).length;
  const sentTo=new Map((await togSent()).map(x=>[x.email,x])); // one invite per partner per day, whatever the workout
  const acc=P.accepted.map(p=>({...p,n:times(p.email),sent:sentTo.get(p.email)})).sort((a,b)=>b.n-a.n||a.name.localeCompare(b.name));
  for(const e of [...togPick])if(!acc.some(p=>p.email===e&&!p.sent))togPick.delete(e);
  if(!togPick.init){const first=acc.find(p=>!p.sent);if(first){togPick.add(first.email);togPick.init=true;}} // the partner you train with most is ticked (once)
  const av=n=>`<span class="togav" aria-hidden="true">${esc(n.charAt(0))}</span>`;
  const sub=(p,txt)=>`<span class="rows togmail">${esc(p.email)}</span><span class="rows">${esc(txt)}</span>`;
  const status=p=>p.sent.status==='declined'?`${p.name} can’t make it today`:p.sent.status==='started'?(p.sent.finished?`${p.name} finished`:`${p.name} is training`):`Invited today. Waiting for ${p.name}`;
  const acts=html=>`<span class="togacts">${html}</span>`; // the row's actions sit under the name, never on a line of their own
  const rows=P.asking.map(a=>`<div class="rowitem togrow"><span class="togwho">${av(a.name)}<span class="rowmain"><span class="rowt">${esc(a.name)} wants to train with you</span>${sub(a,'You’ll only see workouts you do together')}</span></span>${acts(`<button type="button" class="btn-quiet sm" data-togyes="${esc(a.id)}">Accept</button><button type="button" class="btn-quiet sm" data-togdecline="${esc(a.id)}">Decline</button>`)}</div>`)
    .concat(acc.map(p=>`<div class="rowitem togrow">${p.sent?`<span class="togwho">${av(p.name)}<span class="rowmain"><span class="rowt">${esc(p.name)}</span>${sub(p,status(p))}</span></span>`
      :`<button type="button" class="togpick togwho" data-togpick="${esc(p.email)}" aria-pressed="${togPick.has(p.email)}">${av(p.name)}<span class="rowmain"><span class="rowt">${esc(p.name)}</span>${sub(p,p.n?`Trained with you ${p.n} time${p.n===1?'':'s'}`:'First time together')}</span><span class="togtick">${togPick.has(p.email)?TOG_TICK:''}</span></button>`}
      ${acts(`${p.sent&&p.sent.status==='pending'?`<button type="button" class="linkbtn" data-togwithdraw="${esc(p.sent.id)}">Withdraw invite</button>`:''}<button type="button" class="linkbtn" data-togremove="${esc(p.email)}" aria-label="Remove ${esc(p.name)} as a training partner">Remove</button>`)}</div>`))
    .concat(P.waiting.map(w=>`<div class="rowitem togrow"><span class="togwho"><span class="togav" aria-hidden="true">…</span><span class="rowmain"><span class="rowt">${esc(w.name)}</span>${sub(w,`Waiting for ${w.name} to accept you as a partner`)}</span></span>${acts(`<button type="button" class="linkbtn" data-togremove="${esc(w.email)}">Withdraw request</button>`)}</div>`));
  const open=acc.filter(p=>!p.sent),picked=open.filter(p=>togPick.has(p.email));
  const retry=togFail.length&&picked.length&&picked.every(p=>togFail.includes(p.email));
  const main=open.length?`<button type="button" class="btn sh-go" id="togSend"${picked.length?'':' disabled'}>${picked.length?esc((retry?'Try ':'Invite ')+togNames(picked.map(p=>p.email))+(retry?' again':'')):'Tick who to invite'}</button>`
    :!acc.length?`<button type="button" class="btn sh-go" data-togadd>Add a training partner</button>`:'';
  box.innerHTML=(rows.length?`<fieldset class="sh-meals"><legend>Your training partners</legend><div class="rowlist">${rows.join('')}</div></fieldset>`:`<p class="ms-empty">No training partners yet. Add one with the email they use for FitTrack.</p>`)
    +(togFail.length?`<p class="ob-err" role="alert">${esc(togNames(togFail))} could not be invited. Check your connection and try again.</p>`:'')
    +main+(acc.length||P.waiting.length?`<div class="sh-links"><button type="button" class="linkbtn" data-togadd>Add a training partner</button></div>`:'');
  if(focusSel){const f=$(focusSel)||$('#togSend')||$('#modalRoot .modal');if(f)f.focus();}
}
async function togSend(){
  const btn=$('#togSend');if(!btn||btn.disabled||!togCtx)return;
  const plan=planById(togCtx.planId),d=plan&&plan.days[togCtx.dayKey];if(!d){closeModal();return toast('That workout no longer exists');}
  const to=[...togPick];if(!to.length)return;
  if(!navigator.onLine)return toast('You’re offline. Connect to send the invite');
  btn.disabled=true;btn.textContent='Sending…';
  const workout={title:cleanStr(planDayCount(plan)>1?dayTitle(d.title):plan.name,60),ex:d.ex.slice(0,40).map(cleanPlanEx).filter(Boolean)};
  const done=[],already=[],failed=[],pid=new Map(togPartners().accepted.map(p=>[p.email,p.ids[0]]));
  for(const email of to){const res=await togSb('/rest/v1/together',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify({partner_id:pid.get(email),to_email:email,day:todayStr(),plan_id:plan.id,day_key:togCtx.dayKey,workout})});
    const row=res&&res.ok?(await togJson(res))[0]:null;
    if(row&&togId(row.id))done.push({id:togId(row.id),email,planId:plan.id,dayKey:togCtx.dayKey});else if(res&&res.status===409)already.push(email);else failed.push(email);}
  if(done.length){const s=(await idbGet('kv','togSent'))?.v,list=s&&s.day===todayStr()?s.list||[]:[];
    await idbPut('kv',{k:'togSent',v:{day:todayStr(),list:[...list,...done]}});} // this device only (not a synced kv key)
  await togLoad(true);
  if(failed.length){togFail=failed;togPick=new Set(failed);togPick.init=true;await togPaintInvite('#togSend'); // the sheet stays: say who, offer to try them again
    if(done.length)toast(`Invited ${togNames(done.map(x=>x.email))}`);return;}
  togFail=[];togPick=new Set();togPick.init=true;closeModal();
  toast([done.length?`Invited ${togNames(done.map(x=>x.email))}. Start when you’re ready`:'',already.length?`${togNames(already)} ${already.length>1?'were':'was'} already invited today`:''].filter(Boolean).join('. '));
  if(curView==='train')renderTrainStart();
}
async function togWithdraw(id){
  if(TOG.acting.has(id))return;TOG.acting.add(id);
  const r=await togSb('/rest/v1/together?id=eq.'+encodeURIComponent(id),{method:'DELETE',headers:{Prefer:'return=minimal'}});TOG.acting.delete(id);
  if(!r||!r.ok)return toast('That didn’t go through. Try again');
  const s=(await idbGet('kv','togSent'))?.v;if(s&&s.list)await idbPut('kv',{k:'togSent',v:{...s,list:s.list.filter(x=>x.id!==id)}});
  await togLoad(true);toast('Invite withdrawn');await togPaintInvite('#togPeople [data-togpick], #togSend');if(curView==='train')renderTrainStart();
}
async function togRemove(email){ // an accepted partner (asks first) or a request you sent (no question)
  const P=togPartners(),a=P.accepted.find(p=>p.email===email),w=P.waiting.find(p=>p.email===email);if(!a&&!w)return;
  if(a&&!await uiConfirm(`Remove ${a.name} as a training partner? You stop seeing each other’s invites. You can add them again later.`,{ok:'Remove partner',cancel:'Keep',danger:true}))return;
  if(TOG.acting.has(email))return;TOG.acting.add(email);
  let ok=true;for(const id of a?a.ids:[w.id]){const r=await togSb('/rest/v1/partners?id=eq.'+encodeURIComponent(id),{method:'DELETE',headers:{Prefer:'return=minimal'}});if(!r||!r.ok)ok=false;}
  TOG.acting.delete(email);
  if(!ok)return toast('That didn’t go through. Try again');
  await togLoad(true);toast(a?`${a.name} is no longer a training partner`:'Request withdrawn');await togPaintInvite('#togPeople button, #togSend');
}
/* ---------- adding a partner ---------- */
function togPartnerModal(){
  openModal(`${shHead('Add a training partner')}
    <p class="ms-lead">Type the email they sign in to FitTrack with. They’ll be asked to accept. Partners only ever see the workouts you do together, never your food, weight or other workouts.</p>
    <label class="sh-fl" for="togEmail">Their FitTrack email<input id="togEmail" type="email" inputmode="email" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="name@example.com"></label>
    <label class="sh-fl" for="togCall">What do you call them? (optional)<input id="togCall" autocomplete="off" maxlength="40" placeholder="e.g. Sam"></label>
    <p class="ob-err hidden" id="togErr" role="alert"></p>
    <button type="button" class="btn sh-go" id="togAsk">Send partner request</button>
    <p class="ms-empty">Not on FitTrack yet? Invite them first: account menu, then Invite someone.</p>`);
  shFocus('togEmail');
  const m=$('#modalRoot .modal');
  if(togCtx){const back=()=>{togInviteModal(togCtx.planId,togCtx.dayKey);return true;};m.escBack=back;m.querySelector('.sh-h .x').onclick=back;} // Esc / ✕ return to the invite sheet
  for(const id of ['togEmail','togCall'])$('#'+id).addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();togAsk();}});
}
async function togAsk(){
  const btn=$('#togAsk'),inp=$('#togEmail');if(!btn||btn.disabled||!inp)return;
  const to=inp.value.trim().toLowerCase(),call=cleanStr($('#togCall').value,40);
  const err=m=>{const e=$('#togErr');if(!e)return;e.textContent=m||'';e.classList.toggle('hidden',!m);
    if(m){inp.setAttribute('aria-invalid','true');inp.setAttribute('aria-describedby','togErr');inp.focus();}else inp.removeAttribute('aria-invalid');};
  if(to.length>254||!TOG_EMAIL.test(to))return err('Enter their email, like name@example.com');
  if(to===togMe())return err('That’s your own email. Type your partner’s');
  const P=togPartners();
  if(P.accepted.some(p=>p.email===to))return err(`${togName(to)} is already your training partner`);
  if(P.waiting.some(p=>p.email===to))return err(`You already asked ${togName(to)}. Waiting for them to accept`);
  if(P.declinedMe.some(p=>p.email===to))return err(`${togName(to)} declined your request`);
  if(!navigator.onLine)return err('You’re offline. Connect to send the request');
  err('');btn.disabled=true;
  if(call)await togSaveName(to,call);
  const asking=P.asking.find(a=>a.email===to); // they already asked you: adding them is saying yes
  if(asking){btn.disabled=false;await togAnswer(asking.id,'accepted',true);if(togCtx)togInviteModal(togCtx.planId,togCtx.dayKey);else closeModal();return;}
  const res=await togSb('/rest/v1/partners',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({to_email:to})});
  btn.disabled=false;
  if(!res||!res.ok){let msg='';try{msg=(await res.json()).message||'';}catch(e){}
    return err(res&&res.status===409?`You already asked ${togName(to)}`:/TOO_MANY/.test(msg)?'You have 20 requests waiting. Withdraw some first':'The request didn’t go through. Check your connection and try again');}
  await togLoad(true);toast(`Request sent to ${togName(to)}. They’ll see it next time they open FitTrack`);
  if(togCtx&&$('#modalRoot .modal'))togInviteModal(togCtx.planId,togCtx.dayKey);else closeModal();
}
async function togAnswer(id,status,named){
  const p=togPartners().asking.find(a=>a.id===id);if(!p||TOG.acting.has(id))return;
  if(!navigator.onLine)return toast('You’re offline. Connect to answer');
  const send=async()=>{const r=await togSb('/rest/v1/partners?id=eq.'+encodeURIComponent(id),{method:'PATCH',headers:{Prefer:'return=minimal'},body:JSON.stringify({status})});
    if(!r||!r.ok){toast('That didn’t go through. Try again');TOG.at=0;}await togLoad(true);if($('#togPeople'))togPaintInvite();else togRepaint();return r&&r.ok;};
  if(status==='declined'){togHold('p'+id,`Declined ${p.name}’s request`,send);if($('#togPeople'))togPaintInvite('#togPeople button, #togSend');return;}
  TOG.acting.add(id);const ok=await send();TOG.acting.delete(id);if(!ok)return;
  if(!named){const n=await uiPrompt(`You and ${p.name} are training partners. What do you call them?`,p.name,{label:'Their name',ok:'Save',cancel:'Skip'});if(n)await togSaveName(p.email,n);}
  toast(`You and ${togName(p.email)} are training partners`);
  if($('#togPeople'))togPaintInvite('#togPeople button, #togSend');else togAfterAnswer();
}
/* ---------- receiving ---------- */
function togNo(id){
  const r=TOG.rows.find(x=>x&&togId(x.id)===id);if(!r)return;
  togHold('t'+id,`Told ${togName(r.from_email)} not today`,async()=>{
    const res=await togSb('/rest/v1/together?id=eq.'+encodeURIComponent(id),{method:'PATCH',headers:{Prefer:'return=minimal'},body:JSON.stringify({status:'declined'})});
    if(res&&res.ok)r.status='declined';else{toast('That didn’t go through. The invite is back');togRepaint();}});
}
/* Start together: your own recorder with their exercises, every weight from YOUR last time.
   The invite is marked 'started' as soon as you start (queued if offline), so the sender sees
   you training and can no longer withdraw it (which would delete the row and lose your result);
   your result is written when you finish (togFinish).
   Exercise names come from the other person: each is replaced by the catalog's own name when
   there is a match, and kept short otherwise, because they end up in your history and in what
   the coach is told about your training. */
async function togStart(id){
  if(TOG.acting.has(id))return;TOG.acting.add(id);
  try{
    const v=(await togIncoming()).find(x=>x.id===id);if(!v)return toast('That invite is no longer open');
    const draft=(await idbGet('kv','woDraft'))?.v;
    if(draft){if(!await uiConfirm(`You have an unfinished workout (${dayTitle(draft.title)}). Discard it and start this one?`,{ok:'Discard and start',cancel:'Keep it',danger:true}))return;await idbDel('kv','woDraft');}
    const workouts=await idbGetAll('workouts');
    const exercises=v.ex.map(e=>{const c=exFind(e.name),name=c?c.name:cleanStr(e.name,60);if(!name||protoName(name))return null;const h=exerciseHistory(workouts,name),prev=h.length?h[h.length-1].sets:null;
      const n=Math.max((e.tgt&&(e.tgt.rounds||e.tgt.sets))||3,prev?prev.length:0);
      return{name,target:e.target,tgt:e.tgt,items:e.items,mode:e.mode||'reps',rest:e.rest,perSide:!!e.perSide,
        sets:Array.from({length:n},(_,i)=>e.mode==='time'||e.mode==='rounds'?{secs:''}:{weight:prev?(prev[Math.min(i,prev.length-1)]||{}).weight||'':'',reps:''})};}).filter(Boolean);
    const session={id:uid(),date:todayStr(),dayKey:'together',title:v.title,notes:'',ts:Date.now(),planId:'together',together:{ids:[v.id],with:[v.from],role:'to'},exercises};
    await drawSession(session,togLastMap(workouts,session),true);
    await togQueue([{id:v.id,body:{status:'started'}}]); // the sender sees "Sam is training" (and can no longer withdraw it); the result follows at finish
  }finally{TOG.acting.delete(id);}
}
/* ---------- results ---------- */
function togKg(v){v=+v;return Number.isFinite(v)?Math.min(1000,Math.max(0,Math.round(v*100)/100)):0;}
function togCleanResult(r){ // also used on the other person's summary: known fields, numbers in range
  if(!r||typeof r!=='object'||Array.isArray(r))return null;
  return{sets:cleanNum(r.sets,0,999,0),prs:cleanNum(r.prs,0,99,0),mins:cleanNum(r.mins,0,600,0),
    ex:(Array.isArray(r.ex)?r.ex:[]).slice(0,40).map(e=>{if(!e||typeof e!=='object')return null;const name=cleanStr(e.name,80);if(!name||protoName(name))return null;
      return{name,mode:['reps','time','rounds'].includes(e.mode)?e.mode:'reps',sets:(Array.isArray(e.sets)?e.sets:[]).slice(0,30).map(x=>x&&typeof x==='object'?{w:togKg(x.w),r:cleanNum(x.r,0,1000,0),s:cleanNum(x.s,0,36000,0)}:null).filter(Boolean)};}).filter(Boolean)};
}
function togResult(s){return togCleanResult({sets:sessionSummary(s).sets,prs:(s.prs||[]).length,mins:+s.mins||0,
  ex:(s.exercises||[]).map(e=>({name:e.name,mode:e.mode,sets:doneSets(e.sets).map(x=>({w:x.weight,r:x.reps,s:x.secs}))}))});}
/* Finishing (or re-saving) a together workout: queue my side's result, then send it. */
async function togFinish(session){
  const t=session.together;if(!t||!Array.isArray(t.ids)||!t.ids.length)return;
  const res=togResult(session),jobs=t.ids.map(id=>({id:togId(id),body:t.role==='to'?{status:'started',to_result:res}:{from_result:res}}));
  await togQueue(jobs);
  if(((await idbGet('kv','togQueue'))?.v||[]).some(j=>jobs.some(x=>x.id===j.id)))toast(`Saved. Your sets reach ${togNames(t.with)} once you’re back online`);
}
async function togQueue(jobs){ // this device only; a newer job for the same invite replaces an older one; retried on the next load
  const q=((await idbGet('kv','togQueue'))?.v||[]).filter(j=>!jobs.some(x=>x.id===j.id));
  await idbPut('kv',{k:'togQueue',v:[...q,...jobs]});await togFlush();
}
let togFlushing=null;
async function togFlush(){
  if(togFlushing)return togFlushing;
  togFlushing=(async()=>{try{
    if(!togOn()||!navigator.onLine)return;
    const q=(await idbGet('kv','togQueue'))?.v||[];if(!q.length)return;
    try{await ensureToken();}catch(e){togSignedOut(e);return;} // no fresh token: keep everything for later
    const key=j=>j.id+JSON.stringify(j.body),gone=new Set(),tried=new Set();
    for(const j of q){let r=null,rows=0;try{r=await sb('/rest/v1/together?id=eq.'+encodeURIComponent(j.id),{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify(j.body)});rows=r.ok?(await togJson(r)).length:0;}catch(e){}
      if(r&&((r.ok&&rows)||[400,404,409].includes(r.status)))gone.add(key(j)); // saved (a row came back), or refused for good
      else if(r&&r.ok&&(j.tries||0)>=9)gone.add(key(j)); // ten times "no row changed": the invite is gone, stop trying
      else if(r&&r.ok)tried.add(key(j));} // no row changed yet, or 401/403/408/429/5xx: retry later
    const now=(await idbGet('kv','togQueue'))?.v||[];await idbPut('kv',{k:'togQueue',v:now.filter(j=>!gone.has(key(j))).map(j=>tried.has(key(j))?{...j,tries:(j.tries||0)+1}:j)});
  }finally{togFlushing=null;}})();
  return togFlushing;
}
/* ---------- "Day B, with Sam" (#view-togdone) ---------- */
function togSetsText(e){return e&&e.sets.length?exhSets({mode:e.mode,sets:e.sets.map(x=>({weight:x.w,reps:x.r,secs:x.s}))},false):'';}
function openTogDone(woId){togDoneId=woId;if(curView!=='togdone')togDoneFrom=curView;go('togdone');}
async function renderTogDone(){
  const body=$('#tdBody'),id=togDoneId,w=id&&await idbGet('workouts',id);
  {const bk=$('#tdBack'),lab=togDoneFrom==='history'?'Back to History':togDoneFrom==='train'?'Back to Train':'Back';bk.setAttribute('aria-label',lab);bk.title=lab;}
  const focusTitle=()=>{if(curView==='togdone'&&togDoneId===id&&!$('#view-togdone').contains(document.activeElement))$('#tdTitle').focus({preventScroll:true});};
  if(!w||!w.together){$('#tdTitle').textContent='Together';$('#tdSub').textContent='';body.innerHTML='<p class="scr-empty">That workout is no longer here.</p>';focusTitle();return;}
  await togNamesLoad();
  const t=w.together,names=togNames(t.with),sub=`${dayTitle(w.title)} · ${niceDate(w.date)}`;
  $('#tdTitle').textContent=`${dayName(w.title)}, with ${names}`;$('#tdSub').textContent=sub;focusTitle();
  if(!body.querySelector('.togtiles'))body.innerHTML='<p class="scr-empty">Loading…</p>';
  let rows=null;const ids=(t.ids||[]).map(togId).filter(Boolean);
  if(ids.length){await togFlush();const res=await togSb('/rest/v1/together?select=id,from_user,to_user,from_email,to_email,status,from_result,to_result&id=in.('+ids.join(',')+')');if(res&&res.ok)rows=await togJson(res);}
  if(togDoneId!==id||curView!=='togdone')return; // left meanwhile
  const uid=togUid(),mine=togResult(w),past=w.date!==todayStr();
  const them=(Array.isArray(rows)?rows:[]).map(r=>{if(!r||typeof r!=='object')return null;const iSent=!!uid&&r.from_user===uid,other=togEmail(iSent?r.to_email:r.from_email);
    return other&&other!==togMe()?{email:other,name:togName(other),declined:r.status==='declined',res:togCleanResult(iSent?r.to_result:r.from_result)}:null;}).filter(Boolean);
  const done=them.filter(p=>p.res),waiting=them.filter(p=>!p.res);
  const tile=(lab,r)=>`<div class="dtile"><span class="dlab">${esc(lab)}</span><span class="dtile-n">${r.sets} set${r.sets===1?'':'s'}</span><span class="rows">${[r.prs?`${r.prs} PB${r.prs===1?'':'s'}`:'',r.mins?`${r.mins} min`:''].filter(Boolean).join(' · ')}</span></div>`;
  if(done.length&&!waiting.length)$('#tdSub').textContent=`${sub} · you ${them.length>1?'all':'both'} finished`;
  const notes=rows==null?[`Connect to the internet to see how ${names} did.`]
    :waiting.map(p=>p.declined?`${p.name} couldn’t make it.`:past?`${p.name} didn’t log this workout.`:`Waiting for ${p.name} to finish. Their numbers show here once they do.`);
  const canWait=rows!=null&&!past&&waiting.some(p=>!p.declined);
  let byEx='';
  if(done.length){const list=[];const add=e=>{if(!list.some(x=>exIdOf(x)===exIdOf(e.name)))list.push(e.name);};mine.ex.forEach(add);done.forEach(p=>p.res.ex.forEach(add));
    const pick=(r,name)=>r.ex.find(e=>exIdOf(e.name)===exIdOf(name)),sides=[['You',mine],...done.map(p=>[p.name,p.res])];
    const did=list.filter(n=>sides.some(([,r])=>togSetsText(pick(r,n)))),none=list.filter(n=>!did.includes(n));
    byEx=`<section><h3 class="scr-h">Exercise by exercise</h3><div class="rowlist">${did.map(name=>`<div class="rowitem togexrow"><span class="rowmain"><span class="rowt">${esc(exDisplay(name))}</span>
      <span class="togcols">${sides.map(([n,r])=>`<span class="rows">${esc(n)}: ${esc(togSetsText(pick(r,name))||'not done')}</span>`).join('')}</span></span></div>`).join('')}</div>
      ${none.length?`<p class="scr-note">Not done by either of you: ${esc(none.map(exDisplay).join(', '))}</p>`:''}</section>`;}
  body.innerHTML=`<div class="togtiles">${tile('You',mine)}${done.map(p=>tile(p.name,p.res)).join('')}</div>
    ${notes.map(n=>`<p class="scr-note">${esc(n)}</p>`).join('')}${canWait?`<button type="button" class="linkbtn" data-togrecheck>Check again</button>`:''}${byEx}
    <p class="scr-note">Only this workout is shared, and you each see the other’s numbers once you have both finished. ${esc(names)}’s numbers never go into your history.</p>
    <button type="button" class="btn-quiet" data-openwo="${esc(w.id)}">Open my workout</button>`;
}
/* ---------- taps (called first by the delegated click handler in events.js) ---------- */
function togClick(t){ // synchronous: the rest of the click handler must not be delayed
  let b;const g=s=>t.closest(s);
  if((b=g('[data-togopen]'))){togInviteModal(b.dataset.togplan,b.dataset.togopen);return true;}
  if((b=g('[data-togpick]'))){const e=b.dataset.togpick;if(togPick.has(e))togPick.delete(e);else togPick.add(e);togFail=togFail.filter(x=>togPick.has(x));togPaintInvite(`[data-togpick="${CSS.escape(e)}"]`);return true;}
  if(g('#togSend')){togSend();return true;}
  if(g('[data-togadd]')){togPartnerModal();return true;}
  if(g('#togAsk')){togAsk();return true;}
  if((b=g('[data-togyes]'))){togAnswer(b.dataset.togyes,'accepted');return true;}
  if((b=g('[data-togdecline]'))){togAnswer(b.dataset.togdecline,'declined');return true;}
  if((b=g('[data-togwithdraw]'))){togWithdraw(b.dataset.togwithdraw);return true;}
  if((b=g('[data-togremove]'))){togRemove(b.dataset.togremove);return true;}
  if((b=g('[data-togstart]'))){togStart(b.dataset.togstart);return true;}
  if((b=g('[data-togno]'))){togNo(b.dataset.togno);return true;}
  if(g('[data-togrecheck]')){renderTogDone();return true;}
  if(g('[data-togsheet]')){togOpenSheet();return true;}
  if((b=g('[data-togdone]'))){if(curView==='history')histScroll=window.scrollY;openTogDone(b.dataset.togdone);return true;}
  if(g('#tdBack')){const to=togDoneFrom&&!['togdone','session','exhist'].includes(togDoneFrom)&&$('#view-'+togDoneFrom)?togDoneFrom:'history',id=togDoneId;go(to);
    if(to==='history')setTimeout(()=>{const r=$(`#histBody [data-togdone="${CSS.escape(id||'')}"]`);if(r)r.focus({preventScroll:true});},150);return true;}
  return false;
}
