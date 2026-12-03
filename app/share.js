/* ============================ INVITES & PLAN SHARING (v3 stage 5) ============================
   Invites: any signed-in user creates a code → QR / link (?invite=CODE) → the invitee's sign-up
   carries it as metadata → the DB trigger consumes it (see supabase-schema.sql). Sign-up form
   pre-checks the code through the anon RPC invite_valid().
   Sharing: a plan is shared BY EMAIL as a snapshot row in plan_shares; the recipient sees it on
   their next launch/sync, previews it, and imports a COPY (source 'shared') into their library —
   their logs, targets and meals stay their own. Kit mismatches are flagged for adaptation. */
function inviteCode(){const A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let s='';const r=crypto.getRandomValues(new Uint8Array(8));for(const b of r)s+=A[b%A.length];return s;}
function inviteLink(code){return location.origin+location.pathname+'?invite='+encodeURIComponent(code);}
async function inviteModal(){
  if(!authSignedIn())return toast('Sign in first — invites are tied to your account');
  openModal(`${shHead('Invite someone')}
   <p class="ms-lead">They scan the code or open the link, make an account and answer the setup questions. The coach then builds their own plan. Each code works once.</p>
   <label class="sh-fl" for="invNote">Who it’s for, if you want a reminder<input id="invNote" autocomplete="off" placeholder="e.g. Sam"></label>
   <button type="button" class="btn sh-go" id="invNew">Make an invite</button>
   <div id="invOut"></div>
   <div id="invList"></div>`);
  const paintList=async()=>{try{const res=await sb('/rest/v1/invites?select=code,note,created_at,used_at&order=created_at.desc&limit=20');const rows=res.ok?await res.json():[];
    $('#invList').innerHTML=rows.length?`<label class="fl">Your invites</label>${rows.map(r=>`<div class="entry"><div><div class="n" style="font-family:var(--font-display);letter-spacing:.08em">${esc(r.code)}</div><div class="s">${esc(r.note||'')}${r.used_at?' · used '+niceDate(r.used_at.slice(0,10)):' · unused'}</div></div>${r.used_at?'':`<button class="pillbtn" data-invshow="${esc(r.code)}">Show</button>`}</div>`).join('')}`:'';}catch{}};
  const show=code=>{const link=inviteLink(code);$('#invOut').innerHTML=`<div class="card" style="text-align:center"><div style="font-family:var(--font-display);font-size:var(--fs-2xl);letter-spacing:.12em">${esc(code)}</div><canvas id="invQr" style="width:min(240px,70vw);margin:10px auto;display:block"></canvas><input id="invLink" readonly value="${esc(link)}" style="text-align:center"><div class="btnrow" style="margin-top:8px"><button class="btn sec sm" id="invCopy">Copy link</button>${navigator.share?'<button class="btn sec sm" id="invShare">Share…</button>':''}</div></div>`;
    try{drawQR($('#invQr'),link);}catch{}
    $('#invCopy').onclick=async()=>{try{await navigator.clipboard.writeText(link);}catch{$('#invLink').select();document.execCommand('copy');}toast('Link copied');};
    const sh=$('#invShare');if(sh)sh.onclick=()=>navigator.share({title:'Join me on FitTrack',text:'Your invite code: '+code,url:link}).catch(()=>{});};
  $('#invNew').onclick=async()=>{const code=inviteCode();const note=$('#invNote').value.trim();
    const res=await sb('/rest/v1/invites',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({code,note})});
    if(!res.ok)return toast('Could not create invite ('+res.status+') — is the schema up to date?');
    show(code);paintList();};
  $('#invList').onclick=e=>{const b=e.target.closest('[data-invshow]');if(b)show(b.dataset.invshow);};
  paintList();
}
/* Called by the sign-up form before submitting. */
async function inviteValid(code){
  try{const res=await sb('/rest/v1/rpc/invite_valid',{method:'POST',body:JSON.stringify({p_code:code})},false);if(!res.ok)return null;return await res.json()===true;}catch{return null;}
}

/* ---------- sharing ---------- */
/* the email sheet for sharing any plan; snap is the snapshot, or a function that builds it */
function shareByEmail(head,name,lead,label,snap){
  if(!authSignedIn())return toast('Sign in to share plans');
  openModal(`${shHead(head,esc(name))}<p class="ms-lead">${lead}</p>
   <label class="sh-fl" for="shEmail">The email they use for FitTrack<input id="shEmail" type="email" inputmode="email" autocapitalize="off" autocomplete="off" placeholder="name@example.com"></label>
   <button type="button" class="btn sh-go" id="shSend">${label}</button>`);
  $('#shSend').onclick=async()=>{const to=$('#shEmail').value.trim().toLowerCase();if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)){toast('Enter a valid email');$('#shEmail').focus();return;}if($('#shSend').disabled)return;$('#shSend').disabled=true;
    let res;try{const plan=typeof snap==='function'?await snap():snap;res=await sb('/rest/v1/plan_shares',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({to_email:to,from_email:(authUser()||{}).email||'',plan})});}catch(e){res={ok:false,status:'offline'};}
    if(!res.ok){$('#shSend').disabled=false;return toast('Share failed ('+res.status+'). Try again');}
    closeModal();toast(`Shared with ${to}. They’ll see it next time they open FitTrack`);};
}
const claimShare=(r,status)=>sb('/rest/v1/plan_shares?id=eq.'+encodeURIComponent(r.id),{method:'PATCH',headers:{Prefer:'return=minimal'},body:JSON.stringify({claimed_at:new Date().toISOString(),status})}).catch(()=>{});
function sharePlanModal(planId){
  const plan=PLANS.find(p=>p.id===planId);if(!plan)return;
  shareByEmail('Share this plan',plan.name,'They get their own copy in their plans, with their own logs, targets and meals. Your copy stays yours.','Share plan',
    {name:plan.name,description:plan.description||'',days:plan.days,schedule:plan.schedule,weeks:plan.weeks||null,sourcePlanId:plan.id});
}
/* On launch/sync: anything shared with me that I haven't handled yet? */
let sharesChecked=false;
async function checkPlanShares(force){
  if(!authSignedIn()||!navigator.onLine||(sharesChecked&&!force))return;
  if(curView==='onboard'||curView==='session'){sharesChecked=false;return;} // never interrupt setup or a workout — finishToApp() re-checks
  sharesChecked=true;
  let rows=[];try{const res=await sb('/rest/v1/plan_shares?select=id,from_email,plan,created_at&claimed_at=is.null&order=created_at.asc');if(res.ok)rows=await res.json();}catch{return;}
  const me=((authUser()||{}).email||'').toLowerCase();
  // the sender can read their own rows too: only offer what is addressed to me; a broken row is skipped, never fatal
  for(const r of (Array.isArray(rows)?rows:[]).filter(r=>r&&(r.from_email||'').toLowerCase()!==me)){try{await (r.plan&&r.plan.kind==='meal'?offerSharedMealPlan(r):offerSharedPlan(r));}catch(e){console.warn('skipped a shared plan that could not be read',e);}}
}
/* A shared plan comes from another person's device, so nothing in it is trusted: it is rebuilt
   from known fields only, with text cut to length and every number forced into range. Anything
   malformed is dropped. (Text is still escaped wherever it is shown; this guards the fields
   that are used as numbers or looked up as keys.) */
function cleanStr(v,n){return (typeof v==='string'||typeof v==='number'?String(v):'').replace(/[\u0000-\u001f]/g,' ').trim().slice(0,n||80);}
/* A name that is also a property of every object ('constructor', '__proto__', 'toString'…) would
   break lookups like map[name] across the app, so names from another person must never be one. */
function protoName(n){n=String(n);return n in Object.prototype||exKey(n) in Object.prototype||exKey(n).replace(/ /g,'') in Object.prototype;}
function cleanNum(v,lo,hi,def){v=Math.round(+v);return Number.isFinite(v)?Math.min(hi,Math.max(lo,v)):def;}
function cleanPlanEx(e){
  if(!e||typeof e!=='object')return null;
  const name=cleanStr(e.name,80);if(!name||protoName(name))return null;
  const mode=['reps','time','rounds'].includes(e.mode)?e.mode:'reps';
  const out={name,mode,perSide:e.perSide===true,type:EX_TYPES.includes(e.type)?e.type:'other'};
  const t=e.tgt&&typeof e.tgt==='object'?e.tgt:null;
  if(t){
    if(mode==='rounds')out.tgt={rounds:cleanNum(t.rounds,1,30,3)};
    else if(mode==='time')out.tgt={sets:cleanNum(t.sets,1,20,3),secs:cleanNum(t.secs,1,3600,30)};
    else if(t.reps==='amrap')out.tgt={sets:cleanNum(t.sets,1,20,3),reps:'amrap'};
    else{const r=t.reps&&typeof t.reps==='object'?t.reps:{};const mn=cleanNum(r.min,1,200,8);out.tgt={sets:cleanNum(t.sets,1,20,3),reps:{min:mn,max:Math.max(mn,cleanNum(r.max,1,200,mn))}};}
  }else out.target=cleanStr(e.target,40); // old free-text target; normalizeTarget() parses it
  const rest=cleanNum(e.rest,0,900,0);if(rest)out.rest=rest;
  if(Array.isArray(e.items)){
    out.items=e.items.slice(0,12).map(i=>{if(!i||typeof i!=='object')return null;const nm=cleanStr(i.name,60);if(!nm||protoName(nm))return null;
      const it={name:nm,perSide:i.perSide===true};if(i.secs!=null)it.secs=cleanNum(i.secs,1,3600,30);else if(i.reps!=null)it.reps=cleanNum(i.reps,1,200,10);return it;}).filter(Boolean);
    if(!out.items.length)delete out.items;
  }
  return out;
}
function cleanSharedPlan(p){
  p=p&&typeof p==='object'?p:{};const days={};let n=0;
  for(const[k,d]of Object.entries(p.days&&typeof p.days==='object'&&!Array.isArray(p.days)?p.days:{})){
    if(n>=14)break;const key=cleanStr(k,24).replace(/[^A-Za-z0-9_-]/g,'');if(!key||!d||typeof d!=='object'||days[key])continue;
    const ex=(Array.isArray(d.ex)?d.ex:[]).slice(0,40).map(cleanPlanEx).filter(Boolean);
    days[key]={title:cleanStr(d.title,80)||('Day '+key),ex};n++;
  }
  const schedule={};
  for(const[wd,k]of Object.entries(p.schedule&&typeof p.schedule==='object'?p.schedule:{}))if(DAY_ORDER.includes(wd)&&typeof k==='string'&&days[k])schedule[wd]=k;
  return{name:cleanStr(p.name,60)||'Shared plan',description:cleanStr(p.description,160),days,schedule,sourcePlanId:cleanStr(p.sourcePlanId,60)};
}
function planKitIssues(plan){
  const out=[];for(const[k,d]of Object.entries(plan.days||{}))for(const e of d.ex||[]){const c=exFind(e.name);if(c&&!exAvailable(c))out.push(`${e.name} (Day ${k}: ${exMissing(c).join(', ')})`);}return out;
}
function offerSharedPlan(r){
  return new Promise(resolve=>{
    const p=cleanSharedPlan(r.plan);const days=Object.entries(p.days);const issues=planKitIssues(p); // never use r.plan directly
    openModal(`<div class="sh-h"><div class="sh-ht"><h3>Plan shared with you</h3></div><button type="button" class="iconbtn x" id="shLater" aria-label="Decide later"><svg class="ic-s" aria-hidden="true"><use href="#i-x"/></svg></button></div>
      <p class="ms-lead"><b>${esc(r.from_email||'Someone')}</b> shared <b>${esc(p.name||'a plan')}</b>${p.description?`: ${esc(p.description)}`:''}.</p>
      <div class="rowlist">${days.map(([k,d])=>`<div class="rowitem ms-row"><span class="rowmain"><span class="rowt">${esc(d.title)}</span><span class="rows">${d.ex.map(e=>esc(exDisplay(e.name))).join(', ')}</span></span></div>`).join('')}</div>
      ${issues.length?`<p class="ms-warn"><svg class="ic-s" aria-hidden="true"><use href="#i-alert"/></svg><span><b>Needs kit you don’t have:</b> ${esc(issues.join('; '))}. You can swap those exercises after adding it.</span></p>`:''}
      <p class="ms-empty">You get your own copy. Your logs, targets and meals stay yours.</p>
      <button type="button" class="btn sh-go" id="shAdd">Add to my plans</button>
      <div class="sh-links"><button type="button" class="linkbtn" id="shNo">No thanks</button></div>`);
    $('#modalRoot .modal').onDismiss=resolve; // closed any way: decide later
    const done=async status=>{await claimShare(r,status);closeModal();resolve();};
    $('#shAdd').onclick=async()=>{const plan={id:'plan-'+uid(),name:p.name||'Shared plan',description:p.description||'',days:p.days||{},schedule:p.schedule||{},source:'shared',sharedFrom:{email:cleanStr(r.from_email,120),shareId:cleanStr(r.id,60),planId:p.sourcePlanId,at:Date.now()},createdAt:Date.now()};
      for(const d of Object.values(plan.days))for(const e of d.ex||[])normalizeTarget(e);
      await idbPut('plans',plan);await loadProgram();
      const makeActive=await uiConfirm(`Added “${plan.name}” to your plans. Make it your active plan now?`,{ok:'Make it active',cancel:'Not now'});
      if(makeActive)await setActivePlan(plan.id);
      await done('accepted');toast(makeActive?'Now following '+plan.name:'Saved to your plan library');if(typeof renderTrainStart==='function')renderTrainStart();};
    $('#shNo').onclick=()=>done('declined');
    $('#shLater').onclick=()=>{closeModal();resolve();};
  });
}
