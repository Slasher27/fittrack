// Train together: partners by exact email (request → accept), invites for today's workout,
// receiving on Home/Train, starting from your own history, results after finishing, the
// "Day B, with Sam" view, and hostile rows from the other person (cleaned and escaped).
// The fake Supabase keeps `partners` and `together` in memory and enforces the same rules as
// the triggers in supabase-schema.sql (stamped sender, accepted partners only, own side only).
const {chromium}=require('playwright');const APP=process.env.APP||'http://localhost:8099/index.html';const SB='https://mock.supabase.co';
let pass=0,fail=0;const ok=(c,m)=>{if(c){pass++;console.log('  ✓',m);}else{fail++;console.log('  ✗',m);}};
const partners=[],together=[];let seq=0;
const today=(()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');})();
const pick=(row,sel)=>{if(!sel||sel==='*')return row;const o={};for(const k of sel.split(','))o[k]=row[k];return o;};
function mockFor(email){return route=>{const req=route.request();const u=new URL(req.url());const path=u.pathname,m=req.method();
  const json=(s,b)=>route.fulfill({status:s,contentType:'application/json',body:JSON.stringify(b)});
  if(path.startsWith('/auth/v1/token'))return json(200,{access_token:'acc-'+email,refresh_token:'r-'+email,expires_in:3600,user:{id:'uid-'+email,email}});
  const idEq=(u.searchParams.get('id')||'').replace(/^eq\./,'');
  if(path==='/rest/v1/partners'){
    if(m==='GET')return json(200,partners.filter(r=>r.from_email===email||r.to_email===email).map(r=>pick(r,u.searchParams.get('select'))));
    if(m==='POST'){const b=req.postDataJSON();const to=String(b.to_email||'').trim().toLowerCase();
      if(to===email)return json(400,{message:'CANNOT_PARTNER_YOURSELF'});
      if(partners.some(r=>r.from_email===email&&r.to_email===to))return json(409,{message:'duplicate'});
      partners.push({id:'p'+(++seq),from_email:email,to_email:to,status:'pending',created_at:new Date().toISOString()});return json(201,[]);}
    if(m==='PATCH'){const r=partners.find(x=>x.id===idEq);const b=req.postDataJSON();
      if(!r||r.to_email!==email||r.status!=='pending'||!['accepted','declined'].includes(b.status)||Object.keys(b).some(k=>k!=='status'))return json(400,{message:'refused'});
      r.status=b.status;return json(204,{});}
  }
  if(path==='/rest/v1/together'){
    const mine=r=>r.from_email===email||r.to_email===email;
    if(m==='GET'){const day=(u.searchParams.get('day')||'').replace(/^eq\./,''),ins=(u.searchParams.get('id')||'').match(/^in\.\((.*)\)$/);
      return json(200,together.filter(r=>mine(r)&&(!day||r.day===day)&&(!ins||ins[1].split(',').includes(r.id))).map(r=>pick(r,u.searchParams.get('select'))));}
    if(m==='POST'){const b=req.postDataJSON();const to=String(b.to_email||'').trim().toLowerCase();
      const linked=partners.some(p=>p.status==='accepted'&&((p.from_email===email&&p.to_email===to)||(p.to_email===email&&p.from_email===to)));
      if(!linked)return json(400,{message:'NOT_A_PARTNER'});
      const row={id:'t'+(++seq),from_email:email,to_email:to,day:b.day,workout:b.workout,status:'pending',from_result:null,to_result:null,created_at:new Date().toISOString()};together.push(row);return json(201,[row]);}
    if(m==='PATCH'){const r=together.find(x=>x.id===idEq);const b=req.postDataJSON();if(!r)return json(404,{});
      if(r.from_email===email){if(Object.keys(b).some(k=>k!=='from_result'))return json(400,{message:'SENDER_WRITES_ONLY_FROM_RESULT'});r.from_result=b.from_result;return json(204,{});}
      if(r.to_email===email){if('from_result'in b)return json(400,{message:'no'});
        if(b.status&&b.status!==r.status&&!(r.status==='pending'&&['started','declined'].includes(b.status)))return json(400,{message:'BAD_STATUS_CHANGE'});
        if(b.status)r.status=b.status;if('to_result'in b){if(r.status!=='started')return json(400,{message:'RESULT_NEEDS_STARTED'});r.to_result=b.to_result;}return json(204,{});}
      return json(403,{});}
  }
  if(path.startsWith('/rest/v1/plan_shares'))return json(200,[]);
  if(path.startsWith('/rest/v1/records'))return json(m==='POST'?201:200,[]);
  return json(404,{});};}
async function fresh(b,email){const ctx=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});const p=await require('./dlg')(await ctx.newPage());const errs=[];
  p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text()))errs.push(m.text());});
  p.on('dialog',d=>d.accept());
  await p.route('**/app/config.js',r=>r.fulfill({contentType:'application/javascript',body:`export const CONFIG={supabaseUrl:'${SB}',supabaseKey:'k'};`}));
  await p.route(SB+'/**',mockFor(email));
  await p.goto(APP);await p.waitForSelector('#view-auth:not(.hidden)');await p.fill('#authEmail',email);await p.fill('#authPass','password123');await p.click('#authSubmit');await p.waitForSelector('body[data-ready="1"]');
  await p.evaluate(async()=>{await idbPut('measurements',{id:'m1',date:todayStr(),weight:80},true);if(curView==='onboard')go('today');});
  return{p,errs,ctx};}
const wt=ms=>new Promise(r=>setTimeout(r,ms));
// finish the open session: tick the first exercise's sets with the given numbers, then Finish (the "sets not done" question is accepted)
async function logAndFinish(p,kg,reps){
  await p.evaluate(([kg,reps])=>{const ex=SES.session.exercises[0];ex.sets.forEach(s=>{s.weight=String(kg);s.reps=String(reps);s.done=true;});renderSes();},[kg,reps]);
  await p.click('#sesFinish');await wt(700);}
(async()=>{
 const b=await chromium.launch();
 const A=await fresh(b,'owner@x.com'),B=await fresh(b,'sam@x.com');const p=A.p,q=B.p;
 // their own histories: the owner squats 60 kg, Sam 100 kg
 const past=(kg,id)=>`(async()=>{await idbPut('workouts',{id:'${id}',date:'2026-01-05',dayKey:'X',title:'Old',planId:'old',ts:1,exercises:[{name:'Back Squat',mode:'reps',sets:[{weight:'${kg}',reps:'5',done:true},{weight:'${kg}',reps:'5',done:true}]}]},true);})()`;
 await p.evaluate(past(60,'wa'));await q.evaluate(past(100,'wb'));

 console.log('A. adding a partner by exact email');
 await p.evaluate(()=>go('train'));await p.waitForSelector('[data-togopen]');
 ok(await p.$eval('[data-togopen]',x=>x.textContent.trim()==='Train together'&&x.classList.contains('btn-quiet')),'Train hero has a quiet "Train together" button');
 await p.click('[data-togopen]');await p.waitForSelector('#togPeople [data-togadd]');
 ok(/Day A — Lower \+ Push · today/.test(await p.textContent('#modalRoot .sh-sub')),'sheet subtitle names today\'s workout');
 ok(/No training partners yet/.test(await p.textContent('#togPeople'))&&await p.$$eval('#modalRoot .btn',x=>x.length)===1,'no partners: one main button, Add a training partner');
 await p.click('#togPeople [data-togadd]');await p.waitForSelector('#togAsk');
 await p.fill('#togEmail','owner@x.com');await p.click('#togAsk');await wt(150);
 ok(/your own email/.test(await p.textContent('#togErr'))&&await p.$eval('#togEmail',i=>i.getAttribute('aria-invalid')==='true'),'own email refused inline');
 await p.fill('#togEmail','  Sam@X.com ');await p.click('#togAsk');await p.waitForSelector('#togPeople .togrow');
 ok(partners.length===1&&partners[0].from_email==='owner@x.com'&&partners[0].to_email==='sam@x.com'&&partners[0].status==='pending','partner request stored (trimmed, lower-cased, pending)');
 ok(/Waiting for Sam to accept you as a partner/.test(await p.textContent('#togPeople')),'back on the sheet: "Waiting for Sam to accept"');
 await p.click('#togPeople [data-togadd]');await p.waitForSelector('#togAsk');await p.fill('#togEmail','sam@x.com');await p.click('#togAsk');await wt(150);
 ok(/already asked Sam/.test(await p.textContent('#togErr'))&&partners.length===1,'asking twice is refused');
 await p.evaluate(()=>closeModal());

 console.log('B. Sam accepts on Home');
 await q.evaluate(()=>{TOG.at=0;go('today');});await q.waitForSelector('#todayTog [data-togyes]');
 ok(/Owner wants to train with you/.test(await q.textContent('#todayTog')),'Home tile: "Owner wants to train with you"');
 await q.click('#todayTog [data-togyes]');await wt(400);
 ok(partners[0].status==='accepted'&&!(await q.$('#todayTog [data-togyes]')),'accepted; the tile goes');

 console.log('C. owner invites Sam to today\'s workout');
 await p.evaluate(()=>{TOG.at=0;});await p.click('[data-togopen]');await p.waitForSelector('#togSend');
 ok(await p.$eval('[data-togpick="sam@x.com"]',x=>x.getAttribute('aria-pressed')==='true'&&/Not yet/.test(x.textContent)),'Sam listed, ticked, "Not yet"');
 ok((await p.textContent('#togSend')).trim()==='Invite Sam','main button names who: "Invite Sam"');
 await p.click('[data-togpick="sam@x.com"]');await wt(100);
 ok(await p.$eval('#togSend',x=>x.disabled&&/Tick who/.test(x.textContent)),'unticking disables the button');
 await p.click('[data-togpick="sam@x.com"]');await wt(100);await p.click('#togSend');await wt(500);
 const inv=together[0];
 ok(together.length===1&&inv.to_email==='sam@x.com'&&inv.from_email==='owner@x.com'&&inv.day===today&&inv.workout.title==='Day A — Lower + Push'&&inv.workout.ex.length===7&&inv.workout.ex[0].name==='Back Squat','invite row: today, cleaned day (title + 7 exercises)');
 ok(!('from_name' in inv)&&!('fromName' in inv.workout),'no client-supplied name is sent');
 ok(await p.evaluate(async()=>(await idbGet('kv','togSent')).v.list[0].email==='sam@x.com'),'sent invite remembered on this device');
 ok(/With Sam today/.test(await p.textContent('#trainBody .hero2-s')),'Train hero: "With Sam today"');

 console.log('D. a hostile invite and Sam\'s Home');
 const X='<img src=x onerror="window.__pwn=1">';
 together.push({id:'evil1',from_email:'owner@x.com',to_email:'sam@x.com',day:today,status:'pending',from_result:null,to_result:null,
   workout:{title:X,ex:[{name:'Back Squat '+X,mode:'reps',tgt:{sets:1e9,reps:{min:-5,max:1e9}},rest:X},{name:X,mode:'zzz'},null,'x',{mode:'reps'}],fromName:'Mallory'}});
 await q.evaluate(()=>{window.__pwn=0;TOG.at=0;go('today');});await q.waitForSelector('#todayTog [data-togstart="'+inv.id+'"]');await wt(300);
 const home=await q.textContent('#todayTog');
 ok(/Owner invited you to do Day A — Lower \+ Push today/.test(home)&&/7 exercises · you log your own sets/.test(home),'Home invite tile: who, which workout, 7 exercises');
 ok(await q.$eval('#todayTog .togtile .btn',x=>x.textContent.trim()==='Start together')&&await q.$eval('#todayTog .togtile .btn-quiet',x=>x.textContent.trim()==='Not today'),'"Start together" main, "Not today" quiet');
 ok(/With Owner today/.test(await q.textContent('#todayNext')),'Next workout tile: "With Owner today"');
 ok(await q.evaluate(()=>window.__pwn===0&&!document.querySelector('#todayTog img'))&&home.includes('<img'),'hostile title shown as text, nothing runs');
 ok(!/Mallory/.test(home),'a name in the payload is ignored (name comes from the stamped email)');
 const ev=await q.evaluate(async()=>(await togIncoming()).find(v=>v.id==='evil1'));
 ok(ev&&ev.ex.length===2&&ev.ex[0].tgt.sets===20&&ev.ex[0].tgt.reps.min===1&&ev.ex[0].tgt.reps.max===200&&ev.ex[0].rest===undefined&&ev.ex[1].mode==='reps'&&ev.ex.every(e=>e.name.length<=80),'hostile exercises rebuilt: numbers in range, junk dropped');
 await q.click('#todayTog [data-togno="evil1"]');await wt(400);
 ok(together.find(r=>r.id==='evil1').status==='declined'&&!(await q.$('#todayTog [data-togno="evil1"]')),'"Not today" declines it and the tile goes');
 await q.evaluate(()=>go('train'));await q.waitForSelector('#trainBody [data-togstart]');
 ok(/Train together · Owner invited you/.test(await q.textContent('#trainBody .hero2'))&&await q.$$eval('#trainBody .hero2 .btn',x=>x.length)===1,'Train hero shows the invite with one main button');

 console.log('E. Sam starts together: his own recorder, his own weights');
 await q.click('#trainBody [data-togstart="'+inv.id+'"]');await q.waitForSelector('#view-session:not(.hidden) #woSave');
 const ses=await q.evaluate(()=>({t:SES.session.together,names:SES.session.exercises.map(e=>e.name),w:SES.session.exercises[0].sets[0].weight,n:SES.session.exercises[0].sets.length,title:SES.session.title}));
 ok(ses.t.role==='to'&&ses.t.ids[0]===inv.id&&ses.t.with[0]==='owner@x.com','session carries the invite id and partner');
 ok(ses.names.length===7&&ses.names[0]==='Back Squat'&&ses.title==='Day A — Lower + Push','session built from the cleaned exercises');
 ok(ses.w==='100'&&ses.n===4,'prefilled from HIS last Back Squat (100 kg), plan sets kept (4)');
 ok(inv.status==='pending','invite not marked started merely by opening');
 await q.fill('#view-session .setrow.active input[data-f="weight"]','100');await wt(600); // the first input saves the draft
 await q.click('#sesBack');await q.evaluate(()=>go('today'));await wt(300);
 ok(!(await q.$('#todayTog [data-togstart="'+inv.id+'"]')),'while its unfinished workout exists the invite tile hides');
 await q.evaluate(()=>resumeDraft());await q.waitForSelector('#view-session:not(.hidden) #woSave');
 await logAndFinish(q,102.5,5);
 ok(inv.status==='started'&&inv.to_result&&inv.to_result.sets===4&&inv.to_result.ex[0].name==='Back Squat'&&inv.to_result.ex[0].sets[0].w===102.5&&inv.to_result.ex[0].sets[0].r===5,'finish: status started + his result in one PATCH');
 ok(inv.from_result===null,'his app never wrote the owner\'s side');
 ok(await q.evaluate(async()=>!((await idbGet('kv','togQueue')).v.length)),'result queue empty after sending');
 ok(await q.$('#trainBody [data-togdone]'),'finish summary links to "See how you did together"');
 await q.click('#trainBody [data-togdone]');await q.waitForSelector('#view-togdone:not(.hidden)');await wt(300);
 ok((await q.textContent('#tdTitle'))==='Day A — Lower + Push, with Owner','title: "Day A — Lower + Push, with Owner"');
 ok(/Waiting for Owner to finish/.test(await q.textContent('#tdBody'))&&!(await q.$('.togexrow')),'before the owner finishes: "Waiting for Owner to finish", no comparison');

 console.log('F. owner does the workout and finishes');
 await p.evaluate(()=>go('train'));await p.click('#trainBody [data-startday]');await p.waitForSelector('#view-session:not(.hidden) #woSave');
 ok(await p.evaluate(id=>SES.session.together&&SES.session.together.role==='from'&&SES.session.together.ids.join()===id,inv.id),'his session remembers the invite');
 await logAndFinish(p,60,5);
 ok(inv.from_result&&inv.from_result.ex[0].sets[0].w===60&&inv.status==='started','owner\'s result written to from_result only');
 await p.evaluate(()=>go('history'));await p.waitForSelector('#histBody [data-togdone]');
 ok(/Day A — Lower \+ Push, with Sam/.test(await p.textContent('#histBody [data-togdone]')),'History row: "…, with Sam"');
 await p.click('#histBody [data-togdone]');await p.waitForSelector('#view-togdone:not(.hidden) .togexrow');
 const td=await p.textContent('#tdBody');
 ok(/you both finished/.test(await p.textContent('#tdSub')),'"you both finished"');
 ok(await p.$$eval('.togtiles .dtile',x=>x.length)===2&&/You/.test(td)&&/Sam/.test(td)&&/4 sets/.test(td),'tiles: You and Sam with sets');
 ok(/You: 60 kg × 5, 5, 5, 5/.test(td)&&/Sam: 102.5 kg × 5, 5, 5, 5/.test(td),'Exercise by exercise: "You: 60 kg × 5, 5, 5, 5 · Sam: 102.5 kg × 5, 5, 5, 5"');
 ok(/Sam: not done/.test(td),'an exercise Sam did not log reads "not done"');
 await p.setViewportSize({width:320,height:700});await wt(200);
 ok(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth),'no sideways scroll at 320 px');
 await p.setViewportSize({width:390,height:844});
 ok(await p.evaluate(async()=>!JSON.stringify(await idbGetAll('workouts')).includes('102.5')),'Sam\'s numbers never enter the owner\'s workouts');
 await p.click('#tdBody [data-openwo]');await p.waitForSelector('#view-session:not(.hidden)');await p.click('#sesBack');await wt(300);
 ok(await p.evaluate(()=>curView==='togdone'),'Open my workout → Back returns to the comparison');
 await p.click('#tdBack');await wt(200);ok(await p.evaluate(()=>curView==='history'),'Back from the comparison returns to History');

 console.log('G. a hostile result from the other side');
 inv.from_result={sets:1e12,prs:'<b>x</b>',mins:-4,ex:[{name:'Back Squat',mode:'reps',sets:[{w:1e9,r:5},{w:X,r:X}]},{name:X,sets:'nope'},null]};
 await q.evaluate(()=>{window.__pwn=0;go('togdone');});await q.waitForSelector('#view-togdone .togexrow');await wt(200);
 const tq=await q.textContent('#tdBody');
 ok(await q.evaluate(()=>window.__pwn===0&&!document.querySelector('#tdBody img')),'hostile result rendered as text, nothing runs');
 ok(/999 sets/.test(tq)&&/0 PBs/.test(tq)&&/Owner: 1000 kg × 5, 0 kg × 0|Owner: 1000 kg × 5, 0 reps|Owner: 1000 kg × 5/.test(tq),'numbers forced into range');

 console.log('H. offline: tiles hide, nothing breaks');
 together.push({id:'t-late',from_email:'owner@x.com',to_email:'sam@x.com',day:today,status:'pending',workout:{title:'Late one',ex:[{name:'Bench Press',mode:'reps',tgt:{sets:3,reps:{min:5,max:5}}}]}});
 await q.evaluate(()=>{TOG.at=0;go('today');});await q.waitForSelector('#todayTog [data-togstart="t-late"]');
 await B.ctx.setOffline(true);await q.evaluate(()=>{window.dispatchEvent(new Event('offline'));go('today');});await wt(400);
 ok(await q.$eval('#todayTog',x=>x.innerHTML==='')&&!/With Owner/.test(await q.textContent('#todayNext')),'offline: no invite tile');
 await q.evaluate(()=>go('train'));await wt(300);ok(!(await q.$('#trainBody [data-togstart]')),'offline: Train hero is the normal one');
 await B.ctx.setOffline(false);
 ok(!A.errs.length&&!B.errs.length,'no console errors '+JSON.stringify([...A.errs,...B.errs]));
 await b.close();console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
