// Train together: partners by exact email (request → accept, names you choose, remove, withdraw,
// declined stays declined), invites for today's workout, receiving on Home/Train, starting from
// your own history, results after finishing, the "Day A, with Sam" view, and hostile rows from
// the other person (cleaned and escaped, prototype-key names dropped), token refresh / retry.
// The fake Supabase keeps `partners` and `together` in memory and enforces the same rules as the
// triggers + RLS in supabase-schema.sql (stamped sender, identity by account id, accepted partners
// only, one invite per pair per day, own side only, restricted deletes).
const {chromium}=require('playwright');const APP=process.env.APP||'http://localhost:8099/index.html';const SB='https://mock.supabase.co';
let pass=0,fail=0;const ok=(c,m)=>{if(c){pass++;console.log('  ✓',m);}else{fail++;console.log('  ✗',m);}};
const partners=[],together=[];let seq=0;const calls={partnerPatch:0,togetherPatch:0};let fail401=0;
const today=(()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');})();
const pick=(row,sel)=>{if(!sel||sel==='*')return row;const o={};for(const k of sel.split(','))o[k]=row[k];return o;};
const U=e=>'uid-'+e;
function mockFor(email){const uid=U(email);return route=>{const req=route.request();const u=new URL(req.url());const path=u.pathname,m=req.method();
  const json=(s,b)=>route.fulfill({status:s,contentType:'application/json',body:JSON.stringify(b)});
  if(path.startsWith('/auth/v1/token'))return json(200,{access_token:'acc-'+email,refresh_token:'r-'+email,expires_in:3600,user:{id:uid,email}});
  const idEq=(u.searchParams.get('id')||'').replace(/^eq\./,'');
  if(path==='/rest/v1/partners'){
    const unanswered=r=>!r.to_user&&r.status==='pending'&&r.to_email===email;
    if(m==='GET')return json(200,partners.filter(r=>r.from_user===uid||r.to_user===uid||unanswered(r)).map(r=>pick(r,u.searchParams.get('select'))));
    if(m==='POST'){const b=req.postDataJSON();const to=String(b.to_email||'').trim().toLowerCase();
      if(to===email)return json(400,{message:'CANNOT_PARTNER_YOURSELF'});
      if(partners.some(r=>r.from_user===uid&&r.to_email===to))return json(409,{message:'duplicate'});
      partners.push({id:'p'+(++seq),from_user:uid,from_email:email,to_email:to,to_user:null,status:'pending',created_at:new Date().toISOString()});return json(201,[]);}
    if(m==='PATCH'){calls.partnerPatch++;const r=partners.find(x=>x.id===idEq);const b=req.postDataJSON();
      if(!r||!unanswered(r))return json(204,{}); // RLS: not yours to answer → nothing changes
      if(!['accepted','declined'].includes(b.status)||Object.keys(b).some(k=>k!=='status'))return json(400,{message:'refused'});
      r.status=b.status;r.to_user=uid;return json(204,{});}
    if(m==='DELETE'){const i=partners.findIndex(x=>x.id===idEq);const r=partners[i];
      if(r&&(r.to_user===uid||unanswered(r)||(r.from_user===uid&&r.status!=='declined')))partners.splice(i,1);return json(204,{});}
  }
  if(path==='/rest/v1/together'){
    const mine=r=>r.from_user===uid||r.to_user===uid;
    if(m==='GET'){const day=(u.searchParams.get('day')||'').replace(/^eq\./,''),ins=(u.searchParams.get('id')||'').match(/^in\.\((.*)\)$/);
      return json(200,together.filter(r=>mine(r)&&(!day||r.day===day)&&(!ins||ins[1].split(',').includes(r.id))).map(r=>pick(r,u.searchParams.get('select'))));}
    if(m==='POST'){const b=req.postDataJSON();const to=String(b.to_email||'').trim().toLowerCase();
      const p=partners.find(p=>p.id===b.partner_id&&p.status==='accepted'&&p.to_user&&(p.from_user===uid||p.to_user===uid)); // the partnership the sender names, by id
      if(!p)return json(400,{message:'NOT_A_PARTNER'});const other=p.from_user===uid?p.to_user:p.from_user;
      if(together.some(r=>r.from_user===uid&&r.to_user===other&&r.day===b.day))return json(409,{message:'duplicate key'});
      const row={id:'t'+(++seq),from_user:uid,to_user:other,from_email:email,to_email:p.from_user===uid?p.to_email:p.from_email,day:b.day,plan_id:b.plan_id,day_key:b.day_key,workout:b.workout,status:'pending',from_result:null,to_result:null,created_at:new Date().toISOString()};together.push(row);return json(201,[row]);}
    if(m==='PATCH'){calls.togetherPatch++;if(fail401>0){fail401--;return json(401,{message:'JWT expired'});}
      const r=together.find(x=>x.id===idEq);const b=req.postDataJSON();const back=()=>json(200,[r]);if(!r)return json(200,[]); // PostgREST: no visible row → empty list
      if(r.from_user===uid){if(Object.keys(b).some(k=>k!=='from_result'))return json(400,{message:'SENDER_WRITES_ONLY_FROM_RESULT'});r.from_result=b.from_result;return back();}
      if(r.to_user===uid){if('from_result'in b)return json(400,{message:'no'});
        if(b.status&&b.status!==r.status&&!(r.status==='pending'&&['started','declined'].includes(b.status)))return json(400,{message:'BAD_STATUS_CHANGE'});
        if(b.status)r.status=b.status;if('to_result'in b){if(r.status!=='started')return json(400,{message:'RESULT_NEEDS_STARTED'});r.to_result=b.to_result;}return back();}
      return json(200,[]);}
    if(m==='DELETE'){const i=together.findIndex(x=>x.id===idEq);if(i>=0&&together[i].from_user===uid&&together[i].status==='pending')together.splice(i,1);return json(204,{});}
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
async function logAndFinish(p,kg,reps){ // tick the first exercise's sets, then Finish (the "sets not done" question is accepted)
  await p.evaluate(([kg,reps])=>{const ex=SES.session.exercises[0];ex.sets.forEach(s=>{s.weight=String(kg);s.reps=String(reps);s.done=true;});renderSes();},[kg,reps]);
  await p.click('#sesFinish');await wt(700);}
(async()=>{
 const b=await chromium.launch();
 const A=await fresh(b,'owner@x.com'),B=await fresh(b,'sam@x.com');const p=A.p,q=B.p;
 const past=(kg,id)=>`(async()=>{await idbPut('workouts',{id:'${id}',date:'2026-01-05',dayKey:'X',title:'Old',planId:'old',ts:1,exercises:[{name:'Back Squat',mode:'reps',sets:[{weight:'${kg}',reps:'5',done:true},{weight:'${kg}',reps:'5',done:true}]}]},true);})()`;
 await p.evaluate(past(60,'wa'));await q.evaluate(past(100,'wb'));

 console.log('A. adding a partner by exact email');
 await p.evaluate(()=>go('train'));await p.waitForSelector('[data-togopen]');
 ok(await p.$eval('[data-togopen]',x=>x.textContent.trim()==='Train together'&&x.classList.contains('btn-quiet')),'Train hero has a quiet "Train together" button');
 await p.click('[data-togopen]');await p.waitForSelector('#togPeople [data-togadd]');
 ok(/Day A — Lower \+ Push · today/.test(await p.textContent('#modalRoot .sh-sub')),'sheet subtitle names today\'s workout');
 ok(/No training partners yet/.test(await p.textContent('#togPeople'))&&await p.$$eval('#modalRoot .btn',x=>x.length)===1,'no partners: one main button, Add a training partner');
 await p.click('#togPeople [data-togadd]');await p.waitForSelector('#togAsk');
 await p.keyboard.press('Escape');await wt(200);
 ok(await p.$('#togPeople'),'Esc on "Add a training partner" goes back to the invite sheet');
 await p.waitForSelector('#togPeople [data-togadd]');await p.click('#togPeople [data-togadd]');await p.waitForSelector('#togAsk');
 await p.fill('#togEmail','owner@x.com');await p.click('#togAsk');await wt(150);
 ok(/your own email/.test(await p.textContent('#togErr'))&&await p.$eval('#togEmail',i=>i.getAttribute('aria-invalid')==='true'),'own email refused inline');
 await p.fill('#togEmail','  Sam@X.com ');await p.fill('#togCall','Sammy');await p.click('#togAsk');await p.waitForSelector('#togPeople .togrow');
 ok(partners.length===1&&partners[0].from_email==='owner@x.com'&&partners[0].to_email==='sam@x.com'&&partners[0].status==='pending'&&!partners[0].to_user,'partner request stored (trimmed, lower-cased, pending, not yet bound to an account)');
 ok(/Waiting for Sammy to accept you as a partner/.test(await p.textContent('#togPeople'))&&/sam@x\.com/.test(await p.textContent('#togPeople')),'"Waiting for Sammy to accept" under the name you chose, email shown');
 ok(await p.evaluate(()=>SYNCED_KV.has('partnerNames'))&&await p.evaluate(async()=>(await idbGet('kv','partnerNames')).v['sam@x.com']==='Sammy'),'the name lives in your own synced kv');
 await p.click('#togPeople [data-togadd]');await p.waitForSelector('#togAsk');await p.fill('#togEmail','sam@x.com');await p.click('#togAsk');await wt(150);
 ok(/already asked Sammy/.test(await p.textContent('#togErr'))&&partners.length===1,'asking twice is refused');
 await p.evaluate(()=>closeModal());

 console.log('B. Sam accepts on Home (double tap sends one answer) and names him');
 await q.evaluate(()=>{TOG.at=0;go('today');});await q.waitForSelector('#todayTog [data-togyes]');
 const askTile=await q.textContent('#todayTog');
 ok(/Train together/.test(askTile)&&/Owner wants to train with you/.test(askTile)&&/only see each other’s workouts you do together/.test(askTile),'Home request tile: label, who, one line about privacy');
 ok(await q.$eval('#todayTog [data-togyes]',x=>x.classList.contains('btn'))&&await q.$eval('#todayTog [data-togdecline]',x=>x.classList.contains('btn-quiet')),'Accept is the main button, Decline quiet');
 q.once('dialog',d=>d.accept('Olly'));
 await q.evaluate(()=>{const id=document.querySelector('[data-togyes]').dataset.togyes;togAnswer(id,'accepted');togAnswer(id,'accepted');});await wt(900);
 ok(calls.partnerPatch===1&&partners[0].status==='accepted'&&partners[0].to_user==='uid-sam@x.com','accepted once; the row is now bound to Sam\'s account');
 ok(await q.evaluate(()=>togName('owner@x.com')==='Olly'),'Sam calls him "Olly"');
 ok(!(await q.$('#todayTog [data-togyes]')),'the tile goes');
 partners.push({id:'p-other',from_user:U('mallory@x.com'),from_email:'mallory@x.com',to_email:'sam@x.com',to_user:'uid-someone-else',status:'pending'});
 ok(await q.evaluate(async()=>{TOG.at=0;await togLoad(true);return !togPartners().asking.length;}),'a request to sam@x.com bound to another account is not shown');
 partners.pop();

 console.log('C. owner invites Sam; status, withdraw, once a day');
 await p.evaluate(()=>{TOG.at=0;});await p.click('[data-togopen]');await p.waitForSelector('#togSend');
 ok(await p.$eval('[data-togpick="sam@x.com"]',x=>x.getAttribute('aria-pressed')==='true'&&/First time together/.test(x.textContent)),'Sammy listed, ticked, "First time together"');
 ok((await p.textContent('#togSend')).trim()==='Invite Sammy','main button names who: "Invite Sammy"');
 await p.click('[data-togpick="sam@x.com"]');await wt(150);
 ok(await p.$eval('#togSend',x=>x.disabled&&/Tick who/.test(x.textContent)),'unticking disables the button');
 await p.click('[data-togpick="sam@x.com"]');await wt(150);await p.click('#togSend');await wt(600);
 let inv=together[0];
 ok(together.length===1&&inv.to_user==='uid-sam@x.com'&&inv.from_email==='owner@x.com'&&inv.day===today&&inv.plan_id==='plan-default'&&inv.day_key==='A'&&inv.workout.title==='Day A — Lower + Push'&&inv.workout.ex.length===7,'invite row: today, Sam\'s account, plan + day, cleaned day');
 ok(!('fromName' in inv.workout),'no client-supplied name is sent');
 ok(/with Sammy today/.test(await p.textContent('#trainBody .hero2-s'))&&(await p.textContent('#trainBody [data-togopen]')).trim()==='Invited: Sammy','Train hero: "· with Sammy today", button "Invited: Sammy"');
 await p.click('[data-togopen]');await p.waitForSelector('[data-togwithdraw]');
 ok(/Invited today\. Waiting for Sammy/.test(await p.textContent('#togPeople')),'the sheet shows the invite\'s status');
 await p.click('[data-togwithdraw]');await p.waitForSelector('#togPeople [data-togpick]');
 ok(together.length===0,'Withdraw deletes the pending invite');
 await p.click('[data-togpick="sam@x.com"]');await wt(150);await p.click('#togSend');await wt(600);inv=together[0];
 ok(together.length===1,'invited again');
 await p.evaluate(async()=>{await idbDel('kv','togSent');TOG.rows=[];});await p.click('[data-togopen]');await p.waitForSelector('#togPeople');await wt(400);
 await p.evaluate(()=>{TOG.rows=[];togPick=new Set(['sam@x.com']);togPick.init=true;return togPaintInvite();});await p.waitForSelector('#togSend:not([disabled])');await p.click('#togSend');await wt(600);
 ok(together.length===1&&/already invited today/.test(await p.textContent('#toast')),'a second invite the same day is refused (409) and said so');
 ok(await p.evaluate(async()=>(await togSent('plan-default','A')).length===1),'the link to the invite comes from the server row, even with this device\'s note gone');

 console.log('D. hostile invites and Sam\'s Home');
 const X='<img src=x onerror="window.__pwn=1">';
 const evil=id=>({id,from_user:U('mallory@x.com'),to_user:U('sam@x.com'),from_email:'mallory@x.com',to_email:'sam@x.com',day:today,status:'pending',from_result:null,to_result:null,
   workout:{title:X,ex:[{name:'Back Squat '+X,mode:'reps',tgt:{sets:1e9,reps:{min:-5,max:1e9}},rest:X},{name:X,mode:'zzz'},{name:'constructor'},{name:'__proto__'},{name:'toString'},{name:'hasOwnProperty'},null,'x',{mode:'reps'}],fromName:'Eve'}});
 together.push(evil('evil1'),evil('evil2'),evil('evil3'));
 await q.evaluate(()=>{window.__pwn=0;TOG.at=0;go('today');});await q.waitForSelector('#todayTog [data-togstart="'+inv.id+'"]');await wt(300);
 const home=await q.textContent('#todayTog');
 ok(/Olly invited you to do Day A — Lower \+ Push today/.test(home)&&/7 exercises · you log your own sets/.test(home),'Home invite tile: who (your name for him), which workout, 7 exercises');
 ok(await q.$$eval('#todayTog .togtile',x=>x.length)===3,'at most 3 invite tiles');
 await q.setViewportSize({width:320,height:700});await wt(200);
 ok(await q.$$eval('#todayTog .togtile',x=>x.filter(e=>e.offsetParent).length)===1&&/2 more: Mallory invited you to train/.test(await q.$eval('#todayTog .togmorerow',x=>x.offsetParent?x.textContent:'')),'320 px: the first invite in full, the rest as one row');
 await q.setViewportSize({width:390,height:844});
 ok(await q.$eval('#todayTog .togtile .btn',x=>x.textContent.trim()==='Start together')&&await q.$eval('#todayTog .togtile .btn-quiet',x=>x.textContent.trim()==='Not today'),'"Start together" main, "Not today" quiet');
 ok(/Next workout/.test(await q.textContent('#todayNext'))&&!!(await q.$('#todayNext [data-startday]')),'Home keeps Sam\'s own Next workout tile');
 ok(await q.evaluate(()=>window.__pwn===0&&!document.querySelector('#todayTog img'))&&home.includes('<img'),'hostile title shown as text, nothing runs');
 ok(!/Eve/.test(home)&&/Mallory invited you/.test(home),'a name in the payload is ignored (the stamped email names the sender)');
 const ev=await q.evaluate(async()=>{const l=TOG.rows.filter(r=>r.id==='evil1');return l.length?togCleanWorkout(l[0].workout):null;});
 ok(ev&&ev.ex.length===2&&ev.ex[0].tgt.sets===20&&ev.ex[0].tgt.reps.min===1&&ev.ex[0].tgt.reps.max===200&&ev.ex[0].rest===undefined&&ev.ex[1].mode==='reps','hostile exercises rebuilt: numbers in range, junk dropped');
 ok(await q.evaluate(()=>['constructor','__proto__','toString','hasOwnProperty','Constructor'].every(n=>cleanPlanEx({name:n})===null)&&exFind('constructor')===null&&exFind('__proto__')===null&&exFind('toString')===null&&togCleanResult({ex:[{name:'constructor',sets:[]},{name:'__proto__',sets:[]}]}).ex.length===0),'prototype-key names are dropped everywhere; exFind ignores them');
 ok(await q.evaluate(()=>cleanSharedPlan({days:{A:{ex:[{name:'constructor'},{name:'Circuit',mode:'rounds',tgt:{rounds:2},items:[{name:'__proto__',reps:5},{name:'Burpee',reps:5}]}]}}}).days.A.ex.length===1&&cleanSharedPlan({days:{A:{ex:[{name:'Circuit',mode:'rounds',tgt:{rounds:2},items:[{name:'__proto__',reps:5},{name:'Burpee',reps:5}]}]}}}).days.A.ex[0].items.length===1),'shared plans drop them too (exercises and circuit items)');
 await q.click('#todayTog [data-togno="evil1"]');await wt(300);
 ok(!(await q.$('#todayTog [data-togno="evil1"]'))&&/Told Mallory not today/.test(await q.textContent('#toast')),'"Not today" hides the tile at once with an Undo');
 await q.click('#toast .toastbtn');await wt(400);
 ok(!!(await q.$('#todayTog [data-togno="evil1"]'))&&together.find(r=>r.id==='evil1').status==='pending','Undo brings it back; nothing was sent');
 for(const id of ['evil1','evil2','evil3']){await q.click(`#todayTog [data-togno="${id}"]`);await wt(300);}
 ok(await q.evaluate(()=>document.activeElement&&(document.activeElement.id==='dayLabel'||!!document.activeElement.closest('#todayTog'))),'focus moves to the next tile, else the day heading');
 await q.evaluate(()=>togCommitHolds());await wt(500);
 ok(['evil1','evil2','evil3'].every(id=>together.find(r=>r.id===id).status==='declined'),'declines are sent when the Undo runs out');
 await q.evaluate(()=>go('train'));await q.waitForSelector('#trainBody .togtile [data-togstart]');
 ok(!!(await q.$('#trainBody .hero2 [data-startday]'))&&/Olly invited you/.test(await q.textContent('#trainBody .togtile')),'Train keeps Sam\'s own hero; the invite is a tile above it');
 ok(await q.$eval('#trainBody .hero2 [data-startday]',x=>x.classList.contains('btn-quiet'))&&await q.$$eval('#trainBody .btn',x=>x.length)===1&&!(await q.$('#trainBody [data-togopen]')),'while invited: Start together is the only main button; no "Train together" on the hero');

 console.log('E. Sam starts together: his own recorder, his own weights');
 await q.evaluate(()=>{window.__draws=0;const d=window.drawSession;window.drawSession=(...a)=>{window.__draws++;return d(...a);};});
 await q.evaluate(id=>{togStart(id);togStart(id);},inv.id);await q.waitForSelector('#view-session:not(.hidden) #woSave');await wt(300);
 ok(await q.evaluate(()=>window.__draws)===1,'a double tap on Start together opens one workout');
 const ses=await q.evaluate(()=>({t:SES.session.together,names:SES.session.exercises.map(e=>e.name),w:SES.session.exercises[0].sets[0].weight,n:SES.session.exercises[0].sets.length,title:SES.session.title,meta:document.querySelector('#sesMeta').textContent}));
 ok(ses.t.role==='to'&&ses.t.ids[0]===inv.id&&ses.t.with[0]==='owner@x.com','session carries the invite id and partner');
 ok(ses.names.length===7&&ses.names[0]==='Back Squat'&&ses.title==='Day A — Lower + Push','session built from the cleaned exercises (catalog names)');
 ok(ses.w==='100'&&ses.n===4,'prefilled from HIS last Back Squat (100 kg), plan sets kept (4)');
 ok(/with Olly/.test(ses.meta),'recorder header says "with Olly"');
 ok(inv.status==='started'&&!inv.to_result,'starting marks the invite started at once (no result yet)');
 await p.evaluate(()=>{TOG.at=0;go('train');});await wt(400);await p.click('[data-togopen]');await p.waitForSelector('#togPeople .togrow');
 ok(/Sammy is training/.test(await p.textContent('#togPeople'))&&!(await p.$('[data-togwithdraw]')),'the sender sees "Sammy is training" and can no longer withdraw it');
 await p.evaluate(()=>closeModal());
 await q.fill('#view-session .setrow.active input[data-f="weight"]','100');await wt(600);
 await q.click('#sesBack');await q.evaluate(()=>go('today'));await wt(300);
 ok(!(await q.$('#todayTog [data-togstart="'+inv.id+'"]')),'while its unfinished workout exists the invite tile hides');
 await q.evaluate(()=>resumeDraft());await q.waitForSelector('#view-session:not(.hidden) #woSave');
 ok(/Last time: 100 kg for 5, 5/.test(await q.textContent('#view-session .sescard')),'resumed: "Last time" is his own Back Squat, not a previous "together" workout');
 await q.evaluate(()=>{window.__et=window.ensureToken;window.ensureToken=async()=>{throw new Error('offline token');};});
 await logAndFinish(q,102.5,5);
 ok(!inv.to_result&&await q.evaluate(async()=>(await idbGet('kv','togQueue')).v.length===1)&&/once you’re back online/.test(await q.textContent('#toast')),'no fresh token: the result stays queued and he is told');
 await q.evaluate(()=>{window.ensureToken=window.__et;});fail401=1;const before=calls.togetherPatch;
 await q.evaluate(()=>togFlush());
 ok(calls.togetherPatch===before+1&&await q.evaluate(async()=>(await idbGet('kv','togQueue')).v.length===1),'a 401 keeps the job for a retry');
 await q.evaluate(()=>togFlush());
 ok(inv.status==='started'&&inv.to_result&&inv.to_result.sets===4&&inv.to_result.ex[0].sets[0].w===102.5&&inv.to_result.ex[0].sets[0].r===5,'then: status started + his result in one PATCH');
 ok(inv.from_result===null&&await q.evaluate(async()=>!((await idbGet('kv','togQueue')).v.length)),'his app never wrote the owner\'s side; queue empty');
 await q.evaluate(async()=>{await togQueue([{id:'gone-row',body:{to_result:{sets:1}}}]);});
 ok(await q.evaluate(async()=>{const j=(await idbGet('kv','togQueue')).v.find(x=>x.id==='gone-row');return j&&j.tries===1;}),'a result PATCH that changes no row stays queued (and is counted)');
 await q.evaluate(async()=>{await idbPut('kv',{k:'togQueue',v:[]});});
 await q.evaluate(()=>go('train'));await q.waitForSelector('#trainBody [data-togdone]');
 ok(/You trained with Olly today/.test(await q.textContent('#trainBody .hero2-l')),'Train hero after a together workout: "You trained with Olly today"');
 await q.click('#trainBody [data-togdone]');await q.waitForSelector('#view-togdone:not(.hidden)');await wt(500);
 ok((await q.textContent('#tdTitle'))==='Day A, with Olly'&&/Day A — Lower \+ Push · Today/.test(await q.textContent('#tdSub')),'title "Day A, with Olly", full title in the line under it');
 ok(await q.evaluate(()=>document.activeElement&&document.activeElement.id==='tdTitle'),'the title has focus when it opens');
 ok(/Waiting for Olly to finish/.test(await q.textContent('#tdBody'))&&!!(await q.$('[data-togrecheck]'))&&!(await q.$('.togexrow')),'before he finishes: "Waiting for Olly to finish", Check again, no comparison');
 await q.evaluate(async()=>{const w=(await idbGetAll('workouts')).find(x=>x.together);await idbPut('workouts',{...w,id:'oldtog',date:'2026-01-02'},true);togDoneId='oldtog';await renderTogDone();});
 ok(/Olly didn’t log this workout/.test(await q.textContent('#tdBody'))&&!(await q.$('[data-togrecheck]')),'an old invite he never finished: "didn\'t log this workout"');
 await q.evaluate(async()=>{await idbDel('workouts','oldtog');});

 console.log('F. owner does the workout and finishes');
 await p.evaluate(()=>{TOG.at=0;go('train');});await wt(500);await p.click('#trainBody [data-startday]');await p.waitForSelector('#view-session:not(.hidden) #woSave');
 ok(await p.evaluate(id=>SES.session.together&&SES.session.together.role==='from'&&SES.session.together.ids.join()===id,inv.id),'his session remembers the invite');
 await logAndFinish(p,60,5);
 ok(inv.from_result&&inv.from_result.ex[0].sets[0].w===60&&inv.status==='started','owner\'s result written to from_result only');
 await p.evaluate(()=>go('history'));await p.waitForSelector('#histBody [data-togdone]');
 ok(/Day A, with Sammy/.test(await p.textContent('#histBody [data-togdone]')),'History row: "Day A, with Sammy"');
 await p.click('#histBody [data-togdone]');await p.waitForSelector('#view-togdone:not(.hidden) .togexrow');
 const td=await p.textContent('#tdBody');
 ok(/you both finished/.test(await p.textContent('#tdSub'))&&await p.$eval('#tdBack',x=>x.getAttribute('aria-label')==='Back to History'),'"you both finished"; Back says "Back to History"');
 ok(await p.$$eval('.togtiles .dtile',x=>x.length)===2&&/Sammy/.test(td)&&/4 sets/.test(td),'tiles: You and Sammy with sets');
 ok(/You: 60 kg × 5, 5, 5, 5/.test(td)&&/Sammy: 102.5 kg × 5, 5, 5, 5/.test(td),'Exercise by exercise: "You: 60 kg × 5, 5, 5, 5 · Sammy: 102.5 kg × 5, 5, 5, 5"');
 ok(await p.$$eval('.togexrow',x=>x.length)===1&&/Not done by either of you: .*Bench press/i.test(td),'exercises neither did are one line, not rows');
 await p.setViewportSize({width:320,height:700});await wt(200);
 ok(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth&&getComputedStyle(document.querySelector('.togtiles')).gridTemplateColumns.split(' ').length===2),'320 px: two tiles side by side, no sideways scroll');
 await p.setViewportSize({width:390,height:844});
 ok(await p.evaluate(async()=>!JSON.stringify(await idbGetAll('workouts')).includes('102.5')),'Sam\'s numbers never enter the owner\'s workouts');
 await p.click('#tdBody [data-openwo]');await p.waitForSelector('#view-session:not(.hidden)');await p.click('#sesBack');await wt(400);
 ok(await p.evaluate(()=>curView==='togdone'),'Open my workout → Back returns to the comparison');
 await p.click('#tdBack');await wt(500);
 ok(await p.evaluate(()=>curView==='history'&&!!document.activeElement&&document.activeElement.matches('[data-togdone]')),'Back returns to History with focus on the row');
 await p.evaluate(()=>{TOG.at=0;go('train');});await wt(500);await p.click('[data-togopen]');await p.waitForSelector('#togPeople .togrow');
 {const tp=await p.textContent('#togPeople');ok(/Sammy finished/.test(tp),'the sender sees "Sammy finished"');}
 await p.evaluate(()=>closeModal());

 console.log('G. a hostile result from the other side');
 inv.from_result={sets:1e12,prs:'<b>x</b>',mins:-4,ex:[{name:'Back Squat',mode:'reps',sets:[{w:1e9,r:5},{w:X,r:X}]},{name:X,sets:'nope'},{name:'constructor',sets:[{w:1,r:1}]},null]};
 await q.evaluate(async()=>{window.__pwn=0;const w=(await idbGetAll('workouts')).find(x=>x.together);openTogDone(w.id);});await q.waitForSelector('#view-togdone .togexrow');await wt(200);
 const tq=await q.textContent('#tdBody');
 ok(await q.evaluate(()=>window.__pwn===0&&!document.querySelector('#tdBody img')),'hostile result rendered as text, nothing runs');
 ok(/999 sets/.test(tq)&&!/0 PBs/.test(tq)&&/Olly: 1000 kg × 5/.test(tq)&&!/constructor/.test(tq),'numbers forced into range, prototype-key names dropped');

 console.log('H. removing, declined stays declined');
 await p.evaluate(()=>{TOG.at=0;go('train');});await wt(400);await p.click('[data-togopen]');await p.waitForSelector('[data-togremove="sam@x.com"]');
 await p.click('[data-togremove="sam@x.com"]');await wt(800);
 ok(!partners.length&&/No training partners yet/.test(await p.textContent('#togPeople')),'Remove partner (after asking) deletes the partnership');
 await p.click('#togPeople [data-togadd]');await p.waitForSelector('#togAsk');await p.fill('#togEmail','sam@x.com');await p.click('#togAsk');await p.waitForSelector('#togPeople .togrow');
 await q.evaluate(()=>{TOG.at=0;go('today');});await q.waitForSelector('#todayTog [data-togdecline]');await q.click('#todayTog [data-togdecline]');await wt(300);
 await q.evaluate(()=>togCommitHolds());await wt(500);
 ok(partners[0]&&partners[0].status==='declined','Sam declines (sent when the Undo runs out)');
 await p.evaluate(()=>togLoad(true));
 await p.evaluate(()=>{if(document.querySelector('#modalRoot .modal'))closeModal();togCtx=null;togPartnerModal();});await p.fill('#togEmail','sam@x.com');await p.click('#togAsk');await wt(300);
 ok(/declined your request/.test(await p.textContent('#togErr')),'asking again says "Sammy declined your request"');
 ok(await p.evaluate(async()=>{const r=await sb('/rest/v1/partners?id=eq.'+togPartners().declinedMe[0].id,{method:'DELETE'});return r.ok;})&&partners.length===1,'the requester cannot delete a declined request to ask again');
 await p.evaluate(()=>closeModal());

 console.log('I. offline: tiles and the button hide, nothing breaks');
 together.push({id:'t-late',from_user:U('owner@x.com'),to_user:U('sam@x.com'),from_email:'owner@x.com',to_email:'sam@x.com',day:today,status:'pending',workout:{title:'Late one',ex:[{name:'Bench Press',mode:'reps',tgt:{sets:3,reps:{min:5,max:5}}}]}});
 await q.evaluate(()=>{TOG.at=0;go('today');});await q.waitForSelector('#todayTog [data-togstart="t-late"]');
 await B.ctx.setOffline(true);await q.evaluate(()=>{window.dispatchEvent(new Event('offline'));go('today');});await wt(400);
 ok(await q.$eval('#todayTog',x=>x.innerHTML===''),'offline: no invite tile');
 await q.evaluate(()=>go('train'));await wt(300);ok(!(await q.$('#trainBody [data-togstart]'))&&!(await q.$('#trainBody [data-togopen]')),'offline: no invite tile and no Train together button');
 await B.ctx.setOffline(false);
 await q.evaluate(()=>{window.ensureToken=async()=>{const e=new Error('signed out');e.signedOut=true;throw e;};return togLoad(true);});await wt(300);
 ok(await q.evaluate(()=>!document.querySelector('#view-auth').classList.contains('hidden')),'a dead session from a together request returns to the sign-in gate');
 ok(!A.errs.length&&!B.errs.length,'no console errors '+JSON.stringify([...A.errs,...B.errs]));
 await b.close();console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
