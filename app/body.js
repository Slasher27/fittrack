/* ============================ WEIGHT (rebuilt 2026-12-01 from the approved design) ============================
   One big number and a sentence, the chart, ONE "Weigh in" button, a photos row, history as plain rows
   (tap one to change or remove it). */
let bodyShowAll=false;
const kgTxt=n=>(Math.round(n*10)/10).toFixed(1);
async function renderBody(){
  const list=(await idbGetAll('measurements')).sort((a,b)=>a.date<b.date?1:(a.date>b.date?-1:(b.ts||0)-(a.ts||0)));
  const withW=list.filter(m=>m.weight!=null&&m.weight!=='');
  const latest=withW[0],goal=+SET.goalWeight||0,start=+SET.startWeight||0;
  const photos=await idbGetAll('photos'),lastPhoto=photos.map(p=>p.date).sort().pop();
  const camIcon='<svg class="ic-s rowic" aria-hidden="true"><use href="#i-camera"/></svg>';
  const daysAgo=d=>{const n=Math.round((parseD(todayStr())-parseD(d))/864e5);return n<=0?'today':n===1?'yesterday':`${n} days ago`;};
  $('#bodyPhotos').innerHTML=`<div class="rowlist bodyphotos"><button type="button" class="rowitem strow rowtap" data-nav="photos">${camIcon}<span class="rowmain"><span class="rowt">Progress photos</span><span class="rows">${photos.length?`${photos.length} photo${photos.length===1?'':'s'} · last one ${daysAgo(lastPhoto)}`:'Photos show changes the scale misses'}</span></span><svg class="ic-s chev" aria-hidden="true"><use href="#i-next"/></svg></button></div>`;
  $('#bodyChart').classList.toggle('hidden',!latest);$('#bodyHist').classList.toggle('hidden',!list.length);
  if(!latest){
    $('#bodyTop').innerHTML=`<h3 class="bodyempty-t">No weigh-ins yet</h3><p class="ob-lead">Weigh yourself first thing in the morning, after the toilet and before eating, a few times a week. Daily weight goes up and down with water and food, so the app shows you the average trend, not single days.</p>`;
  } else {
    const w=+latest.weight;
    // this week: today's weight against the last weigh-in from a week or more ago
    const wkAgo=dstr(new Date(parseD(latest.date).getTime()-7*864e5)),prev=withW.find(m=>m.date<=wkAgo);
    const wk=prev?Math.round((w-prev.weight)*10)/10:null;
    const wkTxt=wk==null?'':Math.abs(wk)<0.1?'About the same as a week ago.':`${kgTxt(Math.abs(wk))} kg ${wk<0?'down':'up'} on a week ago.`;
    const toGo=goal?Math.round((w-goal)*10)/10:null;
    const goalTxt=toGo==null?'':Math.abs(toGo)<0.3?`You are at your goal of ${kgTxt(goal)} kg.`:`${kgTxt(Math.abs(toGo))} kg to go to ${kgTxt(goal)} kg.`;
    const since=start?Math.round((w-start)*10)/10:null;
    $('#bodyTop').innerHTML=`<div class="bodybig"><b>${kgTxt(w)}</b><span>kg</span></div>
      <p class="ob-lead">${[wkTxt,goalTxt].filter(Boolean).join(' ')||'Keep weighing in to see your trend.'}</p>
      <p class="scr-note bodysince">${esc(niceDate(latest.date))}${since!=null&&Math.abs(since)>=0.1?` · ${kgTxt(Math.abs(since))} kg ${since<0?'down':'up'} since you started at ${kgTxt(start)} kg`:''}</p>`;
  }
  $$('#bodyChart [data-crange]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.crange===chartRange));
  if(latest)drawWeightChart(withW.slice().reverse());
  const extra=m=>{const parts=[];for(const[k,l]of[['waist','Waist'],['chest','Chest'],['arm','Arm'],['thigh','Thigh']])if(m[k])parts.push(`${l} ${esc(String(m[k]))} cm`);if(m.notes)parts.push(`“${esc(m.notes)}”`);return parts.join(' · ');};
  const shown=bodyShowAll?list:list.slice(0,6);
  $('#measureList').innerHTML=list.length?`<div class="rowlist">${shown.map(m=>{const x=extra(m);
    return `<button type="button" class="rowitem strow rowtap bodyrow" data-editmeas="${esc(m.id)}" aria-label="${esc(niceDate(m.date))}${m.weight!=null&&m.weight!==''?`, ${kgTxt(+m.weight)} kg`:''}. Tap to change"><span class="rowmain"><span class="rowt">${esc(niceDate(m.date))}</span>${x?`<span class="rows">${x}</span>`:''}</span><span class="rowk">${m.weight!=null&&m.weight!==''?`${kgTxt(+m.weight)} kg`:'–'}</span></button>`;}).join('')}</div>`
    +(list.length>6?`<button type="button" class="linkbtn" id="bodyMore">${bodyShowAll?'Show fewer':`Show all ${list.length}`}</button>`:''):'';
  const more=$('#bodyMore');if(more)more.onclick=()=>{bodyShowAll=!bodyShowAll;renderBody();};
}
/* "Weigh in" on this screen is always for today: today's weigh-in opens to change, otherwise a new one */
async function weighInToday(){const m=(await idbByDate('measurements',todayStr()))[0];addMeasureModal(m?m.id:undefined,todayStr());}
let chartPts=[]; // css-pixel positions of drawn weigh-ins, for the tap tooltip
function drawWeightChart(data){
  const cv=$('#weightChart'),ctx=cv.getContext('2d');const W=cv.width=cv.clientWidth*2,H=cv.height=480;
  ctx.clearRect(0,0,W,H);chartPts=[];
  let pts=data.filter(d=>d.weight!=null);
  if(chartRange>0){const cut=new Date();cut.setDate(cut.getDate()-chartRange);const cs=dstr(cut);pts=pts.filter(p=>p.date>=cs);}
  if(pts.length<1){ctx.fillStyle=cssVar('--muted');ctx.font='24px sans-serif';ctx.textAlign='center';ctx.fillText('Log weigh-ins to see your trend',W/2,H/2);return;}
  // rolling 7-day average — the signal that matters for recomp
  const avg=pts.map(p=>{const t=parseD(p.date).getTime();
    const win=pts.filter(q=>{const qt=parseD(q.date).getTime();return qt<=t&&qt>t-7*864e5;});
    return{date:p.date,weight:win.reduce((s,q)=>s+q.weight,0)/win.length};});
  const pad=60;const xs=pts.map(p=>parseD(p.date).getTime());
  const ws=pts.map(p=>p.weight).concat(avg.map(a=>a.weight)).concat([SET.goalWeight]);
  let minW=Math.min(...ws)-0.5,maxW=Math.max(...ws)+0.5;if(maxW-minW<2){maxW+=1;minW-=1;}
  const minX=Math.min(...xs),maxX=Math.max(...xs)||minX+1;
  const X=t=>pad+(maxX===minX?0.5:(t-minX)/(maxX-minX))*(W-pad*1.4);
  const Y=w=>pad*0.5+(1-(w-minW)/(maxW-minW))*(H-pad*1.6);
  // goal line
  ctx.strokeStyle=cssVar('--ink');ctx.setLineDash([8,8]);ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(pad,Y(SET.goalWeight));ctx.lineTo(W-pad*0.4,Y(SET.goalWeight));ctx.stroke();ctx.setLineDash([]);
  ctx.fillStyle=cssVar('--ink');ctx.font='bold 28px sans-serif';ctx.textAlign='left';ctx.fillText('Goal '+SET.goalWeight+' kg',pad+4,Y(SET.goalWeight)-8);
  // axis labels
  ctx.fillStyle=cssVar('--muted');ctx.font='28px sans-serif';ctx.textAlign='right';
  ctx.fillText(maxW.toFixed(1),pad-8,Y(maxW)+6);ctx.fillText(minW.toFixed(1),pad-8,Y(minW)+6);
  // raw weigh-ins: quiet line + dots
  ctx.strokeStyle=cssVar('--line2');ctx.lineWidth=2;ctx.beginPath();
  pts.forEach((p,i)=>{const x=X(parseD(p.date).getTime()),y=Y(p.weight);i?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.stroke();
  ctx.fillStyle=cssVar('--muted');
  pts.forEach(p=>{const x=X(parseD(p.date).getTime()),y=Y(p.weight);
    ctx.beginPath();ctx.arc(x,y,4.5,0,7);ctx.fill();
    chartPts.push({cssX:x/2,cssY:y/2,date:p.date,weight:p.weight});});
  // 7-day average: the bright volt line
  ctx.strokeStyle=cssVar('--brand');ctx.lineWidth=5;ctx.beginPath();
  avg.forEach((p,i)=>{const x=X(parseD(p.date).getTime()),y=Y(p.weight);i?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.stroke();
  ctx.shadowBlur=0;
}
async function addMeasureModal(editId,date){
  const m=editId?await idbGet('measurements',editId):null;
  const day=m?m.date:date||todayStr();
  const allM=await idbGetAll('measurements');
  const prevFor=d=>allM.filter(x=>x.weight!=null&&x.date<d&&(!m||x.id!==m.id)).sort((a,b)=>a.date<b.date?1:-1)[0];
  let prev=prevFor(day);
  const v=x=>x==null?'':x;
  const fld=(id,label,val)=>`<label class="sh-fl" for="${id}">${label}<input id="${id}" type="number" step="0.1" inputmode="decimal" value="${v(val)}"></label>`;
  const more=m&&(m.waist||m.chest||m.arm||m.thigh||m.notes);
  openModal(`${shHead(m?'Change weigh-in':'Weigh in',prev?`Last time: ${prev.weight} kg on ${esc(niceDate(prev.date))}`:'')}
    ${shAmount('msW','Weight',v(m?.weight),'kg','0.1')}
    <p class="sh-note" id="msDelta" aria-live="polite"></p>
    <details class="sh-more"${more?' open':''}><summary><span><span class="sh-mt">More measurements</span><span class="sh-sub">Waist, chest, arm, thigh, a note</span></span><svg class="ic-s" aria-hidden="true"><use href="#i-next"/></svg></summary>
      <div class="sh-grid">${fld('msWa','Waist (cm)',m?.waist)}${fld('msCh','Chest (cm)',m?.chest)}${fld('msAr','Arm (cm)',m?.arm)}${fld('msTh','Thigh (cm)',m?.thigh)}</div>
      <label class="sh-fl" for="msN">Note<textarea id="msN" placeholder="How you feel, energy, sleep">${m?esc(m.notes||''):''}</textarea></label>
      <label class="sh-fl" for="msDate">Day<input id="msDate" type="date" value="${day}"></label></details>
    <button type="button" class="btn sh-go" id="msSave">Save weight</button>
    ${m?`<div class="sh-links"><span></span><button type="button" class="linkbtn danger" id="msDel">Remove this weigh-in</button></div>`:''}`);
  const delta=()=>{const w=parseFloat($('#msW').value),d=prev&&w?Math.round((w-prev.weight)*10)/10:null;
    $('#msDelta').textContent=d==null?'':d===0?'The same as last time':`${Math.abs(d)} kg ${d<0?'less':'more'} than last time`;};
  const label=()=>{$('#msSave').textContent=$('#msW').value?'Save weight':'Save';};
  $('#msW').addEventListener('input',()=>{delta();label();});delta();label();
  $('#msDate').addEventListener('change',()=>{prev=prevFor($('#msDate').value||day);const s=$('#modalRoot .sh-h .sh-sub');if(s)s.textContent=prev?`Last time: ${prev.weight} kg on ${niceDate(prev.date)}`:'';delta();});
  setTimeout(()=>{const w=$('#msW');if(w){w.focus();w.select();}},80);
  $('#msW').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('#msSave').click();}});
  const del=$('#msDel');if(del)del.onclick=async()=>{await idbDel('measurements',m.id);closeModal();renderBody();renderToday();
    toastAction(`Removed the weigh-in from ${dateInText(m.date)}`,'Undo',async()=>{await idbPut('measurements',m);renderBody();renderToday();});};
  $('#msSave').onclick=async()=>{const w=$('#msW').value,wa=+$('#msWa').value||null,ch=+$('#msCh').value||null,ar=+$('#msAr').value||null,th=+$('#msTh').value||null,n=$('#msN').value.trim();
    if(!w&&!wa&&!ch&&!ar&&!th&&!n){toast('Enter your weight');$('#msW').focus();return;}
    await idbPut('measurements',{id:m?m.id:uid(),date:$('#msDate').value||day,weight:w?+w:null,waist:wa,chest:ch,arm:ar,thigh:th,notes:n});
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
  openModal(`<div class="mh"><h3>Add progress photo</h3><button class="x" onclick="closeModal()">✕</button></div>
   <label class="fl">Photo</label>
   <input id="phFile" type="file" accept="image/*" capture="environment">
   <label class="fl">Date</label><input id="phDate" type="date" value="${todayStr()}">
   <label class="fl">Angle</label><select id="phCat"><option>Front</option><option>Side</option><option>Back</option></select>
   <label class="fl">Note (optional)</label><input id="phNote" placeholder="e.g. morning, fasted">
   <button class="btn" style="margin-top:14px" id="phSave">Save photo</button>`);
  $('#phSave').onclick=async()=>{const file=$('#phFile').files[0];if(!file)return toast('Choose a photo');
    const blob=await compressImage(file);
    await idbPut('photos',{id:uid(),date:$('#phDate').value,category:$('#phCat').value,note:$('#phNote').value.trim(),blob,ts:Date.now()});
    closeModal();buzz();toast('Photo saved');renderPhotos();};
}
function compressImage(file){return new Promise(res=>{const img=new Image();img.onload=()=>{const max=1280;let{width:w,height:h}=img;if(w>h&&w>max){h=h*max/w;w=max;}else if(h>max){w=w*max/h;h=max;}
  const cv=document.createElement('canvas');cv.width=w;cv.height=h;cv.getContext('2d').drawImage(img,0,0,w,h);cv.toBlob(b=>res(b||file),'image/jpeg',0.82);};img.src=URL.createObjectURL(file);});}
function viewPhotoModal(id){idbGet('photos',id).then(p=>{if(!p||!p.blob)return toast('Photo still syncing from your account');
  if(!p){toast('Photo no longer exists');renderPhotos();return;}
  const url=URL.createObjectURL(p.blob);
  openModal(`<div class="mh"><h3>${esc(p.category)} · ${niceDate(p.date)}</h3><button class="x" onclick="closeModal()">✕</button></div>
   <img src="${url}" alt="${esc(p.category||'Progress')} photo, ${niceDate(p.date)}" style="width:100%;border-radius:14px">
   <div class="in2" style="margin-top:12px">
     <div><label class="fl" for="phEcat" style="margin-top:0">Angle</label><select id="phEcat">${['Front','Side','Back'].map(c=>`<option${c===p.category?' selected':''}>${c}</option>`).join('')}</select></div>
     <div><label class="fl" for="phEdate" style="margin-top:0">Date</label><input id="phEdate" type="date" value="${p.date}"></div>
   </div>
   <label class="fl" for="phEnote">Note</label><input id="phEnote" value="${esc(p.note||'')}" placeholder="e.g. morning, fasted">
   <button class="btn" style="margin-top:12px" id="phEsave">Save changes</button>
   <button class="btn danger sm" style="margin-top:8px;width:100%" data-delphoto="${p.id}">Delete photo</button>`);
  $('#phEsave').onclick=async()=>{
    await idbPut('photos',{...p,category:$('#phEcat').value,date:$('#phEdate').value,note:$('#phEnote').value.trim()});
    closeModal();toast('Photo updated');renderPhotos();};
});}

