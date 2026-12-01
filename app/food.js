/* ============================ FOOD (rebuilt 2026-11-30) ============================
   One box to search or describe. Below it, what you usually have at this meal, each with a
   "+": tap several, then ONE button adds them all to the meal ("Add to lunch"). Tapping a
   food's name opens the amount sheet instead. Meal plan and your own foods are the other
   two tabs. The box doubles as the search: the list filters as you type. */
let foodRenderSeq=0;
let FOODTRAY=[]; // foods chosen with "+", waiting for "Add to <meal>": [{foodId,name,serving,servings,kcal,protein,carbs,fat}]
let foodMeal=null; // which meal the tray goes to (null = by time of day)
const MEAL_LABEL={breakfast:'Breakfast',lunch:'Lunch',snack:'Snack',dinner:'Dinner'};
function mealNow(){const d=new Date(),h=d.getHours()+d.getMinutes()/60;return h<10.5?'breakfast':h<15?'lunch':h<17.5?'snack':'dinner';}
function foodDayNote(){return curDate===todayStr()?'':`<p class="fooddate">Adding to ${esc(niceDate(curDate))}. <button type="button" class="linkbtn" data-foodtoday>Switch to today</button></p>`;}
// the amount you last logged of a food, in that food's servings (a line saved from "Check macros" is logged as "250 g" x1 but stored per 100 g)
function servFrom(e,f){const sv=+e.servings||1,a=servingUnit(e.serving||''),b=servingUnit(f.serving||'');
  return a&&b&&a.base!==b.base?sv*a.base/b.base:sv;}
function foodQuery(){const i=$('#dtlInput');return i?i.value.trim().toLowerCase():'';}
const FOOD_PLUS='<svg class="ic-s" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>';
const FOOD_TICK='<svg class="ic-s" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
async function renderFood(){
  // Re-entrant + async (it awaits IndexedDB): only the most recent call may paint, or an
  // earlier, slower render could overwrite your search results as you type.
  const seq=++foodRenderSeq;
  const stale=()=>seq!==foodRenderSeq;
  $$('.seg [data-fseg]').forEach(b=>{const on=b.dataset.fseg===foodSeg;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);});
  const q=foodQuery();
  const root=$('#foodList');
  if(foodSeg==='meals'){
    const meals=await idbGetAll('meals');const fmap=foodMap(await idbGetAll('foods'));
    const filt=meals.filter(m=>(m.name+' '+(m.day?DAY_FULL[m.day]:'')+' '+(m.slot||'')).toLowerCase().includes(q));
    if(stale())return;
    renderFoodBar();
    if(!filt.length){root.innerHTML=foodDayNote()+`<p class="scr-empty">No meals match. Build your own with “New meal” below.</p>`;return;}
    const mealRow=async m=>{const t=await mealMacros(m,fmap);
      return `<div class="rowitem foodrow2"><button type="button" class="rowmain rowtap" data-logmeal="${esc(m.id)}" aria-label="Log ${esc(m.name)}"><span class="rowt">${esc(m.name)}</span><span class="rows">${m.slot?esc(m.slot)+' · ':''}${m.items.length} item${m.items.length===1?'':'s'} · ${rnd(t.kcal)} kcal · ${rnd(t.protein)} g protein</span></button><button type="button" class="btn-quiet sm" data-editmeal="${esc(m.id)}">Edit</button>${m.custom?`<button type="button" class="iconbtn" data-delmeal="${esc(m.id)}" aria-label="Delete ${esc(m.name)}" title="Delete"><svg class="ic-s" aria-hidden="true"><use href="#i-x"/></svg></button>`:''}</div>`;};
    const plan=filt.filter(m=>m.day).sort((a,b)=>(DAY_ORDER.indexOf(a.day)-DAY_ORDER.indexOf(b.day))||((SLOT_ORDER[a.slot]??9)-(SLOT_ORDER[b.slot]??9)));
    const custom=filt.filter(m=>!m.day);
    let h='';let curDay='';
    if(custom.length){h+=`<h3 class="scr-h foodgrp">My meals</h3><div class="rowlist">`;for(const m of custom)h+=await mealRow(m);h+='</div>';}
    for(const m of plan){if(m.day!==curDay){if(curDay)h+='</div>';curDay=m.day;h+=`<h3 class="scr-h foodgrp">${DAY_FULL[m.day]}</h3><div class="rowlist">`;}h+=await mealRow(m);}
    if(curDay)h+='</div>';
    if(stale())return;
    root.innerHTML=foodDayNote()+h;return;
  }
  let foods=await idbGetAll('foods');const all=foods;
  if(foodSeg==='mine')foods=foods.filter(f=>f.custom);
  const log=await idbGetAll('log');
  const fm0=foodMap(all),lastServ={};for(const e of log.slice().sort((a,b)=>(a.ts||0)-(b.ts||0)))if(e.foodId&&fm0[e.foodId])lastServ[e.foodId]=servFrom(e,fm0[e.foodId]); // the amount you last logged of each food
  const inTray=id=>FOODTRAY.some(t=>t.foodId===id);
  const foodRow=f=>{const sv=lastServ[f.id]||1,m=scale(f,sv),on=inTray(f.id);
    return `<div class="rowitem foodrow2"><button type="button" class="rowmain rowtap" data-logfood="${esc(f.id)}" aria-label="${esc(f.name)}: choose the amount"><span class="rowt">${esc(f.name)}${f.kind==='recipe'?' · recipe':''}${f.estimated?' · estimate':''}</span><span class="rows">${esc(qtyLabel(f.serving,sv))} · ${rnd(m.kcal)} kcal · ${rnd(m.protein)} g protein</span></button>${f.kind==='recipe'&&foodSeg==='mine'?`<button type="button" class="btn-quiet sm" data-editrecipe="${esc(f.id)}">Edit</button>`:''}${f.custom&&foodSeg==='mine'?`<button type="button" class="iconbtn" data-delfood="${esc(f.id)}" aria-label="Delete ${esc(f.name)}" title="Delete"><svg class="ic-s" aria-hidden="true"><use href="#i-x"/></svg></button>`:''}<button type="button" class="pickmark${on?' on':''}" data-trayfood="${esc(f.id)}" aria-pressed="${on}" aria-label="${on?'Remove':'Add'} ${esc(f.name)}, ${esc(qtyLabel(f.serving,sv))}">${on?FOOD_TICK:FOOD_PLUS}</button></div>`;};
  // what you usually have at this meal (last 30 days), then at any time; shown on the Foods tab while not searching
  let usual='';
  if(foodSeg==='library'&&!q){
    const d=new Date();d.setDate(d.getDate()-30);const cutD=dstr(d),slot=foodMeal||mealNow(),fm=foodMap(all);
    const count=only=>{const c={};log.forEach(e=>{if(e.date>=cutD&&e.foodId&&fm[e.foodId]&&(!only||e.meal===slot)){const x=c[e.foodId]=c[e.foodId]||{n:0,ts:0};x.n++;x.ts=Math.max(x.ts,e.ts||0);}});
      return Object.keys(c).sort((a,b)=>(c[b].n-c[a].n)||(c[b].ts-c[a].ts));};
    let top=count(true),label=`You often have at ${MEAL_LABEL[slot].toLowerCase()}`;
    if(top.length<3){top=count(false);label='You often have';}
    top=top.slice(0,6);
    if(top.length)usual=`<h3 class="scr-h foodgrp">${label}</h3><div class="rowlist">${top.map(id=>foodRow(fm[id])).join('')}</div>`;
  }
  foods=foods.filter(f=>f.name.toLowerCase().includes(q)).sort((a,b)=>q?((b.name.toLowerCase().startsWith(q))-(a.name.toLowerCase().startsWith(q)))||a.name.localeCompare(b.name):0);
  const offBtn=q&&q.length<40?`<button type="button" class="btn-quiet foodonline" id="offSearchBtn">Search products online for “${esc(q)}”</button>`:'';
  if(stale())return;
  renderFoodBar();
  if(!foods.length){root.innerHTML=foodDayNote()+`<p class="scr-empty">${foodSeg==='mine'&&!q?'No foods of your own yet. Add one with “New food” below.':(coachAvailable()?'No food matches. Tap “Check macros” to estimate it from your description.':'No food matches. Try a shorter word, or add it with “New food” below.')}</p>`+offBtn;return;}
  let h=foodDayNote()+usual;
  if(q)h+=`<div class="rowlist">${foods.map(foodRow).join('')}</div>`;
  else{const groups={};foods.forEach(f=>{(groups[f.group]=groups[f.group]||[]).push(f);});
    const gorder=['Protein','Dairy','Carbs','Fruit','Veg','Fats','Recipes','Other','Online'];
    for(const g of [...gorder,...Object.keys(groups).filter(g=>!gorder.includes(g)).sort()]){if(!groups[g])continue;
      h+=`<h3 class="scr-h foodgrp">${esc(g)}</h3><div class="rowlist">${groups[g].map(foodRow).join('')}</div>`;}}
  if(stale())return;
  root.innerHTML=h+offBtn;
}
/* the tray: foods chosen with "+" and the one button that logs them */
function renderFoodBar(){
  const bar=$('#foodBar');if(!bar)return;
  if(!FOODTRAY.length){bar.innerHTML='';foodMeal=null;return;}
  const meal=foodMeal||mealNow(),kcal=FOODTRAY.reduce((t,x)=>t+x.kcal,0),n=FOODTRAY.length;
  bar.innerHTML=`<div class="foodbar"><div class="foodbar-t"><span>${n} food${n===1?'':'s'} chosen</span><b>${rnd(kcal)} kcal</b><button type="button" class="linkbtn" id="trayClear">Clear</button></div>
    <label class="foodbar-m">Meal<select id="trayMeal">${Object.entries(MEAL_LABEL).map(([k,l])=>`<option value="${k}"${k===meal?' selected':''}>${l}</option>`).join('')}</select></label></div>
    <button type="button" class="btn" id="trayAdd">Add to ${MEAL_LABEL[meal].toLowerCase()}${curDate===todayStr()?'':', '+esc(niceDate(curDate))}</button>`;
}
const trayBusy=new Set(); // foods being added right now: a double tap must not add one twice
const trayLast={};
async function trayToggle(foodId){
  if(trayBusy.has(foodId)||Date.now()-(trayLast[foodId]||0)<400)return;trayLast[foodId]=Date.now();
  const i=FOODTRAY.findIndex(t=>t.foodId===foodId);
  if(i>=0)FOODTRAY.splice(i,1);
  else{trayBusy.add(foodId);
    try{const f=await idbGet('foods',foodId);if(!f)return;
      const last=(await idbGetAll('log')).filter(e=>e.foodId===foodId).sort((a,b)=>(b.ts||0)-(a.ts||0))[0];
      const sv=last?servFrom(last,f):1,m=scale(f,sv);
      if(!FOODTRAY.some(t=>t.foodId===foodId))FOODTRAY.push({foodId,name:f.name,serving:f.serving,servings:sv,kcal:m.kcal,protein:m.protein,carbs:m.carbs,fat:m.fat});}
    finally{trayBusy.delete(foodId);}}
  await renderFood();
  const b=$(`[data-trayfood="${CSS.escape(foodId)}"]`);if(b)b.focus({preventScroll:true});
}
async function trayAdd(){
  if(!FOODTRAY.length)return;const meal=foodMeal||mealNow(),tray=FOODTRAY,n=tray.length;let ts=Date.now();
  FOODTRAY=[];foodMeal=null;renderFoodBar(); // emptied first, so a second tap has nothing to log again
  for(const t of tray)await idbPut('log',{id:uid(),date:curDate,meal,foodId:t.foodId,name:t.name,serving:t.serving,servings:t.servings,kcal:t.kcal,protein:t.protein,carbs:t.carbs,fat:t.fat,ts:ts++});
  buzz();toast(`Added ${n} food${n===1?'':'s'} to ${MEAL_LABEL[meal].toLowerCase()}${curDate===todayStr()?'':', '+niceDate(curDate)}`);
  const i=$('#dtlInput');if(i){i.value='';if(window.dtlGrow)dtlGrow();}
  go('today');
}

/* ---------- Online food search (Open Food Facts — free, no key) ----------
   Optional network feature: only runs when the user explicitly taps
   "Search products online". Imported products become custom foods (per-100 g macros),
   so they sync, survive seed upgrades, and work offline forever after.
   Only the typed search term is sent. */
let OFF_RESULTS=[];
async function offSearch(q){
  const root=$('#foodList');
  root.innerHTML=`<p class="scr-empty">Searching Open Food Facts…</p>`;
  let products;
  try{
    const res=await fetch('https://world.openfoodfacts.org/cgi/search.pl?search_terms='+encodeURIComponent(q)+'&search_simple=1&action=process&json=1&page_size=20&fields=code,product_name,brands,nutriments');
    if(!res.ok)throw new Error(res.status);
    products=(await res.json()).products||[];
  }catch(e){
    toast('Online search failed. Check your connection.');renderFood();return;
  }
  const r1=x=>Math.round(x*10)/10;
  OFF_RESULTS=products.map(p=>{
    const n=p.nutriments||{};
    const kcal=n['energy-kcal_100g']??(n.energy_100g?n.energy_100g/4.184:null);
    if(!p.product_name||kcal==null||n.proteins_100g==null)return null;
    return{name:p.product_name.trim()+(p.brands?` (${p.brands.split(',')[0].trim()})`:''),
      kcal:r1(kcal),protein:r1(n.proteins_100g||0),carbs:r1(n.carbohydrates_100g||0),fat:r1(n.fat_100g||0)};
  }).filter(Boolean);
  const back=`<button type="button" class="btn-quiet foodonline" id="offBackBtn">Back to your foods</button>`;
  if(!OFF_RESULTS.length){root.innerHTML=`<p class="scr-empty">No online matches with usable nutrition data.</p>`+back;return;}
  root.innerHTML=`<h3 class="scr-h foodgrp">Online products, per 100 g</h3><div class="rowlist">`+
    OFF_RESULTS.map((f,i)=>`<div class="rowitem foodrow2"><span class="rowmain"><span class="rowt">${esc(f.name)}</span><span class="rows">100 g · ${rnd(f.kcal)} kcal · ${rnd(f.protein)} g protein</span></span><button type="button" class="pickmark" data-offadd="${i}" aria-label="Add ${esc(f.name)} to your foods">${FOOD_PLUS}</button></div>`).join('')+`</div>`+back;
}
async function addOffFood(i){
  const f=OFF_RESULTS[i];if(!f)return;
  const food={id:uid(),name:f.name,group:'Online',serving:'100 g',kcal:f.kcal,protein:f.protein,carbs:f.carbs,fat:f.fat,custom:true};
  await idbPut('foods',food);
  toast('Added to your library');
  logFoodModal(food.id);
}

/* ---------- Log food modal ---------- */
let modalBack=null; // what had focus before the sheet opened
function openModal(html){const r=$('#modalRoot');
  if(!r.children.length)modalBack=document.activeElement;
  r.innerHTML=`<div class="modal-bg"><div class="modal" role="dialog" aria-modal="true" tabindex="-1">${html}</div></div>`;
  {const h=r.querySelector('.modal h3');if(h){h.id=h.id||'sheetTitle';r.querySelector('.modal').setAttribute('aria-labelledby',h.id);}} // the sheet is named by its title
  r.querySelector('.modal-bg').addEventListener('click',e=>{if(e.target.classList.contains('modal-bg'))closeModal();});
  r.querySelectorAll('.x').forEach(b=>b.setAttribute('aria-label','Close'));
  document.body.style.overflow='hidden'; // lock background scroll while the sheet is open
  const m=r.querySelector('.modal');
  setTimeout(()=>{if(m&&!m.contains(document.activeElement))m.focus();},60); // don't steal focus if the user is already typing
  m.addEventListener('keydown',e=>{ // keep Tab inside the dialog
    if(e.key!=='Tab')return;
    const f=[...m.querySelectorAll('button,input,select,textarea,[tabindex="0"]')].filter(x=>x.offsetParent!==null);
    if(!f.length)return;
    const first=f[0],last=f[f.length-1];
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
  });
}
function closeModal(){const b=modalBack;modalBack=null;$('#modalRoot').innerHTML='';document.body.style.overflow='';
  try{if(b&&b.tagName==='BUTTON'&&document.contains(b))b.focus({preventScroll:true});}catch(e){}} // sheets opened inside a session must not stop its rest timer / wake lock

/* ---------- Sheets (rebuilt 2026-12-01 from the approved design) ----------
   One title with a close button, one big field, the result spelled out, the meal as four
   buttons, ONE main button. The date only shows when it is not today. */
function shHead(title,sub){return `<div class="sh-h"><div class="sh-ht"><h3>${title}</h3>${sub?`<p class="sh-sub">${sub}</p>`:''}</div><button type="button" class="iconbtn x" onclick="closeModal()" aria-label="Close"><svg class="ic-s" aria-hidden="true"><use href="#i-x"/></svg></button></div>`;}
function shAmount(id,label,value,unit,step){return `<label class="sh-amtl" for="${id}">${label}<span class="sh-amt"><input id="${id}" type="number" inputmode="decimal" step="${step||'any'}" min="0" value="${esc(String(value))}">${unit?`<span class="sh-unit">${esc(unit)}</span>`:''}</span></label>`;}
function shMeals(id,cur){return `<fieldset class="sh-meals"><legend>Meal</legend><div class="sh-mealbtns">${Object.entries(MEAL_LABEL).map(([k,l])=>`<button type="button" data-shmeal="${k}" aria-pressed="${k===cur}">${l}</button>`).join('')}</div><input type="hidden" id="${id}" value="${cur}"></fieldset>`;}
function shWireMeals(onPick){const m=$('#modalRoot .modal');if(!m)return;m.addEventListener('click',e=>{const b=e.target.closest('[data-shmeal]');if(!b)return;
  m.querySelectorAll('[data-shmeal]').forEach(x=>x.setAttribute('aria-pressed',x===b));const h=b.closest('.sh-meals').querySelector('input[type=hidden]');h.value=b.dataset.shmeal;if(onPick)onPick(b.dataset.shmeal);});}
function shResult(m){return `<b>${rnd(m.kcal)} kcal</b><span>${rnd(m.protein)} g protein · ${rnd(m.carbs)} g carbs · ${rnd(m.fat)} g fat</span>`;}
function countWord(serving){return String(serving||'').replace(/^[\d.½¼]+\s*/,'').replace(/\s*\(.*\)\s*$/,'');} // "1 scoop (30 g)" → "scoop"
function shFocus(id){setTimeout(()=>{const i=$('#'+id);if(i){i.focus();try{i.select();}catch(e){}}},80);}

async function logFoodModal(foodId){
  const f=await idbGet('foods',foodId);if(!f)return;
  // Weight/volume foods ("100 g", "250 ml") are logged in their own unit: you type 180 for 180 g.
  // Countable foods ("1 egg") stay as counts. NB the anchored match excludes "1 scoop (30 g)".
  const wt=f.serving.match(/^(\d+(?:\.\d+)?)\s*(g|ml)\b/i);
  const base=wt?parseFloat(wt[1]):0,unit=wt?wt[2].toLowerCase():'';
  const last=(await idbGetAll('log')).filter(e=>e.foodId===foodId).sort((a,b)=>(b.ts||0)-(a.ts||0))[0];
  const sv0=last?servFrom(last,f):1,toTray=curView==='food'&&FOODTRAY.length>0; // with foods already chosen, this one joins them
  const r1=x=>Math.round(x*10)/10;let meal=foodMeal||mealNow();
  const goLabel=()=>toTray?'Add to the chosen foods':`Add to ${MEAL_LABEL[meal].toLowerCase()}`;
  openModal(`${shHead(esc(f.name),`Per ${esc(f.serving)}: ${rnd(f.kcal)} kcal · ${rnd(f.protein)} g protein`)}
    ${shAmount('mServ',wt?'Amount':'How many',wt?r1(sv0*base):r1(sv0),wt?unit:countWord(f.serving),wt?'1':'0.5')}
    ${last?`<p class="sh-note">Last time you had ${esc(qtyLabel(f.serving,sv0))}</p>`:''}
    <div class="sh-res" id="mCalc" aria-live="polite"></div>
    ${toTray?'':shMeals('mSlot',meal)}
    ${!toTray&&curDate!==todayStr()?`<p class="sh-note">Adding to ${esc(niceDate(curDate))}</p>`:''}
    <button type="button" class="btn sh-go" id="mSave">${goLabel()}</button>`);
  const servings=()=>{const v=parseFloat($('#mServ').value)||0;return wt?v/base:v;};
  const upd=()=>{$('#mCalc').innerHTML=shResult(scale(f,servings()));};
  shWireMeals(k=>{meal=k;$('#mSave').textContent=goLabel();});
  $('#mServ').addEventListener('input',upd);upd();shFocus('mServ');
  $('#mServ').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('#mSave').click();}});
  $('#mSave').onclick=async()=>{const s=servings();if(s<=0){toast(wt?'Enter an amount above 0':'Enter how many');return;}const m=scale(f,s);
    if(toTray){FOODTRAY=FOODTRAY.filter(t=>t.foodId!==f.id);FOODTRAY.push({foodId:f.id,name:f.name,serving:f.serving,servings:s,kcal:m.kcal,protein:m.protein,carbs:m.carbs,fat:m.fat});closeModal();renderFood();return;}
    const date=curDate,slot=$('#mSlot').value;
    await idbPut('log',{id:uid(),date,meal:slot,foodId:f.id,name:f.name,serving:f.serving,servings:s,kcal:m.kcal,protein:m.protein,carbs:m.carbs,fat:m.fat,ts:Date.now()});
    closeModal();buzz();toast(`Added ${f.name} to ${MEAL_LABEL[slot].toLowerCase()}`);go('today');};
}

async function logMealModal(mealId){
  const meal=await idbGet('meals',mealId);
  if(!meal){toast('That meal no longer exists');renderToday();if(curView==='food')renderFood();return;}
  const fmap=foodMap(await idbGetAll('foods'));const t=await mealMacros(meal,fmap);
  const rows=meal.items.map(it=>{const f=fmap[it.foodId];if(!f)return '';const m=scale(f,it.servings);
    return `<div class="entry"><div><div class="n">${esc(f.name)}</div><div class="s">${esc(qtyLabel(f.serving,it.servings))}</div></div><div class="k">${rnd(m.kcal)}<div class="xs muted" style="font-weight:600">${rnd(m.protein)}P ${rnd(m.carbs)}C ${rnd(m.fat)}F</div></div></div>`;
  }).join('');
  const slotSel=meal.slot?SLOT_KEY[meal.slot]:'lunch';
  openModal(`<div class="mh"><h3>${esc(meal.name)}</h3><div class="row" style="gap:6px"><button class="pillbtn" id="mEdit" aria-label="Edit meal">✎ Edit</button><button class="x" onclick="closeModal()">✕</button></div></div>
    ${meal.day?`<div class="sm muted" style="margin:-2px 0 10px">${DAY_FULL[meal.day]} · ${esc(meal.slot)}</div>`:''}
    <div class="card" style="box-shadow:none;background:var(--brand-soft);border:none;margin-bottom:6px"><b style="font-size:var(--fs-body)">${rnd(t.kcal)} kcal</b> · ${rnd(t.protein)}P ${rnd(t.carbs)}C ${rnd(t.fat)}F</div>
    <div class="grp">Ingredients</div>
    <div class="card" style="padding:2px 14px;margin-bottom:14px">${rows||'<p class="sm muted">No items.</p>'}</div>
    <label class="fl">Log to meal slot</label>
    <select id="mSlot">${['breakfast','lunch','snack','dinner'].map(s=>`<option value="${s}"${s===slotSel?' selected':''}>${s[0].toUpperCase()+s.slice(1)}</option>`).join('')}</select>
    <label class="fl">Date</label><input id="mDate" type="date" value="${curDate}">
    <button class="btn" style="margin-top:16px" id="mSave">Add whole meal to log</button>`);
  $('#mEdit').onclick=()=>{closeModal();buildMealModal(meal.id);};
  $('#mSave').onclick=async()=>{const date=$('#mDate').value,slot=$('#mSlot').value;
    for(const it of meal.items){const f=fmap[it.foodId];if(!f)continue;const m=scale(f,it.servings);
      await idbPut('log',{id:uid(),date,meal:slot,foodId:f.id,name:f.name,serving:f.serving,servings:it.servings,kcal:m.kcal,protein:m.protein,carbs:m.carbs,fat:m.fat,ts:Date.now()});}
    closeModal();buzz();toast('Logged '+meal.name);curDate=date;go('today');};
}

async function editLogModal(id){
  const e=await idbGet('log',id);
  if(!e){toast('Entry no longer exists');renderToday();return;}
  const unit=+e.servings>0?{kcal:e.kcal/e.servings,protein:e.protein/e.servings,carbs:e.carbs/e.servings,fat:e.fat/e.servings}
    :{kcal:e.kcal,protein:e.protein,carbs:e.carbs,fat:e.fat};
  const eu=servingUnit(e.serving); // weight foods edit in g/ml, not servings
  const meal0=MEAL_LABEL[String(e.meal||'').toLowerCase()]?String(e.meal).toLowerCase():'snack';
  openModal(`${shHead(esc(e.name),`${MEAL_LABEL[meal0]}, ${esc(dateInText(e.date))}`)}
    ${shAmount('elServ',eu?'Amount':'How many',eu?Math.round(e.servings*eu.base*10)/10:e.servings,eu?eu.unit:countWord(e.serving),eu?'1':'0.5')}
    <div class="sh-res" id="elCalc" aria-live="polite"></div>
    ${shMeals('elSlot',meal0)}
    <label class="sh-datel hidden" for="elDate" id="elDateWrap">Day<input id="elDate" type="date" value="${e.date}"></label>
    <button type="button" class="btn sh-go" id="elSave">Save</button>
    <div class="sh-links"><button type="button" class="linkbtn" id="elMove">Move to another day</button><button type="button" class="linkbtn danger" id="elDel">Remove</button></div>`);
  const elServings=()=>{const v=parseFloat($('#elServ').value)||0;return eu?v/eu.base:v;};
  const upd=()=>{const s=elServings();$('#elCalc').innerHTML=shResult({kcal:unit.kcal*s,protein:unit.protein*s,carbs:unit.carbs*s,fat:unit.fat*s});};
  shWireMeals();
  $('#elServ').addEventListener('input',upd);upd();shFocus('elServ');
  $('#elServ').addEventListener('keydown',ev=>{if(ev.key==='Enter'){ev.preventDefault();$('#elSave').click();}});
  $('#elMove').onclick=()=>{$('#elDateWrap').classList.remove('hidden');$('#elMove').classList.add('hidden');$('#elDate').focus();};
  $('#elSave').onclick=async()=>{
    const s=elServings();if(s<=0)return toast(eu?'Amount must be above 0':'Enter how many');
    const date=$('#elDate').value||e.date,slot=$('#elSlot').value;
    await idbPut('log',{...e,servings:s,meal:slot,date,kcal:unit.kcal*s,protein:unit.protein*s,carbs:unit.carbs*s,fat:unit.fat*s});
    closeModal();buzz();toast(date===e.date?'Saved':`Moved to ${dateInText(date)}`);renderToday();};
  $('#elDel').onclick=async()=>{await idbDel('log',e.id);closeModal();renderToday();
    toastAction(`Removed ${e.name}`,'Undo',async()=>{await idbPut('log',e);renderToday();});};
}

function addFoodModal(){
  const typed=($('#dtlInput')&&curView==='food'?$('#dtlInput').value.trim():''); // start from what you searched for
  const fld=(id,label,ph)=>`<label class="sh-fl" for="${id}">${label}<input id="${id}" type="number" inputmode="decimal" min="0"${ph?` placeholder="${ph}"`:''}></label>`;
  openModal(`${shHead('New food')}
    <label class="sh-fl" for="cfName">Name<input id="cfName" autocomplete="off" value="${esc(typed.length<40?typed:'')}"></label>
    <fieldset class="sh-meals"><legend>The numbers on the label are</legend><div class="sh-mealbtns three"><button type="button" data-cfmode="100" aria-pressed="true">Per 100 g</button><button type="button" data-cfmode="100ml" aria-pressed="false">Per 100 ml</button><button type="button" data-cfmode="item" aria-pressed="false">Per item</button></div></fieldset>
    <label class="sh-fl hidden" for="cfServ" id="cfServWrap">One item is<input id="cfServ" autocomplete="off" placeholder="e.g. 1 bar (60 g)"></label>
    <div class="sh-grid">${fld('cfKcal','Calories')}${fld('cfP','Protein (g)')}${fld('cfC','Carbs (g)')}${fld('cfF','Fat (g)')}</div>
    <button type="button" class="btn sh-go" id="cfSave">Save food</button>`);
  let mode='100';
  $('#modalRoot .modal').addEventListener('click',ev=>{const b=ev.target.closest('[data-cfmode]');if(!b)return;mode=b.dataset.cfmode;
    $$('#modalRoot [data-cfmode]').forEach(x=>x.setAttribute('aria-pressed',x===b));$('#cfServWrap').classList.toggle('hidden',mode!=='item');if(mode==='item')$('#cfServ').focus();});
  if(!$('#cfName').value)setTimeout(()=>{const n=$('#cfName');if(n)n.focus();},80);
  $('#cfSave').onclick=async()=>{const name=$('#cfName').value.trim();if(!name){toast('Enter a name');$('#cfName').focus();return;}
    const serving=mode==='100'?'100 g':mode==='100ml'?'100 ml':($('#cfServ').value.trim()||'1 serving');
    await idbPut('foods',{id:uid(),name,group:'My foods',serving,
      kcal:+$('#cfKcal').value||0,protein:+$('#cfP').value||0,carbs:+$('#cfC').value||0,fat:+$('#cfF').value||0,custom:true});
    closeModal();toast(`Saved ${name}`);foodSeg='mine';renderFood();};
}

async function buildMealModal(editId){
  const foods=await idbGetAll('foods');
  const meal=editId?await idbGet('meals',editId):null;
  if(editId&&!meal){toast('That meal no longer exists');renderFood();return;}
  openModal(`<div class="mh"><h3>${meal?'Edit meal':'Build a meal'}</h3><button class="x" onclick="closeModal()">✕</button></div>
   ${meal&&meal.day?`<div class="sm muted" style="margin:-2px 0 6px">${DAY_FULL[meal.day]} · ${esc(meal.slot)} — from your plan; your edited version replaces it and survives plan updates.</div>`:''}
   <label class="fl">Meal name</label><input id="bmName" placeholder="e.g. My Monday lunch" value="${meal?esc(meal.name):''}">
   <label class="fl">Add items</label>
   <div class="row" style="gap:8px"><select id="bmFood" style="flex:2">${foods.map(f=>`<option value="${f.id}">${esc(f.name)} (${esc(f.serving)})</option>`).join('')}</select>
     <input id="bmServ" type="number" step="0.1" value="1" style="flex:1" inputmode="decimal">
     <button class="btn sm sec" id="bmAdd" style="flex:none">Add</button></div>
   <div id="bmItems" style="margin-top:10px"></div>
   <button class="btn" style="margin-top:14px" id="bmSave">${meal?'Save changes':'Save meal'}</button>`);
  const items=meal?meal.items.map(i=>({...i})):[];const fmap=foodMap(foods);
  const draw=()=>{$('#bmItems').innerHTML=items.length?items.map((it,i)=>{const f=fmap[it.foodId];if(!f)return '';return `<div class="entry"><div class="n">${(it.servings+'').replace(/\.0$/,'')}× ${esc(f.name)}</div><button class="pillbtn" data-rm="${i}" aria-label="Remove item">✕</button></div>`;}).join(''):'<p class="sm muted">No items yet.</p>';};
  draw();
  $('#bmAdd').onclick=()=>{items.push({foodId:$('#bmFood').value,servings:parseFloat($('#bmServ').value)||1});draw();};
  $('#bmItems').onclick=e=>{const b=e.target.closest('[data-rm]');if(b){items.splice(+b.dataset.rm,1);draw();}};
  $('#bmSave').onclick=async()=>{const name=$('#bmName').value.trim();if(!name)return toast('Enter a name');if(!items.length)return toast('Add items');
    if(meal){
      if(meal.custom)await idbPut('meals',{...meal,name,items:items.slice()});
      else{ // plan meal: replace with a custom copy in the same day/slot so seed updates keep it
        await idbDel('meals',meal.id);
        await idbPut('meals',{id:uid(),day:meal.day,slot:meal.slot,name,items:items.slice(),custom:true});
      }
      closeModal();toast('Meal updated');
    }else{
      await idbPut('meals',{id:uid(),name,items:items.slice(),custom:true});closeModal();toast('Meal saved');
    }
    foodSeg='meals';renderFood();};
}

