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
  box.innerHTML='<div class="msg ai thinking" style="max-width:none">Working out the macros…</div>';
  try{
    const mine=(await idbGetAll('foods')).filter(f=>f.custom).map(f=>{const p=foodPer100(f);return p?`${f.name} (per 100 g: ${rnd(p.kcal)} kcal, P${rnd(p.protein)} C${rnd(p.carbs)} F${rnd(p.fat)})`:`${f.name} (${f.serving}: ${rnd(f.kcal)} kcal, P${rnd(f.protein)})`;});
    window.__myFoods=mine;
    const res=await coachRequest({kind:'food',max_tokens:2000,system:[{type:'text',text:parseFoodSystem()}],messages:[{role:'user',content:text}],tools:[PARSE_FOOD_TOOL],tool_choice:{type:'tool',name:'parse_food'}});
    const use=(res.content||[]).find(b=>b.type==='tool_use');if(!use||!use.input||!use.input.items||!use.input.items.length)throw new Error('Couldn’t read that — try naming the foods more plainly.');
    dtlState={meal:use.input.meal||'snack',note:use.input.note||'',items:use.input.items.map(i=>({name:i.name,grams:i.grams?+i.grams:null,kcal:rnd(i.kcal),protein:rnd(i.protein),carbs:rnd(i.carbs),fat:rnd(i.fat),confidence:i.confidence||'medium',save:false}))};
    renderDtl();
  }catch(e){box.innerHTML=`<div class="msg ai err" style="max-width:none">⚠️ ${esc(e.message)}</div>`;}
}
function renderDtl(){
  const box=$('#dtlOut');if(!box||!dtlState)return;const s=dtlState;
  const tot=s.items.reduce((t,i)=>({kcal:t.kcal+i.kcal,protein:t.protein+i.protein,carbs:t.carbs+i.carbs,fat:t.fat+i.fat}),{kcal:0,protein:0,carbs:0,fat:0});
  box.innerHTML=`<div class="card dtl"><div class="row between"><b>${rnd(tot.kcal)} kcal · P ${rnd(tot.protein)} · C ${rnd(tot.carbs)} · F ${rnd(tot.fat)}</b>
      <select id="dtlMeal" aria-label="Meal">${['breakfast','lunch','snack','dinner'].map(m=>`<option value="${m}"${m===s.meal?' selected':''}>${m}</option>`).join('')}</select></div>
    ${s.note?`<div class="xs muted" style="margin-top:4px">${esc(s.note)}</div>`:''}
    <div style="margin-top:6px">${s.items.map((i,ix)=>`<div class="entry dtlrow"><div style="flex:1"><div class="n">${esc(i.name)}${i.grams?` <span class="xs muted">${i.grams} g</span>`:''}${i.confidence==='low'?' <span class="badge">rough</span>':''}</div>
      <div class="s"><input type="number" inputmode="numeric" value="${i.kcal}" data-dtlk="${ix}" aria-label="kcal" style="width:64px;padding:4px 6px"> kcal · P <input type="number" inputmode="numeric" value="${i.protein}" data-dtlp="${ix}" aria-label="protein g" style="width:50px;padding:4px 6px"> · C ${i.carbs} · F ${i.fat}</div>
      <label class="xs muted" style="display:inline-flex;align-items:center;gap:4px;margin-top:2px"><input type="checkbox" data-dtlsave="${ix}" ${i.save?'checked':''} style="width:auto">save as a food</label></div>
      <button class="pillbtn" data-dtlrm="${ix}" aria-label="Remove">✕</button></div>`).join('')}</div>
    <div class="btnrow" style="margin-top:10px"><button class="btn" id="dtlLog">Log it</button><button class="btn ghost" id="dtlNo">Discard</button></div>
    <div class="xs muted" style="margin-top:6px">Estimates — good enough beats perfect. Edit a number if you know better.</div></div>`;
  box.querySelectorAll('[data-dtlk]').forEach(el=>el.oninput=()=>{s.items[+el.dataset.dtlk].kcal=+el.value||0;});
  box.querySelectorAll('[data-dtlp]').forEach(el=>el.oninput=()=>{s.items[+el.dataset.dtlp].protein=+el.value||0;});
  box.querySelectorAll('[data-dtlsave]').forEach(el=>el.onchange=()=>{s.items[+el.dataset.dtlsave].save=el.checked;});
  box.querySelectorAll('[data-dtlrm]').forEach(el=>el.onclick=()=>{s.items.splice(+el.dataset.dtlrm,1);if(!s.items.length){dtlState=null;box.innerHTML='';}else renderDtl();});
  $('#dtlMeal').onchange=e=>{s.meal=e.target.value;};
  $('#dtlNo').onclick=()=>{dtlState=null;box.innerHTML='';};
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
    dtlState=null;box.innerHTML='';$('#dtlInput').value='';if(window.dtlGrow)dtlGrow();renderFood();buzz();toast(`Logged ${n} item${n>1?'s':''} to ${s.meal}`);renderToday();};
}

/* ---------- recipes ---------- */
function recipeModal(editId){return foodSetSheet('recipe',editId);} // the meal sheet, in grams, plus the cooked weight (app/food.js)
