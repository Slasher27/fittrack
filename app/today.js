/* ============================ HOME (rebuilt 2026-12-01 as a dashboard, canvas row 10) ============================
   Calories and macros, Add food beside Water, the four meals (open one to see and change it), training and
   body tiles, this week, the coach. Only the newest render paints (todaySeq). */
let todaySeq=0,todayOpenNext=null; // todayOpenNext: the meal just logged from the plate, opened and focused
async function renderToday(){const seq=++todaySeq,stale=()=>seq!==todaySeq; // ‹ › tapped quickly: only the newest render paints
  $('#dayLabel').textContent=niceDate(curDate);
  $('#nextDay').disabled=curDate>=todayStr();
  const entries=(await idbByDate('log',curDate)).sort((a,b)=>a.ts-b.ts);
  const tot={kcal:0,protein:0,carbs:0,fat:0};
  entries.forEach(e=>{tot.kcal+=+e.kcal||0;tot.protein+=+e.protein||0;tot.carbs+=+e.carbs||0;tot.fat+=+e.fat||0;});
  const wos=await idbByDate('workouts',curDate);
  const setsDone=w=>(w.exercises||[]).reduce((n,e)=>n+(e.sets||[]).filter(s=>s.done||+s.reps||+s.secs).length,0);
  const strengthToday=wos.filter(w=>!isActivity(w)&&setsDone(w)>0); // an empty saved workout is not training
  const isTrainDay=strengthToday.length>0; // a training day is a day you trained (no fixed weekdays)
  const T={...SET.targets};for(const k of['kcal','protein','carbs','fat'])T[k]=+T[k]||0; // a missing target reads 0, never "NaN calories left"
  if(isTrainDay&&SET.targets.kcalTrain)T.kcal=SET.targets.kcalTrain; // optional separate training-day target (Settings)
  $('#tgtMode').textContent=(isTrainDay&&SET.targets.kcalTrain)?' (training day)':'';
  const remain=Math.round(T.kcal-tot.kcal),over=remain<0;
  countUp($('#calRemain'),Math.abs(remain));
  $('#calLab').textContent=over?'calories over':'calories left';
  $('#calRemain').classList.toggle('over',over);
  $('#calEaten').textContent=nfmt(tot.kcal);
  {const b=await burntOn(curDate,wos);$('#calBurnt').textContent=rnd(b);$('#burntWrap').classList.toggle('hidden',!b);} // ≈ extra kcal from today's workouts/activities (information only)
  $('#calTarget').textContent=nfmt(T.kcal);{const ab=$('#view-today .todayadd');if(ab)ab.textContent=FOODTRAY.length?`Add food · ${FOODTRAY.length} on your plate`:'Add food';}
  $('#calBar').style.width=Math.min(100,T.kcal?tot.kcal/T.kcal*100:0)+'%';$('#calBar').classList.toggle('over',over);
  $('#calBarWrap').setAttribute('aria-label',`${rnd(tot.kcal)} of ${T.kcal} calories eaten`);
  for(const[id,val,tg]of[['p',tot.protein,T.protein],['c',tot.carbs,T.carbs],['f',tot.fat,T.fat]]){$('#'+id+'Txt').textContent=rnd(val);$('#'+id+'Tgt').textContent=tg;$('#'+id+'Bar').style.width=Math.min(100,tg?val/tg*100:0)+'%';}

  // ---- the dashboard below the numbers: water beside Add food, the four meals, training and body, the week ----
  const grouped={};entries.forEach(e=>{const k=String(e.meal||'').toLowerCase(),g=['breakfast','lunch','snack','dinner'].includes(k)?k:'other';(grouped[g]=grouped[g]||[]).push(e);});
  const dayAbbr=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][parseD(curDate).getDay()];
  const fmap=foodMap(await idbGetAll('foods'));
  const plan={};for(const m of planMealsOnce((await idbGetAll('meals')).filter(m=>m.day===dayAbbr)))if(!plan[SLOT_KEY[m.slot]])plan[SLOT_KEY[m.slot]]=m;
  const labels={breakfast:'Breakfast',lunch:'Lunch',snack:'Snack',dinner:'Dinner',other:'Other'};
  let meals='';
  for(const slot of ['breakfast','lunch','snack','dinner','other']){const list=grouped[slot]||[],pm=plan[slot];
    if(!list.length&&slot==='other')continue;
    if(list.length){const k=list.reduce((t,e)=>t+(+e.kcal||0),0),p=list.reduce((t,e)=>t+(+e.protein||0),0);
      meals+=`<details class="histfold mealfold" name="todaymeals" data-slot="${slot}"><summary><span class="rowmain"><span class="rowt">${labels[slot]}</span><span class="rows">${list.length} food${list.length===1?'':'s'} · ${rnd(p)} g protein</span></span><span class="mealk">${nfmt(k)}<span class="sr-only"> kcal</span></span><span class="chev" aria-hidden="true">›</span></summary>
        <div class="rowlist mealitems">${list.map(e=>`<div class="rowitem todayrow"><button type="button" class="rowmain rowtap" data-editlog="${esc(e.id)}" aria-label="Change ${esc(e.name)}"><span class="rowt">${esc(e.name)}${e.estimated?' · estimate':''}</span><span class="rows">${esc(qtyLabel(e.serving,+e.servings))} · ${rnd(e.protein)} g protein</span></button><span class="rowk">${rnd(e.kcal)}<span class="sr-only"> kcal</span></span><button type="button" class="iconbtn" data-dellog="${esc(e.id)}" aria-label="Remove ${esc(e.name)}" title="Remove"><svg class="ic-s" aria-hidden="true"><use href="#i-x"/></svg></button></div>`).join('')}</div>
        ${slot==='other'?'':`<button type="button" class="linkbtn mealadd" data-addfood="${slot}">+ Add to ${labels[slot].toLowerCase()}</button>`}</details>`;continue;}
    const t=pm?await mealMacros(pm,fmap):null;
    meals+=`<div class="rowitem mealrow"><button type="button" class="rowmain rowtap" data-addfood="${slot}" aria-label="${labels[slot]}: ${pm?`on your plan, ${esc(pm.name)}. `:''}Add food"><span class="rowt">${labels[slot]}</span><span class="rows">${pm?`On your plan: ${esc(pm.name)}`:'Nothing yet'}</span></button>${pm?`<span class="mealk">${nfmt(t.kcal)}<span class="sr-only"> kcal</span></span>`:''}${pm?`<button type="button" class="btn-quiet sm" data-logmeal="${esc(pm.id)}">Log it</button>`:`<button type="button" class="btn-quiet sm" data-addfood="${slot}" aria-label="Add to ${labels[slot].toLowerCase()}">Add</button>`}</div>`;}
  if(stale())return;
  const openSlot=($('#todayFood details[open]')||{}).dataset?.slot;
  $('#todayFood').innerHTML=meals+(entries.length?'':`<button type="button" class="linkbtn mealadd" data-repeatday>Repeat ${esc(dateInText((d=>{d.setDate(d.getDate()-1);return dstr(d);})(parseD(curDate))))}’s food</button>`);
  {const want=todayOpenNext||openSlot,d=want&&$(`#todayFood details[data-slot="${want}"]`);if(d){d.open=true;if(todayOpenNext){const sm=d.querySelector('summary');setTimeout(()=>sm.focus({preventScroll:true}),60);}}todayOpenNext=null;}
  $('#todaySetup').innerHTML=!PROFILE&&SET.setupLater?`<div class="dtile setuptile"><span class="rowmain"><span class="rowt">Finish setting up</span><span class="rows">About 2 minutes. Until then these are example targets</span></span><button type="button" class="btn-quiet sm" data-obstart>Finish</button></div>`:'';
  // training and body: two tiles
  const nxw=curDate===todayStr()&&!strengthToday.length?nextWorkout(await idbGetAll('workouts')):null;
  const tog=curDate===todayStr()?await togHome():{html:'',inv:null}; // Train together: invites and partner requests (app/together.js)
  const togWith=nxw&&!tog.inv?await togWithText(PROG.id,nxw.key):'';
  let tr;
  if(strengthToday.length){const w=strengthToday[0],n=setsDone(w);tr=`<span class="dlab">Trained</span><span class="dtile-t">${esc(dayTitle(w.title))}</span><span class="rows">${n} set${n===1?'':'s'}${w.mins?` · ${w.mins} min`:''}</span><button type="button" class="btn-quiet sm" data-openwo="${esc(w.id)}">View</button>`;}
  else if(tog.inv)tr=`<span class="dlab">Next workout</span><span class="dtile-t">${esc(tog.inv.title)}</span><span class="rows">With ${esc(tog.inv.name)} today</span><button type="button" class="btn-quiet sm" data-togstart="${esc(tog.inv.id)}">Start</button>`;
  else if(nxw){const d=PROG.days[nxw.key],multi=planDayCount(PROG)>1;tr=`<span class="dlab">Next workout</span><span class="dtile-t">${esc(multi?dayTitle(d.title):PROG.name)}</span><span class="rows">${togWith?esc(togWith):`${d.ex.length} exercise${d.ex.length===1?'':'s'}`}</span><button type="button" class="btn-quiet sm" data-startday="${esc(nxw.key)}">Start</button>`;}
  else tr=curDate===todayStr()?`<span class="dlab">Training</span><span class="dtile-t">Nothing planned</span><span class="rows">Rest, or pick a workout</span><button type="button" class="btn-quiet sm" data-nav="train">Open Train</button>`
    :`<span class="dlab">Training</span><span class="dtile-t">No workout this day</span><span class="rows"></span><button type="button" class="btn-quiet sm" data-nav="history">History</button>`;
  const acts=wos.filter(isActivity);
  if(acts.length)tr=tr.replace('</span><button',`</span><span class="rows">${acts.map(a=>`${esc(a.title)} ${+a.mins||0} min`).join(', ')}</span><button`);
  const meas=(await idbByDate('measurements',curDate))[0],has=meas&&+meas.weight>0;
  const st=await computeStats(),lw=(await idbGetAll('measurements')).filter(m=>+m.weight>0&&m.date<=curDate).sort((a,b)=>a.date<b.date?-1:1).pop();
  const tr7=curDate===todayStr()&&st.trend!=null?(Math.abs(st.trend)<0.05?'Steady this week':`${Math.abs(st.trend).toFixed(1)} kg ${st.trend<0?'down':'up'} a week`):'';
  const wtile=`<button type="button" class="dtile-open" data-nav="body"><span class="dlab">Weight<span class="chev" aria-hidden="true">›</span></span><span class="dtile-n">${has?`${kgTxt(+meas.weight)}<small> kg</small>`:lw?`${kgTxt(+lw.weight)}<small> kg</small>`:'–'}</span><span class="rows">${has?esc(tr7||(curDate===todayStr()?'Weighed in today':'Weighed in')):lw?`Last weighed ${esc(dateInText(lw.date))}`:'Not weighed yet'}</span></button><button type="button" class="btn-quiet sm" data-weighin${has?`="${esc(meas.id)}"`:''}>${has?'Change':'Weigh in'}</button>`;
  if(stale())return;
  tr=tr.replace(/^<span class="dlab">([^<]*)<\/span>([\s\S]*?)<button/,(m,l,body)=>`<button type="button" class="dtile-open" data-nav="train"><span class="dlab">${l}<span class="chev" aria-hidden="true">›</span></span>${body}</button><button`); // the top of a tile opens its screen
  $('#todayNext').innerHTML=`<div class="dtile">${tr}</div><div class="dtile">${wtile}</div>`;
  $('#todayTog').innerHTML=tog.html;
  // water: a tile beside Add food
  const waterMl=(await idbByDate('water',curDate)).reduce((s,w)=>s+w.ml,0);
  const litres=(waterMl/1000).toFixed(2).replace(/\.?0+$/,'')||'0';
  if(stale())return;
  $('#todayWater').innerHTML=`<span class="rowmain"><span class="dlab">Water</span><span><b>${litres}</b> / ${WATER_TARGET_ML/1000} L${waterMl>=WATER_TARGET_ML?' · done':''}</span></span><button type="button" class="iconbtn" data-wateradd aria-label="Add water, ${litres} of ${WATER_TARGET_ML/1000} litres so far"><svg class="ic-s" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></button>`;
  // this week
  if(curDate===todayStr()){const wk=await weekGlance(st);if(stale())return;
    $('#todayWeek').innerHTML=`<button type="button" class="dtile dtile-link" data-coachweek><span class="rowmain"><span class="dlab">This week</span><span class="dtile-t">${esc(wk.title)}</span>${wk.sub?`<span class="rows">${esc(wk.sub)}</span>`:''}</span><span class="sr-only">. Open the coach</span><span class="chev" aria-hidden="true">›</span></button>`;}
  else $('#todayWeek').innerHTML='';
  renderCoach();
  if(curDate===todayStr())togRefresh();
  $('#todayCoach').classList.toggle('hidden',curDate!==todayStr()); // today's advice under a past date would mislead
}

/* "This week" in one line, from the same numbers the Coach's This week shows */
async function weekGlance(st){
  st=st||await computeStats();const wk=weeklyVolume(await idbGetAll('workouts'),1)[0]||{sessions:0},ppw=plannedPerWeek();
  const n=wk.sessions||0;
  const title=[`${n}${ppw?' of '+ppw:''} workout${(ppw||n)===1?'':'s'}`,st.kcal7!=null?`${nfmt(st.kcal7)} kcal a day`:''].filter(Boolean).join(' · ');
  const tr=st.trend,sub=tr!=null?(Math.abs(tr)<0.05?'Weight steady this week':`Weight ${Math.abs(tr).toFixed(1)} kg ${tr<0?'down':'up'} a week`):'';
  return{title,sub};
}

/* water: one tap for a usual size, or type any amount */
async function waterModal(){
  const last=(await idbByDate('water',curDate)).sort((a,b)=>b.ts-a.ts)[0];
  openModal(`${shHead('Add water',curDate!==todayStr()?esc('For '+niceDate(curDate)):'')}
    <fieldset class="sh-meals"><legend>Usual sizes</legend><div class="sh-mealbtns">${[100,250,330,500].map(v=>`<button type="button" data-waterq="${v}">${v} ml</button>`).join('')}</div></fieldset>
    ${shAmount('waterMl','Or type how much','','ml','10')}
    <button type="button" class="btn sh-go" id="waterGo">Add</button>
    ${last?`<div class="sh-links"><button type="button" class="linkbtn danger" id="waterOff">Remove the last ${last.ml} ml</button></div>`:''}`);
  {const o=$('#waterOff');if(o)o.onclick=async()=>{await idbDel('water',last.id);closeModal();renderToday();toastAction(`Removed ${last.ml} ml of water`,'Undo',async()=>{await idbPut('water',last);renderToday();});};}
  const add=async ml=>{ml=Math.round(+ml||0);if(!(ml>0&&ml<=3000)){toast('Enter an amount between 1 and 3000 ml');$('#waterMl').focus();return;}
    const rec={id:uid(),date:curDate,ml,ts:Date.now()};await idbPut('water',rec);closeModal();renderToday();
    toastAction(`Added ${ml} ml of water`,'Undo',async()=>{await idbDel('water',rec.id);renderToday();});};
  $('#modalRoot .modal').addEventListener('click',e=>{const q=e.target.closest('[data-waterq]');if(q)add(q.dataset.waterq);});
  $('#waterGo').onclick=()=>add($('#waterMl').value);
  $('#waterMl').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();add($('#waterMl').value);}});
}
