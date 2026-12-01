/* ============================ HOME (rebuilt 2026-11-30) ============================
   One question: how am I doing today, and what is next? Calories left (one number and a
   bar), ONE main button (Add food), then plain rows: the next planned meal, the next
   workout, today's weight, what was trained, what was eaten, water. No boxed cards. */
async function renderToday(){
  $('#dayLabel').textContent=niceDate(curDate);
  {const isToday=curDate>=todayStr();$('#nextDay').disabled=isToday;$('#eatenH').textContent=isToday?'Eaten today':'Eaten';}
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
  $('#calEaten').textContent=rnd(tot.kcal);
  {const b=await burntOn(curDate,wos);$('#calBurnt').textContent=rnd(b);$('#burntWrap').classList.toggle('hidden',!b);} // ≈ extra kcal from today's workouts/activities (information only)
  $('#calTarget').textContent=T.kcal;
  $('#calBar').style.width=Math.min(100,T.kcal?tot.kcal/T.kcal*100:0)+'%';$('#calBar').classList.toggle('over',over);
  $('#calBarWrap').setAttribute('aria-label',`${rnd(tot.kcal)} of ${T.kcal} calories eaten`);
  for(const[id,val,tg]of[['p',tot.protein,T.protein],['c',tot.carbs,T.carbs],['f',tot.fat,T.fat]]){$('#'+id+'Txt').textContent=rnd(val);$('#'+id+'Tgt').textContent=tg;}

  // ---- what is next today: plain rows, each with one quiet action ----
  const row=(label,title,sub,action)=>`<div class="rowitem todayrow"><span class="rowmain"><span class="rows">${label}</span><span class="rowt">${title}</span>${sub?`<span class="rows">${sub}</span>`:''}</span>${action||''}</div>`;
  const grouped={};entries.forEach(e=>{const k=String(e.meal||'').toLowerCase(),g=['breakfast','lunch','snack','dinner'].includes(k)?k:'other';(grouped[g]=grouped[g]||[]).push(e);});
  const dayAbbr=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][parseD(curDate).getDay()];
  const planMeals=Object.values((await idbGetAll('meals')).filter(m=>m.day===dayAbbr&&m.slot).reduce((o,m)=>{if(!o[m.slot]||(m.custom&&!o[m.slot].custom))o[m.slot]=m;return o;},{})).sort((a,b)=>(SLOT_ORDER[a.slot]??9)-(SLOT_ORDER[b.slot]??9));
  const fmap=foodMap(await idbGetAll('foods'));
  const mealState=[];for(const m of planMeals)mealState.push({m,done:!!(grouped[SLOT_KEY[m.slot]]||[]).length,t:await mealMacros(m,fmap)});
  const next=mealState.find(x=>!x.done),later=mealState.filter(x=>!x.done&&x!==next);
  const rows=[];
  if(!PROFILE&&SET.setupLater)rows.push(row('Setup',`Finish setting up`,`About 2 minutes. Until then these are example targets`,`<button type="button" class="btn-quiet sm" data-obstart>Finish</button>`));
  if(next)rows.push(row(`Next meal on your plan · ${esc(next.m.slot)}`,esc(next.m.name),`${rnd(next.t.kcal)} kcal · ${rnd(next.t.protein)} g protein`,`<button type="button" class="btn-quiet sm" data-logmeal="${esc(next.m.id)}">Log it</button>`)
    +(later.length?`<details class="moreplans"><summary>${later.length} more planned meal${later.length===1?'':'s'} today<span class="chev" aria-hidden="true">›</span></summary>${later.map(x=>row(esc(x.m.slot),esc(x.m.name),`${rnd(x.t.kcal)} kcal · ${rnd(x.t.protein)} g protein`,`<button type="button" class="btn-quiet sm" data-logmeal="${esc(x.m.id)}">Log it</button>`)).join('')}</details>`:''));
  const nxw=curDate===todayStr()&&!strengthToday.length?nextWorkout(await idbGetAll('workouts')):null; // the next workout in the plan's sequence, whatever the weekday
  if(nxw){const d=PROG.days[nxw.key],multi=planDayCount(PROG)>1;
    rows.push(row('Next workout',esc(multi?dayTitle(d.title):PROG.name),`${d.ex.length} exercise${d.ex.length===1?'':'s'}`,`<button type="button" class="btn-quiet sm" data-startday="${esc(nxw.key)}">Start</button>`));}
  for(const w of wos){
    if(isActivity(w)){rows.push(row('Activity',esc(w.title),`${+w.mins||0} min · ≈${+w.kcal||0} kcal`,`<button type="button" class="btn-quiet sm" data-openact="${esc(w.id)}">Edit</button>`));continue;}
    const done=setsDone(w);if(!done)continue; // an empty workout is not worth a row
    rows.push(row('Trained',esc(dayTitle(w.title)),`${done} set${done===1?'':'s'}${w.mins?` · ${w.mins} min`:''}`,`<button type="button" class="btn-quiet sm" data-openwo="${esc(w.id)}">View</button>`));}
  const meas=(await idbByDate('measurements',curDate))[0];
  rows.push(`<div class="rowitem todayrow"><button type="button" class="rowmain rowtap" data-nav="body" aria-label="Open weight and measurements"><span class="rows">Weight</span><span class="rowt">${meas&&meas.weight!=null&&+meas.weight>0?`${kgTxt(+meas.weight)} kg`:'Not weighed '+(curDate===todayStr()?'today':'this day')}</span>${meas&&meas.waist?`<span class="rows">waist ${meas.waist} cm</span>`:''}</button><button type="button" class="btn-quiet sm" data-weighin="${meas?esc(meas.id):''}">${meas?'Change':'Weigh in'}</button></div>`);
  if(curDate===todayStr()){const wk=await weekGlance();if(wk)rows.push(`<div class="rowitem todayrow"><button type="button" class="rowmain rowtap" data-nav="coach" aria-label="This week: ${esc(wk.title)}${wk.sub?'. '+esc(wk.sub):''}. Open the coach"><span class="rows">Last 7 days</span><span class="rowt">${esc(wk.title)}</span>${wk.sub?`<span class="rows">${esc(wk.sub)}</span>`:''}</button><span class="chev" aria-hidden="true">›</span></div>`);}
  $('#todayNext').innerHTML=`<div class="rowlist">${rows.join('')}</div>`;

  // ---- eaten today ----
  const order=['breakfast','lunch','snack','dinner','other'],labels={breakfast:'Breakfast',lunch:'Lunch',snack:'Snack',dinner:'Dinner',other:'Other'};
  let html='';
  for(const slot of order){const list=grouped[slot];if(!list||!list.length)continue; // by meal, each with its subtotal
    const sk=list.reduce((t,e)=>t+(+e.kcal||0),0),sp=list.reduce((t,e)=>t+(+e.protein||0),0);
    html+=`<div class="eatgrp"><h4 class="eatgrp-h"><span>${labels[slot]}</span><span class="rows">${rnd(sk)} kcal · ${rnd(sp)} g protein</span></h4><div class="rowlist">${list.map(e=>
      `<div class="rowitem todayrow"><button type="button" class="rowmain rowtap" data-editlog="${esc(e.id)}" aria-label="Change ${esc(e.name)}"><span class="rowt">${esc(e.name)}</span><span class="rows">${esc(qtyLabel(e.serving,+e.servings))} · ${rnd(e.protein)} g protein</span></button><span class="rowk">${rnd(e.kcal)}</span><button type="button" class="iconbtn" data-dellog="${esc(e.id)}" aria-label="Remove ${esc(e.name)}" title="Remove"><svg class="ic-s" aria-hidden="true"><use href="#i-x"/></svg></button></div>`).join('')}</div></div>`;}
  $('#todayFood').innerHTML=html?html
    :`<p class="scr-empty">Nothing logged ${curDate===todayStr()?'yet today':'on this day'}.</p><button type="button" class="btn-quiet" data-repeatday>Repeat yesterday’s food</button>`;

  // ---- water ----
  const waterMl=(await idbByDate('water',curDate)).reduce((s,w)=>s+w.ml,0);
  const litres=(waterMl/1000).toFixed(2).replace(/\.?0+$/,'')||'0';
  $('#todayWater').innerHTML=`<div class="rowitem todayrow waterrow"><span class="rowmain"><span class="rowt">Water</span><span class="rows">${litres} of ${WATER_TARGET_ML/1000} litres${waterMl>=WATER_TARGET_ML?' · done':''}</span></span>${waterMl?`<button type="button" class="btn-quiet sm" data-water="undo" aria-label="Undo last water entry">Undo</button>`:''}<button type="button" class="btn-quiet sm" data-water="250">Add a glass</button></div>`;
  renderCoach();
}

/* the last 7 days in one line: workouts, average calories on the days you logged (today left out, it isn't over), weight change */
async function weekGlance(){
  const t=parseD(todayStr()),day=n=>{const d=new Date(t);d.setDate(d.getDate()-n);return dstr(d);},from=day(6),before=day(7);
  const wos=(await idbGetAll('workouts')).filter(w=>w.date>=from&&w.date<=todayStr()&&!isActivity(w)&&(w.exercises||[]).some(e=>(e.sets||[]).some(s=>s.done||+s.reps||+s.secs)));
  const per={};for(const e of await idbGetAll('log'))if(e.date>=from&&e.date<todayStr())per[e.date]=(per[e.date]||0)+(+e.kcal||0);
  const days=Object.values(per),avg=days.length?Math.round(days.reduce((a,b)=>a+b,0)/days.length/10)*10:0;
  const ms=(await idbGetAll('measurements')).filter(m=>+m.weight>0).sort((a,b)=>a.date<b.date?-1:1);
  const now=ms.filter(m=>m.date>=from).pop(),then=ms.filter(m=>m.date<=before).pop()||ms.find(m=>m.date>=from&&now&&m.date<now.date);
  const n=wos.length;if(!n&&!avg&&!now)return null;
  const title=[n?`${n} workout${n===1?'':'s'}`:'No workouts',avg?`${avg.toLocaleString('en-ZA').replace(/\s/g,',')} kcal a day`:''].filter(Boolean).join(' · ');
  let sub='';if(now&&then){const d=Math.round((+now.weight-+then.weight)*10)/10;sub=Math.abs(d)<0.2?'Weight steady':`Weight ${d<0?'down':'up'} ${kgTxt(Math.abs(d))} kg`;}
  return{title,sub};
}
