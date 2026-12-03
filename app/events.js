/* ============================ Navigation ============================ */
let libFromExh=false,foodFromAdd=false; // libFromExh: the library was opened from an exercise's history (its Back returns there); foodFromAdd: Food was opened from "+ Add to <meal>", which keeps its meal
function go(view){
  if(view!=='library'&&view!=='exhist')libFromExh=false;
  if(view==='today'&&curView!=='today')curDate=todayStr(); // Home is always today; a day picked on Food doesn't follow you there
  if(curView==='food'&&view!=='food')foodBrowse=false;
  if(view==='food'&&curView!=='food'){if(!foodFromAdd&&!FOODTRAY.length)foodMeal=null;foodFromAdd=false;} // a meal chosen earlier never leaks into a later visit
  // leaving the logger (peeking at exercise history doesn't count): stop the rest timer, release the wake lock — the draft is already saved
  if((curView==='session'&&view!=='session'&&!(view==='exhist'&&SES&&SES.drafting))||(curView==='exhist'&&exhistFrom==='session'&&view!=='session'&&view!=='exhist'))exitSession(); // a past workout left for its history ends its session-mode too
  if(view==='session'){document.body.classList.add('session-mode');wakeOn();}
  if(view==='exhist'&&curView!=='exhist'){if(exhistKeep!=null){exhistFrom=exhistKeep;exhistKeep=null;}else{exhistFrom=curView;exhLimit=6;}
    setTimeout(()=>{const h=$('#exhTitle');if(h)h.focus({preventScroll:true});},80);}
  if(view==='body'&&curView!=='body')bodyShowAll=false;
  if(view==='gym'&&curView!=='gym')gymEdit=null;
  if(view==='plan'&&curView!=='plan'){const back=curView==='targets'&&window.targetsFrom==='plan'; // back from "See your targets": same note, same way out
    if(!back){noteOpen=null;noteQ='';notesFrom=curView||'today';}
    setTimeout(()=>{const h=noteOpen?$('#noteH'):$('#notesTitle');if(h)h.focus({preventScroll:true});},80);}
  if(curView==='targets'&&view!=='targets')window.targetsFrom=null; // however you leave the targets screen
  if(view==='library'&&curView!=='library'&&!(curView==='exhist'&&exhistFrom==='library')){libOpen=null;libCounts=null;libLimit=60;libFocus='#view-library .subhead .vt';} // opening the library: focus its title // the library opens on its list (coming back from an exercise's history keeps the exercise) // My gym always opens on its list // the history starts short each visit
  curView=view;
  document.body.classList.toggle('ob-mode',view==='onboard'); // setup hides the menu and header
  $$('.view').forEach(v=>v.classList.add('hidden'));
  const v=$('#view-'+view);v.classList.remove('hidden');
  v.classList.remove('enter');void v.offsetWidth;v.classList.add('enter');
  const tab={planview:'train',dayedit:'train',history:'train',session:'train',exhist:'train',togdone:'train',ready:'train',food:'diary',mealplans:'diary',mealplan:'diary',body:'today',photos:'today'}[view]||view; // sub-screens keep their tab lit
  $$('.nav button').forEach(b=>{const on=b.dataset.nav===tab;b.classList.toggle('on',on);
    if(on)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
  window.scrollTo(0,0);
  if(view==='today')renderToday();
  if(view==='food')renderFood();
  if(view==='diary')renderDiary();
  if(view==='mealplans')renderMealPlans();
  if(view==='mealplan')renderMealPlan();
  if(view==='body')renderBody();
  if(view==='photos')renderPhotos();
  if(view==='train')renderTrainStart();
  if(view==='history')renderHistory();
  if(view==='ready'){renderReady();setTimeout(()=>{const h=$('#readyH');if(h)h.focus({preventScroll:true});},80);}
  if(view==='togdone')renderTogDone();
  if(view==='plan')renderPlan();
  if(view==='planview')renderPlanView();
  if(view==='dayedit')renderDayEdit();
  if(view==='gym')renderGym();
  if(view==='library')renderLibrary();
  if(view==='exhist')renderExHist();
  if(view==='coach')renderCoachTab();
  if(view==='settings')renderSettings();
  if(view==='targets')renderTargets();
  if(view==='onboard')renderOnboard();
  document.dispatchEvent(new Event('ft:view')); // app/main.js: a waiting update reloads here when it's safe
}

/* ---------- global events ---------- */
let menuFrom='today'; // the screen My gym / Exercise library were opened from
function coachMenu(open){const m=$('#coachMenu'),b=$('#coachMore');if(!m||!b)return;m.classList.toggle('hidden',!open);b.setAttribute('aria-expanded',open?'true':'false');}
function acctMenu(open){const m=$('#acctMenu'),b=$('#acctBtn');if(!m||!b)return;
  if(open){const inv=$('#acctInvite');if(inv)inv.classList.toggle('hidden',!(window.authSignedIn&&authSignedIn()));} // inviting needs an account
  m.classList.toggle('hidden',!open);b.setAttribute('aria-expanded',open?'true':'false');}
document.addEventListener('click',async e=>{
  const t=e.target;
  // header account menu: the button toggles it; any other tap closes it (its items fall through to their own handlers)
  if(t.closest('#acctBtn')){acctMenu($('#acctMenu').classList.contains('hidden'));return;}
  if(!$('#acctMenu').classList.contains('hidden'))acctMenu(false);
  if(!t.closest('#coachMore')&&!$('#coachMenu').classList.contains('hidden'))coachMenu(false);
  if(t.closest('#acctInvite')){inviteModal();return;}
  if(togClick(t))return; // Train together (app/together.js)
  if(t.closest('[data-addfood]')){const ml=t.closest('[data-addfood]').dataset.addfood;foodMeal=MEAL_LABEL[ml]?ml:null;foodFromAdd=true;const i=$('#dtlInput');if(i){i.value='';if(window.dtlGrow)dtlGrow();}const o=$('#dtlOut');if(o)o.innerHTML='';go('food');return;}
  const nav=t.closest('[data-nav]');if(nav){go(nav.dataset.nav);return;}
  const wq=t.closest('[data-weighin]');if(wq){addMeasureModal(wq.dataset.weighin||undefined,curDate);return;}
  if(t.closest('#plateOpen')){plateModal();return;}
  if(t.closest('#plateSaveMeal')){const pre=FOODTRAY.map(x=>({foodId:x.foodId,servings:x.servings}));closeModal();buildMealModal(null,pre);return;}
  {const pm=t.closest('[data-platemeal]');if(pm){plateAddMeal(pm.dataset.platemeal);return;}}
  if(t.closest('[data-foodmeal]')){openModal(`${shHead('Which meal?')}${shMeals('fmPick',foodMeal||mealNow())}`);shWireMeals(k=>{foodMeal=k;closeModal();renderFood();});return;}
  if(t.closest('#offSearchBtn')){offSearch(foodOnlineQ(foodQuery())||foodQuery());return;}
  const tf=t.closest('[data-trayfood]');if(tf){trayToggle(tf.dataset.trayfood);return;}
  if(t.closest('#trayAdd')){trayAdd();return;}
  if(t.closest('#trayClear')){const was=FOODTRAY.slice(),wasMeal=foodMeal;FOODTRAY=[];foodMeal=null;closeModal();await renderFood();toastClear();toastAction('Plate cleared','Undo',async()=>{FOODTRAY=was;foodMeal=wasMeal;await renderFood();});return;}
  {const tr=t.closest('[data-trayrm]');if(tr){const i=+tr.dataset.trayrm,gone=FOODTRAY.splice(i,1)[0];await renderFood();if($('#modalRoot .modal')){plateModal();const nb2=$(`#modalRoot [data-trayrm="${Math.min(i,FOODTRAY.length-1)}"]`)||$('#trayAdd')||$('#dtlInput');if(nb2)nb2.focus();if(gone)toast(`Removed ${gone.name}`);return;}const nb=$(`[data-trayrm="${Math.min(i,FOODTRAY.length-1)}"]`)||$('#dtlInput');if(nb)nb.focus({preventScroll:true});if(gone)toast(`Removed ${gone.name}`);return;}}
  if(t.closest('[data-foodtoday]')){curDate=todayStr();renderFood();return;}
  if(t.closest('#offBackBtn')){renderFood();return;}
  const oa=t.closest('[data-offadd]');if(oa){addOffFood(+oa.dataset.offadd);return;}
  // inner action buttons first — they live inside clickable [data-logfood]/[data-logmeal] rows
  const df=t.closest('[data-delfood]');if(df){if(await uiConfirm('Delete this food?',{ok:'Delete',danger:true})){await idbDel('foods',df.dataset.delfood);FOODTRAY=FOODTRAY.filter(x=>x.foodId!==df.dataset.delfood);renderFood();}return;}
  const dm=t.closest('[data-delmeal]');if(dm){const m=await idbGet('meals',dm.dataset.delmeal);if(m&&await uiConfirm('Delete this meal?',{ok:'Delete',danger:true})){await mealRemove(m);renderFood();}return;}
  const em=t.closest('[data-editmeal]');if(em){buildMealModal(em.dataset.editmeal);return;}
  const er=t.closest('[data-editrecipe]');if(er){recipeModal(er.dataset.editrecipe);return;}
  const lf=t.closest('[data-logfood]');if(lf){logFoodModal(lf.dataset.logfood,lf.hasAttribute('data-fromplate'));return;}
  const lm=t.closest('[data-logmeal]');if(lm){logMealModal(lm.dataset.logmeal,lm.dataset.logslot);return;}
  // Food diary: days, a meal moved or copied, the next meal, the ⋯ menu
  const dd=t.closest('[data-diaryday]');if(dd){curDate=dd.dataset.diaryday;await renderDiary();const b=$(`#diaryDays [data-diaryday="${curDate}"]`);if(b)b.focus({preventScroll:true});return;}
  const dw=t.closest('[data-diaryweek]');if(dw){const td=todayStr(),n=+dw.dataset.diaryweek;curDate=[dayAdd(curDate,n),td].sort()[0];await renderDiary();const f=$(`#diaryWeek [data-diaryweek="${n}"]:not([disabled])`)||$('#diaryDays .dday.on');if(f)f.focus({preventScroll:true});return;}
  const mmv=t.closest('[data-mealmove]');if(mmv){mealMoveModal(mmv.dataset.mealmove);return;}
  const nm=t.closest('[data-nextmeal]');if(nm){nextMealModal(nm.dataset.nextmeal);return;}
  if(t.closest('#diaryMore')){diaryMoreModal();return;}
  // meal plans (app/mealplans.js)
  if(t.closest('[data-mealplans]')){closeModal();go('mealplans');setTimeout(()=>{const h=$('#mpsTitle');if(h)h.focus({preventScroll:true});},80);return;}
  const mf=t.closest('[data-mpfollow]');if(mf){closeModal();await mpFollow(mf.dataset.mpfollow||null);return;}
  const mo=t.closest('[data-mpopen]');if(mo){MP=mo.dataset.mpopen;go('mealplan');setTimeout(()=>{const h=$('#mpTitle');if(h)h.focus({preventScroll:true});},80);return;}
  if(t.closest('[data-mpnew]')){mpNewModal();return;}
  if(t.closest('[data-mpnewcoach]')){mpNewChoice('coach');return;}
  const mnc=t.closest('[data-mpnewcopy]');if(mnc){mpNewChoice('copy',mnc.dataset.mpnewcopy);return;}
  if(t.closest('[data-mpnewempty]')){mpNewChoice('empty');return;}
  const me=t.closest('[data-mpedit]');if(me){foodSetSheet('meal',me.dataset.mpedit);return;}
  const ma=t.closest('[data-mpadd]');if(ma){const[day,slot]=ma.dataset.mpadd.split('|');foodSetSheet('meal',null,null,{day,slot,planId:MP});return;}
  const md=t.closest('[data-mpdel]');if(md){mpRemoveMeal(md.dataset.mpdel);return;}
  if(t.closest('#mpMore')){mpMenu();return;}
  const mr=t.closest('[data-mpren]');if(mr){closeModal();mpRename(mr.dataset.mpren);return;}
  const mc=t.closest('[data-mpcopy]');if(mc){closeModal();const p=await mpCopy(mc.dataset.mpcopy);if(p){toast(`Made ${p.name}`);MP=p.id;go('mealplan');}return;}
  const ms=t.closest('[data-mpshare]');if(ms){closeModal();mpShareModal(ms.dataset.mpshare);return;}
  const mdp=t.closest('[data-mpdelplan]');if(mdp){closeModal();mpDelete(mdp.dataset.mpdelplan);return;}
  if(t.closest('[data-diarynew]')){closeModal();foodNewModal();return;}
  if(t.closest('[data-foodbrowse]')){closeModal();if(curView!=='food'){foodMeal=null;go('food');}foodBrowse=true;const i=$('#dtlInput');if(i){i.value='';if(window.dtlGrow)dtlGrow();}await renderFood();const f=$('#foodList .foodfolds summary');if(f)f.focus({preventScroll:true});return;}
  const wqk=t.closest('[data-waterquick]');if(wqk){const rec={id:uid(),date:todayStr(),ml:+wqk.dataset.waterquick,ts:Date.now()};await idbPut('water',rec);buzz();await renderToday();{const b=$('#todayQuick [data-waterquick]');if(b)b.focus({preventScroll:true});}
    toastAction(`Added ${rec.ml} ml of water`,'Undo',async()=>{await idbDel('water',rec.id);renderToday();});return;}
  const dl=t.closest('[data-dellog]');if(dl){const e=await idbGet('log',dl.dataset.dellog);if(!e){renderToday();return;}const slot=(dl.closest('details')||{}).dataset?.slot;await idbDel('log',e.id);await renderToday();{const d=slot&&$(`#diaryFood details[data-slot="${slot}"]`),nb=d&&(d.querySelector('[data-dellog]')||d.querySelector('[data-addfood]')||d.querySelector('summary'));if(nb)nb.focus({preventScroll:true});else{const a=$('#view-diary .searchbox');if(a)a.focus({preventScroll:true});}}
    toastAction(`Removed ${e.name}`,'Undo',async()=>{await idbPut('log',e);renderToday();});return;}
  if(t.closest('[data-wateradd]')){waterModal();return;}
  const wa=t.closest('[data-water]');if(wa){
    if(wa.dataset.water==='undo'){const list=(await idbByDate('water',curDate)).sort((a,b)=>b.ts-a.ts);if(list[0])await idbDel('water',list[0].id);}
    else await idbPut('water',{id:uid(),date:curDate,ml:+wa.dataset.water,ts:Date.now()});
    renderToday();return;}
  const di=t.closest('[data-dismissinsight]');if(di){
    const rec=(await idbGet('kv','insightDismissals'))||{k:'insightDismissals',v:{}};
    rec.v[di.dataset.dismissinsight]=todayStr();await idbPut('kv',rec);renderCoach();if(curView==='coach')renderCoachTab();return;}
  const el2=t.closest('[data-editlog]');if(el2){editLogModal(el2.dataset.editlog);return;}
  const rp=t.closest('[data-repeatday]');if(rp){const d=parseD(curDate);d.setDate(d.getDate()-1);const prevDay=dstr(d);
    const prev=await idbByDate('log',prevDay);
    closeModal();if(!prev.length){toast('Nothing logged on '+niceDate(prevDay));return;}
    if((await idbByDate('log',curDate)).length){toastClear();toast(`${niceDate(curDate)} already has food`);return;} // only an empty day is filled
    if(rp.disabled)return;rp.disabled=true;const day=curDate,ids=[];let ts=Date.now(); // one tap copies once
    for(const en of prev){const id=uid();ids.push(id);await idbPut('log',{...en,id,date:day,ts:ts++});}
    buzz();toastClear();renderToday();toastAction(`Copied ${prev.length} food${prev.length>1?'s':''} from ${dateInText(prevDay)}`,'Undo',async()=>{for(const id of ids)await idbDel('log',id);renderToday();});return;}
  const cr=t.closest('[data-crange]');if(cr){chartRange=+cr.dataset.crange;
    renderBody();return;}
  const eme=t.closest('[data-editmeas]');if(eme){addMeasureModal(eme.dataset.editmeas);return;}
  const ph=t.closest('[data-photo]');if(ph){viewPhotoModal(ph.dataset.photo);return;}
  const dp=t.closest('[data-delphoto]');if(dp){await idbDel('photos',dp.dataset.delphoto);deletePhotoRemote(dp.dataset.delphoto);closeModal();renderPhotos();return;}
  const edd=t.closest('[data-editday]');if(edd){openDayEdit(edd.dataset.editplan,edd.dataset.editday);return;}
  const add=t.closest('[data-addday]');if(add){openDayEdit(add.dataset.editplan,null);return;}
  // plans: open one, act on it, edit its workouts (app/plans.js)
  const pm=t.closest('[data-planmain]');if(pm){closeModal();planMakeMain(pm.dataset.planmain);return;}
  const prn=t.closest('[data-planren]');if(prn){closeModal();planRename(prn.dataset.planren);return;}
  const pdu=t.closest('[data-plandup]');if(pdu){closeModal();planCopy(pdu.dataset.plandup);return;}
  const pde=t.closest('[data-plandel]');if(pde){closeModal();planDelete(pde.dataset.plandel);return;}
  const psh=t.closest('[data-planshare]');if(psh){sharePlanModal(psh.dataset.planshare);return;}
  const pop=t.closest('[data-plan]');if(pop){openPlan(pop.dataset.plan);return;}
  if(t.closest('#planMore')||t.closest('#dayMore')){planMenu();return;}
  if(t.closest('[data-dayren]')){closeModal();dayRename();return;}
  if(t.closest('[data-daydel]')){closeModal();deDelete();return;}
  if(t.closest('#deStart')){deStart();return;}
  if(t.closest('#emptyStart')){startEmptySession();return;}
  if(t.closest('#actLog')){activityModal(null,'walk');return;}
  const hf=t.closest('[data-histf]');if(hf){histFilter=hf.dataset.histf;await renderHistory();const b=$(`[data-histf="${histFilter}"]`);if(b)b.focus({preventScroll:true});return;}
  if(t.closest('#plNew')){readyModal();return;}
  if(t.closest('[data-planempty]')){closeModal();planNew();return;}
  if(t.closest('[data-planaskcoach]')){closeModal();go('coach');setTimeout(()=>{const i=$('#coachInput');if(i&&i.offsetParent!==null){i.value='Build me a new training plan for my goal and my gym.';i.focus();}else toast(navigator.onLine?'Sign in to ask the coach':'The coach needs an internet connection');},60);return;}
  {const rd=t.closest('[data-readyplan]');if(rd){readyOpen=rd.dataset.readyplan;closeModal();go('ready');return;}}
  if(t.closest('#readyBack')){readyOpen=null;go('train');const pn=$('#plNew');if(pn)pn.focus({preventScroll:true});readyModal();return;}
  if(t.closest('#readyAdd')){readyAdd();return;}
  if(t.closest('#pvBack')){go('train');return;}
  if(t.closest('#deBack')){deBack();return;}
  if(t.closest('#deAdd')){dePick();return;}
  const dee=t.closest('[data-deedit]');if(dee){deEditModal(+dee.dataset.deedit);return;}
  if(t.closest('[data-resumedraft]')){resumeDraft();return;}
  const aco=t.closest('[data-openact]');if(aco){activityModal(aco.dataset.openact);return;}
  // My gym and the exercise library open from the account menu on any screen: Back returns to where you were
  if(t.closest('#gymBtn')||t.closest('#libBtn')||t.closest('#kitGym')){if(SES&&SES.flush)await SES.flush();if(curView!=='gym'&&curView!=='library')menuFrom=curView;go(t.closest('#libBtn')?'library':'gym');return;}
  if(t.closest('#gymBack')&&renderGymBack())return;
  if(t.closest('#libBack')&&libFromExh){libFromExh=false;exhistKeep=exhistFrom;go('exhist');return;}
  if(t.closest('#libBack')&&libOpen){libOpen=null;await renderLibrary();window.scrollTo(0,libScroll||0);const r=libBackTo&&$(`#libBody [data-libex="${CSS.escape(libBackTo)}"]`);if(r)r.focus({preventScroll:true});return;} // from an exercise back to the list
  if(t.closest('#gymBack')||t.closest('#libBack')){go(menuFrom&&$('#view-'+menuFrom)&&menuFrom!=='session'?menuFrom:'today');return;}
  if(t.closest('#sesBack')){
    if(SES&&!SES.drafting){ // a past workout: nothing is saved until you say so
      if(SES.isChanged&&SES.isChanged()){const a=await uiConfirm('Save the changes you made to this workout?',{ok:'Save changes',cancel:'Discard them',stay:'Keep editing'});
        if(a==='stay')return;if(a){await SES.finish();return;}}
      const back=SES.from;SES=null;go(back&&$('#view-'+back)?back:'history');return;}
    if(SES&&SES.flush)await SES.flush();go('train');return;}
  const sdn=t.closest('[data-sesdone]');if(sdn){sessionDoneAction(sdn.dataset.sesdone);return;}
  if(t.closest('#exhBack')||t.closest('#restBackWo')){if(exhistFrom==='session'&&SES){const nm=exhistName;go('session');setTimeout(()=>{const b=$(`#view-session [data-exhist="${CSS.escape(nm||'')}"]`)||$('#sesBack');if(b)b.focus({preventScroll:true});},80);}else go(exhistFrom&&exhistFrom!=='exhist'?exhistFrom:'train');return;}
  if(t.closest('[data-adaptapply]')){applyAdaptSwaps();return;}
  if(t.closest('[data-adaptcoach]')){askCoachAboutKit();return;}
  const oc=t.closest('[data-obchip]');if(oc){obChip(oc.dataset.obchip,oc.dataset.val);return;}
  if(t.closest('[data-obnext]')){obNext();return;}
  if(t.closest('[data-obprev]')){obCollect();OB.healthOnly=false;OB.step=Math.max(0,OB.step-1);renderOnboard();requestAnimationFrame(()=>{const h=$('#obBody .obtitle');if(h)h.focus({preventScroll:true});});return;}
  if(t.closest('[data-obcancel]')){if(!OB.editing&&!PROFILE){SET.setupLater=true;saveSettings();}go(OB.from||(PROFILE?'coach':'today'));return;}
  if(t.closest('[data-obresback]')){if(OB.genBusy)return;renderOnboard();requestAnimationFrame(()=>{const h=$('#obBody .obtitle');if(h)h.focus({preventScroll:true});});return;}
  if(t.closest('[data-obtargets]')){renderGenerate();return;}
  const ok2=t.closest('[data-obkit]');if(ok2){obKit(ok2.dataset.obkit);return;}
  if(t.closest('[data-obstart]')){startOnboarding(!!PROFILE);return;}
  if(t.closest('[data-obhealth]')){const from=curView;startOnboarding(true);OB.from=from;OB.healthOnly=true;OB.step=OB_STEPS.findIndex(s=>s[0]==='health');renderOnboard();requestAnimationFrame(()=>{const h=$('#obBody .obtitle');if(h)h.focus({preventScroll:true});});return;}
  if(t.closest('[data-obcleared]')){const held=nutritionTargets(PROFILE),p={...PROFILE,health:{...PROFILE.health,cleared:true}},nt=nutritionTargets(p);await saveProfile(p);
    if(+SET.targets.kcal===held.kcal&&nt.kcal!==held.kcal){SET.targets={...SET.targets,kcal:nt.kcal,carbs:nt.carbs,kcalTrain:nt.kcalTrain||null};await saveSettings();$('#calTarget').textContent=SET.targets.kcal;}
    toast('Noted: the coach will train you normally');renderCoachTab();return;}
  if(t.closest('[data-review]')){runWeeklyReview();return;}
  const cq=t.closest('[data-coachq]');if(cq){go('coach');coachSend(cq.dataset.coachq);return;}
  const cok=t.closest('[data-coachok]');if(cok){coachDecide(cok.dataset.coachok,'accept');return;}
  const cno=t.closest('[data-coachno]');if(cno){coachDecide(cno.dataset.coachno,'decline');return;}
  if(t.closest('#coachMore')){coachMenu($('#coachMenu').classList.contains('hidden'));return;}
  if(t.closest('[data-coachsignin]')){if(window.appShowAuth)appShowAuth();else settingsModal();return;}
  if(t.closest('#coachNewBtn')){coachNewChat();return;}
  if(t.closest('#coachPastBtn')){coachArchiveModal();return;}
  const ad=t.closest('[data-arcdel]');if(ad){coachArchiveDelete(ad.dataset.arcdel);return;}
  const av=t.closest('[data-arcview]');if(av){coachArchiveView(av.dataset.arcview);return;}
  if(t.closest('[data-arcback]')){coachArchiveModal();return;}
  const xh=t.closest('[data-exhist]');if(xh){exhistName=xh.dataset.exhist;go('exhist');return;}
  if(t.closest('[data-exhmore]')){exhLimit+=12;const n=$$('#exhBody [data-openwo]').length;await renderExHist();const r=$$('#exhBody [data-openwo]')[n];if(r)r.focus();return;}
  {const xl=t.closest('[data-exlib]');if(xl){const id=xl.dataset.exlib;libFromExh=true;go('library');libOpen=id;await renderLibrary();window.scrollTo(0,0);return;}}
  const lg=t.closest('[data-libgo]');if(lg){libFocus=null;libOpen=lg.dataset.libgo;window.scrollTo(0,0);renderLibrary();return;}
  const lx=t.closest('[data-libex]');if(lx){libFocus=null;toastClear();libOpen=lx.dataset.libex;libBackTo=lx.dataset.libex;libScroll=window.scrollY;window.scrollTo(0,0);renderLibrary();return;}
  if(t.closest('[data-libminel]')){libMine=!libMine;libLimit=60;libFocus='#libMine';renderLibrary();return;}
  if(t.closest('#libMine')){libMine=!libMine;libLimit=60;libFocus='#libMine';renderLibrary();return;}
  if(t.closest('[data-libfilter]')){libFilterSheet();return;}
  if(t.closest('[data-libmore]')){const n=$$('#libBody [data-libex]').length;libLimit+=60;await renderLibrary();const r=$$('#libBody [data-libex]')[n];if(r)r.focus();return;}
  const lh=t.closest('[data-libhist]');if(lh){exhistName=lh.dataset.libhist;go('exhist');return;}
  const la=t.closest('[data-libadd]');if(la){libAddSheet(la.dataset.libadd);return;}
  const lt=t.closest('[data-libaddto]');if(lt){libAddTo(libOpen,lt.dataset.libaddto);return;}
  if(t.closest('[data-gyconfirm]')){EQUIP.unsized=[];gymFocus='#gyo-dumbbells';await saveEquip();gymSay('Thanks. The coach now uses these weights');return;}
  const gyo=t.closest('[data-gyopen]');if(gyo){gymEdit=gyo.dataset.gyopen;window.scrollTo(0,0);renderGym();return;}
  const gyt=t.closest('[data-gytype]');if(gyt){const v=gyt.dataset.gytype;EQUIP.commercial=v!=='home';EQUIP.gymType=v;if(PROFILE){PROFILE.gymType=v;await saveProfile(PROFILE);}gymFocus=`[data-gytype="${v}"]`;await saveEquip();return;}
  const gys=t.closest('[data-gyshow]');if(gys){const f=$('#'+gys.dataset.gyshow);f.classList.remove('hidden');gys.classList.add('hidden');const i=f.querySelector('input');if(i)i.focus();return;}
  const gyr=t.closest('[data-gyrm]');if(gyr){
    const[cat,i]=gyr.dataset.gyrm.split(':');const gone=EQUIP[cat].splice(+i,1)[0];if(gone===undefined)return;
    gymFocus=EQUIP[cat].length?`[data-gyrm="${cat}:${Math.min(+i,EQUIP[cat].length-1)}"]`:(cat==='bars'?'[data-gyshow="gyBarForm"]':'#gyNew');await saveEquip(cat);
    const lab=typeof gone==='object'?`${gone.name||'bar'}`:cat==='bands'||cat==='gear'?gymCap(gone):`${gymKg(gone)} kg`;
    toastAction(`Removed ${lab}`,'Undo',async()=>{const L=EQUIP[cat]=EQUIP[cat]||[];
      const same=x=>typeof gone==='object'?(x.name===gone.name&&+x.kg===+gone.kg):String(x).toLowerCase()===String(gone).toLowerCase();
      if(cat!=='bands'&&L.some(same))return; // you added it again meanwhile
      L.splice(Math.min(+i,L.length),0,gone);
      if(cat==='dumbbells'||cat==='kettlebells')L.sort((a,b)=>a-b);else if(cat==='bars')L.sort((a,b)=>a.kg-b.kg);
      gymFocus=`[data-gyrm="${cat}:${L.indexOf(gone)}"]`;await saveEquip(cat);gymSay(`${lab} is back`);});return;}
  const gyp=t.closest('[data-gyplate]');if(gyp){const[i,d]=gyp.dataset.gyplate.split(':').map(Number);const p=EQUIP.plates[i];if(!p)return;
    p.n=Math.max(0,p.n+d);gymFocus=`[data-gyplate="${i}:${d}"]`;
    if(!p.n){const gone=EQUIP.plates.splice(i,1)[0];gone.n=1;gymFocus=EQUIP.plates.length?`[data-gyplate="${Math.min(i,EQUIP.plates.length-1)}:-1"]`:'#gyPlShow';await saveEquip('plates');gymSay(`No ${gymKg(gone.kg)} kg plates left`);
      toastAction(`Removed the ${gymKg(gone.kg)} kg plates`,'Undo',async()=>{const ex=EQUIP.plates.find(q=>q.kg===gone.kg);if(ex)ex.n+=gone.n;else{EQUIP.plates.push(gone);EQUIP.plates.sort((a,b)=>a.kg-b.kg);}gymFocus=`[data-gyplate="${EQUIP.plates.findIndex(q=>q.kg===gone.kg)}:1"]`;await saveEquip('plates');});return;}
    await saveEquip('plates');gymSay(`${gymKg(p.kg)} kg plates: ${p.n}`);return;}
  const gyk=t.closest('[data-gytick]');if(gyk){const st=GYM_STATIONS[+gyk.dataset.gytick];const g=EQUIP.gear=EQUIP.gear||[];
    gymFocus=`[data-gytick="${gyk.dataset.gytick}"]`;
    if(g.some(x=>gymIsStation(st,x))){const gone=g.filter(x=>gymIsStation(st,x));EQUIP.gear=g.filter(x=>!gymIsStation(st,x));await saveEquip('gear');gymSay(`${st[1]} unticked`);
      toastAction(`Removed ${st[1].toLowerCase()}`,'Undo',async()=>{EQUIP.gear=[...(EQUIP.gear||[]),...gone.filter(x=>!(EQUIP.gear||[]).includes(x))];await saveEquip('gear');});return;}
    g.push(st[0]);await saveEquip('gear');gymSay(`${st[1]} ticked`);return;}
  if(t.closest('[data-discarddraft]')){
    if(await uiConfirm('Discard the unfinished session? Nothing you logged in it is kept.',{ok:'Discard session',cancel:'Keep it',danger:true})){await idbDel('kv','woDraft');renderTrainStart();toast('Discarded');}return;}
  const sd=t.closest('[data-startday]');if(sd){closeModal();startSession(sd.dataset.startday,null,sd.dataset.startplan);return;}
  const ow=t.closest('[data-openwo]');if(ow){if(curView==='history')histScroll=window.scrollY;openWorkout(ow.dataset.openwo);return;}
  if(t.closest('#helpBtn')){go('plan');return;}
  if(t.closest('#notesBack')){notesBack();return;}
  {const nb=t.closest('[data-note]');if(nb){noteGo(nb.dataset.note);return;}}
  {const na=t.closest('[data-noteask]');if(na){notesAsk(na.dataset.noteask);return;}}
  if(t.closest('[data-notetargets]')){window.targetsFrom='plan';go('targets');return;}
  if(t.closest('[data-notetrain]')){go('train');return;}
  if(t.closest('#notesClear')){const i=$('#notesQ');i.value='';notesSearch('');i.focus();return;}
  if(t.closest('#gearBtn')){settingsModal();return;}
  if(t.closest('#foodNewBtn')){foodNewModal();return;}
  if(t.closest('[data-coachweek]')){go('coach');setTimeout(()=>{const d=$('#coachTop details.coachweek');if(d)d.open=true;},60);return;} // the numbers stay in sight
  if(t.closest('#addFoodBtn')){addFoodModal();return;}
  if(t.closest('#addRecipeBtn')){recipeModal();return;}
  if(t.closest('#addMealBtn')){buildMealModal();return;}
  if(t.closest('#addMeasureBtn')){weighInToday();return;}
  if(t.closest('#addPhotoBtn')){addPhotoModal();return;}
});
$('#dtlInput').addEventListener('input',()=>{if(curView==='food')renderFood();}); // the box is also the search
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&$('#modalRoot').children.length){sheetDismiss(true);return;}
  if(e.key==='Escape'&&!$('#acctMenu').classList.contains('hidden')){acctMenu(false);$('#acctBtn').focus();return;}
  if(e.key==='Escape'&&!$('#coachMenu').classList.contains('hidden')){coachMenu(false);$('#coachMore').focus();return;}
  // activate clickable rows (role="button" divs) with Enter/Space
  if((e.key==='Enter'||e.key===' ')&&e.target instanceof Element&&e.target.matches('div[role="button"]')){e.preventDefault();e.target.click();}
});
$('#weightChart').addEventListener('click',e=>{
  const r=e.target.getBoundingClientRect();const cx=e.clientX-r.left,cy=e.clientY-r.top;
  const tip=$('#chartTip'),sel=$('#chartSel');let best=null,bd=32; // the nearest dot within 32 px
  for(const p of chartPts){const d=Math.hypot(p.cssX-cx,p.cssY-cy);if(d<bd){bd=d;best=p;}}
  if(!best){tip.classList.add('hidden');sel.classList.add('hidden');return;}
  tip.textContent=`${niceDate(best.date)} · ${kgTxt(best.weight)} kg`;
  tip.classList.remove('hidden');
  const tw=tip.offsetWidth||120;tip.style.left=Math.min(Math.max(best.cssX-tw/2,4),r.width-tw-4)+'px';
  tip.style.top=(best.cssY>60?best.cssY-56:best.cssY+16)+'px'; // above the dot, or below it near the top
  sel.style.left=(best.cssX-9)+'px';sel.style.top=(best.cssY-9)+'px';sel.classList.remove('hidden');
  clearTimeout(tip._t);tip._t=setTimeout(()=>{tip.classList.add('hidden');sel.classList.add('hidden');},4000);
});
window.closeModal=closeModal;
document.addEventListener('submit',async e=>{const f=e.target.closest('[data-gyform]');if(!f)return;e.preventDefault();
  const cat=f.dataset.gyform,E=EQUIP,errSel=cat==='plates'?'#gyErr2':'#gyErr';
  const bad=(msg,inp)=>{const el=$(errSel),i=inp&&$(inp);if(el){el.textContent=msg;el.classList.remove('hidden');}if(i){i.setAttribute('aria-invalid','true');i.setAttribute('aria-describedby',errSel.slice(1));i.focus();try{i.select();}catch(x){}}};
  let said='';
  if(cat==='bars'){const name=$('#gyBarName').value.trim(),kg=+$('#gyBarKg').value;if(!name)return bad('Give the bar a name, e.g. EZ bar','#gyBarName');if(!(kg>=1&&kg<=60))return bad('Bars weigh between 1 and 60 kg','#gyBarKg');
    (E.bars=E.bars||[]).push({name,kg});E.bars.sort((a,b)=>a.kg-b.kg);said=`Added ${name}`;gymFocus=`[data-gyrm="bars:${E.bars.findIndex(b=>b.name===name&&b.kg===kg)}"]`;}
  else if(cat==='plates'){const kg=+$('#gyPlKg').value;if(!(kg>=0.25&&kg<=50))return bad('Plates go from 0.25 to 50 kg','#gyPlKg');const ex=(E.plates=E.plates||[]).find(p=>p.kg===kg);if(ex)ex.n+=2;else E.plates.push({kg,n:2});E.plates.sort((a,b)=>a.kg-b.kg);
    said=`Added a pair of ${gymKg(kg)} kg plates`;gymFocus=`[data-gyplate="${E.plates.findIndex(p=>p.kg===kg)}:1"]`;}
  else if(cat==='dumbbells'||cat==='kettlebells'){const v=+$('#gyNew').value;if(!(v>=0.5&&v<=200))return bad('Weights go from 0.5 to 200 kg','#gyNew');
    if((E[cat]||[]).includes(v))return bad(`You already have ${cat==='dumbbells'?`a ${gymKg(v)} kg pair`:`a ${gymKg(v)} kg kettlebell`}`,'#gyNew');(E[cat]=E[cat]||[]).push(v);E[cat].sort((a,b)=>a-b);said=`Added ${gymKg(v)} kg`;gymFocus='#gyNew';}
  else{const v=$('#gyNew').value.trim();if(!v)return bad('Type a name','#gyNew');
    if(cat==='gear'){const st=GYM_STATIONS.find(s=>gymIsStation(s,v));if(st){if(!(E.gear||[]).some(x=>gymIsStation(st,x)))(E.gear=E.gear||[]).push(st[0]);gymFocus=`[data-gytick="${GYM_STATIONS.indexOf(st)}"]`;await saveEquip('gear');gymSay(`${st[1]} ticked`);return;}
      if((E.gear||[]).some(x=>String(x).toLowerCase()===v.toLowerCase()))return bad('That one is already on your list','#gyNew');}
    (E[cat]=E[cat]||[]).push(v);said=`Added ${v}`;gymFocus='#gyNew';}
  await saveEquip(cat);gymSay(said);});
$('#coachForm').addEventListener('submit',e=>{e.preventDefault();coachSend($('#coachInput').value);});
$('#dtlForm').addEventListener('submit',e=>{e.preventDefault();describeToLog($('#dtlInput').value);});
/* The Home food box grows with what you type, so a long description stays fully visible. Enter sends, Shift+Enter is a new line. */
(function(){const ta=$('#dtlInput');const grow=()=>{ta.style.height='auto';ta.style.height=Math.min(ta.scrollHeight+2,260)+'px';};
  ta.addEventListener('input',grow);ta.addEventListener('focus',grow);window.dtlGrow=grow;
  // Enter: a description ("2 eggs and toast") goes to Check macros; a word or two is a search, so Enter only closes the keyboard
  ta.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();const v=ta.value.trim();
    if(v.split(/\s+/).length>=3||/\d/.test(v))$('#dtlForm').requestSubmit();else ta.blur();}});})();
/* Voice input: Web Speech API where the browser has it (Chrome/Android, Safari 17+); buttons stay hidden elsewhere. */
(function(){
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR)return;
  const MIC='<svg class="ic-s" aria-hidden="true"><use href="#i-mic"/></svg>';
  const wire=(btnId,inputId,onDone)=>{const btn=$('#'+btnId);if(!btn)return;btn.classList.remove('hidden');
    let rec=null;
    btn.onclick=()=>{
      if(rec){try{rec.stop();}catch{}return;}
      rec=new SR();rec.lang=navigator.language||'en-ZA';rec.interimResults=true;
      const input=$('#'+inputId);const base=input.value?input.value+' ':'';
      btn.classList.add('rec');btn.textContent='◼';btn.setAttribute('aria-label','Stop dictating');
      rec.onresult=e=>{let t='';for(const r of e.results)t+=r[0].transcript;input.value=base+t;input.dispatchEvent(new Event('input'));};
      rec.onerror=()=>{};
      rec.onend=()=>{btn.classList.remove('rec');btn.innerHTML=MIC;btn.setAttribute('aria-label','Dictate');rec=null;if(onDone&&input.value.trim())onDone(input.value);};
      try{rec.start();}catch{rec=null;btn.classList.remove('rec');btn.innerHTML=MIC;}
    };};
  wire('coachMic','coachInput',null);
  wire('dtlMic','dtlInput',null);
})();

