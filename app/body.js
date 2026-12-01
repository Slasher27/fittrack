/* ============================ WEIGHT (rebuilt 2026-12-01 from the approved design) ============================
   One big number and a sentence, the chart, ONE "Weigh in" button, a photos row, history as plain rows
   (tap one to change or remove it). */
let bodyShowAll=false;
const kgTxt=n=>(Math.round(n*10)/10).toFixed(1);
const hasW=m=>m&&m.weight!=null&&m.weight!==''&&+m.weight>0; // a real weight (0 or blank is no weight)
const dateY=d=>niceDate(d)+(d&&d.slice(0,4)!==todayStr().slice(0,4)?' '+d.slice(0,4):''); // the year when it isn't this year
const measOrder=(a,b)=>a.date<b.date?1:a.date>b.date?-1:(b.ts||b.up||0)-(a.ts||a.up||0); // newest first; same day: the latest saved first
/* how many photos and the latest date, without loading the images (count + a key-only cursor on the date index) */
function photoStats(){return new Promise(res=>{try{const st=tx('photos','readonly');const out={n:0,last:null};
  const c=st.count();c.onsuccess=()=>{out.n=c.result;if(!out.n)return res(out);
    const k=st.index('date').openKeyCursor(null,'prev');k.onsuccess=()=>{out.last=k.result?k.result.key:null;res(out);};k.onerror=()=>res(out);};
  c.onerror=()=>res(out);}catch(e){res({n:0,last:null});}});}
async function renderBody(){
  const list=(await idbGetAll('measurements')).sort(measOrder);
  const withW=list.filter(hasW);
  const latest=withW[0],goal=+SET.goalWeight||0,start=+SET.startWeight||0;
  const ph=await photoStats();
  const camIcon='<svg class="ic-s rowic" aria-hidden="true"><use href="#i-camera"/></svg>';
  const daysAgo=d=>{const n=Math.round((parseD(todayStr())-parseD(d))/864e5);return n<=0?'today':n===1?'yesterday':`${n} days ago`;};
  $('#bodyPhotos').innerHTML=`<div class="rowlist bodyphotos"><button type="button" class="rowitem strow rowtap" data-nav="photos">${camIcon}<span class="rowmain"><span class="rowt">Progress photos</span><span class="rows">${ph.n?`${ph.n} photo${ph.n===1?'':'s'}${ph.last?` · last one ${daysAgo(ph.last)}`:''}`:'Photos show changes the scale misses'}</span></span><svg class="ic-s chev" aria-hidden="true"><use href="#i-next"/></svg></button></div>`;
  $('#bodyChart').classList.toggle('hidden',!latest);$('#bodyHist').classList.toggle('hidden',!list.length);
  if(!latest){
    $('#bodyTop').innerHTML=`<h3 class="bodyempty-t">No weigh-ins yet</h3><p class="ob-lead">Weigh yourself first thing in the morning, after the toilet and before eating, a few times a week. Daily weight goes up and down with water and food, so the app shows you the average trend, not single days.</p>`;
  } else {
    const w=+latest.weight;
    // this week: the 7-day average now against the 7-day average a week earlier (the trend, not single days)
    const back=n=>dstr(new Date(parseD(latest.date).getTime()-n*864e5));
    const avgIn=(from,to)=>{const a=withW.filter(m=>m.date>from&&m.date<=to);return a.length?a.reduce((s,m)=>s+ +m.weight,0)/a.length:null;};
    const nowA=avgIn(back(7),latest.date),thenA=avgIn(back(14),back(7));
    const wk=nowA!=null&&thenA!=null?Math.round((nowA-thenA)*10)/10:null;
    const fresh=(parseD(todayStr())-parseD(latest.date))/864e5<=7; // "this week" only while the weigh-ins are recent
    const wkTxt=wk==null||!fresh?'':Math.abs(wk)<0.1?'About the same as last week.':`${kgTxt(Math.abs(wk))} kg ${wk<0?'down':'up'} this week.`;
    // which way the goal points: from your starting weight, else your profile goal (build muscle = up)
    const dir=start&&goal&&start!==goal?Math.sign(start-goal):(typeof PROFILE!=='undefined'&&PROFILE&&PROFILE.goal?.type==='muscle'?-1:1); // 1 = losing, -1 = gaining
    const left=goal?Math.round((w-goal)*dir*10)/10:null; // > 0: still to go
    const goalTxt=left==null?'':Math.abs(w-goal)<0.3?`You are at your goal of ${kgTxt(goal)} kg.`:left>0?`${kgTxt(left)} kg to go to ${kgTxt(goal)} kg.`:`You passed your goal of ${kgTxt(goal)} kg by ${kgTxt(-left)} kg.`;
    const since=start?Math.round((w-start)*10)/10:null;
    $('#bodyTop').innerHTML=`<div class="bodybig"><b>${kgTxt(w)}</b><span>kg</span></div>
      <p class="ob-lead">${[wkTxt,goalTxt].filter(Boolean).join(' ')||'Keep weighing in to see your trend.'}</p>
      <p class="scr-note bodysince">${esc(dateY(latest.date))}${since!=null&&Math.abs(since)>=0.1?` · ${kgTxt(Math.abs(since))} kg ${since<0?'down':'up'} since you started at ${kgTxt(start)} kg`:''}</p>`;
  }
  {const t=(await idbByDate('measurements',todayStr())).some(hasW);$('#addMeasureBtn').textContent=t?'Change today\u2019s weigh-in':'Weigh in';}
  $$('#bodyChart [data-crange]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.crange===chartRange));
  if(latest)drawWeightChart(withW.slice().reverse());
  const extra=m=>{const parts=[];for(const[k,l]of[['waist','Waist'],['chest','Chest'],['arm','Arm'],['thigh','Thigh']])if(m[k])parts.push(`${l} ${esc(String(m[k]))} cm`);if(m.notes)parts.push(`“${esc(m.notes)}”`);return parts.join(' · ');};
  const shown=bodyShowAll?list:list.slice(0,6);
  $('#measureList').innerHTML=list.length?`<div class="rowlist">${shown.map(m=>{const x=extra(m);
    return `<button type="button" class="rowitem strow rowtap bodyrow" data-editmeas="${esc(m.id)}"><span class="sr-only">Change </span><span class="rowmain"><span class="rowt">${esc(dateY(m.date))}</span>${x?`<span class="rows">${x}</span>`:''}</span><span class="rowk">${hasW(m)?`${kgTxt(+m.weight)} kg`:'–'}</span></button>`;}).join('')}</div>`
    +(list.length>6?`<button type="button" class="linkbtn" id="bodyMore">${bodyShowAll?'Show fewer':`Show all ${list.length}`}</button>`:''):'';
  const more=$('#bodyMore');if(more)more.onclick=async()=>{bodyShowAll=!bodyShowAll;await renderBody();const b=$('#bodyMore');if(b)b.focus({preventScroll:true});};
}
/* "Weigh in" on this screen is always for today: today's weigh-in opens to change (the one with a weight, latest saved), otherwise a new one */
async function weighInToday(){const t=(await idbByDate('measurements',todayStr())).sort(measOrder),m=t.find(hasW)||t[0];addMeasureModal(m?m.id:undefined,todayStr());}
// a rotated phone or resized window: redraw the chart at its new size (and keep tap targets right)
let bodyResizeT=null;window.addEventListener('resize',()=>{clearTimeout(bodyResizeT);bodyResizeT=setTimeout(()=>{if(curView==='body')renderBody();},200);});
let chartPts=[]; // css-pixel positions of drawn weigh-ins, for the tap tooltip
function drawWeightChart(data){
  // Drawn at 2x for sharp lines; every size below is in CSS pixels times SC. Redrawn on resize (see renderBody).
  const cv=$('#weightChart'),ctx=cv.getContext('2d'),SC=2,cw=cv.clientWidth||340,ch=Math.round(Math.min(260,Math.max(190,cw*0.6)));
  const W=cv.width=cw*SC,H=cv.height=ch*SC;cv.style.height=ch+'px';
  ctx.clearRect(0,0,W,H);chartPts=[];const sel=$('#chartSel');if(sel)sel.classList.add('hidden');
  let pts=data.filter(hasW).map(d=>({...d,weight:+d.weight})); // numbers, even if a record holds "82.4"
  const all=pts.length;
  if(chartRange>0){const cut=new Date();cut.setDate(cut.getDate()-chartRange);const cs=dstr(cut);pts=pts.filter(p=>p.date>=cs);}
  const words={30:'the last month',90:'the last 3 months',0:'all your weigh-ins'}[chartRange]||'this period';
  if(pts.length<1){ctx.fillStyle=cssVar('--muted');ctx.font=`${15*SC}px sans-serif`;ctx.textAlign='center';ctx.fillText(all?'No weigh-ins in this period. Try Everything.':'Weigh in to see your trend',W/2,H/2);
    cv.setAttribute('aria-label',all?'No weigh-ins in this period.':'No weigh-ins yet.');return;}
  // rolling 7-day average: the trend that matters, not single days
  const avg=pts.map(p=>{const t=parseD(p.date).getTime();const win=pts.filter(q=>{const qt=parseD(q.date).getTime();return qt<=t&&qt>t-7*864e5;});
    return{date:p.date,weight:win.reduce((s,q)=>s+q.weight,0)/win.length};});
  const G=+SET.goalWeight>0?+SET.goalWeight:null;
  const dw=pts.map(p=>p.weight).concat(avg.map(a=>a.weight));let lo=Math.min(...dw),hi=Math.max(...dw);
  const near=G!=null&&G>=lo-Math.max(3,hi-lo)&&G<=hi+Math.max(3,hi-lo); // a goal far from your weights gets an arrow note, not a squashed chart
  if(G!=null&&near){lo=Math.min(lo,G);hi=Math.max(hi,G);}
  lo-=0.4;hi+=0.4;if(hi-lo<2){const m=(hi+lo)/2;lo=m-1;hi=m+1;}
  const L=8*SC,R=W-44*SC,T=12*SC,B=H-30*SC; // plot box: weights labelled on the right, dates below
  const xs=pts.map(p=>parseD(p.date).getTime()),minX=Math.min(...xs),maxX=Math.max(...xs);
  const X=t=>maxX===minX?(L+R)/2:L+(t-minX)/(maxX-minX)*(R-L);
  const Y=w=>T+(1-(w-lo)/(hi-lo))*(B-T);
  // round gridlines
  const step=[0.5,1,2,5,10,20].find(s=>(hi-lo)/s<=4)||50;
  ctx.font=`${14*SC}px sans-serif`;ctx.textAlign='left';ctx.lineWidth=1*SC;
  for(let g=Math.ceil(lo/step)*step;g<=hi;g+=step){const y=Y(g);ctx.strokeStyle=cssVar('--line');ctx.beginPath();ctx.moveTo(L,y);ctx.lineTo(R,y);ctx.stroke();
    ctx.fillStyle=cssVar('--muted');ctx.fillText(step<1?g.toFixed(1):String(Math.round(g)),R+6*SC,y+5*SC);}
  // the goal
  if(G!=null){ctx.fillStyle=cssVar('--ink');ctx.font=`bold ${14*SC}px sans-serif`;ctx.textAlign='left';
    if(near){ctx.strokeStyle=cssVar('--ink');ctx.setLineDash([6*SC,5*SC]);ctx.lineWidth=1.5*SC;ctx.beginPath();ctx.moveTo(L,Y(G));ctx.lineTo(R,Y(G));ctx.stroke();ctx.setLineDash([]);
      const above=Y(G)-T>24*SC;ctx.fillText('Goal '+kgTxt(G)+' kg',L+2*SC,above?Y(G)-7*SC:Y(G)+19*SC);}
    else ctx.fillText(`Goal ${kgTxt(G)} kg ${G<lo?'↓':'↑'}`,L+2*SC,G<lo?B-8*SC:T+16*SC);}
  // dates along the bottom: first, middle, last
  ctx.fillStyle=cssVar('--muted');ctx.font=`${14*SC}px sans-serif`;
  const md=d=>parseD(d).toLocaleDateString(undefined,{day:'numeric',month:'short'});
  const ds=[[pts[0].date,'left',L]];if(pts.length>2&&maxX>minX){const mid=pts[Math.floor(pts.length/2)];ds.push([mid.date,'center',X(parseD(mid.date).getTime())]);}
  if(pts.length>1&&maxX>minX)ds.push([pts[pts.length-1].date,'right',R]);
  for(const[d,al,x]of ds){ctx.textAlign=al;ctx.fillText(md(d),x,H-8*SC);}
  // weigh-ins: dots only (the trend line carries the shape)
  ctx.fillStyle=cssVar('--muted');
  for(const p of pts){const x=X(parseD(p.date).getTime()),y=Y(p.weight);ctx.beginPath();ctx.arc(x,y,3.2*SC,0,7);ctx.fill();chartPts.push({cssX:x/SC,cssY:y/SC,date:p.date,weight:p.weight});}
  // the 7-day average line
  ctx.strokeStyle=cssVar('--brand');ctx.lineWidth=2.6*SC;ctx.lineJoin='round';ctx.lineCap='round';ctx.beginPath();
  avg.forEach((p,i)=>{const x=X(parseD(p.date).getTime()),y=Y(p.weight);i?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.stroke();
  // what the chart shows, in words, for screen readers
  cv.setAttribute('aria-label',`Weight over ${words}: from ${kgTxt(pts[0].weight)} kg on ${md(pts[0].date)} to ${kgTxt(pts[pts.length-1].weight)} kg on ${md(pts[pts.length-1].date)}${G!=null?`, goal ${kgTxt(G)} kg`:''}. Every weigh-in is listed under History.`);
}
async function addMeasureModal(editId,date){
  const m=editId?await idbGet('measurements',editId):null;
  const day=m?m.date:date||todayStr();
  const allM=await idbGetAll('measurements');
  const prevFor=d=>allM.filter(x=>hasW(x)&&x.date<d&&(!m||x.id!==m.id)).sort(measOrder)[0];
  let prev=prevFor(day);
  const v=x=>x==null?'':x;
  const fld=(id,label,val)=>`<label class="sh-fl" for="${id}">${label}<input id="${id}" type="number" step="0.1" inputmode="decimal" value="${v(val)}"></label>`;
  const more=m&&(m.waist||m.chest||m.arm||m.thigh||m.notes);
  openModal(`${shHead(m?'Change weigh-in':'Weigh in',prev?`Last time: ${kgTxt(+prev.weight)} kg on ${esc(dateY(prev.date))}`:'')}
    ${shAmount('msW','Weight',v(m?.weight),'kg','0.1')}
    <p class="sh-note" id="msDelta" aria-live="polite"></p>
    <details class="sh-more"${more?' open':''}><summary><span><span class="sh-mt">More measurements</span><span class="sh-sub">Waist, chest, arm, thigh, a note</span></span><svg class="ic-s" aria-hidden="true"><use href="#i-next"/></svg></summary>
      <div class="sh-grid">${fld('msWa','Waist (cm)',m?.waist)}${fld('msCh','Chest (cm)',m?.chest)}${fld('msAr','Arm (cm)',m?.arm)}${fld('msTh','Thigh (cm)',m?.thigh)}</div>
      <label class="sh-fl" for="msN">Note<textarea id="msN" placeholder="How you feel, energy, sleep">${m?esc(m.notes||''):''}</textarea></label>
      <label class="sh-fl" for="msDate">Day<input id="msDate" type="date" value="${day}"></label></details>
    <button type="button" class="btn sh-go" id="msSave">Save weight</button>
    ${m?`<div class="sh-links"><span></span><button type="button" class="linkbtn danger" id="msDel">Remove this weigh-in</button></div>`:''}`);
  const delta=()=>{const w=parseFloat($('#msW').value),d=prev&&w?Math.round((w-prev.weight)*10)/10:null;
    $('#msDelta').textContent=d==null?'':d===0?'The same as last time':`${kgTxt(Math.abs(d))} kg ${d<0?'less':'more'} than last time`;};
  const label=()=>{$('#msSave').textContent=$('#msW').value?'Save weight':'Save';};
  $('#msW').addEventListener('input',()=>{delta();label();});delta();label();
  $('#msDate').addEventListener('change',()=>{prev=prevFor($('#msDate').value||day);const s=$('#modalRoot .sh-h .sh-sub');if(s)s.textContent=prev?`Last time: ${kgTxt(+prev.weight)} kg on ${dateY(prev.date)}`:'';delta();});
  setTimeout(()=>{const w=$('#msW');if(w){w.focus();w.select();}},80);
  $('#msW').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('#msSave').click();}});
  const del=$('#msDel');if(del)del.onclick=async()=>{await idbDel('measurements',m.id);closeModal();await renderBody();renderToday();
    if(curView==='body'){const h=$('#bodyHist .scr-h');if(h)h.focus({preventScroll:true});}
    toastAction(`Removed the weigh-in from ${dateInText(m.date)}`,'Undo',async()=>{
      if(hasW(m)&&(await idbByDate('measurements',m.date)).some(hasW)){toast('Not brought back: that day already has a new weigh-in');return;} // never two weights for one day
      await idbPut('measurements',m);renderBody();renderToday();});};
  $('#msSave').onclick=async()=>{const w=$('#msW').value,wa=+$('#msWa').value||null,ch=+$('#msCh').value||null,ar=+$('#msAr').value||null,th=+$('#msTh').value||null,n=$('#msN').value.trim();
    if(!w&&!wa&&!ch&&!ar&&!th&&!n){toast('Enter your weight');$('#msW').focus();return;}
    if(w&&!(+w>=20&&+w<=400)){toast('Enter your weight in kilograms, e.g. 83');$('#msW').focus();return;}
    await idbPut('measurements',{id:m?m.id:uid(),date:$('#msDate').value||day,weight:w?+w:null,waist:wa,chest:ch,arm:ar,thigh:th,notes:n,ts:Date.now()});
    closeModal();buzz();toast(m?'Weigh-in updated':'Weight saved');renderBody();renderToday();};
}

/* ============================ PHOTOS ============================ */
async function renderPhotos(){
  const list=(await idbGetAll('photos')).sort((a,b)=>a.date<b.date?1:(a.date>b.date?-1:b.ts-a.ts));
  const grid=$('#photoGrid');
  if(!list.length){grid.innerHTML=`<div class="empty"><span class="ic">📷</span>No photos yet.</div>`;return;}
  grid.className='pgrid';
  grid.innerHTML=list.map(p=>{if(!p.blob)return `<div class="pcell pending" aria-label="Photo syncing"><span class="tag2">${esc(p.category||'')}</span><span class="cap">${niceDate(p.date)} · syncing…</span></div>`;const url=URL.createObjectURL(p.blob);return `<div class="pcell" role="button" tabindex="0" data-photo="${p.id}"><img src="${url}" alt="${esc(p.category||'Progress')} photo, ${niceDate(p.date)}"><span class="tag2">${esc(p.category||'')}</span><span class="cap">${niceDate(p.date)}</span></div>`;}).join('');
}
function addPhotoModal(){
  let cat='Front';
  openModal(`${shHead('Add a progress photo')}
   <label class="sh-fl" for="phFile">Photo<input id="phFile" type="file" accept="image/*" capture="environment"></label>
   <img class="ph-big hidden" id="phPrev" alt="The photo you chose">
   <fieldset class="sh-meals"><legend>Angle</legend><div class="sh-mealbtns three">${['Front','Side','Back'].map(c=>`<button type="button" data-phcat="${c}" aria-pressed="${c===cat}">${c}</button>`).join('')}</div></fieldset>
   <label class="sh-datel hidden" for="phDate" id="phDateWrap">Day<input id="phDate" type="date" value="${todayStr()}" max="${todayStr()}"></label>
   <label class="sh-fl" for="phNote">Note, if you want one<input id="phNote" placeholder="e.g. morning, before breakfast" autocomplete="off"></label>
   <button type="button" class="btn sh-go" id="phSave">Save photo</button>
   <div class="sh-links"><button type="button" class="linkbtn" id="phDayBtn">It was another day</button></div>`);
  const m=$('#modalRoot .modal');
  m.addEventListener('click',e=>{const b=e.target.closest('[data-phcat]');if(!b)return;cat=b.dataset.phcat;m.querySelectorAll('[data-phcat]').forEach(x=>x.setAttribute('aria-pressed',x===b));});
  let prev=null;m.onDismiss=()=>{if(prev)URL.revokeObjectURL(prev);};
  $('#phFile').addEventListener('change',()=>{m.dataset.dirty='1';const f=$('#phFile').files[0],im=$('#phPrev');if(prev)URL.revokeObjectURL(prev);prev=f?URL.createObjectURL(f):null;im.classList.toggle('hidden',!prev);if(prev)im.src=prev;});$('#phNote').addEventListener('input',()=>{m.dataset.dirty='1';});
  $('#phDayBtn').onclick=()=>{$('#phDateWrap').classList.remove('hidden');$('#phDayBtn').classList.add('hidden');$('#phDate').focus();};
  $('#phSave').onclick=async()=>{const file=$('#phFile').files[0];if(!file){toast('Choose a photo');$('#phFile').focus();return;}
    const date=$('#phDate').value||todayStr(),note=$('#phNote').value.trim();$('#phSave').disabled=true;
    const blob=await compressImage(file);
    await idbPut('photos',{id:uid(),date,category:cat,note,blob,ts:Date.now()});
    closeModal();buzz();toast('Photo saved');renderPhotos();};
}
function compressImage(file){return new Promise(res=>{const img=new Image();img.onload=()=>{const max=1280;let{width:w,height:h}=img;if(w>h&&w>max){h=h*max/w;w=max;}else if(h>max){w=w*max/h;h=max;}
  const cv=document.createElement('canvas');cv.width=w;cv.height=h;cv.getContext('2d').drawImage(img,0,0,w,h);cv.toBlob(b=>res(b||file),'image/jpeg',0.82);};img.src=URL.createObjectURL(file);});}
function viewPhotoModal(id){idbGet('photos',id).then(p=>{if(!p){toast('Photo no longer exists');renderPhotos();return;}
  if(!p.blob)return toast('Photo still syncing from your account');
  const url=URL.createObjectURL(p.blob);let cat=['Front','Side','Back'].includes(p.category)?p.category:'Front';
  openModal(`${shHead(`${esc(p.category)}, ${esc(dateInText(p.date))}`)}
   <img class="ph-big" src="${url}" alt="${esc(p.category||'Progress')} photo, ${niceDate(p.date)}">
   <fieldset class="sh-meals"><legend>Angle</legend><div class="sh-mealbtns three">${['Front','Side','Back'].map(c=>`<button type="button" data-phcat="${c}" aria-pressed="${c===cat}">${c}</button>`).join('')}</div></fieldset>
   <label class="sh-datel" for="phEdate">Day<input id="phEdate" type="date" value="${p.date}" max="${todayStr()}"></label>
   <label class="sh-fl" for="phEnote">Note, if you want one<input id="phEnote" value="${esc(p.note||'')}" placeholder="e.g. morning, before breakfast" autocomplete="off"></label>
   <button type="button" class="btn sh-go" id="phEsave">Save changes</button>
   <div class="sh-links"><span></span><button type="button" class="linkbtn danger" data-delphoto="${esc(p.id)}">Delete photo</button></div>`);
  const m=$('#modalRoot .modal');m.onDismiss=()=>URL.revokeObjectURL(url);
  m.addEventListener('click',e=>{const b=e.target.closest('[data-phcat]');if(!b)return;cat=b.dataset.phcat;m.dataset.dirty='1';m.querySelectorAll('[data-phcat]').forEach(x=>x.setAttribute('aria-pressed',x===b));});
  ['phEdate','phEnote'].forEach(i=>$('#'+i).addEventListener('input',()=>{m.dataset.dirty='1';}));
  $('#phEsave').onclick=async()=>{const date=$('#phEdate').value||p.date,note=$('#phEnote').value.trim();
    await idbPut('photos',{...p,category:cat,date,note});
    closeModal();toast('Photo updated');renderPhotos();};
});}

