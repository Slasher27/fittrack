/* ============================ FOOD v3 (stage 6) — describe-to-log, recipes, per-100 g ============================
   The #1 friction fix: on Home you type (or dictate) what you ate or drank — "2 eggs, toast with
   butter, flat white" / "Woolies chicken wrap ~600 kcal" — Claude parses it into line items with
   grams and macros (one forced tool call), you see the list, fix or drop a line, tap Log. Estimates
   are flagged; any line can be saved as a food for next time. Offline / no coach → the box falls
   back to a local library search. Recipes: weigh the cooked pot once, log "220 g of my beef curry"
   forever — stored as a custom food with serving "100 g" so the existing gram-based logging applies. */

/* per-100 g view of any food whose serving is a weight/volume (null for countables like "1 egg") */
function foodPer100(f){const u=servingUnit(f.serving);if(!u||!u.base)return null;const k=100/u.base;return{kcal:f.kcal*k,protein:f.protein*k,carbs:f.carbs*k,fat:f.fat*k,unit:u.unit};}

/* ---------- describe-to-log ---------- */
const PARSE_FOOD_TOOL={name:'parse_food',description:'Turn a free-text description of food/drink into line items with estimated grams and macros.',input_schema:{type:'object',properties:{
  meal:{type:'string',enum:['breakfast','lunch','snack','dinner'],description:'best guess from the text and time of day'},
  items:{type:'array',items:{type:'object',properties:{name:{type:'string',description:'short, e.g. "Boiled eggs ×2"'},grams:{type:'number'},kcal:{type:'number'},protein:{type:'number'},carbs:{type:'number'},fat:{type:'number'},confidence:{type:'string',enum:['high','medium','low']}},required:['name','kcal','protein','carbs','fat']}},
  note:{type:'string',description:'one short line if an assumption matters (e.g. assumed 2 slices, 15 g butter)'}},required:['meal','items']}};
function parseFoodSystem(){
  const hour=new Date().getHours();const slot=hour<10.5?'breakfast':hour<14.5?'lunch':hour<17.5?'snack':'dinner';
  return `You turn what a person says they ate or drank into line items with realistic grams and macros (kcal, protein, carbs, fat). South Africa: Woolworths/Checkers/Pick n Pay portions; metric. Split composite dishes into sensible items (toast + butter + avocado). If the user states a calorie figure, honour it and distribute macros plausibly. If quantity is vague, assume a typical adult portion and say so in note. Be concise. The user's own saved foods/recipes (use their numbers when the name matches): ${(window.__myFoods||[]).slice(0,60).join('; ')||'none'}. Current time suggests the meal is "${slot}" unless the text says otherwise. Respond ONLY with the parse_food tool.`;
}
let dtlState=null; // {items,meal,note}
async function describeToLog(text){
  text=(text||'').trim();if(!text)return;
  const box=$('#dtlOut');if(!box)return;
  if(!coachAvailable()){ // offline / no coach: local search instead
    foodSeg='library';if(curView!=='food')go('food');renderFood();toast(navigator.onLine?'Sign in to estimate macros. Showing your foods that match':'Offline: showing your foods that match');return;} // the box already holds the text and filters the list
  box.innerHTML='<p class="dtl-wait" role="status">Working out the macros…</p>';
  try{
    const mine=(await idbGetAll('foods')).filter(f=>f.custom).map(f=>{const p=foodPer100(f);return p?`${f.name} (per 100 g: ${rnd(p.kcal)} kcal, P${rnd(p.protein)} C${rnd(p.carbs)} F${rnd(p.fat)})`:`${f.name} (${f.serving}: ${rnd(f.kcal)} kcal, P${rnd(f.protein)})`;});
    window.__myFoods=mine;
    const res=await coachRequest({kind:'food',max_tokens:2000,system:[{type:'text',text:parseFoodSystem()}],messages:[{role:'user',content:text}],tools:[PARSE_FOOD_TOOL],tool_choice:{type:'tool',name:'parse_food'}});
    const use=(res.content||[]).find(b=>b.type==='tool_use');if(!use||!use.input||!use.input.items||!use.input.items.length)throw new Error('Couldn’t read that. Try naming the foods more plainly.');
    dtlState={meal:use.input.meal||'snack',note:use.input.note||'',items:use.input.items.map(i=>({name:i.name,grams:i.grams?+i.grams:null,kcal:rnd(i.kcal),protein:rnd(i.protein),carbs:rnd(i.carbs),fat:rnd(i.fat),confidence:i.confidence||'medium',save:false}))};
    renderDtl();{const l=$('#dtlLive');if(l)l.textContent=`Estimate ready: ${rnd(dtlState.items.reduce((t,i)=>t+i.kcal,0))} kcal. Check the lines, then Log it.`;}
  }catch(e){box.innerHTML=`<p class="dtl-err" role="alert">${esc(e.message)}</p>`;}
}
function renderDtl(){
  const box=$('#dtlOut');if(!box||!dtlState)return;const s=dtlState;
  const tot=s.items.reduce((t,i)=>({kcal:t.kcal+i.kcal,protein:t.protein+i.protein,carbs:t.carbs+i.carbs,fat:t.fat+i.fat}),{kcal:0,protein:0,carbs:0,fat:0});
  // same steps as before, in the rebuilt look: totals, one row per item (kcal and protein editable, save as a food),
  // the four meal buttons, one main button
  box.innerHTML=`<section class="dtl" aria-label="Estimated macros">
    <div class="sh-res" id="dtlTot">${shResult(tot)}</div>
    ${s.note?`<p class="dtl-note">${esc(s.note)}</p>`:''}
    <div class="rowlist">${s.items.map((i,ix)=>`<div class="rowitem dtlrow"><div class="rowmain"><span class="rowt">${esc(i.name)}${i.grams?` · ${rnd(i.grams)} g`:''}${i.confidence==='low'?' <span class="tagpill">rough</span>':''}</span>
      <div class="dtlnums"><label class="dtlf">kcal<input type="number" inputmode="numeric" min="0" value="${i.kcal}" data-dtlk="${ix}"></label><label class="dtlf">Protein (g)<input type="number" inputmode="numeric" min="0" value="${i.protein}" data-dtlp="${ix}"></label></div>
      <span class="rows">${rnd(i.carbs)} g carbs · ${rnd(i.fat)} g fat</span>
      <label class="checkrow dtlsave"><input type="checkbox" data-dtlsave="${ix}" ${i.save?'checked':''}>Save as one of my foods</label></div>
      <button type="button" class="iconbtn" data-dtlrm="${ix}" aria-label="Remove ${esc(i.name)}"><svg class="ic-s" aria-hidden="true"><use href="#i-x"/></svg></button></div>`).join('')}</div>
    ${shMeals('dtlMeal',s.meal)}
    <button type="button" class="btn sh-go" id="dtlLog">Log it</button>
    <div class="sh-links"><span class="dtl-note">Estimates. Change a number if you know better.</span><button type="button" class="linkbtn" id="dtlNo">Discard</button></div></section>`;
  const retot=()=>{const t=s.items.reduce((t,i)=>({kcal:t.kcal+i.kcal,protein:t.protein+i.protein,carbs:t.carbs+i.carbs,fat:t.fat+i.fat}),{kcal:0,protein:0,carbs:0,fat:0});$('#dtlTot').innerHTML=shResult(t);};
  box.querySelector('.sh-meals').addEventListener('click',e=>{const b=e.target.closest('[data-shmeal]');if(!b)return;s.meal=b.dataset.shmeal;$('#dtlMeal').value=s.meal;box.querySelectorAll('[data-shmeal]').forEach(x=>x.setAttribute('aria-pressed',x===b));});
  box.querySelectorAll('[data-dtlk]').forEach(el=>el.oninput=()=>{s.items[+el.dataset.dtlk].kcal=Math.max(0,+el.value||0);retot();});
  box.querySelectorAll('[data-dtlp]').forEach(el=>el.oninput=()=>{s.items[+el.dataset.dtlp].protein=Math.max(0,+el.value||0);retot();});
  box.querySelectorAll('[data-dtlsave]').forEach(el=>el.onchange=()=>{s.items[+el.dataset.dtlsave].save=el.checked;});
  box.querySelectorAll('[data-dtlrm]').forEach(el=>el.onclick=()=>{const ix=+el.dataset.dtlrm;s.items.splice(ix,1);if(!s.items.length){dtlState=null;box.innerHTML='';$('#dtlInput').focus();}else{renderDtl();const nb=$(`[data-dtlrm="${Math.min(ix,s.items.length-1)}"]`);if(nb)nb.focus();}});
  $('#dtlNo').onclick=()=>{dtlState=null;box.innerHTML='';$('#dtlInput').focus();};
  $('#dtlLog').onclick=async()=>{
    const date=curDate||todayStr();let n=0;
    const mine=(await idbGetAll('foods')).filter(f=>f.custom&&f.estimated&&f.kind!=='recipe');
    for(const i of s.items){
      let foodId=null;
      if(i.save){const same=mine.find(f=>f.name.trim().toLowerCase()===String(i.name).trim().toLowerCase());
        const f={id:same?same.id:uid(),name:i.name,group:'Mine',serving:i.grams?`${i.grams} g`:'1 serving',kcal:i.kcal,protein:i.protein,carbs:i.carbs,fat:i.fat,custom:true,estimated:true};
        // store weight foods per 100 g so grams logging works next time
        if(i.grams){const k=100/i.grams;Object.assign(f,{serving:'100 g',kcal:rnd(i.kcal*k),protein:rnd(i.protein*k),carbs:rnd(i.carbs*k),fat:rnd(i.fat*k)});}
        await idbPut('foods',same?{...same,...f}:f);foodId=f.id;if(!same)mine.push(f);}
      await idbPut('log',{id:uid(),date,meal:s.meal,foodId,name:i.name,serving:i.grams?`${i.grams} g`:'1 serving',servings:1,kcal:i.kcal,protein:i.protein,carbs:i.carbs,fat:i.fat,ts:Date.now(),estimated:true});n++;}
    dtlState=null;box.innerHTML='';$('#dtlInput').value='';if(window.dtlGrow)dtlGrow();renderFood();buzz();toast(`Logged ${n} item${n>1?'s':''} to ${MEAL_LABEL[s.meal].toLowerCase()}`);renderToday();$('#dtlInput').focus();};
}

/* ---------- recipes ---------- */
function recipeModal(editId){return foodSetSheet('recipe',editId);} // the meal sheet, in grams, plus the cooked weight (app/food.js)
