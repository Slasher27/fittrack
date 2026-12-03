/* ============================ ADD FOOD (rebuilt 2026-12-01, canvas row 10) ============================
   One search box (it also describes for Check macros), Recent, then folded groups. Every food goes through
   the same amount sheet onto the plate; the plate bar opens "Your plate", where one button logs it all. */
let foodRenderSeq=0;
let FOODTRAY=[]; // the plate: foods chosen, waiting for "Add N foods to <meal>": [{foodId,name,serving,servings,kcal,protein,carbs,fat}]
let foodBrowse=false; // the search screen lists your foods, meals and meal plan (from "Your foods and meals")
let foodMeal=null; // the meal the plate goes to (null = by time of day); set by Home's "+ Add to <meal>" or Change
const MEAL_LABEL={breakfast:'Breakfast',lunch:'Lunch',snack:'Snack',dinner:'Dinner'};
function mealNow(){const d=new Date(),h=d.getHours()+d.getMinutes()/60;return h<10.5?'breakfast':h<15?'lunch':h<17.5?'snack':'dinner';}
function foodDayNote(){return curDate===todayStr()?'':`<p class="fooddate">Adding to ${esc(niceDate(curDate))}. <button type="button" class="linkbtn" data-foodtoday>Switch to today</button></p>`;}
// the amount you last logged of a food, in that food's servings (a line saved from "Check macros" is logged as "250 g" x1 but stored per 100 g)
function servFrom(e,f){const sv=+e.servings||1,a=servingUnit(e.serving||''),b=servingUnit(f.serving||'');
  return a&&b&&a.base!==b.base?sv*a.base/b.base:sv;}
function foodQuery(){const i=$('#dtlInput');return i?i.value.trim().toLowerCase():'';}
const FOOD_PLUS='<svg class="ic-s" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>';
const FOOD_TICK='<svg class="ic-s" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
/* Search that forgives: "yogurt 200 g" finds the yoghurt and carries 200 g into the amount sheet */
const FOOD_SYN=[['yogurt','yoghurt'],['tomatoes','tomato'],['potatoes','potato']];
function foodNorm(s){s=String(s||'').toLowerCase();for(const[a,b]of FOOD_SYN)s=s.split(a).join(b);return s.replace(/([a-z]{2,}[^su])s\b/g,'$1');} // eggs = egg (hummus, glass stay whole)
const FOOD_AMT=/(\d+(?:[.,]\d+)?)\s*(kg|g|grams?|ml)?(?![a-z])/i;
function foodParseQ(raw){const m=[...String(raw||'').matchAll(new RegExp(FOOD_AMT.source,'gi'))].find(x=>x[2]);let amt=null;if(m){amt=parseFloat(m[1].replace(',','.'));if(/kg/i.test(m[2]))amt*=1000;}
  return{words:foodNorm(String(raw||'').replace(new RegExp(FOOD_AMT.source,'gi'),' ')).split(/[^a-z0-9%]+/).filter(w=>w.length>1),amt};}
let foodQtyHint=null;
const foodOnlineQ=raw=>String(raw||'').replace(new RegExp(FOOD_AMT.source,'gi'),' ').replace(/\s+/g,' ').trim(); // what you typed, minus the amount
function foodSvFor(f,last){const u=servingUnit(f.serving);return foodQtyHint>0&&u&&u.base?foodQtyHint/u.base:(last||1);} // a typed "200 g" wins over last time
function foodFold(title,count,inner,cls){return `<details class="histfold foodfold${cls?' '+cls:''}"><summary><span class="histfold-t">${title}</span><span class="rows">${count}</span><span class="chev" aria-hidden="true">›</span></summary>${inner}</details>`;}
function planMealsOnce(meals,planId){ // one plan's meals (default: the one you follow); your own version of a day and slot replaces the starter one
  const pid=planId===undefined?MEALPLAN_ID:planId;if(!pid)return[];const ms=meals.filter(m=>m.day&&m.slot&&mealPlanOf(m)===pid);
  const mine=new Set(ms.filter(m=>m.custom).map(m=>m.day+'|'+m.slot));return ms.filter(m=>!m.skip&&(m.custom||!mine.has(m.day+'|'+m.slot)));} // a skip marker hides a starter meal and shows nothing
function renderFoodHead(){const el=$('#foodTo');if(!el)return;const meal=foodMeal||mealNow();$('#foodTitle').textContent=`Add to ${MEAL_LABEL[meal].toLowerCase()}`;
  el.innerHTML=`${esc(curDate===todayStr()?'Today':niceDate(curDate))} · <button type="button" class="linkbtn" data-foodmeal aria-label="Change the meal, now ${MEAL_LABEL[meal].toLowerCase()}">Change meal</button>`;}
async function renderFood(){
  // Re-entrant + async (it awaits IndexedDB): only the most recent call may paint
  const seq=++foodRenderSeq,stale=()=>seq!==foodRenderSeq;
  renderFoodHead();
  const raw=foodQuery(),{words,amt}=foodParseQ(raw);foodQtyHint=amt;
  const root=$('#foodList');
  const all=(await idbGetAll('foods')).filter(f=>!f.hidden),fm=foodMap(all),log=await idbGetAll('log'),meals=await idbGetAll('meals');
  const lastServ={},freq={},recent=[];
  for(const e of log.slice().sort((a,b)=>(a.ts||0)-(b.ts||0)))if(e.foodId&&fm[e.foodId]){lastServ[e.foodId]=servFrom(e,fm[e.foodId]);freq[e.foodId]=(freq[e.foodId]||0)+1;}
  for(const e of log.slice().sort((a,b)=>(b.ts||0)-(a.ts||0)))if(e.foodId&&fm[e.foodId]&&!recent.includes(e.foodId)&&recent.push(e.foodId)>=10)break;
  const inTray=id=>FOODTRAY.some(t=>t.foodId===id);
  const foodRow=(f,mine)=>{const pt=FOODTRAY.find(t=>t.foodId===f.id),on=!!pt,sv=on?pt.servings:foodSvFor(f,lastServ[f.id]),m=scale(f,sv);
    return `<div class="rowitem foodrow2"><button type="button" class="rowmain rowtap" data-logfood="${esc(f.id)}" aria-label="${esc(f.name)}: choose the amount"><span class="rowt">${esc(f.name)}${f.kind==='recipe'?' · recipe':''}${f.estimated?' · estimate':''}</span><span class="rows${on?' on':''}">${on?'On your plate: ':''}${esc(qtyLabel(f.serving,sv))} · ${rnd(m.kcal)} kcal · ${rnd(m.protein)} g protein</span></button>${mine&&f.kind==='recipe'?`<button type="button" class="btn-quiet sm" data-editrecipe="${esc(f.id)}">Edit</button>`:''}${mine?`<button type="button" class="iconbtn" data-delfood="${esc(f.id)}" aria-label="Delete ${esc(f.name)}" title="Delete"><svg class="ic-s" aria-hidden="true"><use href="#i-x"/></svg></button>`:''}<button type="button" class="pickmark${on?' on':''}" data-trayfood="${esc(f.id)}" aria-label="${on?`Add another serving of ${esc(f.name)}: ${esc(qtyLabel(f.serving,sv))} on your plate now`:`Add ${esc(f.name)}, ${esc(qtyLabel(f.serving,sv))}, to your plate`}">${FOOD_PLUS}</button></div>`;};
  const mealRow=async m=>{const t=await mealMacros(m,fm);
    return `<div class="rowitem foodrow2"><button type="button" class="rowmain rowtap" data-platemeal="${esc(m.id)}" aria-label="Put ${esc(m.name)} on your plate"><span class="rowt">${esc(m.name)}</span><span class="rows">${m.day?DAY_FULL[m.day]+' ':''}${m.slot?esc(m.slot.toLowerCase())+' · ':''}${m.items.length} item${m.items.length===1?'':'s'} · ${rnd(t.kcal)} kcal · ${rnd(t.protein)} g protein</span></button>${m.custom?`<button type="button" class="btn-quiet sm" data-editmeal="${esc(m.id)}" aria-label="Edit ${esc(m.name)}">Edit</button><button type="button" class="iconbtn" data-delmeal="${esc(m.id)}" aria-label="Delete ${esc(m.name)}" title="Delete"><svg class="ic-s" aria-hidden="true"><use href="#i-x"/></svg></button>`:''}<button type="button" class="pickmark" data-platemeal="${esc(m.id)}" aria-label="Put ${esc(m.name)} on your plate">${FOOD_PLUS}</button></div>`;};
  const list=(rows)=>`<div class="rowlist">${rows.join('')}</div>`;
  let h=foodDayNote();
  const mineMeals=meals.filter(m=>!m.day);
  if(words.length)foodBrowse=false;
  const yours=f=>f.custom||f.fav||freq[f.id]>0;
  if(words.length){ // searching: yours first (foods and meals), then all foods; closest first, then the ones you have most
    const hit=s=>{const n=foodNorm(s);return words.every(w=>n.includes(w));};
    const fr=all.filter(f=>hit(f.name)).sort((a,b)=>{const st=x=>foodNorm(x.name).startsWith(words[0])?0:1;return st(a)-st(b)||(freq[b.id]||0)-(freq[a.id]||0)||a.name.localeCompare(b.name);}).slice(0,60);
    const seen=new Set(),mr=[...mineMeals,...planMealsOnce(meals)].filter(m=>hit(m.name)&&!seen.has(m.name.toLowerCase())&&seen.add(m.name.toLowerCase()));const mh=[];for(const m of mr)mh.push(await mealRow(m));
    if(stale())return;
    if(!fr.length&&!mh.length)h+=`<p class="scr-empty">Nothing matches “${esc(raw)}”. ${coachAvailable()?'Tap Check macros to estimate it, or add it with New….':'Try a shorter word, or add it with New….'}</p>`;
    const fy=fr.filter(yours),fa=fr.filter(f=>!yours(f));
    if(fy.length||mh.length)h+=`<h3 class="scr-h foodgrp">Yours</h3>`+list([...fy.map(f=>foodRow(f,f.custom)),...mh]);
    if(fa.length)h+=`<h3 class="scr-h foodgrp">All foods</h3>`+list(fa.map(f=>foodRow(f)));
    if(raw.length<40)h+=`<button type="button" class="btn-quiet foodonline" id="offSearchBtn">Search products online for “${esc(foodOnlineQ(raw))}”</button>`;
  }else{
    const favs=all.filter(f=>f.fav).sort((a,b)=>a.name.localeCompare(b.name)),rec=recent.map(id=>fm[id]).filter(f=>!f.fav).slice(0,8);
    if(favs.length)h+=`<h3 class="scr-h foodgrp">Favourites</h3>`+list(favs.map(f=>foodRow(f)));
    if(rec.length)h+=`<h3 class="scr-h foodgrp">Recent</h3>`+list(rec.map(f=>foodRow(f)));
    if(!favs.length&&!rec.length){const common=['egg','chicken-breast','rice','banana','milk','greek-yog','bread','potato'].map(id=>fm[id]).filter(Boolean);
      if(common.length)h+=`<h3 class="scr-h foodgrp">Common foods</h3>`+list(common.map(f=>foodRow(f)));}
    const mine=all.filter(f=>f.custom).sort((a,b)=>a.name.localeCompare(b.name));
    let folds='';
    if(mine.length)folds+=foodFold('My foods',mine.length,list(mine.map(f=>foodRow(f,true))));
    if(mineMeals.length){const mh=[];for(const m of mineMeals)mh.push(await mealRow(m));folds+=foodFold('My meals',mineMeals.length,list(mh));}
    const today=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][parseD(curDate).getDay()],d0=Math.max(0,DAY_ORDER.indexOf(today)),dpos=d=>(DAY_ORDER.indexOf(d)-d0+7)%7;
    for(const pl of [...MEALPLANS].sort((a,b)=>(b.id===MEALPLAN_ID)-(a.id===MEALPLAN_ID))){const planOnce=planMealsOnce(meals,pl.id);if(!planOnce.length)continue; // every plan, the one you follow first
      const days=[...new Set(planOnce.map(m=>m.day))].sort((a,b)=>dpos(a)-dpos(b));let inner='';
      for(const d of days){const ms=planOnce.filter(m=>m.day===d).sort((a,b)=>(SLOT_ORDER[a.slot]??9)-(SLOT_ORDER[b.slot]??9)),mh=[];for(const m of ms)mh.push(await mealRow(m));
        inner+=foodFold((d===today&&curDate===todayStr()?'Today, ':'')+DAY_FULL[d],`${ms.length} meal${ms.length===1?'':'s'}`,list(mh),'foodday');}
      folds+=foodFold(esc(pl.name)+(pl.id===MEALPLAN_ID?' (following)':''),`${days.length} day${days.length===1?'':'s'}`,inner);}
    h+=foodBrowse?(folds?`<div class="foodfolds">${folds}</div>`:`<p class="scr-empty">You haven’t made any foods or meals yet. Use New… to make one.</p>`)
      :`<p class="scr-note">Type to search every food. Tap a food’s name to set the amount, or + to add a serving.</p><button type="button" class="btn-quiet foodonline" data-foodbrowse>Your foods, meals and meal plans</button>`;
  }
  if(stale())return;
  {const open=[...root.querySelectorAll('details[open] > summary .histfold-t')].map(x=>x.textContent);root.innerHTML=h; // a repaint keeps the groups you opened
    root.querySelectorAll('details > summary .histfold-t').forEach(x=>{if(open.includes(x.textContent))x.closest('details').open=true;});}
  renderFoodBar();
}
/* the plate: one line above the menu; Review opens it */
function renderFoodBar(){
  const bar=$('#foodBar');if(!bar)return;
  if(!FOODTRAY.length){bar.innerHTML='';return;}
  const n=FOODTRAY.length,k=FOODTRAY.reduce((t,x)=>t+x.kcal,0),p=FOODTRAY.reduce((t,x)=>t+x.protein,0);
  bar.innerHTML=`<button type="button" class="platebar" id="plateOpen" aria-haspopup="dialog"><span class="platebar-t"><span>Your plate · ${n} food${n===1?'':'s'}</span><b>${rnd(k)} kcal · ${rnd(p)} g protein</b></span><span class="platebar-go">Review<span class="chev" aria-hidden="true">›</span></span></button>`;
  requestAnimationFrame(()=>document.documentElement.style.setProperty('--tray-h',bar.offsetHeight+'px'));
}
function plateModal(){
  if(!FOODTRAY.length){closeModal();return;}
  const meal=foodMeal||mealNow(),tot=FOODTRAY.reduce((t,x)=>({kcal:t.kcal+x.kcal,protein:t.protein+x.protein,carbs:t.carbs+x.carbs,fat:t.fat+x.fat}),{kcal:0,protein:0,carbs:0,fat:0});
  const go=m=>`Add ${FOODTRAY.length} food${FOODTRAY.length===1?'':'s'} to ${MEAL_LABEL[m].toLowerCase()}${curDate===todayStr()?'':', '+esc(niceDate(curDate))}`;
  openModal(`${shHead('Your plate','Tap a food to change the amount')}
    <div class="rowlist">${FOODTRAY.map((t,i)=>`<div class="rowitem foodrow2"><button type="button" class="rowmain rowtap" data-logfood="${esc(t.foodId)}" data-fromplate aria-label="${esc(t.name)}, ${esc(qtyLabel(t.serving,t.servings))}: change the amount"><span class="rowt">${esc(t.name)}</span><span class="rows">${esc(qtyLabel(t.serving,t.servings))} · ${rnd(t.protein)} g protein</span></button><span class="rowk">${rnd(t.kcal)}<span class="sr-only"> kcal</span></span><button type="button" class="iconbtn" data-trayrm="${i}" aria-label="Remove ${esc(t.name)}"><svg class="ic-s" aria-hidden="true"><use href="#i-x"/></svg></button></div>`).join('')}</div>
    <div class="sh-res">${shResult(tot)}</div>
    ${shMeals('plMeal',meal)}
    <button type="button" class="btn sh-go" id="trayAdd">${go(meal)}</button>
    <div class="sh-links"><button type="button" class="linkbtn" id="plateSaveMeal">Save as a meal</button><button type="button" class="linkbtn danger" id="trayClear">Clear plate</button></div>`);
  shWireMeals(k=>{foodMeal=k;$('#trayAdd').textContent=go(k);renderFoodHead();});
}
const trayBusy=new Set(); // foods being added right now: a double tap must not add one twice
const trayLast={};
async function trayToggle(foodId){ // "+" adds at the amount shown; each further "+" adds one more serving (type any amount by tapping the name)
  if(trayBusy.has(foodId)||Date.now()-(trayLast[foodId]||0)<400)return;trayLast[foodId]=Date.now(); // a double tap is one tap
  {const at=FOODTRAY.findIndex(t=>t.foodId===foodId);if(at>=0){const t=FOODTRAY[at],f=await idbGet('foods',foodId);if(!f)return;const sv=Math.round((t.servings+1)*1000)/1000,m=scale(f,sv);
    FOODTRAY[at]={...t,servings:sv,kcal:m.kcal,protein:m.protein,carbs:m.carbs,fat:m.fat};await renderFood();
    const b=$(`#foodList [data-trayfood="${CSS.escape(foodId)}"]`);if(b)b.focus({preventScroll:true});toastClear();toast(`${f.name}: ${qtyLabel(f.serving,sv)} on your plate`);return;}}
  trayBusy.add(foodId);
  try{const f=await idbGet('foods',foodId);if(!f)return;
    const last=(await idbGetAll('log')).filter(e=>e.foodId===foodId).sort((a,b)=>(b.ts||0)-(a.ts||0))[0];
    const sv=foodSvFor(f,last?servFrom(last,f):1),m=scale(f,sv);
    if(!FOODTRAY.some(t=>t.foodId===foodId))FOODTRAY.push({foodId,name:f.name,serving:f.serving,servings:sv,kcal:m.kcal,protein:m.protein,carbs:m.carbs,fat:m.fat});}
  finally{trayBusy.delete(foodId);}
  await renderFood();
  const b=$(`#foodList [data-trayfood="${CSS.escape(foodId)}"]`);if(b)b.focus({preventScroll:true});
}
async function plateAddMeal(id){ // a saved or planned meal goes onto the plate: change it for today without touching the plan
  const key='meal:'+id;if(Date.now()-(trayLast[key]||0)<800)return;trayLast[key]=Date.now(); // a double tap is one tap
  const m=await idbGet('meals',id),fm=foodMap(await idbGetAll('foods'));if(!m)return;let n=0;
  for(const it of m.items||[]){const f=fm[it.foodId];if(!f)continue;const at=FOODTRAY.findIndex(t=>t.foodId===f.id),sv=(at>=0?FOODTRAY[at].servings:0)+(+it.servings||0),x=scale(f,sv);
    const item={foodId:f.id,name:f.name,serving:f.serving,servings:sv,kcal:x.kcal,protein:x.protein,carbs:x.carbs,fat:x.fat};if(at>=0)FOODTRAY[at]=item;else FOODTRAY.push(item);n++;}
  if(m.slot&&SLOT_KEY[m.slot]&&foodMeal==null&&FOODTRAY.length===n)foodMeal=SLOT_KEY[m.slot]; // only when nothing was chosen on the way in
  await renderFood();if(n)plateModal();
}
async function trayAdd(){
  if(!FOODTRAY.length)return;const meal=foodMeal||mealNow(),tray=FOODTRAY,n=tray.length;let ts=Date.now();
  FOODTRAY=[];foodMeal=null;closeModal();renderFoodBar(); // emptied first, so a second tap has nothing to log again
  for(const t of tray)await idbPut('log',{id:uid(),date:curDate,meal,foodId:t.foodId,name:t.name,serving:t.serving,servings:t.servings,kcal:t.kcal,protein:t.protein,carbs:t.carbs,fat:t.fat,ts:ts++});
  buzz();toastClear();todayOpenNext=meal;toast(`Added ${n} food${n===1?'':'s'} to ${MEAL_LABEL[meal].toLowerCase()}${curDate===todayStr()?'':', '+niceDate(curDate)}`);
  const i=$('#dtlInput');if(i){i.value='';if(window.dtlGrow)dtlGrow();}
  go('diary');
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
let modalBack=null,modalBackSel=null; // what had focus before the sheet opened, and how to find it again after a repaint
function focusSel(el){if(!el||!el.getAttribute)return null;if(el.id)return '#'+CSS.escape(el.id);const a=[...el.attributes].find(x=>x.name.startsWith('data-'));return a?`[${a.name}${a.value?`="${CSS.escape(a.value)}"`:''}]`:null;}
function openModal(html){const r=$('#modalRoot');
  if(!r.children.length){modalBack=document.activeElement;modalBackSel=focusSel(modalBack);}
  r.innerHTML=`<div class="modal-bg"><div class="modal" role="dialog" aria-modal="true" tabindex="-1">${html}</div></div>`;
  {const h=r.querySelector('.modal h3');if(h){h.id=h.id||'sheetTitle';r.querySelector('.modal').setAttribute('aria-labelledby',h.id);}} // the sheet is named by its title
  r.querySelector('.modal-bg').addEventListener('click',e=>{if(e.target.classList.contains('modal-bg'))sheetDismiss();});
  r.querySelectorAll('.x:not([aria-label])').forEach(b=>b.setAttribute('aria-label','Close'));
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
function closeModal(){const b=modalBack,sel=modalBackSel;modalBack=modalBackSel=null;const mm=$('#modalRoot .modal'),od=mm&&mm.onDismiss;$('#modalRoot').innerHTML='';document.body.style.overflow='';if(typeof od==='function')od();
  try{if(b&&b.tagName==='BUTTON'&&document.contains(b))b.focus({preventScroll:true});}catch(e){}
  if(sel)setTimeout(()=>{const a=document.activeElement;if((!a||a===document.body)&&!$('#modalRoot').children.length){try{const el=$(sel);if(el)el.focus({preventScroll:true});}catch(e){}}},150);} // sheets opened inside a session must not stop its rest timer / wake lock

/* ---------- Sheets (rebuilt 2026-12-01 from the approved design) ----------
   One title with a close button, one big field, the result spelled out, the meal as four
   buttons, ONE main button. The date only shows when it is not today. */
async function sheetDismiss(esc){const m=$('#modalRoot .modal');if(!m)return;
  if(esc&&typeof m.escBack==='function'&&m.escBack())return; // a sheet with panes goes back one first
  if(m.dataset.dirty==='1'&&!(await uiConfirm('Close without saving? Your changes will be lost.',{ok:'Discard changes',cancel:'Keep editing',danger:true})))return;closeModal();}
function shHead(title,sub){return `<div class="sh-h"><div class="sh-ht"><h3>${title}</h3>${sub?`<p class="sh-sub">${sub}</p>`:''}</div><button type="button" class="iconbtn x" onclick="sheetDismiss()" aria-label="Close"><svg class="ic-s" aria-hidden="true"><use href="#i-x"/></svg></button></div>`;}
function shAmount(id,label,value,unit,step){return `<label class="sh-amtl" for="${id}">${label}<span class="sh-amt"><input id="${id}" type="number" inputmode="decimal" step="${step||'any'}" min="0" value="${esc(String(value))}">${unit?`<span class="sh-unit">${esc(unit)}</span>`:''}</span></label>`;}
function shMeals(id,cur){return `<fieldset class="sh-meals"><legend>Meal</legend><div class="sh-mealbtns">${Object.entries(MEAL_LABEL).map(([k,l])=>`<button type="button" data-shmeal="${k}" aria-pressed="${k===cur}">${l}</button>`).join('')}</div><input type="hidden" id="${id}" value="${cur}"></fieldset>`;}
function shWireMeals(onPick){const m=$('#modalRoot .modal');if(!m)return;m.addEventListener('click',e=>{const b=e.target.closest('[data-shmeal]');if(!b)return;
  m.querySelectorAll('[data-shmeal]').forEach(x=>x.setAttribute('aria-pressed',x===b));const h=b.closest('.sh-meals').querySelector('input[type=hidden]');h.value=b.dataset.shmeal;if(onPick)onPick(b.dataset.shmeal);});}
function shResult(m){return `<b>${rnd(m.kcal)} kcal</b><span>${rnd(m.protein)} g protein · ${rnd(m.carbs)} g carbs · ${rnd(m.fat)} g fat</span>`;}
function countAsk(serving){const lead=String(serving||'').match(/^([\d.½¼¾]+)\s/);return !lead||lead[1]==='1'?{label:'How many',unit:countWord(serving)}:{label:`How many servings (${serving} each)`,unit:'servings'};}
function countWord(serving){return String(serving||'').replace(/^[\d.½¼]+\s*/,'').replace(/\s*\(.*\)\s*$/,'');} // "1 scoop (30 g)" → "scoop"
function shFocus(id){setTimeout(()=>{const i=$('#'+id);if(i){i.focus();try{i.select();}catch(e){}}},80);}

async function logFoodModal(foodId,fromPlate){
  const f=await idbGet('foods',foodId);if(!f)return;
  // Weight/volume foods ("100 g", "250 ml") are logged in their own unit: you type 180 for 180 g. Countable foods ("1 egg") stay as counts.
  const wt=f.serving.match(/^(\d+(?:\.\d+)?)\s*(g|ml)\b/i);
  const base=wt?parseFloat(wt[1]):0,unit=wt?wt[2].toLowerCase():'';
  const last=(await idbGetAll('log')).filter(e=>e.foodId===foodId).sort((a,b)=>(b.ts||0)-(a.ts||0))[0];
  const fav=!!f.fav,plate=curView==='food',inT=FOODTRAY.find(t=>t.foodId===foodId); // on Food every food goes onto the plate first
  const hint=!inT&&wt&&foodQtyHint>0?foodQtyHint/base:null; // "yogurt 200 g" typed in the search
  const sv0=inT?inT.servings:hint||(last?servFrom(last,f):1);
  const r1=x=>Math.round(x*10)/10;let meal=foodMeal||mealNow();
  const goLabel=()=>plate?(inT?'Save amount':'Add to plate'):`Add to ${MEAL_LABEL[meal].toLowerCase()}`;
  const day=curDate===todayStr()?'':', '+esc(niceDate(curDate));
  openModal(`${shHead(esc(f.name),`Per ${esc(f.serving)}: ${rnd(f.kcal)} kcal · ${rnd(f.protein)} g protein`)}
    ${shAmount('mServ',wt?'Amount':countAsk(f.serving).label,wt?r1(sv0*base):r1(sv0),wt?unit:countAsk(f.serving).unit,wt?'1':'any')}
    ${last&&!inT&&!hint?`<p class="sh-note">Last time you had ${esc(qtyLabel(f.serving,sv0))}</p>`:''}
    <div class="sh-res" id="mCalc" aria-live="polite"></div>
    ${plate?'':shMeals('mSlot',meal)}
    ${!plate&&curDate!==todayStr()?`<p class="sh-note">Adding to ${esc(niceDate(curDate))}</p>`:''}
    <button type="button" class="btn sh-go" id="mSave">${goLabel()}</button>
    ${plate&&inT?`<div class="sh-links"><button type="button" class="linkbtn danger" id="mOff">Remove from plate</button></div>`
      :plate&&!FOODTRAY.length?`<div class="sh-links"><button type="button" class="linkbtn" id="mNow">Log it now to ${MEAL_LABEL[meal].toLowerCase()}${day}</button></div>`:''}
    <div class="sh-links"><button type="button" class="linkbtn" id="mFav" aria-pressed="${fav}">${fav?'Remove from favourites':'Add to favourites'}</button></div>`);
  $('#mFav').onclick=async()=>{const cur=await idbGet('foods',f.id);if(!cur)return;const on=!cur.fav;await idbPut('foods',{...cur,fav:on});f.fav=on;
    const b=$('#mFav');b.textContent=on?'Remove from favourites':'Add to favourites';b.setAttribute('aria-pressed',on);toast(on?`${f.name} is a favourite`:`${f.name} removed from favourites`);if(curView==='food')renderFood();};
  const servings=()=>{const v=parseFloat($('#mServ').value)||0;return wt?v/base:v;};
  const upd=()=>{$('#mCalc').innerHTML=shResult(scale(f,servings()));};
  shWireMeals(k=>{meal=k;$('#mSave').textContent=goLabel();});
  $('#mServ').addEventListener('input',upd);upd();shFocus('mServ');
  $('#mServ').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('#mSave').click();}});
  let busy=false;
  const logNow=async slot=>{if(busy)return;const s=servings();if(s<=0){toast(wt?'Enter an amount above 0':'Enter how many');return;}busy=true;const m=scale(f,s);foodMeal=null;
    await idbPut('log',{id:uid(),date:curDate,meal:slot,foodId:f.id,name:f.name,serving:f.serving,servings:s,kcal:m.kcal,protein:m.protein,carbs:m.carbs,fat:m.fat,ts:Date.now()});
    closeModal();buzz();toast(`Added ${f.name} to ${MEAL_LABEL[slot].toLowerCase()}`);todayOpenNext=slot;go('diary');};
  const back=async()=>{closeModal();await renderFood();if(fromPlate&&FOODTRAY.length){const po=$('#plateOpen');if(po)po.focus({preventScroll:true});plateModal();setTimeout(()=>{const r=$(`#modalRoot [data-logfood="${CSS.escape(f.id)}"]`)||$('#trayAdd');if(r)r.focus();},80);}else{const b=$(`#foodList [data-trayfood="${CSS.escape(f.id)}"]`);if(b)b.focus({preventScroll:true});}};
  $('#mSave').onclick=async()=>{if(!plate)return logNow($('#mSlot').value);
    const s=servings();if(s<=0){toast(wt?'Enter an amount above 0':'Enter how many');return;}const m=scale(f,s);
    const item={foodId:f.id,name:f.name,serving:f.serving,servings:s,kcal:m.kcal,protein:m.protein,carbs:m.carbs,fat:m.fat},at=FOODTRAY.findIndex(t=>t.foodId===f.id);
    if(at>=0)FOODTRAY[at]=item;else FOODTRAY.push(item);await back();};
  {const n=$('#mNow');if(n)n.onclick=()=>logNow(meal);}
  if(fromPlate)$('#modalRoot .modal').escBack=()=>{back();return true;};
  {const o=$('#mOff');if(o)o.onclick=async()=>{FOODTRAY=FOODTRAY.filter(t=>t.foodId!==f.id);await back();};}
}

async function logMealModal(mealId,slotIn){
  const meal=await idbGet('meals',mealId);
  if(!meal){toast('That meal no longer exists');renderToday();if(curView==='food')renderFood();return;}
  const fmap=foodMap(await idbGetAll('foods'));const t=await mealMacros(meal,fmap);
  const its=(meal.items||[]).filter(it=>fmap[it.foodId]);
  let slot=MEAL_LABEL[slotIn]?slotIn:meal.slot&&SLOT_KEY[meal.slot]?SLOT_KEY[meal.slot]:(foodMeal||mealNow()); // "Build my next meal" says which meal
  const goLabel=()=>`Add to ${MEAL_LABEL[slot].toLowerCase()}`;
  const sub=meal.day?`${DAY_FULL[meal.day]}, ${esc(String(meal.slot||'').toLowerCase())}, from your meal plan`:`${its.length} food${its.length===1?'':'s'}`;
  openModal(`${shHead(esc(meal.name),sub)}
    <div class="sh-res">${shResult(t)}</div>
    <div><h4 class="ms-h">What's in it</h4>${its.length?`<div class="rowlist">${its.map(it=>{const f=fmap[it.foodId],m=scale(f,it.servings);
      return `<div class="rowitem ms-row"><span class="rowmain"><span class="rowt">${esc(f.name)}</span><span class="rows">${esc(qtyLabel(f.serving,it.servings))}</span></span><span class="ms-k">${rnd(m.kcal)} kcal</span></div>`;}).join('')}</div>`:'<p class="ms-empty">Nothing in this meal yet.</p>'}</div>
    ${shMeals('mSlot',slot)}
    ${curDate!==todayStr()?`<p class="sh-note">Adding to ${esc(niceDate(curDate))}</p>`:''}
    <button type="button" class="btn sh-go" id="mSave"${its.length?'':' disabled'}>${goLabel()}</button>
    <div class="sh-links"><button type="button" class="linkbtn" id="mEdit">Change what's in it</button></div>`);
  shWireMeals(k=>{slot=k;$('#mSave').textContent=goLabel();});
  $('#mEdit').onclick=()=>{closeModal();buildMealModal(meal.id);};
  $('#mSave').onclick=async()=>{const date=curDate,s=$('#mSlot').value,ids=[];let ts=Date.now();$('#mSave').disabled=true; // one tap logs it once
    for(const it of its){const f=fmap[it.foodId],m=scale(f,it.servings),id=uid();ids.push(id);
      await idbPut('log',{id,date,meal:s,foodId:f.id,name:f.name,serving:f.serving,servings:it.servings,kcal:m.kcal,protein:m.protein,carbs:m.carbs,fat:m.fat,ts:ts++});}
    closeModal();buzz();todayOpenNext=s;go('diary');
    toastAction(`Added ${meal.name} to ${MEAL_LABEL[s].toLowerCase()}${date===todayStr()?'':', '+dateInText(date)}`,'Undo',async()=>{for(const id of ids)await idbDel('log',id);renderToday();const h=$('#view-diary h2');if(h){h.tabIndex=-1;h.focus();}});
    setTimeout(()=>{const u=$('#toast .toastbtn');if(u)u.focus({preventScroll:true});},60);};
}

async function editLogModal(id){
  const e=await idbGet('log',id);
  if(!e){toast('Entry no longer exists');renderToday();return;}
  const unit=+e.servings>0?{kcal:e.kcal/e.servings,protein:e.protein/e.servings,carbs:e.carbs/e.servings,fat:e.fat/e.servings}
    :{kcal:e.kcal,protein:e.protein,carbs:e.carbs,fat:e.fat};
  const eu=servingUnit(e.serving); // weight foods edit in g/ml, not servings
  const meal0=MEAL_LABEL[String(e.meal||'').toLowerCase()]?String(e.meal).toLowerCase():'snack';
  openModal(`${shHead(esc(e.name),`${MEAL_LABEL[meal0]}, ${esc(dateInText(e.date))}`)}
    ${shAmount('elServ',eu?'Amount':countAsk(e.serving).label,eu?Math.round(e.servings*eu.base*10)/10:e.servings,eu?eu.unit:countAsk(e.serving).unit,eu?'1':'any')}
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
    closeModal();buzz();toast(date===e.date?'Saved':`Moved to ${dateInText(date)}`);if(date===e.date)todayOpenNext=slot;renderToday();}; // the meal it went to opens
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
    const id=uid();await idbPut('foods',{id,name,group:'My foods',serving,
      kcal:+$('#cfKcal').value||0,protein:+$('#cfP').value||0,carbs:+$('#cfC').value||0,fat:+$('#cfF').value||0,custom:true});
    closeModal();toast(`Saved ${name}`);{const i=$('#dtlInput');if(i){i.value='';if(window.dtlGrow)dtlGrow();}}await renderFood();logFoodModal(id);};
}

/* A meal or a recipe: a name, the foods in it with their amounts, ONE Save. Adding a food happens
   inside the same sheet (find it, type the amount, back to the list), so nothing is lost.
   Amounts are typed the way you weigh them: grams / ml for weight foods, a count for "1 egg". */
function buildMealModal(editId,preset){return foodSetSheet('meal',editId,preset);}
async function foodSetSheet(kind,editId,preset,place){ // place: {day, slot, planId} for a new meal in a meal plan
  const recipe=kind==='recipe',foods=await idbGetAll('foods'),fmap=foodMap(foods);
  const src=editId?(recipe?fmap[editId]:await idbGet('meals',editId)):null;
  if(editId&&!src){toast(recipe?'That recipe no longer exists':'That meal no longer exists');renderFood();return;}
  const wu=f=>{const u=f?servingUnit(f.serving):null;return u&&u.base>0?u:null;};
  const servOf=it=>{const u=wu(fmap[it.foodId]);return u?it.amt/u.base:it.amt;};
  const macOf=it=>{const f=fmap[it.foodId];return f?scale(f,servOf(it)):{kcal:0,protein:0,carbs:0,fat:0};};
  // internal rows: {foodId, amt (g/ml or a count), orig (kept as is when the food was deleted)}
  let items=recipe?((src&&src.ingredients)||[]).map(i=>({foodId:i.foodId,amt:+(i.g!=null?i.g:i.n)||0,orig:i}))
    :((src&&src.items)||preset||[]).map(i=>{const u=wu(fmap[i.foodId]);return{foodId:i.foodId,amt:u?Math.round((+i.servings||0)*u.base*10)/10:+i.servings||0,orig:i};});
  const word=recipe?'recipe':'meal',title=src?(recipe?'Change recipe':'Change meal'):(recipe?'New recipe':'New meal');
  const recent=[...new Set((await idbGetAll('log')).sort((a,b)=>(b.ts||0)-(a.ts||0)).map(e=>e.foodId))].filter(id=>fmap[id]);
  const usable=f=>!(recipe&&src&&f.id===src.id); // a recipe is never its own ingredient
  openModal(`${shHead(title)}
    <div class="ms-pane" id="msMain">
      <label class="sh-fl" for="msName">Name<input id="msName" autocomplete="off" value="${esc(src?src.name:'')}" placeholder="${recipe?'e.g. Beef curry':'e.g. My usual lunch'}"></label>
      ${recipe?`<p class="ms-lead">Add what goes in, raw. Weigh the whole pot once it's cooked. After that you log it by the gram, like any food.</p>`:''}
      ${!recipe&&src&&src.day?`<p class="ms-lead">From your meal plan (${DAY_FULL[src.day]}, ${esc(String(src.slot||'').toLowerCase())}). Your version takes its place.</p>`:''}
      <div class="ms-sec"><h4 class="ms-h" id="msListH">${recipe?'What goes in, raw':'What’s in it'}</h4><div id="msList"></div>
        <button type="button" class="btn-quiet" id="msAdd">${recipe?'Add an ingredient':'Add a food'}</button></div>
      ${recipe?`<label class="sh-fl" for="msCooked">Weight of the whole pot, cooked<span class="sh-amt small"><input id="msCooked" type="number" inputmode="decimal" min="0" step="any" value="${esc(String(src&&src.cookedG||''))}" placeholder="e.g. 1850"><span class="sh-unit">g</span></span></label>`:''}
      <div class="sh-res" id="msRes" aria-live="polite"></div>
      <button type="button" class="btn sh-go" id="msSave">${src?'Save changes':(recipe?'Save recipe':'Save meal')}</button>
    </div>
    <div class="ms-pane hidden" id="msPick">
      <button type="button" class="linkbtn ms-back" id="msPickBack">‹ Back to the ${word}</button>
      <label class="sh-fl" for="msQ">${recipe?'Find an ingredient':'Find a food'}<input id="msQ" type="search" autocomplete="off" placeholder="e.g. chicken, rice"></label>
      <div id="msFoods"></div>
    </div>
    <div class="ms-pane hidden" id="msAmtPane">
      <div id="msAmtField"></div>
      <div class="sh-res" id="msAmtRes" aria-live="polite"></div>
      <button type="button" class="btn sh-go" id="msAmtGo">Add to the ${word}</button>
      <div class="sh-links"><button type="button" class="linkbtn" id="msAmtBack">Back</button><button type="button" class="linkbtn danger hidden" id="msAmtDel">Remove from the ${word}</button></div>
    </div>`);
  const m=$('#modalRoot .modal'),h=$('#sheetTitle');let editIx=null,pick=null;
  m.escBack=()=>{if(!$('#msAmtPane').classList.contains('hidden')){$('#msAmtBack').click();return true;}if(!$('#msPick').classList.contains('hidden')){$('#msPickBack').click();return true;}return false;};
  const dirty=()=>{m.dataset.dirty='1';};
  const show=(pane,head)=>{['msMain','msPick','msAmtPane'].forEach(id=>$('#'+id).classList.toggle('hidden',id!==pane));h.textContent=head||title;m.scrollTop=0;};
  const totals=()=>items.reduce((t,it)=>{const x=macOf(it);return{kcal:t.kcal+x.kcal,protein:t.protein+x.protein,carbs:t.carbs+x.carbs,fat:t.fat+x.fat};},{kcal:0,protein:0,carbs:0,fat:0});
  const drawRes=()=>{const t=totals(),box=$('#msRes');
    if(!items.length){box.innerHTML=`<span>${recipe?'Add the ingredients to see the numbers.':'Add foods to see the numbers.'}</span>`;return;}
    if(!recipe){box.innerHTML=shResult(t);return;}
    const cooked=+$('#msCooked').value,k=cooked>0?100/cooked:0;
    box.innerHTML=k?`<span class="ms-reslabel">Per 100 g cooked</span>${shResult({kcal:t.kcal*k,protein:t.protein*k,carbs:t.carbs*k,fat:t.fat*k})}`
      :`<span class="ms-reslabel">The whole pot</span>${shResult(t)}<span>Add the cooked weight to get the numbers per 100 g.</span>`;};
  const drawList=()=>{
    $('#msList').innerHTML=items.length?`<div class="rowlist">${items.map((it,i)=>{const f=fmap[it.foodId],x=macOf(it),nm=f?esc(f.name):'A food you deleted';
      return `<div class="rowitem foodrow2 ms-row">${f?`<button type="button" class="rowmain rowtap" data-msedit="${i}" aria-label="${nm}, ${esc(qtyLabel(f.serving,servOf(it)))}: change the amount"><span class="rowt">${nm}</span><span class="rows">${esc(qtyLabel(f.serving,servOf(it)))} · ${rnd(x.kcal)} kcal · ${rnd(x.protein)} g protein</span></button>`
        :`<span class="rowmain"><span class="rowt">${nm}</span><span class="rows">${recipe?'Deleted from your foods. Remove it to save the recipe':'Deleted from your foods, so it isn\u2019t counted'}</span></span>`}<button type="button" class="iconbtn" data-msrm="${i}" aria-label="Remove ${nm}"><svg class="ic-s" aria-hidden="true"><use href="#i-x"/></svg></button></div>`;}).join('')}</div>`
      :`<p class="ms-empty">Nothing in it yet.</p>`;
    drawRes();};
  const foodRows=q=>{const toks=q.toLowerCase().split(/\s+/).filter(Boolean);
    let list=foods.filter(f=>usable(f)&&!f.hidden);
    if(toks.length)list=list.filter(f=>toks.every(t=>f.name.toLowerCase().includes(t))).sort((a,b)=>(b.name.toLowerCase().startsWith(toks[0])-a.name.toLowerCase().startsWith(toks[0]))||a.name.localeCompare(b.name));
    else{const r=recent.map(id=>fmap[id]).filter(usable);list=r.length?r:list.sort((a,b)=>a.name.localeCompare(b.name));}
    const shown=list.slice(0,40);
    $('#msFoods').innerHTML=(!toks.length&&recent.some(id=>usable(fmap[id]))?`<h4 class="ms-h">You have these often</h4>`:'')
      +(shown.length?`<div class="rowlist">${shown.map(f=>`<button type="button" class="rowitem strow rowtap" data-msfood="${esc(f.id)}"><span class="rowmain"><span class="rowt">${esc(f.name)}</span><span class="rows">${esc(f.serving)} · ${rnd(f.kcal)} kcal · ${rnd(f.protein)} g protein</span></span></button>`).join('')}</div>`:`<p class="ms-empty">No food matches. Save this ${word} first, then add the food with New… on Food.</p>`)
      +(list.length>shown.length?`<p class="ms-empty">Type to find more.</p>`:'');};
  const openAmt=(foodId,ix)=>{const f=fmap[foodId];if(!f)return;pick=foodId;editIx=ix;const u=wu(f),it=ix!=null?items[ix]:null;
    $('#msAmtField').innerHTML=shAmount('msQty',u?'Amount':countAsk(f.serving).label,it?it.amt:(u?u.base:1),u?u.unit:countAsk(f.serving).unit,'any');
    $('#msAmtGo').textContent=ix!=null?'Save amount':`Add to the ${word}`;$('#msAmtDel').classList.toggle('hidden',ix==null);
    show('msAmtPane',f.name);const q=$('#msQty'),upd=()=>{const v=+q.value||0;$('#msAmtRes').innerHTML=shResult(scale(f,u?v/u.base:v));};
    q.addEventListener('input',()=>{upd();dirty();});q.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('#msAmtGo').click();}});upd();shFocus('msQty');};
  const backToList=focusSel=>{show('msMain');drawList();setTimeout(()=>{const b=$(focusSel)||$('#msAdd');if(b)b.focus();},40);};
  drawList();
  $('#msName').addEventListener('input',dirty);
  if(recipe)$('#msCooked').addEventListener('input',()=>{dirty();drawRes();});
  $('#msAdd').onclick=()=>{$('#msQ').value='';foodRows('');show('msPick',recipe?'Add an ingredient':'Add a food');shFocus('msQ');};
  $('#msQ').addEventListener('input',e=>foodRows(e.target.value));
  $('#msPickBack').onclick=()=>backToList('#msAdd');
  $('#msAmtBack').onclick=()=>{if(editIx!=null)backToList(`[data-msedit="${editIx}"]`);else{show('msPick',recipe?'Add an ingredient':'Add a food');shFocus('msQ');}};
  $('#msAmtDel').onclick=()=>{if(editIx==null)return;items.splice(editIx,1);dirty();backToList('#msAdd');};
  $('#msAmtGo').onclick=()=>{const v=Math.round((+$('#msQty').value||0)*100)/100;if(!(v>0)){toast('Enter an amount above 0');$('#msQty').focus();return;}
    if(editIx!=null){items[editIx].amt=v;items[editIx].orig=null;backToList(`[data-msedit="${editIx}"]`);}
    else{items.push({foodId:pick,amt:v});backToList('#msAdd');const f3=fmap[pick];$('#msRes').insertAdjacentHTML('afterbegin',`<span class="sr-only">Added ${esc(f3.name)}, ${esc(qtyLabel(f3.serving,servOf(items[items.length-1])))}.</span>`);}
    dirty();};
  m.addEventListener('click',e=>{const f=e.target.closest('[data-msfood]');if(f){openAmt(f.dataset.msfood,null);return;}
    const ed=e.target.closest('[data-msedit]');if(ed){const i=+ed.dataset.msedit;openAmt(items[i].foodId,i);return;}
    const rm=e.target.closest('[data-msrm]');if(rm){const i=+rm.dataset.msrm,gone=items.splice(i,1)[0];dirty();drawList();
      const nb=$(`[data-msrm="${Math.min(i,items.length-1)}"]`)||$('#msAdd');nb.focus();
      const f2=fmap[gone.foodId];const say=$('#msRes');if(say)say.insertAdjacentHTML('afterbegin',`<span class="sr-only">Removed ${esc(f2?f2.name:'the food')}.</span>`);}});
  $('#msSave').onclick=async()=>{const name=$('#msName').value.trim();
    if(!name){toast(`Name the ${word}`);$('#msName').focus();return;}
    if(!items.length){toast(recipe?'Add at least one ingredient':'Add at least one food');$('#msAdd').focus();return;}
    if(recipe&&items.some(it=>!fmap[it.foodId])){toast('Remove the deleted food first');const b=$('[data-msrm="'+items.findIndex(it=>!fmap[it.foodId])+'"]');if(b)b.focus();return;}
    const cooked=recipe?+$('#msCooked').value:0;
    if(recipe&&!(cooked>0)){toast('Enter the cooked weight');$('#msCooked').focus();return;}
    $('#msSave').disabled=true; // one tap saves once
    if(recipe){
      const t=totals(),k=100/cooked;
      const ingredients=items.map(it=>it.orig||(wu(fmap[it.foodId])?{foodId:it.foodId,g:it.amt}:{foodId:it.foodId,n:it.amt})); // grams, or a count for "1 egg"
      const food={...(src||{}),id:src?src.id:uid(),name,group:'Recipes',serving:'100 g',kcal:rnd(t.kcal*k),protein:rnd(t.protein*k*10)/10,carbs:rnd(t.carbs*k*10)/10,fat:rnd(t.fat*k*10)/10,custom:true,kind:'recipe',ingredients,cookedG:cooked};
      await idbPut('foods',food);closeModal();toast(`Saved ${name}. Log it by the gram`);renderFood();return;}
    const out=items.map(it=>it.orig||{foodId:it.foodId,servings:Math.round(servOf(it)*1000)/1000});
    if(src){
      if(src.custom)await idbPut('meals',{...src,name,items:out});
      else await idbPut('meals',{id:uid(),day:src.day,slot:src.slot,name,items:out,custom:true,...(src.planId?{planId:src.planId}:{})}); // a starter meal: your copy in the same day, slot and plan takes its place (the starter is never deleted)
      closeModal();toast(`Saved ${name}`);
    }else{await idbPut('meals',{id:uid(),name,items:out,custom:true,...(place||{})});closeModal();toast(`Saved ${name}`);}
    if(curView==='mealplan')renderMealPlan();else renderFood();};
}

/* one "New…" near the top of Food: the three things you can make */
function foodNewModal(){
  const opt=(id,t,sub)=>`<button type="button" class="rowitem strow rowtap" id="${id}"><span class="rowmain"><span class="rowt">${t}</span><span class="rows">${sub}</span></span><span class="chev" aria-hidden="true">›</span></button>`;
  openModal(`${shHead('Make something new')}
    <div class="rowlist">${opt('addFoodBtn','New food','From the numbers on a label')}${opt('addRecipeBtn','New recipe','Something you cook, logged by the gram')}${opt('addMealBtn','New meal','Foods you often have together')}</div>`);
}
