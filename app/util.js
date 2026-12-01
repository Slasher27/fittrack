/* ============================ FitTrack app ============================ */
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rnd=n=>Math.round(n);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
function toast(m){const t=$('#toast');
  if(t.classList.contains('act')&&t._until>Date.now())return; // never let a passing message wipe out a live Undo
  t.classList.remove('act');t.textContent=m;t.classList.add('show');clearTimeout(t._t);t._t=setTimeout(()=>t.classList.remove('show'),1800);}
// toast with one action (Undo): stays 8 s, only the button takes taps, and it is emptied when it
// goes away so a hidden button can never be triggered late
function toastClear(){const t=$('#toast');clearTimeout(t._t);t._until=0;t.classList.remove('show','act');t.textContent='';}
function toastAction(m,label,fn,ms=8000){const t=$('#toast');t.textContent='';
  const sp=document.createElement('span');sp.textContent=m;
  const b=document.createElement('button');b.type='button';b.className='toastbtn';b.textContent=label;
  b.onclick=()=>{toastClear();fn();};
  t.append(sp,b);t.classList.add('show','act');t._until=Date.now()+ms;clearTimeout(t._t);t._t=setTimeout(toastClear,ms);}
const cssVar=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const reducedMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
function buzz(){try{if(navigator.vibrate&&!reducedMotion())navigator.vibrate(10);}catch(e){}}
function countUp(el,to){const from=el.dataset.v!==undefined?+el.dataset.v:to;el.dataset.v=to;
  if(reducedMotion()||from===to){el.textContent=to;return;}
  const t0=performance.now(),dur=400;
  const step=t=>{const p=Math.min(1,(t-t0)/dur),e=1-Math.pow(1-p,3);el.textContent=Math.round(from+(to-from)*e);if(p<1)requestAnimationFrame(step);};
  requestAnimationFrame(step);}
function pad(n){return n<10?'0'+n:''+n;}
function dstr(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());}
function todayStr(){return dstr(new Date());}
function parseD(s){const[y,m,dd]=s.split('-').map(Number);return new Date(y,m-1,dd);}
function niceDate(s){const d=parseD(s),t=todayStr();if(s===t)return 'Today';const y=new Date();y.setDate(y.getDate()-1);if(s===dstr(y))return 'Yesterday';return d.toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short'});}
/* In-app dialogs (replace the browser's confirm()/prompt()). Both return a promise:
   uiConfirm → true/false, uiPrompt → the text or null. They sit above any open sheet. */
function uiDialog({msg,input,value,ok='OK',cancel='Cancel',danger,stay,safe}){return new Promise(res=>{ // `safe`: focus Cancel first. `stay`: a third button ("Keep editing"); it and Escape / tapping outside resolve 'stay'
  let r=$('#dialogRoot');if(!r){r=document.createElement('div');r.id='dialogRoot';document.body.appendChild(r);}
  const back=document.activeElement,isP=input!=null;
  r.innerHTML=`<div class="dlg-bg"><div class="dlg" role="${isP?'dialog':'alertdialog'}" aria-modal="true" aria-labelledby="dlgMsg">
    <p class="dlg-msg" id="dlgMsg">${esc(msg)}</p>
    ${isP?`<label class="fl" for="dlgIn">${esc(input)}</label><input id="dlgIn" autocomplete="off" value="${esc(value||'')}">`:''}
    <div class="btnrow">${stay?`<button type="button" class="btn ghost" data-dlg="s">${esc(stay)}</button>`:''}<button type="button" class="btn ghost" data-dlg="0">${esc(cancel)}</button><button type="button" class="btn${danger?' danger':''}" data-dlg="1">${esc(ok)}</button></div></div></div>`;
  const inp=r.querySelector('#dlgIn');
  const done=yes=>{document.removeEventListener('keydown',key,true);r.innerHTML='';try{if(back&&document.contains(back))back.focus();}catch(e){}
    res(yes==='s'?'stay':isP?(yes?inp.value:null):!!yes);};
  const key=e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();done(stay?'s':false);}
    else if(e.key==='Enter'&&isP&&document.activeElement===inp){e.preventDefault();done(true);}
    else if(e.key==='Tab'){const f=[...r.querySelectorAll('input,button')],i=f.indexOf(document.activeElement);e.preventDefault();f[(i+(e.shiftKey?-1:1)+f.length)%f.length].focus();}
  };
  document.addEventListener('keydown',key,true); // capture: Escape must not also close the sheet underneath
  r.querySelector('.dlg-bg').addEventListener('click',e=>{e.stopPropagation();const b=e.target.closest('[data-dlg]');if(b)done(b.dataset.dlg==='s'?'s':b.dataset.dlg==='1');else if(e.target.classList.contains('dlg-bg'))done(stay?'s':false);});
  if(isP){inp.focus();inp.select();}else r.querySelector(danger||safe?'[data-dlg="0"]':'[data-dlg="1"]').focus();
});}
function uiConfirm(msg,o={}){return uiDialog({msg,...o});}
function uiPrompt(msg,value,o={}){return uiDialog({msg,input:o.label||'Name',value,ok:'Save',...o});}
// a date inside a sentence: "today" / "yesterday" in lower case, real dates as they are ("Sat, 28 Nov")
function dateInText(s){const d=niceDate(s);return d==='Today'||d==='Yesterday'?d.toLowerCase():d;}
