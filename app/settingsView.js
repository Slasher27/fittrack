/* ============================ SETTINGS (rebuilt 2026-12-01 from the approved design) ============================
   A full screen of plain rows: You · Account · App · Your data. Everything saves the moment you change it;
   only Daily targets (its own screen) has a Save button. Erasing the device asks you to type ERASE. */
let settingsFrom='today',settingsFocus=null; // settingsFocus: the row to focus when Settings repaints (coming back from a sub-screen or sheet)
function settingsModal(){ // kept name: everything that opened the old Settings sheet now opens the screen
  if(curView!=='settings'&&curView!=='targets'&&!(curView==='gym'&&menuFrom==='settings'))settingsFrom=curView;
  closeModal();go('settings');
}
const ZAR_PER_USD=18.5; // rough rand value of a dollar, for the coach-usage estimate only
const fmtKcal=n=>String(Math.round(+n||0)).replace(/\B(?=(\d{3})+(?!\d))/g,','); // 2,150: whole numbers, comma for thousands
const CHEV='<svg class="ic-s chev" aria-hidden="true"><use href="#i-next"/></svg>';
function stRow(title,sub,act,attrs){ // a plain row; with attrs it is one big button
  const main=`<span class="rowmain"><span class="rowt">${title}</span>${sub!=null?`<span class="rows"${attrs&&attrs.subId?` id="${attrs.subId}"`:''}>${sub}</span>`:''}</span>`;
  return attrs&&attrs.btn?`<button type="button" class="rowitem strow rowtap" ${attrs.btn}>${main}${CHEV}</button>`:`<div class="rowitem strow">${main}${act||''}</div>`;
}
function renderSettings(){
  const T=SET.targets,P=typeof PROFILE!=='undefined'?PROFILE:null,u=authUser();
  const GW={fatloss:'lose fat',recomp:'lose fat and keep muscle',muscle:'build muscle',strength:'get stronger',health:'feel fitter and healthier'};
  const prof=P?`${esc(String(P.age||''))}, ${esc(String(P.weightKg||''))} kg, ${esc(GW[P.goal?.type]||'')}`:'Not set up yet';
  const kit=[(EQUIP.dumbbells||[]).length&&'dumbbells',(EQUIP.kettlebells||[]).length&&'kettlebells',(EQUIP.bars||[]).length&&'barbell',(EQUIP.gear||[]).some(g=>/bench/i.test(g))&&'bench'].filter(Boolean);
  const kitText=EQUIP.commercial?'A full gym':kit.length?kit.join(', ').replace(/^./,c=>c.toUpperCase()):'Nothing added yet';
  const th=SET.theme||'auto';
  const quiet=(id,label)=>`<button type="button" class="btn-quiet sm" id="${id}">${label}</button>`;
  $('#view-settings').innerHTML=`<div class="subhead"><button type="button" class="iconbtn" id="stBack" aria-label="Back"><svg class="ic-s" aria-hidden="true"><use href="#i-back"/></svg></button><h2 class="vt" tabindex="-1">Settings</h2></div>
    <section><h3 class="scr-h">You</h3><div class="rowlist">
      ${stRow('Your profile',prof,'',{btn:'id="stProfile"'})}
      ${stRow('Daily targets',`${fmtKcal(T.kcal)} kcal · ${T.protein||0} g protein${SET.goalWeight?` · goal ${esc(String(SET.goalWeight))} kg`:''}`,'',{btn:'id="stTargets"'})}
      ${stRow('My gym',esc(kitText),'',{btn:'id="stGym"'})}</div></section>
    <section><h3 class="scr-h">Account</h3><div class="rowlist">
      ${u?stRow(`<span class="stemail" title="${esc(u.email||'')}">${esc(u.email||'Signed in')}</span>`,'Checking…',quiet('sbSyncNow','Sync now'),{subId:'sbStatus'})
        +stRow('Invite someone','A family member gets their own private account','',{btn:'id="sbInvite"'})
        +stRow('Coach this month','Checking…','',{subId:'sbUsage'})
      :stRow('Not signed in','Your data is only on this device. Sign in to back it up and use it on your other devices.',quiet('sbSignIn','Sign in'))}</div></section>
    <section><h3 class="scr-h">App</h3><div class="rowlist">
      <fieldset class="stlook"><legend>Look</legend><div class="sh-mealbtns three">${[['auto','Match device'],['light','Light'],['dark','Dark']].map(([k,l])=>`<button type="button" data-th="${k}" aria-pressed="${th===k}">${l}</button>`).join('')}</div></fieldset>
      ${stRow('Reminders','<span id="ntStatus">A nudge from the coach when you open the app. On Android also training and logging reminders.</span>',`<button type="button" class="stswitch" role="switch" id="ntBtn" aria-checked="false" aria-label="Reminders" aria-describedby="ntStatus"><i></i></button>`)}
      ${!u||SET.aiKey?stRow('Your own AI key',SET.aiKey?'Saved on this device only':'Lets the coach work without signing in','',{btn:'id="stAIRow"'}):''}</div></section>
    <section><h3 class="scr-h">Your data</h3><div class="rowlist">
      ${stRow('Download a backup','Your logs, plans, weigh-ins and photos in one file',quiet('stExport','Download'))}
      ${stRow('Restore from a backup','Adds what’s in the file to this device',quiet('stImport','Choose file'))}</div>
      <input id="stFile" type="file" accept="application/json" class="hidden"></section>
    <div class="stend">${u?`<button type="button" class="linkbtn" id="sbSignOut">Sign out of this device</button>`:''}<button type="button" class="linkbtn danger" id="stClear">Erase everything on this device</button><p class="scr-note">FitTrack, December 2026</p></div>`;
  wireSettings();
  const f=settingsFocus&&$('#'+settingsFocus);settingsFocus=null;
  requestAnimationFrame(()=>{(f||$('#view-settings h2.vt')).focus({preventScroll:!!f});});
}
function wireSettings(){
  $('#stBack').onclick=()=>go(settingsFrom&&$('#view-'+settingsFrom)&&!['settings','targets'].includes(settingsFrom)?settingsFrom:'today');
  $('#stProfile').onclick=()=>{startOnboarding(!!PROFILE);OB.from='settings';}; // Cancel and Save come back here
  $('#stTargets').onclick=()=>{settingsFocus='stTargets';go('targets');};
  $('#stGym').onclick=()=>{menuFrom='settings';settingsFocus='stGym';go('gym');};
  $('#view-settings .stlook').onclick=async e=>{const b=e.target.closest('[data-th]');if(!b)return;SET.theme=b.dataset.th;await saveSettings();applyTheme();
    $$('#view-settings [data-th]').forEach(x=>x.setAttribute('aria-pressed',x===b));};
  const ntPaint=()=>{const st=$('#ntStatus'),btn=$('#ntBtn');
    if(!notifySupported()){st.textContent='Not available here. On an iPhone, add FitTrack to your Home Screen first, then open it from there.';btn.setAttribute('aria-disabled','true');return;}
    if(Notification.permission==='denied'){st.textContent='Blocked in your browser settings. Allow notifications there to turn this on.';btn.setAttribute('aria-disabled','true');return;}
    btn.setAttribute('aria-checked',SET.notify&&Notification.permission==='granted'?'true':'false');};
  ntPaint();
  $('#ntBtn').onclick=async()=>{
    if($('#ntBtn').getAttribute('aria-disabled')==='true'){toast($('#ntStatus').textContent);return;}
    if(SET.notify&&Notification.permission==='granted'){SET.notify=false;await saveSettings();ntPaint();toast('Reminders off');return;}
    const p=await Notification.requestPermission();
    if(p==='granted'){SET.notify=true;await saveSettings();registerPeriodic();toast('Reminders on');}
    else toast('Reminders stay off. You can turn them on any time');
    ntPaint();};
  const air=$('#stAIRow');if(air)air.onclick=aiKeyModal;
  const si=$('#sbSignIn');if(si)si.onclick=()=>appShowAuth();
  if($('#sbStatus'))lastSyncTime().then(t=>{const el=$('#sbStatus');if(el)el.textContent=t?'Saved to your account '+agoText(t):'Not synced yet';});
  if($('#sbUsage'))coachUsageText().then(t=>{const el=$('#sbUsage');if(el)el.textContent=t;});
  if($('#sbSyncNow'))$('#sbSyncNow').onclick=async()=>{
    if(!navigator.onLine)return toast('You are offline');
    $('#sbStatus').textContent='Syncing…';
    try{const n=await syncNow();const el=$('#sbStatus');if(el)el.textContent='Saved to your account just now';toast(n?`Synced: ${n} update${n>1?'s':''} pulled`:'Synced');}
    catch(err){const el=$('#sbStatus');if(el)el.textContent='Sync failed. Check your connection and try again.';}};
  if($('#sbInvite'))$('#sbInvite').onclick=()=>inviteModal();
  if($('#sbSignOut'))$('#sbSignOut').onclick=async()=>{if(!await uiConfirm('Sign out and remove the copy of your data on this device? Your account keeps everything.',{ok:'Sign out',danger:true}))return;toast('Signing out…');await appSignOut();};
  $('#stExport').onclick=exportData;
  $('#stImport').onclick=()=>$('#stFile').click();
  $('#stFile').onchange=importData;
  $('#stClear').onclick=eraseDialog;
}
function agoText(t){const m=Math.round((Date.now()-t)/60000);return m<1?'just now':m<60?`${m} minute${m===1?'':'s'} ago`:m<1440?`${Math.round(m/60)} hour${Math.round(m/60)===1?'':'s'} ago`:new Date(t).toLocaleDateString(undefined,{day:'numeric',month:'short'});}
/* your own key: a small sheet. The key is never pre-filled (password managers blank or overwrite it). */
function aiKeyModal(){
  openModal(`${shHead('Your own AI key',SET.aiKey?'A key is saved on this device':'')}
    <p class="scr-note">A key from Anthropic (console.anthropic.com) lets the coach answer when you are not signed in. Signed-in family members don't need one. It stays on this device: never synced, and left out of backups.</p>
    <label class="sh-fl" for="stAI">Anthropic API key<input id="stAI" type="password" autocomplete="off" placeholder="${SET.aiKey?'Leave blank to keep the saved key':'sk-ant-…'}"></label>
    <button type="button" class="btn sh-go" id="stAISave">Save key</button>
    ${SET.aiKey?`<div class="sh-links"><span></span><button type="button" class="linkbtn danger" id="stAIClear">Remove the key</button></div>`:''}`);
  $('#stAISave').onclick=async()=>{const v=$('#stAI').value.trim();if(!v){if(SET.aiKey){closeModal();return;}toast('Paste your key, or close this');$('#stAI').focus();return;}SET.aiKey=v;await saveSettings();closeModal();toast('Key saved');settingsFocus='stAIRow';if(curView==='settings')renderSettings();};
  const c=$('#stAIClear');if(c)c.onclick=async()=>{SET.aiKey='';await saveSettings();closeModal();toast('Key removed');settingsFocus=authUser()?'stExport':'stAIRow';if(curView==='settings')renderSettings();};
  setTimeout(()=>{const i=$('#stAI');if(i)i.focus();},80);
}
/* erase: you type ERASE, so it can't happen by accident */
function eraseDialog(){
  let r=$('#dialogRoot');if(!r){r=document.createElement('div');r.id='dialogRoot';document.body.appendChild(r);}
  const back=document.activeElement;
  r.innerHTML=`<div class="dlg-bg"><div class="dlg" role="alertdialog" aria-modal="true" aria-labelledby="erT" aria-describedby="erD">
    <h2 class="dlg-t" id="erT">Erase everything on this device?</h2>
    <div id="erD" class="dlg-msg"><p>Your food, workouts, weigh-ins and photos are removed from this device${authUser()?' and you are signed out':''}.</p><p>${authUser()?'Your account is not touched: sign in again and everything comes back.':'You are not signed in, so nothing is saved anywhere else. Download a backup first if you want to keep it.'}</p></div>
    <label class="sh-fl" for="erIn">Type ERASE to confirm<input id="erIn" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>
    <div class="btnrow"><button type="button" class="btn-quiet" id="erNo">Keep my data</button><button type="button" class="btn danger" id="erYes" disabled>Erase</button></div></div></div>`;
  const close=()=>{document.removeEventListener('keydown',key,true);r.innerHTML='';try{if(back&&document.contains(back))back.focus();}catch(e){}};
  const key=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}
    else if(e.key==='Tab'){const f=[...r.querySelectorAll('input,button')].filter(x=>!x.disabled),i=f.indexOf(document.activeElement);e.preventDefault();f[(i+(e.shiftKey?-1:1)+f.length)%f.length].focus();}}; // focus stays in the dialog
  document.addEventListener('keydown',key,true);
  const inp=$('#erIn'),yes=$('#erYes');
  inp.addEventListener('input',()=>{yes.disabled=inp.value.trim().toUpperCase()!=='ERASE';});
  inp.addEventListener('keydown',e=>{if(e.key==='Enter'&&!yes.disabled){e.preventDefault();yes.click();}});
  $('#erNo').onclick=close;
  r.querySelector('.dlg-bg').addEventListener('click',e=>{if(e.target.classList.contains('dlg-bg'))close();});
  yes.onclick=async()=>{yes.disabled=true;yes.textContent='Erasing…';if(authUser()&&navigator.onLine){try{await syncNow();}catch(e){}}await appEraseDevice();}; // last changes go to the account first, so signing in brings everything back
  inp.focus();
}
/* daily targets: its own screen with one Save button */
function renderTargets(){
  const T=SET.targets,v=x=>x==null||x===''?'':esc(String(x));
  const small=(id,label,val,unit,step)=>`<label class="sh-fl" for="${id}">${label}<span class="sh-amt small"><input id="${id}" type="number" inputmode="decimal" min="0" step="${step||'1'}" value="${v(val)}"><span class="sh-unit">${unit}</span></span></label>`;
  $('#view-targets').innerHTML=`<div class="subhead"><button type="button" class="iconbtn" id="tgBack" aria-label="Back to Settings"><svg class="ic-s" aria-hidden="true"><use href="#i-back"/></svg></button><h2 class="vt">Daily targets</h2></div>
    <div class="tgform">
      ${shAmount('tgK','Calories a day',T.kcal||'','kcal','10')}<p class="ob-err hidden" id="tgErr" role="alert"></p>
      ${small('tgKT','On days you train (optional)',T.kcalTrain,'kcal','10')}
      <div class="tg3">${small('tgP','Protein',T.protein,'g')}${small('tgC','Carbs',T.carbs,'g')}${small('tgF','Fat',T.fat,'g')}</div>
      <p class="sh-note" id="tgSum"></p>
      <div class="tg2">${small('tgSW','Starting weight',SET.startWeight,'kg','0.1')}${small('tgGW','Goal weight',SET.goalWeight,'kg','0.1')}</div>
      ${typeof PROFILE!=='undefined'&&PROFILE?`<button type="button" class="linkbtn" id="tgRecalc">Work these out again from my profile</button>`:''}
    </div>
    <div class="scrbar"><button type="button" class="btn" id="tgSave">Save targets</button></div>`;
  const num=id=>parseFloat($('#'+id).value);
  const sum=()=>{const k=num('tgK'),p=num('tgP')||0,c=num('tgC')||0,f=num('tgF')||0,tot=Math.round(p*4+c*4+f*9);
    $('#tgSum').textContent=!(p||c||f)?'':!k?`These add up to ${fmtKcal(tot)} kcal.`:Math.abs(tot-k)<=Math.max(50,k*0.05)?`These add up to ${fmtKcal(tot)} kcal, close to your target.`:`These add up to ${fmtKcal(tot)} kcal, ${tot>k?'more':'less'} than your ${fmtKcal(k)} kcal target.`;};
  ['tgK','tgP','tgC','tgF'].forEach(id=>$('#'+id).addEventListener('input',sum));sum();
  $('#tgBack').onclick=()=>go(window.targetsFrom||'settings');
  if(window.targetsFrom==='plan')$('#tgBack').setAttribute('aria-label','Back to coaching notes');
  const rc=$('#tgRecalc');if(rc)rc.onclick=()=>{const t=nutritionTargets(PROFILE);$('#tgK').value=t.kcal;$('#tgKT').value=t.kcalTrain||'';$('#tgP').value=t.protein;$('#tgC').value=t.carbs;$('#tgF').value=t.fat;if(t.goalWeight)$('#tgGW').value=t.goalWeight;sum();toast('Worked out again. Tap Save targets to keep them');};
  $('#view-targets .tgform').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT'){e.preventDefault();$('#tgSave').click();}});
  $('#tgSave').onclick=async()=>{const k=num('tgK');if(!(k>=800&&k<=6000)){const e=$('#tgErr'),i=$('#tgK');e.textContent='Enter a number between 800 and 6000';e.classList.remove('hidden');i.setAttribute('aria-invalid','true');i.setAttribute('aria-describedby','tgErr');i.focus();return;}
    const n=(id,d)=>{const x=num(id);return x>0?x:d;};
    SET.targets={kcal:Math.round(k),protein:Math.round(n('tgP',0)),carbs:Math.round(n('tgC',0)),fat:Math.round(n('tgF',0)),kcalTrain:num('tgKT')>0?Math.round(num('tgKT')):null};
    SET.startWeight=n('tgSW',SET.startWeight);SET.goalWeight=n('tgGW',SET.goalWeight);
    await saveSettings();syncSoon();toast('Targets saved');go(window.targetsFrom||'settings');};
}
async function exportData(){
  const data={version:1,exportedAt:new Date().toISOString(),
    // never export secrets (API key, sync credentials) — backups are plain JSON the user may share
    kv:(await idbGetAll('kv')).filter(r=>!['tombstones','session','sbproject','syncState'].includes(r.k)).map(r=>r.k==='settings'?{...r,aiKey:undefined,sync:undefined}:r),
    foods:(await idbGetAll('foods')).filter(f=>f.custom),
    meals:(await idbGetAll('meals')).filter(m=>m.custom),
    log:await idbGetAll('log'),measurements:await idbGetAll('measurements'),workouts:await idbGetAll('workouts'),water:await idbGetAll('water'),
    plans:await idbGetAll('plans'),exercises:(await idbGetAll('exercises')).filter(x=>x.custom)};
  // photos as base64
  const photos=await idbGetAll('photos');data.photos=[];
  for(const p of photos){data.photos.push({...p,blob:await blobToB64(p.blob)});}
  const blob=new Blob([JSON.stringify(data)],{type:'application/json'});const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);a.download='fittrack-backup-'+todayStr()+'.json';a.click();toast('Backup downloaded');
}
function blobToB64(blob){return new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(fr.result);fr.readAsDataURL(blob);});}
function b64ToBlob(d){const[meta,b]=d.split(',');const mime=meta.match(/:(.*?);/)[1];const bin=atob(b);const u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return new Blob([u],{type:mime});}
async function importData(e){const file=e.target.files[0];if(!file)return;try{const d=JSON.parse(await file.text());
  if(!await uiConfirm('Restore this backup? It merges into your current data.',{ok:'Restore backup'}))return;
  for(const r of d.kv||[]){
    if(['session','sbproject','syncState','tombstones'].includes(r.k))continue; // device-local, never from a backup
    if(r.k==='settings'){ // keep on-device secrets through a restore
      if(!r.aiKey&&SET.aiKey)r.aiKey=SET.aiKey;
      delete r.sync; // v1 backups may carry legacy sync creds — never restore them
    }
    await idbPut('kv',r);
  }
  for(const r of d.foods||[])await idbPut('foods',r);
  for(const r of d.meals||[])await idbPut('meals',r);
  for(const r of d.log||[])await idbPut('log',r);
  for(const r of d.measurements||[])await idbPut('measurements',r);
  for(const r of d.workouts||[])await idbPut('workouts',r);
  for(const r of d.water||[])await idbPut('water',r);
  for(const r of d.plans||[])await idbPut('plans',r);
  for(const r of d.exercises||[])if(r&&r.custom)await idbPut('exercises',r);
  for(const p of d.photos||[])await idbPut('photos',{...p,blob:typeof p.blob==='string'?b64ToBlob(p.blob):p.blob});
  await loadSettings();await loadProgram();closeModal();toast('Backup restored');if(curView==='settings')renderSettings();}catch(err){toast('That file isn\u2019t a FitTrack backup');}finally{const f=$('#stFile');if(f)f.value='';}}


/* Coach usage this month (ai_usage, RLS lets you read your own rows) — cost visibility before inviting more people. */
async function coachUsageText(){
  if(!authSignedIn()||!navigator.onLine)return 'Shown when you are signed in and online';
  try{const d=new Date();const from=new Date(d.getFullYear(),d.getMonth(),1).toISOString();
    const res=await sb('/rest/v1/ai_usage?select=input_tokens,output_tokens,cache_read&at=gte.'+encodeURIComponent(from));
    if(!res.ok)return 'Not available right now';
    const rows=await res.json();const inTok=rows.reduce((s,r)=>s+(r.input_tokens||0),0),outTok=rows.reduce((s,r)=>s+(r.output_tokens||0),0),cached=rows.reduce((s,r)=>s+(r.cache_read||0),0);
    const usd=(inTok/1e6)*5+(outTok/1e6)*25+(cached/1e6)*0.5; // Opus 5 list prices; cache reads ~10% of input
    const zar=usd*ZAR_PER_USD;
    return `${rows.length} question${rows.length===1?'':'s'}, about R${zar<10?zar.toFixed(2):Math.round(zar)}`;}
  catch{return 'Not available right now';}
}
