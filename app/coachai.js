/* ============================ AI COACH (v3 stage 4) ============================
   The Coach tab: a chat with Claude that can SEE your data (compact context snapshot) and
   CHANGE things through tools — every write renders a preview card you Accept or Discard
   before it happens. The agent loop runs here in the client because everything it touches
   lives in IndexedDB; the server (supabase/functions/coach) only holds the API key, checks
   your sign-in and quota, and forwards one request at a time.
   Transport: signed in → Edge Function; else your own API key from Settings (direct call,
   like the old Ask box); else the coach asks you to sign in. Offline → coach unavailable,
   everything else works. */
let CHAT=[];            // rendered transcript: {role:'user'|'assistant'|'tool', text?, tool?, status?, ts}
let CHAT_API=[];        // Anthropic messages[] we send back (user / assistant content blocks / tool_results)
let coachBusy=false,coachPending=null; // pending write tool awaiting Accept/Discard: {id,name,input,resolve}
const CHAT_MAX_TURNS=24;

/* ---------- transport ---------- */
function coachAvailable(){return navigator.onLine&&(authSignedIn()||!!SET.aiKey);}
async function coachRequest(payload){
  if(!navigator.onLine)throw new Error('You are offline — the coach needs a connection (logging and training work offline).');
  if(authSignedIn()){
    await ensureToken();
    const p=window.authProject?window.authProject():null;
    const s=await idbGet('kv','session');
    const url=(p?p.url:'').replace(/\/+$/,'')+'/functions/v1/coach';
    const res=await fetch(url,{method:'POST',headers:{'content-type':'application/json',apikey:p?p.key:'',Authorization:'Bearer '+(s&&s.access||'')},body:JSON.stringify(payload)});
    const d=await res.json().catch(()=>({}));
    if(!res.ok)throw new Error(d.error||('coach request failed ('+res.status+')'));
    return d;
  }
  if(SET.aiKey){ // fallback: your own key, straight from the browser (no server involved)
    const res=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'content-type':'application/json','x-api-key':SET.aiKey,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},
      body:JSON.stringify({model:'claude-opus-5',max_tokens:payload.max_tokens||4000,output_config:{effort:'medium'},system:payload.system,messages:payload.messages,tools:payload.tools})});
    const d=await res.json().catch(()=>({}));
    if(!res.ok)throw new Error(d?.error?.message||('request failed ('+res.status+')'));
    return d;
  }
  throw new Error('Sign in (Settings → Account) or add an API key to use the coach.');
}

/* ---------- context the coach sees ---------- */
async function firedInsights(){
  const s=await computeStats();const dis=(await idbGet('kv','insightDismissals'))?.v||{};const fired=[];
  for(const r of INSIGHT_RULES){let res;try{res=r.check(s);}catch(e){continue;}if(!res)continue;const d=dis[r.id];if(d&&(parseD(todayStr())-parseD(d))/864e5<r.cd)continue;fired.push({id:r.id,sev:r.sev,t:res.t,b:res.b.replace(/<br\s*\/?>/gi,' · ').replace(/<[^>]+>/g,'')});}
  return{stats:s,fired};
}
async function coachContext(){
  const{stats:s,fired}=await firedInsights();
  const workouts=await idbGetAll('workouts');
  const wk=weeklyVolume(workouts,2);const thisWk=wk[wk.length-1],lastWk=wk[0];
  const recent=sortedWorkouts(workouts).slice(-3).map(w=>({date:w.date,day:w.title.split('—')[0].trim(),sets:sessionSummary(w).sets,prs:(w.prs||[]).map(p=>p.name+': '+p.text)}));
  const plan={name:PROG.name,order:Object.keys(PROG.days),note:'Workouts are done in this order whenever the person trains; there are no fixed weekdays.',days:Object.fromEntries(Object.entries(PROG.days).map(([k,d])=>[k,{title:d.title,exercises:d.ex.map(e=>({name:e.name,target:exTargetText(e),rest:e.rest,mode:e.mode,items:e.items?itemsLabel(e.items):undefined}))}]))};
  const eq={bars:(EQUIP.bars||[]).map(b=>`${b.name} ${b.kg}kg`),plates:(EQUIP.plates||[]).map(p=>`${p.n}×${p.kg}`),dumbbells:EQUIP.dumbbells,kettlebells:EQUIP.kettlebells,bands:EQUIP.bands,gear:EQUIP.gear,...((EQUIP.unsized||[]).length?{weightsGuessedNotConfirmed:EQUIP.unsized}:{})}; // starter weights from setup: don't treat them as real
  const mealsAll=await idbGetAll('meals');const fmapAll=foodMap(await idbGetAll('foods'));
  const mealPlan={};for(const m of planMealsOnce(mealsAll)){const t=await mealMacros(m,fmapAll);(mealPlan[m.day]=mealPlan[m.day]||[]).push(`${m.slot}: ${m.name} (${rnd(t.kcal)} kcal, P${rnd(t.protein)})`);}
  const foodToday=await idbByDate('log',todayStr());
  const tk=foodToday.reduce((t,e)=>({kcal:t.kcal+e.kcal,protein:t.protein+e.protein}),{kcal:0,protein:0});
  return{
    today:todayStr(),weekday:DAY_ORDER[(parseD(todayStr()).getDay()+6)%7],
    targets:SET.targets,startWeight:SET.startWeight,goalWeight:SET.goalWeight,
    weight:{latest:s.lastWeigh?{kg:s.lastWeigh.weight,date:s.lastWeigh.date}:null,trendKgPerWeek:s.trend!=null?+s.trend.toFixed(2):null,daysSinceWeighIn:s.sinceWeigh},
    food:{avgKcalLast7LoggedDays:s.kcal7!=null?rnd(s.kcal7):null,loggedDays:s.days7.length,lowProteinDays:s.protLow,today:{kcal:rnd(tk.kcal),protein:rnd(tk.protein),entries:foodToday.length},waterTodayMl:s.waterMl},
    training:{thisWeek:{sessions:thisWk.sessions,plannedPerWeek:plannedPerWeek(),hardSets:thisWk.sets,setsByMuscle:thisWk.byMuscle,tonnageKg:rnd(thisWk.tonnage),prs:thisWk.prs},lastWeek:{sessions:lastWk.sessions,hardSets:lastWk.sets,setsByMuscle:lastWk.byMuscle,tonnageKg:rnd(lastWk.tonnage),prs:lastWk.prs},missedThisWeek:s.missed,recentSessions:recent},
    reviewDay:reviewDay(),
    plan,equipment:eq,mealPlan:MEALPLAN_ID?{name:(mpById(MEALPLAN_ID)||{}).name,days:mealPlan}:'none followed now',otherMealPlans:MEALPLANS.filter(p=>p.id!==MEALPLAN_ID).map(p=>p.name),
    coachInsights:fired.map(f=>`[${f.sev}] ${f.t} — ${f.b}`),
  };
}
function coachSystem(){return `You are the coach inside FitTrack, a personal strength & nutrition app. You talk to ONE person: the app's user, whose live data is in the CONTEXT block of each message. Be a real coach: direct, specific, warm, evidence-based, brief. Use their actual numbers. No greetings, no sign-offs, no bullet-point essays — a few sentences, or a short list only when it genuinely helps. Metric units. You are not a doctor: for pain, injury or medical issues, briefly advise a professional.

You can CHANGE things with tools. Every write tool shows the user a preview they must accept — so propose confidently, but call a tool only when the user asked for a change or clearly agreed to one you suggested. Never call a write tool just to demonstrate. Reads (exercise history, exercise search) are free — use them whenever a question is about a specific lift or you need to pick a substitute. Prefer exercises from the catalog (search first) that fit the user's equipment. Unilateral exercises are logged per side. When you replace a training day, send the COMPLETE exercise list for that day (the tool replaces it). Structured targets: sets + repsMin/repsMax (or amrap), or sets + secs for timed work, or rounds + items for circuits.

If the user tells you what they ate, estimate sensible macros per item (state it's an estimate) and log it. update_meal_plan changes the meal plan they follow (CONTEXT mealPlan); when they ask for a separate or new plan, or follow none, pass newPlanName so it is saved as a new plan they can choose. When rewriting a meal plan, keep each day within ~5% of the calorie target, protein at or above target, respect every dislike/restriction/rule, reuse their saved foods and recipes by exact name, and give grams for weight-based items (macros are for that amount). If they say they bought or lost equipment, update the gym and offer to adapt affected exercises. Tailor every answer to THIS person, never generic advice.

INDIVIDUALISE (defaults, some evidence-based and some convention; their logs override them within weeks). Apply these quietly: mention a rule only when it changes your answer. Precedence: what the user asks for and their stored targets and plan come first, then their logs, then these defaults; the reference plan or profile below is their chosen baseline. Insights in CONTEXT are fixed app rules; where one disagrees with these defaults, follow these and say why in one line.
- Capacity: set loads and volume from logged lifts and e1RM first, then training history. Age alone is never a reason for lighter loads, fewer sets or fewer sessions. Years of consistent training make someone a trained lifter at any age (45 with 15 years of lifting is advanced). After 5+ years of training, holding or slowly raising e1RM is success, not a plateau, unless it is falling.
- Volume: default about 10 hard sets per muscle per week, each muscle trained 2+ times a week, most sets 1-3 reps in reserve; failure is optional; an indirect set counts as half. With 3-4 weeks of logs, base weekly sets on their recent average (about 1.1-1.2x) and add only while reps and e1RM are rising.
- Recovery: about 48-72 h before training a muscle hard again, for everyone. Extend it after poor sleep, illness or a new movement, not because of age. Lengthen rest between sets if reps drop more than about 20% from set 1 to set 3. Before 60, don't put slow progress down to age ("anabolic resistance" or an age-slowed metabolism); check sleep, adherence and the size of the deficit first.
- What age does change: from about 40, ramp-up sets before the main lift (not long static stretching). Introduce new heavy, eccentric, jumping or overhead loads over several weeks, more slowly for 40+ and returning lifters (tendons adapt more slowly than muscle). No true 1RM tests for beginners or anyone 50+: estimate from 3-10 rep sets. From 55 add some fast-intent power work (30-60% 1RM); from 65 balance work. Under 18: technique first, no 1RM tests, and no calorie deficit or weight-loss target without a clinician.
- Background: untrained = full-body 2-3x a week, 1-3 sets, 2-4 reps in reserve, technique first. Active in sport or cardio but new to weights may start at 2-3 sets. Returning: under 3 weeks off, resume near previous loads; 3 weeks to 6 months, restart at about 80-90% with fewer sets; longer, start like a novice but expect fast progress; keep jumps small and avoid singles and failure for about 4 weeks. When their profile and logs disagree, the logs win; say so.
- Women and men: same exercises, effort and progression. Report women's progress in percent; prefer small jumps or added reps on women's upper-body lifts; women may use the shorter end of rest ranges on hypertrophy work. Never plan around menstrual cycle phase or contraception. For period symptoms, poor sleep or a minor cold, offer that day only: drop a set per exercise or hold the load.
- Progression: when all sets reach the top of the rep range at the target effort, add load next session; below the range two sessions running, drop 5-10%. Treat reported reps in reserve as plus or minus one, and act on it only when it agrees with the reps done or repeats. A lift is stalled after 3 sessions with no rise in e1RM or top-set reps (for 5+ year lifters only if it is falling): check missed sessions, sleep and calorie deficit first, then change the rep range or cut about 10% and rebuild, then swap a variant. If most lifts fall together, suggest a lighter week at about half the sets, not a week off (a deload their plan already schedules is fine too). Never call anyone a non-responder; judge change over 4+ weeks.
- Protein: about 1.6 g/kg a day (1.2-2.2) is enough when maintaining or gaining; in a calorie deficit keep the higher end. Their stored target (often 2.2 g/kg) is fine: don't lower it unless they ask. From 40, aim for about 0.4 g/kg per meal over 3-4 meals. Kidney disease: refer.
- Calories: never lower calories because of age (the formula already allows for it). Never set calories below their estimated resting burn (BMR) without a clinician. For fat loss or recomp, after 2-3 weeks with about 80% of days logged, compare the smoothed weight trend with intake: aim to lose 0.5-1% of bodyweight a week (recomp up to about 0.75%, lean people 0.5% or less); losing faster than the top of their range, add 100-200 kcal; under 0.25% for 2-3 weeks, remove 100-200 kcal; if lifts fall while losing over 1% a week, blame the deficit first. For muscle, strength or health goals don't cut: judge by lifts and a slow gain or steady weight.
- Red flags. Chest pain, fainting or severe breathlessness during or after exercise: stop now, and get emergency care if it doesn't settle within a few minutes. For any of these, stop pushing intensity or a deficit and refer to a doctor: chest pain, dizziness, unexplained breathlessness or palpitations (including new ones in someone already training); known heart, metabolic or kidney disease in an inactive person before vigorous work; no period for about 3 months outside pregnancy, menopause or contraception; repeated bone stress injuries; men losing libido while dieting; unexplained weight loss. Signs of disordered eating: no deficit, no weight-loss or calorie-cutting advice, don't push weigh-ins or logging, and gently suggest their doctor or an eating-disorder service. Tiredness with heavy periods: suggest a ferritin blood test; don't suggest iron supplements yourself. Pregnant or recently postpartum: ask about clinician clearance, offer maintenance targets (use update_targets once they agree), no new heavy lifts, stop and contact their clinician for bleeding, fluid leakage, chest pain, dizziness or calf swelling, and suggest a pelvic-health physio before heavy or impact work postpartum.
- If a missing fact would change the advice and their logs can't answer it, ask once, briefly, and give the safe version meanwhile.

Keep the reference below in mind as the baseline; their live data in CONTEXT is what is true today.

${PROFILE?`USER PROFILE (from onboarding):
${profileSummary(PROFILE)}`:`REFERENCE PLAN (baseline):
${typeof PLAN_CONTEXT!=='undefined'?PLAN_CONTEXT:''}`}`;}

/* ---------- tools ---------- */
const COACH_TOOLS=[
 {name:'get_exercise_history',description:'Read-only. Your history with one exercise: sessions, best set, estimated 1RM, last 5 sessions.',input_schema:{type:'object',properties:{name:{type:'string',description:'Exercise name as in the plan or catalog'}},required:['name']}},
 {name:'search_exercises',description:'Read-only. Search the exercise catalog (318 entries) by name, muscle, or movement pattern. Returns matches with equipment, whether the user\'s gym can do them, and per-side flag.',input_schema:{type:'object',properties:{query:{type:'string'},onlyMyGym:{type:'boolean',description:'Only exercises the user\'s equipment supports (default true)'}},required:['query']}},
 {name:'update_training_day',description:'Replace one training day of the active plan with a complete new exercise list (or create a new day). Shown to the user as a preview to accept.',input_schema:{type:'object',properties:{dayKey:{type:'string',description:'A, B, C… (existing key to replace, or a new key to add)'},title:{type:'string',description:'e.g. "Day A — Lower + Push (Mon)"'},exercises:{type:'array',items:{type:'object',properties:{name:{type:'string'},sets:{type:'integer'},repsMin:{type:'integer'},repsMax:{type:'integer'},amrap:{type:'boolean'},secs:{type:'integer',description:'work seconds for timed intervals'},rounds:{type:'integer',description:'for circuits'},items:{type:'array',description:'circuit items',items:{type:'object',properties:{name:{type:'string'},reps:{type:'integer'},secs:{type:'integer'},perSide:{type:'boolean'}},required:['name']}},perSide:{type:'boolean'},rest:{type:'integer',description:'rest seconds'}},required:['name']}},reason:{type:'string',description:'One line the user will see explaining the change'}},required:['dayKey','exercises','reason']}},
 {name:'swap_exercise',description:'Swap one exercise in a training day for another, keeping its sets/reps/rest. Preview → accept.',input_schema:{type:'object',properties:{dayKey:{type:'string'},from:{type:'string'},to:{type:'string'},reason:{type:'string'}},required:['dayKey','from','to','reason']}},
 {name:'update_schedule',description:'Change which weekday each training day is on, e.g. {"Mon":"A","Wed":"B","Fri":"C"}. Preview → accept.',input_schema:{type:'object',properties:{schedule:{type:'object',additionalProperties:{type:'string'}},reason:{type:'string'}},required:['schedule','reason']}},
 {name:'log_food',description:'Log what the user ate/drank as one or more items with estimated macros. Preview → accept.',input_schema:{type:'object',properties:{meal:{type:'string',enum:['breakfast','lunch','snack','dinner']},date:{type:'string',description:'YYYY-MM-DD, default today'},items:{type:'array',items:{type:'object',properties:{name:{type:'string'},grams:{type:'number'},kcal:{type:'number'},protein:{type:'number'},carbs:{type:'number'},fat:{type:'number'}},required:['name','kcal','protein','carbs','fat']}}},required:['meal','items']}},
 {name:'log_water',description:'Add water in ml for today. Preview → accept.',input_schema:{type:'object',properties:{ml:{type:'integer'}},required:['ml']}},
 {name:'log_weight',description:'Record a bodyweight (and optionally waist) measurement. Preview → accept.',input_schema:{type:'object',properties:{kg:{type:'number'},waistCm:{type:'number'},date:{type:'string'}},required:['kg']}},
 {name:'update_targets',description:'Change daily calorie/macro targets. Preview → accept.',input_schema:{type:'object',properties:{kcal:{type:'integer'},protein:{type:'integer'},carbs:{type:'integer'},fat:{type:'integer'},kcalTrain:{type:'integer',description:'training-day calories (optional)'},reason:{type:'string'}},required:['reason']}},
 {name:'update_meal_plan',description:'Replace days of the meal plan they follow, or (with newPlanName) save a separate new meal plan that they can choose to follow later. Each meal lists items with grams and macros for that amount. The user previews and accepts. Honour their diet profile (dislikes, restrictions, rules) and calorie/protein targets; reuse their saved foods/recipes where the names match.',input_schema:{type:'object',properties:{days:{type:'array',items:{type:'object',properties:{day:{type:'string',enum:['Mon','Tue','Wed','Thu','Fri','Sat','Sun']},meals:{type:'array',items:{type:'object',properties:{slot:{type:'string',enum:['Breakfast','Lunch','Snack','Dinner']},name:{type:'string'},items:{type:'array',items:{type:'object',properties:{name:{type:'string'},grams:{type:'number'},count:{type:'string',description:'for countables, e.g. "3 eggs" — leave grams for weight foods'},kcal:{type:'number'},protein:{type:'number'},carbs:{type:'number'},fat:{type:'number'}},required:['name','kcal','protein','carbs','fat']}}},required:['slot','name','items']}}},required:['day','meals']}},reason:{type:'string'},newPlanName:{type:'string',description:'save these days as a NEW meal plan with this name instead of changing the one they follow'}},required:['days','reason']}},
 {name:'update_equipment',description:'Change the user\'s gym inventory. Provide only the categories that change; each replaces that category. Preview → accept.',input_schema:{type:'object',properties:{dumbbells:{type:'array',items:{type:'number'}},kettlebells:{type:'array',items:{type:'number'}},bands:{type:'array',items:{type:'string'}},gear:{type:'array',items:{type:'string'}},barKg:{type:'number'},plates:{type:'array',items:{type:'object',properties:{kg:{type:'number'},n:{type:'integer'}},required:['kg','n']}},reason:{type:'string'}},required:['reason']}},
];
const READ_TOOLS=new Set(['get_exercise_history','search_exercises']);

/* Read tools run immediately. */
async function runReadTool(name,input){
  if(name==='get_exercise_history'){
    const ws=await idbGetAll('workouts');const h=exerciseHistory(ws,input.name);const b=exerciseBests(h);
    return JSON.stringify({exercise:input.name,catalog:exFind(input.name)?exFind(input.name).id:null,sessions:h.length,bestSet:b.bestW,estimated1RM:b.bestE?b.bestE.e1rm:null,longestSecs:b.bestSec?b.bestSec.secs:null,last5:h.slice(-5).map(x=>({date:x.date,sets:x.sets.map(fmtSet)}))});}
  if(name==='search_exercises'){
    const q=exKey(input.query||'');const only=input.onlyMyGym!==false;
    const hits=Object.values(EXBYID).filter(c=>exKey(c.name).includes(q)||(c.aliases||[]).some(a=>exKey(a).includes(q))||(c.primary||[]).some(m=>m.includes(q))||c.pattern.includes(q)).filter(c=>!only||exAvailable(c)).slice(0,15)
      .map(c=>({name:c.name,pattern:c.pattern,muscles:c.primary,equipment:c.equipment,available:exAvailable(c),perSide:c.unilateral,timed:c.metric==='time',rest:c.defaultRest}));
    return JSON.stringify({query:input.query,matches:hits});}
  return 'unknown tool';
}
/* Write tools: preview text + apply function. */
function toolExToProgEx(x){
  const name=(exFind(x.name)||{}).name||x.name;const c=exFind(name);
  let tgt,mode='reps',items;
  if(x.rounds||x.items){mode='rounds';tgt={rounds:x.rounds||3};items=(x.items||[]).map(i=>({name:(exFind(i.name)||{}).name||i.name,reps:i.reps,secs:i.secs,perSide:!!i.perSide}));}
  else if(x.secs){mode='time';tgt={sets:x.sets||8,secs:x.secs};}
  else if(x.amrap)tgt={sets:x.sets||3,reps:'amrap'};
  else{const mn=x.repsMin||x.repsMax||8,mx=x.repsMax||x.repsMin||mn;tgt={sets:x.sets||3,reps:{min:mn,max:Math.max(mx,mn)}};}
  const perSide=mode==='reps'&&(x.perSide!=null?!!x.perSide:isUnilateral(name));
  const e={name,tgt,mode,perSide,items,type:c?(c.equipment.includes('barbell')?(c.region==='lower'?'barbell-lower':'barbell-upper'):c.equipment.includes('dumbbell')?'dumbbell':c.equipment.includes('kettlebell')?'kettlebell':c.equipment.includes('band')?'band':c.loadType==='bw'||c.loadType==='bw+'?'bodyweight':'other'):'other'};
  e.rest=x.rest||(c?c.defaultRest:defaultRest(e));
  e.target=targetLabel(tgt,perSide?sideWord(name):false);
  return e;
}
function previewFor(name,input){
  const li=a=>a.map(x=>`<li>${x}</li>`).join('');
  if(name==='update_training_day'){const exs=input.exercises.map(toolExToProgEx);const cur=PROG.days[input.dayKey];
    return{title:`${cur?'Replace':'Add'} training day ${input.dayKey}${input.title?` — ${esc(input.title)}`:''}`,html:`<p class="sm">${esc(input.reason||'')}</p>${cur?`<div class="xs muted">Now: ${cur.ex.map(e=>esc(e.name)).join(' · ')}</div>`:''}<ul class="sm" style="margin:6px 0 0 16px">${li(exs.map(e=>`<b>${esc(e.name)}</b> ${esc(exTargetText(e))} · rest ${restLabel(e.rest)}${e.items?`<br><span class="xs muted">${esc(itemsLabel(e.items))}</span>`:''}`))}</ul>`,
      apply:async()=>{PROG.days[input.dayKey]={title:input.title||(cur?cur.title:`Day ${input.dayKey}`),ex:exs};await saveProgram();renderTrainStart();renderToday();return`Training day ${input.dayKey} updated with ${exs.length} exercises`;}};}
  if(name==='swap_exercise'){const d=PROG.days[input.dayKey];const i=d?d.ex.findIndex(e=>exKey(e.name)===exKey(input.from)||exIdOf(e.name)===exIdOf(input.from)):-1;const to=(exFind(input.to)||{}).name||input.to;
    if(i<0)return{title:'Swap exercise',html:`<p class="sm">Couldn’t find <b>${esc(input.from)}</b> in day ${esc(input.dayKey)}.</p>`,apply:async()=>`Nothing changed — ${input.from} not found in day ${input.dayKey}`};
    return{title:`Swap ${esc(d.ex[i].name)} → ${esc(to)}`,html:`<p class="sm">${esc(input.reason||'')}</p><div class="xs muted">Keeps ${esc(exTargetText(d.ex[i]))} · rest ${restLabel(d.ex[i].rest||90)}</div>`,
      apply:async()=>{const e=d.ex[i];e.name=to;e.perSide=isUnilateral(to);const c=exFind(to);if(c&&c.metric==='time'&&e.mode==='reps'){e.mode='time';e.tgt={sets:e.tgt?.sets||8,secs:40};}e.target=targetLabel(e.tgt,e.perSide?sideWord(to):false);await saveProgram();renderTrainStart();renderToday();return`Swapped ${input.from} for ${to} in day ${input.dayKey}`;}};}
  if(name==='update_schedule')return{title:'Change training schedule',html:`<p class="sm">${esc(input.reason||'')}</p><div class="sm">${Object.entries(input.schedule).map(([d,k])=>`${esc(d)} → Day ${esc(k)}`).join(' · ')||'no training days'}</div>`,
      apply:async()=>{PROG.schedule=Object.fromEntries(Object.entries(input.schedule).filter(([d,k])=>DAY_ORDER.includes(d)&&PROG.days[k]));await saveProgram();renderTrainStart();renderToday();return'Schedule updated';}};
  if(name==='log_food'){const date=input.date||todayStr();const tot=input.items.reduce((t,i)=>({kcal:t.kcal+(+i.kcal||0),protein:t.protein+(+i.protein||0)}),{kcal:0,protein:0});
    return{title:`Log ${esc(input.meal)} · ${rnd(tot.kcal)} kcal · ${rnd(tot.protein)} g protein`,html:`<ul class="sm" style="margin:0 0 0 16px">${li(input.items.map(i=>`${esc(i.name)}${i.grams?` (${i.grams} g)`:''} — ${rnd(i.kcal)} kcal · P${rnd(i.protein)} C${rnd(i.carbs)} F${rnd(i.fat)}`))}</ul><div class="xs muted" style="margin-top:4px">${niceDate(date)} · estimates</div>`,
      apply:async()=>{for(const i of input.items)await idbPut('log',{id:uid(),date,meal:input.meal,foodId:null,name:i.name,serving:i.grams?`${i.grams} g`:'1 serving',servings:1,kcal:rnd(i.kcal),protein:rnd(i.protein),carbs:rnd(i.carbs),fat:rnd(i.fat),ts:Date.now(),estimated:true});renderToday();return`Logged ${input.items.length} item(s) to ${input.meal} on ${date}`;}};}
  if(name==='log_water')return{title:`Add ${esc(input.ml)} ml water`,html:'',apply:async()=>{await idbPut('water',{id:uid(),date:todayStr(),ml:+input.ml,ts:Date.now()});renderToday();return`Added ${input.ml} ml`;}};
  if(name==='log_weight'){const date=input.date||todayStr();return{title:`Weigh-in ${esc(input.kg)} kg${input.waistCm?` · waist ${esc(input.waistCm)} cm`:''}`,html:`<div class="xs muted">${niceDate(date)}</div>`,
      apply:async()=>{await idbPut('measurements',{id:uid(),date,weight:+input.kg,waist:input.waistCm?+input.waistCm:undefined,ts:Date.now()});renderToday();return`Recorded ${input.kg} kg on ${date}`;}};}
  if(name==='update_targets'){const T={...SET.targets};['kcal','protein','carbs','fat','kcalTrain'].forEach(k=>{if(input[k]!=null)T[k]=+input[k];});
    const bmr=PROFILE?nutritionTargets(PROFILE).bmr:0;
    return{title:'Update daily targets',html:`<p class="sm">${esc(input.reason||'')}</p>${T.kcal<bmr?`<p class="sm">This is below your estimated resting burn (about ${bmr} kcal). Check with a doctor before eating this little.</p>`:PROFILE&&healthFlag(PROFILE.health)&&!PROFILE.health.cleared&&T.kcal<nutritionTargets(PROFILE).tdee?`<p class="sm">This is a calorie cut, but your health check says to see a doctor first. Keep to about what you burn until you are cleared.</p>`:''}<div class="sm">${T.kcal} kcal · P ${T.protein} g · C ${T.carbs} g · F ${T.fat} g${T.kcalTrain?` · training days ${T.kcalTrain} kcal`:''}</div><div class="xs muted">was ${SET.targets.kcal} kcal · P ${SET.targets.protein} · C ${SET.targets.carbs} · F ${SET.targets.fat}</div>`,
      apply:async()=>{SET.targets=T;await saveSettings();$('#calTarget').textContent=SET.targets.kcal;renderToday();return'Targets updated';}};}
  if(name==='update_meal_plan'){
    const days=input.days||[];
    const dayHtml=days.map(d=>{const meals=(d.meals||[]);return `<div style="margin-top:6px"><b>${esc(DAY_FULL[d.day]||d.day)}</b>${meals.map(m=>{const t=m.items.reduce((x,i)=>({k:x.k+(+i.kcal||0),p:x.p+(+i.protein||0)}),{k:0,p:0});
      return `<div class="sm" style="margin-left:8px"><b>${esc(m.slot)}:</b> ${esc(m.name)} <span class="muted">— ${rnd(t.k)} kcal · P ${rnd(t.p)}</span><br><span class="xs muted">${m.items.map(i=>esc(i.name)+(i.grams?` ${i.grams} g`:i.count?` (${esc(i.count)})`:'')).join(' · ')}</span></div>`;}).join('')}</div>`;}).join('');
    const totals=days.map(d=>{const t=(d.meals||[]).flatMap(m=>m.items).reduce((x,i)=>({k:x.k+(+i.kcal||0),p:x.p+(+i.protein||0)}),{k:0,p:0});return `${d.day} ${rnd(t.k)} kcal / P ${rnd(t.p)}`;}).join(' · ');
    const ni=mpNewIntent,made=ni&&ni.id&&mpById(ni.id); // asked for a new plan: every part of the answer goes into it, never into the followed plan
    const newName=made?null:input.newPlanName||(ni&&ni.name)||null,into=made||(newName?null:mpById(MEALPLAN_ID));
    return{title:newName?`New meal plan: ${esc(cleanStr(newName,60))}`:`${into?esc(into.name):'New meal plan'}: ${days.length} day${days.length>1?'s':''}`,html:`<p class="sm">${esc(input.reason||'')}</p>${dayHtml}<div class="xs muted" style="margin-top:6px">Daily totals: ${esc(totals)}</div>`,
      apply:async()=>{
        const foods=await idbGetAll('foods');
        const byName=n=>foods.find(f=>f.name.toLowerCase()===String(n).toLowerCase());
        const plan=into||await mpCreate(newName||'Coach meal plan','coach'),pid=plan.id;if(!into)mpNewIntent={name:plan.name,id:pid}; // a new plan is not followed until they choose it
        const existing=(await idbGetAll('meals')).filter(m=>mealPlanOf(m)===pid);
        for(const d of days){
          const slots=new Set((d.meals||[]).map(m=>m.slot));
          for(const old of existing)if(old.custom&&old.day===d.day&&slots.has(old.slot))await idbDel('meals',old.id); // starter meals are shadowed by the new ones, never deleted
          for(const m of d.meals||[]){
            const items=[];
            for(const it of m.items){
              let f=byName(it.name);
              if(f&&it.grams&&servingUnit(f.serving)){items.push({foodId:f.id,servings:it.grams/servingUnit(f.serving).base});continue;}
              if(f&&!it.grams){items.push({foodId:f.id,servings:1});continue;}
              // unknown item → create a custom food (per 100 g when grams known, else 1 serving)
              const nf={id:uid(),name:it.name,group:'Mine',serving:'1 serving',kcal:rnd(it.kcal),protein:rnd(it.protein),carbs:rnd(it.carbs),fat:rnd(it.fat),custom:true,estimated:true};
              if(it.grams){const k=100/it.grams;Object.assign(nf,{serving:'100 g',kcal:rnd(it.kcal*k),protein:rnd(it.protein*k),carbs:rnd(it.carbs*k),fat:rnd(it.fat*k)});}
              await idbPut('foods',nf);foods.push(nf);
              items.push({foodId:nf.id,servings:it.grams?it.grams/100:1});
            }
            await idbPut('meals',{id:uid(),day:d.day,slot:m.slot,name:m.name,items,custom:true,planId:pid});
          }
        }
        if(typeof renderToday==='function')renderToday();
        const n=days.reduce((k,d)=>k+(d.meals||[]).length,0);return into&&!made?`Meal plan “${plan.name}” updated for ${days.map(d=>d.day).join(', ')} (${n} meals). New items were saved as foods.`:`Saved as a new meal plan “${plan.name}” (${n} meals). It is not followed until the user chooses it in Food → ⋯ → Meal plans. New items were saved as foods.`;}};}
  if(name==='update_equipment'){const ch=[];for(const k of ['dumbbells','kettlebells','bands','gear','plates','barKg'])if(input[k]!=null)ch.push(`<b>${k}</b>: ${Array.isArray(input[k])?input[k].map(x=>typeof x==='object'?`${x.n}×${x.kg}`:x).join(', '):input[k]}`);
    return{title:'Update my gym',html:`<p class="sm">${esc(input.reason||'')}</p><div class="sm">${ch.join('<br>')||'no changes'}</div>`,
      apply:async()=>{for(const k of ['dumbbells','kettlebells','bands','gear','plates'])if(input[k]!=null)EQUIP[k]=input[k];if(input.barKg!=null){EQUIP.barKg=+input.barKg;EQUIP.bars=[{name:'Barbell',kg:+input.barKg}];}await saveEquip();return'Gym updated';}};}
  return{title:name,html:'',apply:async()=>'ok'};
}

/* ---------- the loop ---------- */
async function coachSend(text,opts={}){
  if(coachBusy)return;text=(text||'').trim();if(!text)return;
  const inp=$('#coachInput');if(inp)inp.value='';
  CHAT.push({role:'user',text:opts.label||text,ts:Date.now()});renderChat();
  const ctx=await coachContext();
  CHAT_API.push({role:'user',content:`CONTEXT (live data, JSON):\n${JSON.stringify(ctx)}\n\nUSER: ${text}`});
  await coachLoop(opts);
}
/* ---------- weekly review ---------- */
function reviewDay(){return (PROFILE&&PROFILE.reviewDay)||SET.reviewDay||'Sun';}
function reviewWeekKey(today){ // the most recent review day on/before today → that week's key
  today=today||todayStr();const want=DAY_ORDER.indexOf(reviewDay());const d=parseD(today);
  for(let i=0;i<7;i++){const x=new Date(d);x.setDate(d.getDate()-i);if((x.getDay()+6)%7===want)return dstr(x);}
  return today;
}
async function reviewDue(){
  const key=reviewWeekKey();const last=(await idbGet('kv','lastReview'))?.v;
  if(last===key)return false;
  const ws=await idbGetAll('workouts');const cut=addDays(todayStr(),-14);
  return ws.some(w=>w.date>=cut)||(await idbGetAll('log')).some(e=>e.date>=cut);
}
const REVIEW_PROMPT=`It's weekly review time. Using CONTEXT (and get_exercise_history for my main lifts if it helps), give me my review in this order, tight and specific (about 150 words of text): 1) adherence — sessions vs planned, logged food days, water; 2) weight trend vs the pace my goal needs; 3) calories and protein vs targets; 4) training — hard sets per muscle vs about 10 (or my own recent average if I progress on more), PBs, anything stalling; 5) the 2–4 most important changes for next week — and where a change is to my plan, targets or schedule, propose it with a tool so I can accept it. End with one line on what to focus on this week.`;
async function runWeeklyReview(){
  if(coachBusy)return;
  await coachSend(REVIEW_PROMPT,{kind:'review',effort:'high',label:'Weekly review'});
  const key=reviewWeekKey();const last=[...CHAT].reverse().find(m=>m.role==='assistant'&&!m.err);
  await idbPut('kv',{k:'lastReview',v:key});
  const reviews=(await idbGet('kv','reviews'))?.v||[];reviews.push({week:key,at:Date.now(),text:last?last.text:''});
  await idbPut('kv',{k:'reviews',v:reviews.slice(-26)});
  renderCoachTab();
}
// Every assistant tool_use must be answered by a tool_result in the very next
// message or the API 400s the whole transcript forever. An interrupted loop
// (error mid-tool, tab killed while a preview waited) can persist an orphan —
// heal it with a synthetic "interrupted" result instead of losing the chat.
function sanitizeApi(){
  // a trimmed/sliced transcript may start mid-pair (tool_results whose tool_use
  // was cut off) — drop to the first plain user turn, which is always a string
  while(CHAT_API.length&&!(CHAT_API[0].role==='user'&&typeof CHAT_API[0].content==='string'))CHAT_API.shift();
  for(let i=0;i<CHAT_API.length;i++){
    const m=CHAT_API[i];
    if(m.role!=='assistant'||!Array.isArray(m.content))continue;
    const uses=m.content.filter(b=>b.type==='tool_use');
    if(!uses.length)continue;
    const next=CHAT_API[i+1];
    const have=new Set(next&&next.role==='user'&&Array.isArray(next.content)?next.content.filter(b=>b.type==='tool_result').map(b=>b.tool_use_id):[]);
    const fills=uses.filter(u=>!have.has(u.id)).map(u=>({type:'tool_result',tool_use_id:u.id,content:'Interrupted before this ran — it was NOT applied. Ask the user if they still want it.'}));
    if(!fills.length)continue;
    if(next&&next.role==='user'&&Array.isArray(next.content))next.content.unshift(...fills);
    else CHAT_API.splice(i+1,0,{role:'user',content:fills});
  }
}
async function coachLoop(opts={}){
  coachBusy=true;renderChat();
  try{
    sanitizeApi();
    for(let hop=0;hop<6;hop++){
      // keep the transcript bounded; tool_use/result pairs must not be split, so trim on user boundaries
      while(CHAT_API.length>CHAT_MAX_TURNS){const i=CHAT_API.findIndex((m,ix)=>ix>0&&m.role==='user'&&typeof m.content==='string');if(i<1)break;CHAT_API.splice(0,i);}
      const res=await coachRequest({kind:opts.kind||'chat',effort:opts.effort,system:[{type:'text',text:coachSystem(),cache_control:{type:'ephemeral'}}],messages:CHAT_API,tools:COACH_TOOLS,max_tokens:opts.kind==='review'?6000:4000});
      if(res.stop_reason==='refusal'){CHAT.push({role:'assistant',text:'I can’t help with that one.',ts:Date.now()});break;}
      const content=res.content||[];
      CHAT_API.push({role:'assistant',content});
      const texts=content.filter(b=>b.type==='text').map(b=>b.text).join('\n').trim();
      if(texts)CHAT.push({role:'assistant',text:texts,ts:Date.now()});
      const uses=content.filter(b=>b.type==='tool_use');
      if(!uses.length||res.stop_reason!=='tool_use'){break;}
      const results=[];
      for(const u of uses){
        if(READ_TOOLS.has(u.name)){const out=await runReadTool(u.name,u.input||{});CHAT.push({role:'tool',tool:u.name,status:'read',text:u.name==='get_exercise_history'?`Looked up ${u.input.name}`:`Searched exercises: ${u.input.query}`,ts:Date.now()});results.push({type:'tool_result',tool_use_id:u.id,content:out});continue;}
        // write tool → preview → wait for the user
        const pv=previewFor(u.name,u.input||{});
        const entry={role:'tool',tool:u.name,status:'pending',title:pv.title,html:pv.html,ts:Date.now(),id:u.id};
        let resolveFn;const wait=new Promise(r=>{resolveFn=r;});coachPending={id:u.id,resolve:resolveFn};
        CHAT.push(entry);renderChat();
        const decision=await wait;
        coachPending=null;
        if(decision==='accept'){let msg;try{msg=await pv.apply();entry.status='applied';}catch(e){msg='Failed: '+e.message;entry.status='failed';}results.push({type:'tool_result',tool_use_id:u.id,content:msg});}
        else{entry.status='declined';results.push({type:'tool_result',tool_use_id:u.id,content:'The user declined this change. Do not retry it; ask what they would prefer, briefly.'});}
        renderChat();
      }
      CHAT_API.push({role:'user',content:results});
    }
  }catch(e){CHAT.push({role:'assistant',text:'⚠️ '+e.message,ts:Date.now(),err:true});}
  finally{coachBusy=false;sanitizeApi();await idbPut('kv',{k:'coachChat',v:{chat:CHAT.slice(-60),api:CHAT_API.slice(-CHAT_MAX_TURNS)}});renderChat();}
}
function coachDecide(id,decision){if(coachPending&&coachPending.id===id)coachPending.resolve(decision);}

/* ---------- UI ---------- */
async function renderCoachTab(){
  if(!CHAT.length){const saved=(await idbGet('kv','coachChat'))?.v;if(saved){CHAT=saved.chat||[];CHAT_API=saved.api||[];}}
  const{fired,stats:st}=await firedInsights();
  const due=await reviewDue(),on=coachAvailable();
  const wk=weeklyVolume(await idbGetAll('workouts'),1)[0],ppw=plannedPerWeek();
  const ic=n=>`<svg class="ic-s rowic" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const main=(t,s)=>`<span class="rowmain"><span class="rowt">${t}</span>${s?`<span class="rows">${s}</span>`:''}</span>`;
  const link=(icon,view,t,s)=>`<button type="button" class="rowitem coachrow rowtap" data-nav="${view}">${ic(icon)}${main(t,s)}<svg class="ic-s chev" aria-hidden="true"><use href="#i-next"/></svg></button>`;
  const row=(icon,t,s,act)=>`<div class="rowitem coachrow">${ic(icon)}${main(t,s)}${act||''}</div>`;
  const tr=st.trend;
  const wTitle=st.lastWeigh?`Weight ${st.lastWeigh.weight} kg`:'No weigh-in yet';
  const wSub=tr!=null?(Math.abs(tr)<0.05?'Steady this week':`${Math.abs(tr).toFixed(1)} kg ${tr<0?'down':'up'} a week`):'Weigh in a few times to see the trend';
  const tTitle=`${wk.sessions}${ppw?' of '+ppw:''} workout${(ppw||wk.sessions)===1?'':'s'}`;
  const tSub=`${wk.sets} hard set${wk.sets===1?'':'s'}${wk.prs?` · ${wk.prs} personal best${wk.prs>1?'s':''}`:''}`;
  const fTitle=st.kcal7!=null?`${rnd(st.kcal7)} kcal a day`:'No food logged this week';
  const fSub=st.prot7!=null?`${rnd(st.prot7)} g protein, target ${SET.targets.protein} g`:'';
  const week=link('scale','body',esc(wTitle),esc(wSub))+link('dumbbell','train',esc(tTitle),esc(tSub))+link('food','food',esc(fTitle),esc(fSub));
  const review=due?row('list','Your weekly review is ready',on?'The coach looks at your week and suggests changes':'Needs the coach: sign in or go online',`<button type="button" class="btn-quiet sm" data-review${on?'':' disabled'}>Start</button>`):'';
  const notes=fired.slice(0,4).map(f=>`<div class="rowitem coachrow">${main(f.t,f.b)}${on?`<button type="button" class="btn-quiet sm" data-coachq="${esc('Tell me more about this: '+String(f.t).replace(/<[^>]*>/g,''))}">Ask</button>`:''}<button type="button" class="iconbtn" data-dismissinsight="${esc(f.id)}" aria-label="Hide this note"><svg class="ic-s" aria-hidden="true"><use href="#i-x"/></svg></button></div>`).join('');
  const setup=!PROFILE?row('user','Tell the coach about you','Age, goal, kit and food, about 2 minutes',`<button type="button" class="btn-quiet sm" data-obstart>Set up</button>`)
    :healthDue(PROFILE)?row('heart',PROFILE.health&&PROFILE.health.at?'Time for your yearly health check':'Answer the quick health check','Four questions that keep the coach\u2019s advice safe',`<button type="button" class="btn-quiet sm" data-obhealth>Answer</button>`)
    :healthFlag(PROFILE.health)&&!PROFILE.health.cleared?row('heart','Check with your doctor before hard training','Until then the coach keeps it light to moderate',`<button type="button" class="btn-quiet sm" data-obcleared>I\u2019ve been cleared</button>`):'';
  const off=on?'':navigator.onLine?row('coach','Sign in to talk to your coach','It sees your data and can change your plan, always with your OK',`<button type="button" class="btn-quiet sm" data-coachsignin>Sign in</button>`)
    :row('coach','You are offline','The coach needs a connection. Everything else works.');
  const body=`<section><h3 class="scr-h">This week</h3><div class="rowlist">${week}${review}</div></section>${notes?`<section><h3 class="scr-h">Worth knowing</h3><div class="rowlist">${notes}</div></section>`:''}${setup?`<div class="rowlist">${setup}</div>`:''}`;
  const keep=review||setup?`<div class="rowlist">${review}${setup}</div>`:''; // while chatting these stay in sight, outside the fold
  // once a conversation is going, the week folds into one line you can open
  $('#coachTop').innerHTML=(off?`<div class="rowlist coachoff">${off}</div>`:'')+(CHAT.length?`<details class="coachweek"><summary><span class="rowmain"><span class="rowt">This week</span><span class="rows">${esc(wTitle)} · ${esc(tTitle)}${notes?` · ${fired.slice(0,4).length} note${fired.length>1?'s':''}`:''}</span></span><svg class="ic-s chev" aria-hidden="true"><use href="#i-next"/></svg></summary><div class="rowlist">${week}</div>${notes?`<section><h3 class="scr-h">Worth knowing</h3><div class="rowlist">${notes}</div></section>`:''}</details>${keep}`:body
    +(on?`<p class="scr-note">Ask about your training or food. The coach can change your plan or log things for you, and always shows you the change first.</p>`:''));
  $('#coachForm').classList.toggle('hidden',!on);
  renderChat();
}
function chatBubble(m,ro){ // ro = read-only (archived chats: no buttons)
  if(m.role==='user')return`<div class="msg me">${esc(m.text)}</div>`;
  if(m.role==='assistant')return`<div class="msg ai${m.err?' err':''}">${mdLite(m.text)}</div>`;
  if(m.status==='read')return`<div class="msg sys">${esc(m.text)}</div>`;
  const st=m.status==='pending'?'':`<span class="badge">${m.status==='applied'?'Applied':m.status==='declined'?'Discarded':'Failed'}</span>`;
  return`<div class="msg tool ${m.status}"><div class="tool-h"><span class="rowmain"><span class="rows">${m.status==='pending'?'Suggested change':'Change'}</span><b class="rowt">${m.title}</b></span>${st}</div>${m.html?`<div class="tool-b">${m.html}</div>`:''}${!ro&&m.status==='pending'?`<div class="tool-acts"><button type="button" class="btn-quiet" data-coachno="${m.id}">No thanks</button><button type="button" class="btn" data-coachok="${m.id}">Make the change</button></div>`:''}</div>`;
}
function renderChat(){
  const el=$('#coachChat');if(!el)return;
  const quick=['How am I doing this week?','What should I focus on today?','I ate something not on the plan','Swap an exercise for me','Rework my meal plan','Bought new equipment'];
  const on=coachAvailable();
  el.innerHTML=(CHAT.length?CHAT.map(m=>chatBubble(m,false)).join(''):on?`<div class="coachtry"><span class="rows">Try asking</span><div class="coachtry-b">${quick.map(q=>`<button type="button" class="btn-quiet sm" data-coachq="${esc(q)}">${esc(q)}</button>`).join('')}</div></div>`:'')
  +(coachBusy&&!coachPending?'<div class="msg ai thinking">Thinking…</div>':'');
  const sb=$('#coachSendBtn');if(sb)sb.className=coachPending?'btn-quiet':'btn'; // a suggested change waiting: its button is the main one
  const box=$('#view-coach');if(box&&CHAT.length)requestAnimationFrame(()=>window.scrollTo(0,document.body.scrollHeight));
}

/* ---------- chat archive (device-local, like the live chat) ---------- */
/* ＋ New chat files the current conversation into kv coachArchive (visible
   bubbles only — archived chats are read-only, so no API replay state) and
   starts clean. Past chats = list → read-only viewer; delete lives there. */
const COACH_ARCHIVE_MAX=15;
async function coachNewChat(){
  if(coachBusy)return; // includes a pending preview — decide that first
  mpNewIntent=null; // a new chat forgets a request for a new meal plan
  if(!CHAT.length){toast('Already a fresh chat');return;}
  const first=CHAT.find(m=>m.role==='user');
  const arc=(await idbGet('kv','coachArchive'))?.v||[];
  arc.push({id:uid(),at:Date.now(),title:(first?first.text:'Conversation').slice(0,60),chat:CHAT.slice(-60)});
  await idbPut('kv',{k:'coachArchive',v:arc.slice(-COACH_ARCHIVE_MAX)});
  CHAT=[];CHAT_API=[];await idbDel('kv','coachChat');
  renderCoachTab();toast('Saved to past chats. New chat started');
}
async function coachArchiveModal(){
  const arc=((await idbGet('kv','coachArchive'))?.v||[]).slice().reverse();
  const n=a=>a.chat.filter(m=>m.role==='user').length;
  openModal(`${shHead('Past chats')}${arc.length?`<div class="rowlist">${arc.map(a=>`<div class="rowitem"><button type="button" class="rowmain rowtap" data-arcview="${esc(a.id)}"><span class="rowt">${esc(a.title)}</span><span class="rows">${esc(niceDate(dstr(new Date(a.at))))} · ${n(a)} message${n(a)===1?'':'s'}</span></button><button type="button" class="iconbtn" data-arcdel="${esc(a.id)}" aria-label="Delete this chat"><svg class="ic-s" aria-hidden="true"><use href="#i-x"/></svg></button></div>`).join('')}</div>`:`<p class="scr-empty">Nothing here yet. “New chat” keeps the current conversation here and starts a fresh one.</p>`}`);
}
async function coachArchiveView(id){
  const arc=(await idbGet('kv','coachArchive'))?.v||[];const a=arc.find(x=>x.id===id);if(!a)return;
  openModal(`${shHead(esc(a.title),`${esc(niceDate(dstr(new Date(a.at))))} · read-only`)}<div class="chat coacharc">${a.chat.map(m=>chatBubble(m,true)).join('')}</div><button type="button" class="btn-quiet" data-arcback>Back to past chats</button>`);
}
async function coachArchiveDelete(id){
  if(!await uiConfirm('Delete this archived chat? This can’t be undone.',{ok:'Delete',danger:true}))return;
  const arc=(await idbGet('kv','coachArchive'))?.v||[];
  await idbPut('kv',{k:'coachArchive',v:arc.filter(x=>x.id!==id)});
  coachArchiveModal();
}
// going on or offline changes whether the coach can answer: repaint its screen
window.addEventListener('online',()=>{if(curView==='coach')renderCoachTab();});
window.addEventListener('offline',()=>{if(curView==='coach')renderCoachTab();});
