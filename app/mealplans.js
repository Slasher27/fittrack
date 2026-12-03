/* ============================ MEAL PLANS (2026-12-03, canvas row 14, boards 54-57) ============================
   Several meal plans; you follow one, or none. The list lives in kv 'mealPlans' (synced); the one you follow in
   kv 'mealPlan' (v: a plan id, or false for none; absent = the starter plan). Each plan meal carries planId
   (none = the starter plan, MP_DEFAULT). Food shows only the followed plan (planMealsOnce); every plan stays in
   Add food → "Your foods, meals and meal plans". */
const MP_DEFAULT='mp-default';
let MEALPLANS=[],MEALPLAN_ID=MP_DEFAULT,MP=null,mpNewIntent=null; // MP: the plan open on #view-mealplan · mpNewIntent: the coach was asked for a NEW plan
const mealPlanOf=m=>m.planId||MP_DEFAULT;
const mpById=id=>MEALPLANS.find(p=>p.id===id)||null;
async function loadMealPlans(){
  const list=(await idbGet('kv','mealPlans'))?.v;
  MEALPLANS=Array.isArray(list)&&list.length?list:[{id:MP_DEFAULT,name:'My meal plan',source:'seed',createdAt:0}];
  const ids=new Set((await idbGetAll('meals')).filter(m=>m.day&&m.custom&&m.planId).map(m=>m.planId)); // two devices saved the list at once: a plan whose meals exist comes back
  for(const id of ids)if(!mpById(id))MEALPLANS.push({id,name:'Recovered meal plan',source:'copy',createdAt:0});
  const a=(await idbGet('kv','mealPlan'))?.v; // false: none · an id · absent (or true, from before plans): the starter plan
  MEALPLAN_ID=a===false?null:typeof a==='string'?(mpById(a)?a:null):(mpById(MP_DEFAULT)?MP_DEFAULT:null);
  MEALPLAN_ON=!!MEALPLAN_ID;
}
async function saveMealPlans(){await idbPut('kv',{k:'mealPlans',v:MEALPLANS});}
async function mpFollow(id){const was=MEALPLAN_ID;await setMealPlan(id);await mpRepaint();
  if(curView==='mealplan'){const h=$(id?'#mpTitle':'#mpMore');if(h)h.focus({preventScroll:true});}
  toastAction(id?`Now following ${(mpById(id)||{}).name}`:'Not following a meal plan','Undo',()=>setMealPlan(was).then(mpRepaint));}
const mpRepaint=()=>curView==='mealplans'?renderMealPlans():curView==='mealplan'?renderMealPlan():null;
async function setMealPlan(id){await idbPut('kv',{k:'mealPlan',v:id||false});MEALPLAN_ID=id||null;MEALPLAN_ON=!!id;renderToday();if(curView==='food')renderFood();} // synced: every device follows
async function mpCreate(name,source,extra){const p={id:'mp-'+uid(),name:cleanStr(name,60)||'My meal plan',source,createdAt:Date.now(),...(extra||{})};MEALPLANS.push(p);await saveMealPlans();return p;}
/* a plan's days: {Mon:[meal…]} with each day's totals */
async function mpDays(planId,meals,fm){const out={};
  for(const m of planMealsOnce(meals,planId)){const t=await mealMacros(m,fm);(out[m.day]=out[m.day]||[]).push({m,t});}
  for(const d in out)out[d].sort((a,b)=>(SLOT_ORDER[a.m.slot]??9)-(SLOT_ORDER[b.m.slot]??9));return out;}
const mpDayKcal=list=>list.reduce((s,x)=>s+x.t.kcal,0);
function mpSummary(days){const ds=Object.values(days);if(!ds.length)return 'No meals yet';
  const full=ds.filter(l=>l.length>=3),avg=full.length?Math.round(full.reduce((s,l)=>s+mpDayKcal(l),0)/full.length/10)*10:0;
  return `${ds.length} day${ds.length===1?'':'s'}${avg?` · about ${nfmt(avg)} kcal a day`:''}`;}

/* ---------- Meal plans: follow one, or none ---------- */
async function renderMealPlans(){
  const meals=await idbGetAll('meals'),fm=foodMap(await idbGetAll('foods'));let rows='';
  const radio=(id,on,label)=>`<label class="mpradio"><input type="radio" name="mpfollow" value="${esc(id)}"${on?' checked':''} aria-label="${label}"></label>`;
  for(const p of MEALPLANS){const on=p.id===MEALPLAN_ID,days=await mpDays(p.id,meals,fm);
    rows+=`<div class="rowitem">${radio(p.id,on,'Follow '+esc(p.name))}<button type="button" class="rowmain rowtap" data-mpopen="${esc(p.id)}"><span class="rowt">${esc(p.name)}</span><span class="rows">${mpSummary(days)}${p.source==='shared'&&p.sharedFrom?` · from ${esc(p.sharedFrom.email||'someone')}`:''}</span></button><span class="chev" aria-hidden="true">›</span></div>`;}
  rows+=`<label class="rowitem"><span class="mpradio"><input type="radio" name="mpfollow" value=""${MEALPLAN_ID?'':' checked'}></span><span class="rowmain"><span class="rowt">No meal plan</span><span class="rows">Food shows only what you ate</span></span></label>`;
  $('#mpsBody').innerHTML=`<p class="scr-note">The plan you follow shows its meals on Food each day, with Log it. Pick none and Food shows only what you ate.</p>
    <fieldset class="mpset"><legend class="scr-h">Following</legend><div class="rowlist">${rows}</div></fieldset>
    <div class="scrbar"><button type="button" class="btn" data-mpnew>New meal plan</button></div>`;
  $('#mpsBody').onchange=async e=>{if(e.target.name!=='mpfollow')return;const v=e.target.value;await mpFollow(v||null);
    const r=$(`#mpsBody input[name=mpfollow][value="${CSS.escape(v)}"]`);if(r)r.focus({preventScroll:true});};
}
/* ---------- One meal plan: its days, follow it ---------- */
async function renderMealPlan(){
  const p=mpById(MP);if(!p){go('mealplans');return;}
  const meals=await idbGetAll('meals'),fm=foodMap(await idbGetAll('foods')),days=await mpDays(p.id,meals,fm),on=p.id===MEALPLAN_ID;
  const open=($('#mpBody details[open]')||{}).dataset?.day;
  $('#mpTitle').textContent=p.name;
  const src={seed:'The plan the app started with',coach:'Made by the coach',copy:'A copy',empty:'Made by you',shared:`Shared by ${p.sharedFrom&&p.sharedFrom.email||'someone'}`}[p.source]||'';
  const slotRow=(day,slot)=>{const x=(days[day]||[]).find(v=>v.m.slot===slot);
    return x?`<div class="rowitem todayrow"><button type="button" class="rowmain rowtap" data-mpedit="${esc(x.m.id)}" aria-label="${slot}: ${esc(x.m.name)}. Change it"><span class="dlab">${slot}</span><span class="rowt">${esc(x.m.name)}</span><span class="rows">${rnd(x.t.kcal)} kcal · ${rnd(x.t.protein)} g protein</span></button><button type="button" class="iconbtn" data-mpdel="${esc(x.m.id)}" aria-label="Remove ${esc(x.m.name)} from ${DAY_FULL[day]}"><svg class="ic-s" aria-hidden="true"><use href="#i-x"/></svg></button></div>`
      :`<div class="rowitem todayrow"><button type="button" class="rowmain rowtap" data-mpadd="${day}|${slot}" aria-label="${slot}: nothing planned. Add a meal"><span class="dlab">${slot}</span><span class="rows">Nothing planned</span></button><button type="button" class="iconbtn" data-mpadd="${day}|${slot}" tabindex="-1" aria-hidden="true"><svg class="ic-s" aria-hidden="true"><use href="#i-plus"/></svg></button></div>`;};
  const dayFold=d=>{const l=days[d]||[];return `<details class="histfold mealfold" name="mpdays" data-day="${d}"${open===d?' open':''}><summary><span class="rowmain"><span class="rowt">${DAY_FULL[d]}</span><span class="rows">${l.length?l.map(x=>esc(x.m.name)).join(' · '):'Nothing planned'}</span></span>${l.length?`<span class="mealk">${nfmt(mpDayKcal(l))}<span class="sr-only"> kcal</span></span>`:''}<span class="chev" aria-hidden="true">›</span></summary><div class="rowlist mealitems">${['Breakfast','Lunch','Snack','Dinner'].map(s=>slotRow(d,s)).join('')}</div></details>`;};
  $('#mpBody').innerHTML=`<p class="scr-note">${esc(src)}${src?' · ':''}${mpSummary(days)}</p>
    ${on?`<p class="scr-note mpon">You follow this plan.</p>`:`<button type="button" class="btn" data-mpfollow="${esc(p.id)}">Follow this plan</button>`}
    <h3 class="scr-h">Days</h3><div class="foodfolds">${DAY_ORDER.map(dayFold).join('')}</div>
    <p class="scr-note">Tap a day to change its meals. ⋯ has rename, copy, share and delete.</p>`;
}
function mpMenu(){const p=mpById(MP);if(!p)return;const id=esc(p.id),item=(attr,label,cls)=>`<button type="button" class="btn-quiet${cls?' '+cls:''}" ${attr}>${label}</button>`;
  openModal(`${shHead(esc(p.name))}<div class="optlist">${p.id===MEALPLAN_ID?item('data-mpfollow=""','Stop following it'):''}${item(`data-mpren="${id}"`,'Rename plan')}${item(`data-mpcopy="${id}"`,'Copy plan')}${item(`data-mpshare="${id}"`,'Share plan')}${MEALPLANS.length>1?item(`data-mpdelplan="${id}"`,'Delete plan','danger'):''}</div>`);}
async function mpCopy(fromId,name){
  const from=mpById(fromId);if(!from)return null;
  const p=await mpCreate(name||`${from.name} (copy)`,'copy'),meals=planMealsOnce(await idbGetAll('meals'),fromId);
  for(const m of meals)await idbPut('meals',{id:uid(),day:m.day,slot:m.slot,name:m.name,items:JSON.parse(JSON.stringify(m.items||[])),custom:true,planId:p.id});
  return p;}
async function mpDelete(id){const p=mpById(id);if(!p||MEALPLANS.length<2)return;
  if(!await uiConfirm(`Delete “${p.name}” and its meals? Food you logged from it stays.`,{ok:'Delete',danger:true})){const b=$('#mpMore');if(b)b.focus({preventScroll:true});return;}
  for(const m of (await idbGetAll('meals')).filter(m=>m.day&&m.custom&&mealPlanOf(m)===id))await idbDel('meals',m.id); // starter meals stay (a seed is never tombstoned); they belong to no listed plan
  MEALPLANS=MEALPLANS.filter(x=>x.id!==id);await saveMealPlans();if(MEALPLAN_ID===id)await setMealPlan(null);
  toast(`Deleted ${p.name}`);go('mealplans');const h=$('#mpsTitle');if(h)h.focus({preventScroll:true});}
/* takes a meal off its day: a starter is hidden by a skip marker, never deleted, and removing your own version of
   one keeps the starter hidden too. Returns the undo. */
async function mealRemove(m){
  const hides=!!m.day&&(!m.custom||(await idbGetAll('meals')).some(x=>!x.custom&&x.day===m.day&&x.slot===m.slot&&mealPlanOf(x)===mealPlanOf(m)));
  const skip=hides?{id:uid(),day:m.day,slot:m.slot,name:'',items:[],custom:true,skip:true,planId:mealPlanOf(m)}:null;
  if(skip)await idbPut('meals',skip);if(m.custom)await idbDel('meals',m.id);
  return async()=>{if(skip)await idbDel('meals',skip.id);if(m.custom){const{up,...back}=m;await idbPut('meals',back);}};}
async function mpRemoveMeal(id){const m=await idbGet('meals',id);if(!m)return;const undo=await mealRemove(m);
  await renderMealPlan();const s=$(`#mpBody details[data-day="${m.day}"] summary`);if(s)s.focus({preventScroll:true});
  toastAction(`Removed ${m.name}`,'Undo',async()=>{await undo();renderMealPlan();});}
async function mpRename(id){const p=mpById(id);if(!p)return;const n=await uiPrompt('Rename meal plan',p.name,{label:'Name'});
  const q=mpById(id); // a sync may have reloaded the list while the prompt was open
  if(q&&n&&n.trim()){q.name=cleanStr(n,60);await saveMealPlans();await renderMealPlan();}const b=$('#mpMore');if(b)b.focus({preventScroll:true});}
/* ---------- New meal plan: the coach, a copy, or empty ---------- */
function mpNewModal(){const base=mpById(MEALPLAN_ID)||MEALPLANS[0];
  const opt=(attrs,t,sub)=>`<button type="button" class="rowitem strow rowtap" ${attrs}><span class="rowmain"><span class="rowt">${t}</span><span class="rows">${sub}</span></span><span class="chev" aria-hidden="true">›</span></button>`;
  openModal(`${shHead('New meal plan')}<label class="sh-fl" for="mpName">Name<input id="mpName" autocomplete="off" placeholder="e.g. Lighter weekdays"></label>
    <div class="rowlist">${opt('data-mpnewcoach','Ask the coach','Built for your targets and the foods you like. You check it before it’s saved')}${base?opt(`data-mpnewcopy="${esc(base.id)}"`,`Copy ${esc(base.name)}`,'Start from a plan you have and change a few days'):''}${opt('data-mpnewempty','Start empty','Add meals day by day')}</div>
    <p class="scr-note">A new plan isn’t followed until you choose it.</p>`);
  setTimeout(()=>{const i=$('#mpName');if(i)i.focus();},60);}
async function mpNewChoice(kind,fromId){
  const name=($('#mpName')||{}).value?.trim()||''; // read before the sheet closes
  if(kind==='coach'){if(!coachAvailable()){toast('The coach needs a connection and sign-in');return;}if(coachBusy){toast('Finish the coach\u2019s suggestion first');return;}closeModal();mpNewIntent={name:name||'Coach meal plan'};
    coachOpenWith(`Make me a new meal plan${name?` called “${name}”`:''} for all 7 days, built for my targets and the foods I like. Save it as a new plan (newPlanName${name?` “${name}”`:''}), don't change the plan I follow.`);return;}
  closeModal();const p=kind==='copy'?await mpCopy(fromId,name):await mpCreate(name,'empty');if(!p)return;
  toast(`Made ${p.name}`);MP=p.id;go('mealplan');}
/* ---------- Sharing a meal plan (the same plan_shares table as workout plans) ---------- */
function mpShareModal(id){const p=mpById(id);if(!p)return;
  shareByEmail('Share this meal plan',p.name,'They get their own copy, with the foods it uses. They can follow it or not, and their changes never touch yours.','Share meal plan',async()=>{
    const fm=foodMap(await idbGetAll('foods'));
    return{kind:'meal',name:p.name,meals:planMealsOnce(await idbGetAll('meals'),p.id).map(m=>({day:m.day,slot:m.slot,name:m.name,items:(m.items||[]).map(it=>{const f=fm[it.foodId];return f?{name:f.name,serving:f.serving,kcal:f.kcal,protein:f.protein,carbs:f.carbs,fat:f.fat,servings:it.servings}:null;}).filter(Boolean)}))};});}
/* from another person, so nothing is trusted: rebuilt from known fields, text cut, numbers forced into range */
function cleanSharedMealPlan(p){p=p&&typeof p==='object'?p:{};const dec=(v,lo,hi)=>{v=Math.round(+v*100)/100;return Number.isFinite(v)?Math.min(hi,Math.max(lo,v)):lo;};
  const meals=(Array.isArray(p.meals)?p.meals:[]).slice(0,60).map(m=>{if(!m||typeof m!=='object'||!DAY_ORDER.includes(m.day)||!['Breakfast','Lunch','Snack','Dinner'].includes(m.slot))return null;
    const name=cleanStr(m.name,80);if(!name)return null;
    const items=(Array.isArray(m.items)?m.items:[]).slice(0,20).map(i=>{if(!i||typeof i!=='object')return null;const nm=cleanStr(i.name,80);if(!nm||protoName(nm))return null;
      return{name:nm,serving:cleanStr(i.serving,30)||'1 serving',kcal:dec(i.kcal,0,3000),protein:dec(i.protein,0,300),carbs:dec(i.carbs,0,500),fat:dec(i.fat,0,300),servings:dec(i.servings,0.01,50)};}).filter(Boolean);
    return items.length?{day:m.day,slot:m.slot,name,items}:null;}).filter(Boolean);
  return{name:cleanStr(p.name,60)||'Shared meal plan',meals};}
function offerSharedMealPlan(r){return new Promise(resolve=>{
  const p=cleanSharedMealPlan(r.plan),byDay=DAY_ORDER.filter(d=>p.meals.some(m=>m.day===d)); // never use r.plan directly
  openModal(`<div class="sh-h"><div class="sh-ht"><h3>Meal plan shared with you</h3></div><button type="button" class="iconbtn x" id="shLater" aria-label="Decide later"><svg class="ic-s" aria-hidden="true"><use href="#i-x"/></svg></button></div>
    <p class="ms-lead"><b>${esc(r.from_email||'Someone')}</b> shared <b>${esc(p.name)}</b>.</p>
    <div class="rowlist">${byDay.map(d=>`<div class="rowitem ms-row"><span class="rowmain"><span class="rowt">${DAY_FULL[d]}</span><span class="rows">${p.meals.filter(m=>m.day===d).map(m=>esc(m.name)).join(' · ')}</span></span></div>`).join('')||'<p class="ms-empty">It has no meals.</p>'}</div>
    <p class="ms-empty">You get your own copy, with the foods it uses. You choose whether to follow it.</p>
    <button type="button" class="btn sh-go" id="shAdd">Add to my meal plans</button><div class="sh-links"><button type="button" class="linkbtn" id="shNo">No thanks</button></div>`);
  $('#modalRoot .modal').onDismiss=resolve;
  const done=async status=>{await claimShare(r,status);closeModal();resolve();};
  $('#shAdd').onclick=async()=>{if($('#shAdd').disabled)return;$('#shAdd').disabled=true;
    const foods=await idbGetAll('foods'),key=f=>f.name.toLowerCase()+'|'+String(f.serving).toLowerCase(),have=Object.create(null);for(const f of foods)if(!f.hidden)have[key(f)]=f;
    const plan=await mpCreate(p.name,'shared',{sharedFrom:{email:cleanStr(r.from_email,120),shareId:cleanStr(r.id,60),at:Date.now()}});
    for(const m of p.meals){const items=[];
      for(const i of m.items){let f=have[key(i)];if(!f){f={id:uid(),name:i.name,group:'Mine',serving:i.serving,kcal:i.kcal,protein:i.protein,carbs:i.carbs,fat:i.fat,custom:true};await idbPut('foods',f);have[key(f)]=f;}
        items.push({foodId:f.id,servings:i.servings});}
      await idbPut('meals',{id:uid(),day:m.day,slot:m.slot,name:m.name,items,custom:true,planId:plan.id});}
    const follow=await uiConfirm(`Added “${plan.name}” to your meal plans. Follow it now?`,{ok:'Follow it',cancel:'Not now'});
    if(follow)await setMealPlan(plan.id);
    await done('accepted');toast(follow?'Now following '+plan.name:'Saved to your meal plans');};
  $('#shNo').onclick=()=>done('declined');$('#shLater').onclick=()=>{closeModal();resolve();};});}
