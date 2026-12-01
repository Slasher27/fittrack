/* ---------- State ---------- */
let curDate=todayStr();
let foodSeg='library'; // Foods first: what you usually have, then everything; Meal plan and My foods are the other tabs
var curView='today';
let chartRange=90; // weight chart window in days; 0 = all

/* ---------- Food maths ---------- */
function foodMap(list){const m={};for(const f of list)m[f.id]=f;return m;}
function scale(food,servings){return{kcal:food.kcal*servings,protein:food.protein*servings,carbs:food.carbs*servings,fat:food.fat*servings};}
/* Weight/volume servings ("100 g", "250 ml") are shown as a plain amount — "180 g",
   not "1.8 × 100 g". Anchored so "1 scoop (30 g)" stays a count. */
function servingUnit(serving){const m=String(serving||'').match(/^(\d+(?:\.\d+)?)\s*(g|ml)\b/i);
  return m?{base:parseFloat(m[1]),unit:m[2].toLowerCase()}:null;}
function qtyLabel(serving,servings){const u=servingUnit(serving);
  const n=x=>(Math.round(x*10)/10+'').replace(/\.0$/,'');
  if(u)return `${n(servings*u.base)} ${u.unit}`;
  const c=String(serving||'').match(/^(\d+(?:\.\d+)?|½|¼)\s+(.+)$/); // "1 egg", "½ medium", "1 scoop (30 g)"
  if(!c)return `${n(servings)} × ${serving||''}`;
  const each={'½':.5,'¼':.25}[c[1]]??+c[1],x=Math.round(servings*each*100)/100,w=Math.floor(x),fr=Math.round((x-w)*100);
  const num=fr===50?(w?w:'')+'½':fr===25?(w?w:'')+'¼':fr===75?(w?w:'')+'¾':n(x);
  const m=c[2].match(/^([a-z]+(?: [a-z]+)*)(\s*\(.*\))?$/i); // words, then an optional "(30 g)"
  if(x<=1||!m)return `${num} ${c[2]}`;
  const words=m[1].split(' '),w0=words[words.length-1];
  if(/^(medium|large|small|tbsp|tsp|g|ml|kg|oz)$/i.test(w0)||/[^s]s$/i.test(w0)&&!/(ss)$/i.test(w0))return `${num} ${c[2]}`;
  words[words.length-1]=/(s|x|z|ch|sh)$/i.test(w0)?w0+'es':/[^aeiou]y$/i.test(w0)?w0.slice(0,-1)+'ies':w0+'s';
  return `${num} ${words.join(' ')}${m[2]||''}`;}
async function mealMacros(meal,fmap){fmap=fmap||foodMap(await idbGetAll('foods'));let t={kcal:0,protein:0,carbs:0,fat:0};if(!meal||!meal.items)return t;for(const it of meal.items){const f=fmap[it.foodId];if(!f)continue;const s=scale(f,it.servings);for(const k in t)t[k]+=s[k];}return t;}

