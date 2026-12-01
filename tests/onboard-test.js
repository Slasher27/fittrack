const {chromium}=require('playwright');const APP='http://localhost:8099/index.html';const SB='https://mock.supabase.co';
let pass=0,fail=0;const ok=(c,m)=>{if(c){pass++;console.log('  ✓',m);}else{fail++;console.log('  ✗',m);}};
const reqs=[];let script=[];
const PLAN={planName:'Recomp 3-day',description:'Full body, Mon/Wed/Fri',targets:{kcal:2200,protein:185,carbs:200,fat:75,kcalTrain:2350},goalWeight:77,
 schedule:{Mon:'A',Wed:'B',Fri:'C'},
 days:[{key:'A',title:'Day A — Lower + Push (Mon)',exercises:[{name:'Back Squat',sets:4,repsMin:5,repsMax:5,rest:150},{name:'Bench Press',sets:3,repsMin:6,repsMax:8},{name:'KB Goblet Reverse Lunge',sets:3,repsMin:10},{name:'Plank',sets:3,secs:40}]},
       {key:'B',title:'Day B — Upper + Pull (Wed)',exercises:[{name:'Deadlift',sets:4,repsMin:4,repsMax:5},{name:'Overhead Press',sets:3,repsMin:6,repsMax:8},{name:'Chin-ups',sets:3,amrap:true},{name:'Skipping intervals',sets:8,secs:40}]},
       {key:'C',title:'Day C — Full body (Fri)',exercises:[{name:'Front Squat',sets:3,repsMin:6,repsMax:8},{name:'Leg Press',sets:3,repsMin:12},{name:'Unicorn Press',sets:3,repsMin:8},{name:'Core circuit',rounds:3,items:[{name:'Dead Bug',reps:10,perSide:true},{name:'Plank',secs:40}]}]}],
 rationale:'Three full-body days fit your Mon/Wed/Fri. **Double progression** on the big lifts.',weeklyFocus:['Weigh in daily','3 L water']};
(async()=>{
 const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});const p=await require('./dlg')(await ctx.newPage());const errs=[];
 p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text()))errs.push(m.text());});
 await p.route('**/app/config.js',r=>r.fulfill({contentType:'application/javascript',body:`export const CONFIG={supabaseUrl:'${SB}',supabaseKey:'k'};`}));
 await p.route(SB+'/**',route=>{const req=route.request();const path=new URL(req.url()).pathname;const json=(s,b)=>route.fulfill({status:s,contentType:'application/json',body:JSON.stringify(b)});
  if(path.startsWith('/auth/v1/token')||path==='/auth/v1/signup')return json(200,{access_token:'acc1',refresh_token:'r1',expires_in:3600,user:{id:'u1',email:'new@x.com'}});
  if(path==='/rest/v1/rpc/invite_valid')return json(200,true);if(path.startsWith('/rest/v1/plan_shares'))return json(200,[]);if(path.startsWith('/rest/v1/records'))return json(req.method()==='POST'?201:200,[]);
  if(path==='/functions/v1/coach'){reqs.push(req.postDataJSON());const r=script.length?script.shift():{content:[{type:'text',text:'?'}],stop_reason:'end_turn'};return json(200,r);}
  return json(404,{});});
 const wt=n=>p.waitForTimeout(n);
 console.log('A. new sign-up lands in onboarding');
 await p.goto(APP);await p.waitForSelector('#view-auth:not(.hidden)');await p.click('#authToggle');await p.fill('#authEmail','new@x.com');await p.fill('#authPass','password123');await p.fill('#authInvite','ABCD2345');await p.click('#authSubmit');await p.waitForSelector('body[data-ready="1"]');
 ok(await p.evaluate(()=>curView==='onboard'&&!document.querySelector('#view-onboard').classList.contains('hidden')),'onboarding view is the front door for a new person');
 ok((await p.textContent('#obBody')).includes('About you'),'step 1: About you');
 ok(await p.$eval('.nav',n=>getComputedStyle(n).display==='none')&&await p.$eval('.app-header',n=>getComputedStyle(n).display==='none'),'setup hides the bottom menu and header');
 await p.click('[data-obchip="sex"][data-val="male"]');await p.fill('#ob_age','45');await p.fill('#ob_h','172');await p.fill('#ob_w','83');await p.fill('#ob_bf','22');await p.fill('#ob_inj','none');
 await p.click('[data-obnext]');await wt(150);
 ok((await p.textContent('#obBody')).includes('What do you want most?')&&(await p.textContent('#obBody')).includes('Lose fat and keep muscle'),'step 2: goals in plain words');
 await p.click('[data-obchip="goalType"][data-val="recomp"]');
 ok(await p.$eval('[data-obchip="goalType"][data-val="recomp"]',b=>b.getAttribute('aria-pressed')==='true'),'the chosen goal is marked');
 await p.fill('#ob_gw','76');await p.click('[data-obnext]');await wt(150);
 ok((await p.textContent('#obBody')).includes('How do you like to train?'),'step 3');
 await p.click('[data-obchip="daysPerWeek"][data-val="4"]');
 ok(await p.evaluate(()=>OB.data.training.days.length===4&&OB.data.training.daysPerWeek===4),'workouts a week sets the count');
 await p.click('[data-obchip="daysPerWeek"][data-val="3"]');await p.click('.obmore summary');await p.fill('#ob_cur','skipping, swings, squats');await p.click('[data-obnext]');await wt(150);
 ok((await p.textContent('#obBody')).includes('Where you train'),'step 4');
 for(const k of ['dumbbells','kettlebells','pullup'])await p.click(`[data-obkit="${k}"]`);
 ok(await p.$eval('[data-obkit="dumbbells"]',b=>b.getAttribute('aria-pressed')==='true'),'ticking equipment marks it');
 await p.click('[data-obnext]');await wt(150);
 ok((await p.textContent('#obBody')).includes('How do you eat?'),'step 5');
 await p.fill('#ob_dis','oats');await p.click('.obmore summary');await p.fill('#ob_rules',"don't throw away egg yolks");await p.click('[data-obnext]');await wt(150);
 ok((await p.textContent('#obBody')).includes('What is a normal day like?'),'step 6');
 await p.click('[data-obchip="activity"][data-val="moderate"]');await p.click('.obmore summary');await p.fill('#ob_target','15% body fat');await p.click('[data-obnext]');await wt(300);
 console.log('B. profile + deterministic targets saved');
 const prof=await p.evaluate(()=>idbGet('kv','profile').then(r=>r&&r.v));
 ok(prof&&prof.age===45&&prof.goal.type==='recomp'&&prof.diet.dislikes==='oats'&&prof.reviewDay==='Sun','profile stored (synced kv)');
 ok(await p.evaluate(()=>idbGet('kv','profile').then(r=>r.up>0)),'profile record stamped for sync');
 const T=await p.evaluate(()=>SET.targets);
 ok(T.kcal>=1900&&T.kcal<=2400&&T.protein===183&&T.kcalTrain===T.kcal+150,'targets from size, activity and goal: '+JSON.stringify(T));
 ok(await p.evaluate(()=>SET.goalWeight===76&&SET.startWeight===83),'goal weight saved: '+await p.evaluate(()=>SET.goalWeight));
 ok(await p.evaluate(()=>EQUIP.dumbbells.length>0&&EQUIP.kettlebells.length>0&&EQUIP.gear.includes('pull-up bar')&&EQUIP.bars.length===0&&EQUIP.commercial===false&&EQUIP.unsized.includes('dumbbells')),'ticked equipment written (weights to confirm in My gym)');
 ok(await p.evaluate(()=>PROFILE.goal.target==='15% body fat'&&PROFILE.training.current==='skipping, swings, squats'&&PROFILE.diet.rules==="don't throw away egg yolks"),'answers under "More" are kept');
 ok((await p.textContent('#obBody')).includes('Your daily targets')&&await p.$('#obGen:not([disabled])'),'targets screen with "Make my plan with the coach"');
 console.log('C. generate → validate → preview → accept');
 script=[{content:[{type:'tool_use',id:'g1',name:'create_plan',input:PLAN}],stop_reason:'tool_use'}];
 await p.click('#obBody details summary');await p.fill('#obNote','keep it under 60 min');await p.click('#obGen');await wt(800);
 const g=reqs[reqs.length-1];
 ok(g.kind==='onboard'&&g.tool_choice&&g.tool_choice.name==='create_plan'&&g.tools.length===1&&/AVAILABLE EXERCISES:/.test(g.system[0].text)&&/EXTRA FROM THE USER: keep it under 60 min/.test(g.messages[0].content)&&/PROFILE: 45y male/.test(g.messages[0].content),'generation request: forced tool, catalog list, profile + note');
 ok(/Pull-up/i.test(g.system[0].text)&&!/(^|; )Back Squat(;|$)/.test(g.system[0].text.split('AVAILABLE EXERCISES: ')[1]||''),'available list follows the ticked kit (pull-up bar, no barbell)');
 const pv=await p.textContent('#obBody');
 ok(/Recomp 3-day/.test(pv)&&/Double progression/.test(pv)&&/2200 kcal/.test(pv),'preview: name, rationale, targets');
 ok(/3 × 10 per leg/.test(pv),'per-leg label on the lunge');
 ok(/Unicorn Press isn.t in the exercise list/.test(pv),'unknown exercise flagged');
 ok(/Leg Press needs machine/.test(pv),'missing-kit exercise flagged');
 ok(/Each round|Dead Bug 10\/side/.test(pv),'circuit items shown');
 await p.click('[data-obtargets]');await wt(200);
 ok((await p.textContent('#obBody')).includes('Your daily targets'),"the plan preview's Back returns to your targets");
 await p.click('[data-obresback]');await wt(150);await p.click('[data-obprev]');await wt(150);await p.click('[data-obprev]');await wt(150);
 ok(await p.$eval('[data-obkit="dumbbells"]',b=>b.getAttribute('aria-pressed')==='true')&&await p.$eval('[data-obkit="barbell"]',b=>b.getAttribute('aria-pressed')==='false'),'going back to the kit step after saving still shows what you ticked');
 for(let i=0;i<3;i++){await p.click('[data-obnext]');await wt(150);}
 ok(await p.evaluate(()=>PROFILE.lifestyle.sleep==='7'&&PROFILE.lifestyle.alcohol==='occasional'&&PROFILE.diet.cooking==='some'),'answers shown as picked are saved even when not tapped');
 script=[{content:[{type:'tool_use',id:'g2',name:'create_plan',input:PLAN}],stop_reason:'tool_use'}];
 await p.click('#obGen');await wt(800);
 await p.click('#obAccept');await wt(500);
 ok(await p.evaluate(()=>PROG.source==='ai'&&PROG.name==='Recomp 3-day'&&Object.keys(PROG.days).length===3&&PROG.schedule.Wed==='B'),'AI plan active');
 ok(await p.evaluate(()=>PROG.days.C.ex[3].mode==='rounds'&&PROG.days.C.ex[3].items.length===2&&PROG.days.B.ex[3].mode==='time'&&PROG.days.B.ex[2].tgt.reps==='amrap'),'structured targets built (rounds/time/amrap)');
 ok(await p.evaluate(()=>SET.targets.kcal===2200&&SET.targets.kcalTrain===2350&&SET.goalWeight===77),'targets from the coach applied');
 ok(await p.evaluate(()=>PLANS.length===2&&curView==='coach'),'lands in Coach with 2 plans (default kept)');
 console.log('D. coach system prompt is profile-aware; edit profile from Settings');
 script=[{content:[{type:'text',text:'ok'}],stop_reason:'end_turn'}];
 await p.fill('#coachInput','hi');await p.click('#coachSendBtn');await wt(500);
 const cs=reqs[reqs.length-1].system[0].text;ok(/USER PROFILE/.test(cs)&&/dislikes oats/.test(cs)&&!/REFERENCE PLAN/.test(cs),'coach system uses the profile, not the owner baseline');
 await p.evaluate(()=>settingsModal());await p.waitForSelector('#stProfile');ok((await p.textContent('#view-settings')).includes('45, 83 kg'),'settings shows profile summary');
 p.once('dialog',d=>d.dismiss());
 await p.evaluate(async()=>{SET.targets={...SET.targets,kcal:2111};await saveSettings();});
 await p.click('#stProfile');await wt(200);ok(await p.evaluate(()=>curView==='onboard'&&OB.editing&&document.querySelector('#ob_age').value==='45'),'edit mode prefilled');
 for(let i=0;i<6;i++){await p.click('[data-obnext]');await wt(120);}
 await wt(300);ok(await p.evaluate(()=>SET.targets.kcal===2111),'saving a profile without changing size, activity or goal keeps your targets');
 await wt(10);ok(await p.evaluate(()=>curView==='settings'),'saving a profile edited from Settings returns to Settings');
 console.log('E. existing device with data is not forced through onboarding');
 const ctx2=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});const p2=await require('./dlg')(await ctx2.newPage());
 await p2.route('**/app/config.js',r=>r.fulfill({contentType:'application/javascript',body:`export const CONFIG={supabaseUrl:'',supabaseKey:''};`}));
 await p2.goto(APP);await p2.waitForSelector('#view-auth:not(.hidden)');await p2.click('#authSkip');await p2.waitForSelector('body[data-ready="1"]');
 ok(await p2.evaluate(()=>curView==='onboard'),'offline-only fresh device also onboards');
 await p2.evaluate(async()=>{await idbPut('measurements',{id:'m1',date:todayStr(),weight:80},true);});await p2.reload();await p2.waitForSelector('body[data-ready="1"]');
 ok(await p2.evaluate(()=>curView==='today'),'device with logged data → Today, no onboarding');
 await p2.click('.nav [data-nav="coach"]');await p2.waitForTimeout(300);ok(await p2.$('#coachTop [data-obstart]'),'Coach offers "Set up" instead');
 ok(!errs.length,'no console errors '+JSON.stringify(errs));
 await b.close();console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
