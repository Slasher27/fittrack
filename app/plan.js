/* ---------- The plan (from the original coaching document, 27 Jul 2026) ---------- */
const PLAN_SECTIONS=[
{id:'strategy',title:'01 · The strategy & why it works',html:`
<p>You already train the big lifts and you're consistent — the usual reason a setup like this stalls is that <b>nothing is progressively driven or measured</b>. Muscle adapts only when load, reps or quality climb over time, and fat only comes off when intake is consistently below what you burn. Without tracking either, you plateau at "maintenance".</p>
<p>The goal — leaner <i>and</i> stronger — is <b>body recomposition</b>. It's realistic here because (1) at ~20–25% body fat there's ample fat to fuel muscle repair, and (2) training that hasn't been progressively overloaded leaves room to respond as if relatively "untrained".</p>
<div class="callout"><b>The plan in one sentence:</b> eat at a <i>small</i> calorie deficit with <i>high protein</i>, lift with <i>progressive overload</i> 3 days a week, keep daily movement and conditioning up, sleep well — and track it all so you adjust with data, not guesswork.</div>
<p>The deficit is deliberately small: aggressive cuts strip muscle and tank training. Slower on the scale, far better in the mirror.</p>`},
{id:'numbers',title:'02 · Your numbers: calories & macros',html:`
<p><b>Maintenance (TDEE):</b> ~2,450 kcal · <b>Daily target:</b> ~2,150 kcal (−300, ~12%) · <b>Protein:</b> 180 g/day (~2.2 g/kg)</p>
<p><b>Split at ~2,150 kcal:</b> Protein 180 g (720 kcal · 33%) · Carbs 190 g (760 kcal · 35%) · Fat 75 g (675 kcal · 32%)</p>
<h4>How these were worked out</h4>
<div class="tw"><table>
<tr><th>Step</th><th>Calculation</th><th>Result</th></tr>
<tr><td>Resting metabolism (BMR)</td><td>Mifflin-St Jeor: (10×83)+(6.25×172)−(5×45)+5</td><td>1,685 kcal</td></tr>
<tr><td>Maintenance (TDEE)</td><td>BMR × ~1.45 (lightly active + 3 hard sessions/wk)</td><td>~2,450 kcal</td></tr>
<tr><td>Deficit for recomp</td><td>−300 kcal (~12%) — small, to protect muscle</td><td><b>~2,150 kcal</b></td></tr>
<tr><td>Protein</td><td>2.2 g × 83 kg (high end, preserves muscle in a deficit)</td><td>180 g</td></tr>
<tr><td>Fat</td><td>~0.9 g × 83 kg (above the hormone-health minimum)</td><td>75 g</td></tr>
<tr><td>Carbs</td><td>Remaining calories ÷ 4 — fuel for training</td><td>190 g</td></tr>
</table></div>
<div class="callout"><b>Expected pace:</b> ~0.3–0.5 kg of fat loss per week (~0.5% of bodyweight — the rate research links to keeping muscle). Reaching ~15% body fat means losing roughly 6–7 kg of fat, landing near 76–77 kg: a 12–16 week horizon. Marathon pace on purpose.</div>`},
{id:'nutrition',title:'03 · Nutrition rules, swaps & supplements',html:`
<h4>The four rules that matter most</h4>
<ul>
<li><b>Protein at every meal</b> — ~40–45 g per meal across four meals. Muscle-building is maximised at ~0.4 g/kg per meal, so spreading beats loading it all at dinner.</li>
<li><b>Protein is non-negotiable; carbs & fat flex.</b> On a busy day hit protein first. If you overshoot calories, trim carbs or fat — never protein.</li>
<li><b>Volume eating.</b> Lean meat, eggs, potatoes, rice, fruit and plenty of veg keep you full at 2,150. Vegetables at lunch and dinner are "free" — fill half the plate.</li>
<li><b>Time carbs around training.</b> On training days put the bigger carb meals before and after the session.</li>
</ul>
<div class="callout"><b>Weigh your food for the first 2–3 weeks.</b> A kitchen scale turns "eating healthy" into "eating exactly 2,150". After a few weeks you'll eyeball portions accurately.</div>
<p>The full 7-day set menu lives in this app under <b>Food → Meal plan</b>, and the next planned meal shows on Home.</p>
<h4>Swap list — keep it flexible (roughly equal portions)</h4>
<div class="tw"><table>
<tr><th>Category</th><th>Interchangeable options</th></tr>
<tr><td>Lean protein</td><td>Chicken breast · turkey · lean beef/game mince (5%) · steak · pork loin · hake/tuna/salmon · eggs · biltong</td></tr>
<tr><td>Starchy carbs</td><td>Rice · potato · sweet potato · oats · wholewheat pasta · quinoa · seed bread · pita</td></tr>
<tr><td>Dairy protein</td><td>Greek yoghurt · cottage cheese · milk · whey (full-fat yoghurt only if you cut fat elsewhere)</td></tr>
<tr><td>Healthy fats</td><td>Olive oil · avocado · nuts · seeds · oily fish · whole eggs (watch totals — fat is calorie-dense)</td></tr>
<tr><td>Free veg</td><td>Broccoli · spinach · green beans · peppers · courgette · salad greens · tomato · cauliflower — eat freely</td></tr>
</table></div>
<h4>Supplements — only what earns its place</h4>
<ul>
<li><b>Whey protein</b> — convenience, not magic. Makes 180 g/day easy. 1–2 scoops daily.</li>
<li><b>Creatine monohydrate, 5 g/day</b> — the most evidence-backed supplement for strength and lean mass. Any time, every day.</li>
<li><b>Vitamin D3</b> (~1,000–2,000 IU) — worth it for most adults, especially in winter.</li>
<li><b>Optional:</b> caffeine pre-workout (coffee works), fish oil if you rarely eat oily fish, magnesium if sleep is poor.</li>
</ul>
<div class="callout"><b>Hydration:</b> ~3 litres of water a day. Thirst is often mistaken for hunger on a deficit, and even mild dehydration hurts strength.</div>`},
{id:'training',title:'04 · The 3-day training program',html:`
<div class="callout"><b>The one rule that changes everything — progressive overload.</b> Log every set (weight × reps). Use <b>double progression</b>: start each lift where the <i>bottom</i> of the rep range feels like 2–3 reps left in the tank (RPE 7–8). When you hit the <i>top</i> of the range on all sets, add weight next time — <b>+2.5–5 kg</b> lower body, <b>+1.25–2.5 kg</b> upper body — and start again at the bottom.</div>
<h4>Day A — Monday · Lower focus + push</h4>
<div class="tw"><table>
<tr><th>Exercise</th><th>Sets × reps</th><th>Rest</th><th>Notes</th></tr>
<tr><td>Back Squat</td><td>4 × 5</td><td>2–3 min</td><td>Main lift. Heavy, controlled, RPE 7–8.</td></tr>
<tr><td>Bench Press</td><td>3 × 6–8</td><td>2 min</td><td>Full range, elbows ~45°.</td></tr>
<tr><td>Romanian Deadlift</td><td>3 × 8–10</td><td>90 s</td><td>Hamstring stretch, flat back.</td></tr>
<tr><td>Pull-ups</td><td>3 × 6–10</td><td>90 s</td><td>Add weight via dip belt when easy.</td></tr>
<tr><td>KB Goblet Reverse Lunge</td><td>3 × 10/leg</td><td>75 s</td><td>16–24 kg. Balance + single-leg strength.</td></tr>
<tr><td>Hanging Leg Raise</td><td>3 × 10–15</td><td>60 s</td><td>Slow, no swing.</td></tr>
<tr><td>Finisher — KB Swings</td><td>5 × 20</td><td>—</td><td>24–32 kg, every 60 s. Conditioning.</td></tr>
</table></div>
<h4>Day B — Wednesday · Upper focus + pull</h4>
<div class="tw"><table>
<tr><th>Exercise</th><th>Sets × reps</th><th>Rest</th><th>Notes</th></tr>
<tr><td>Deadlift</td><td>4 × 4–5</td><td>2–3 min</td><td>Main lift. Reset each rep, brace hard.</td></tr>
<tr><td>Overhead Press</td><td>3 × 6–8</td><td>2 min</td><td>Strict, squeeze glutes, no leg drive.</td></tr>
<tr><td>Barbell Bent-Over Row</td><td>3 × 8–10</td><td>90 s</td><td>Torso ~45°, pull to lower ribs.</td></tr>
<tr><td>Weighted Dips</td><td>3 × 8–10</td><td>90 s</td><td>Slight forward lean for chest.</td></tr>
<tr><td>Lat Pulldown / Straight-arm</td><td>3 × 12</td><td>75 s</td><td>Use the high-to-low pulley.</td></tr>
<tr><td>Superset: Lateral Raise + Band Face Pull</td><td>3 × 15 each</td><td>60 s</td><td>Shoulder health &amp; width.</td></tr>
<tr><td>Finisher — Skipping intervals</td><td>8 × 40 s</td><td>20 s</td><td>Fast rope.</td></tr>
</table></div>
<h4>Day C — Friday · Full body + conditioning</h4>
<div class="tw"><table>
<tr><th>Exercise</th><th>Sets × reps</th><th>Rest</th><th>Notes</th></tr>
<tr><td>Front Squat (or Back Squat 3×8)</td><td>3 × 6–8</td><td>2 min</td><td>Upright torso, elbows high.</td></tr>
<tr><td>Incline Bench Press</td><td>3 × 8–10</td><td>2 min</td><td>Upper chest emphasis.</td></tr>
<tr><td>Chin-ups</td><td>3 × AMRAP</td><td>90 s</td><td>As many quality reps as possible.</td></tr>
<tr><td>KB Single-leg RDL / Hip Thrust</td><td>3 × 10–12</td><td>75 s</td><td>Glutes &amp; posterior chain.</td></tr>
<tr><td>Superset: DB Curl + Triceps Pushdown</td><td>3 × 12–15</td><td>60 s</td><td>Arms &amp; pump work.</td></tr>
<tr><td>Core: Leg raises + Plank + Band Pallof</td><td>3 rounds</td><td>45 s</td><td>Anti-rotation &amp; bracing.</td></tr>
<tr><td>Finisher — Swing + Skip complex</td><td>10–12 min</td><td>—</td><td>Alternate 20 swings / 40 s skip. Zone 4.</td></tr>
</table></div>
<div class="callout"><b>Deload every 6th week.</b> Cut sets ~40% and load ~10% for one week. It will feel like under-doing it — that's the point. Recovery is when you adapt, and at 45 it protects joints and keeps progress climbing.</div>
<p>This lands each major muscle at roughly <b>10–15 hard sets per week</b> — the range meta-analyses associate with strong hypertrophy — while the low-rep work on squat, bench, deadlift and press drives strength.</p>`},
{id:'mobility',title:'05 · Mobility, cardio & conditioning',html:`
<h4>Warm-up before every session (8–10 min)</h4>
<ul>
<li>5 min easy skipping or brisk walk to raise temperature.</li>
<li><b>Dynamic flow:</b> leg swings ×10 each, hip 90/90 switches ×8, world's greatest stretch ×5/side, band shoulder dislocates ×10, cat-cow ×8, deep bodyweight squats ×10, ankle rocks ×10/side.</li>
<li><b>Ramp-up sets:</b> 2–3 light sets of the day's first lift.</li>
</ul>
<h4>Dedicated mobility (2× per week, ~10 min — Tue &amp; Thu or evenings)</h4>
<ul>
<li><b>Hips:</b> couch stretch, 90/90, deep squat hold — seated days mean hips need daily attention.</li>
<li><b>T-spine &amp; shoulders:</b> open-book rotations, band dislocates, thread-the-needle.</li>
<li><b>Ankles:</b> knee-to-wall drills — better ankle range = deeper, safer squats.</li>
</ul>
<h4>Cardio for health &amp; fat loss</h4>
<ul>
<li>Lifting finishers already cover high-intensity conditioning.</li>
<li><b>Zone 2:</b> 2–3 × 30–40 min brisk walk, cycle or easy row (Tue/Thu/Sat) at conversational pace.</li>
<li><b>Daily steps: 8,000–10,000.</b> Nudging steps up is the easiest way to widen the deficit without eating less or training more.</li>
</ul>
<div class="callout"><b>Beyond fat loss:</b> cardiorespiratory fitness has one of the steepest dose-response relationships with all-cause mortality in the literature. At 45, this is a longevity investment, not just a physique one.</div>`},
{id:'lifestyle',title:'06 · Lifestyle: sleep, recovery & multipliers',html:`
<ul>
<li><b>Sleep 7–9 h</b> — the single biggest recovery lever. Short sleep raises hunger hormones, saps performance, and shifts weight loss toward muscle instead of fat. Fixed wake time, cool dark room, no screens 30 min before bed, no caffeine after ~2 pm.</li>
<li><b>Alcohol — minimise.</b> The quiet plan-killer: empty calories, blunted muscle repair, worse sleep, lowered food inhibition. Doesn't need to be zero — keep it occasional and count it.</li>
<li><b>Stress management</b> — chronic cortisol encourages fat storage (especially central) and hampers recovery. Training and walks help; add 5–10 min of daily breathing or anything that reliably down-shifts you.</li>
<li><b>Daily movement (NEAT)</b> — stairs, walks after meals (great for blood sugar), stand and move hourly. Often burns more per day than the workout.</li>
</ul>
<div class="callout"><b>Consistency beats perfection.</b> A "B+" plan followed 90% of the time crushes an "A+" plan followed 60%. Miss a workout or a meal? Don't compensate or spiral — return to plan at the next opportunity.</div>`},
{id:'tracking',title:'07 · Tracking & how to adjust',html:`
<p>Measure a few things weekly and the plan becomes self-correcting. This app covers all four:</p>
<div class="tw"><table>
<tr><th>Metric</th><th>How often</th><th>How</th></tr>
<tr><td>Bodyweight</td><td>Daily, judge by weekly average</td><td>Same time each morning, after toilet, before food. Daily weight swings 1–2 kg from water and food — never judge a single day.</td></tr>
<tr><td>Waist</td><td>Weekly</td><td>Around the navel, relaxed. Often the clearest recomp signal when the scale stalls.</td></tr>
<tr><td>Progress photos</td><td>Every 2 weeks</td><td>Same light, pose &amp; time of day. Front/side/back.</td></tr>
<tr><td>Strength log</td><td>Every session</td><td>Weight × reps on each lift. Numbers going up = muscle kept/built even in a deficit.</td></tr>
</table></div>
<h4>The adjustment rule (check every 2–3 weeks)</h4>
<ul>
<li><b>Losing 0.3–0.6 kg/week &amp; lifts holding or rising?</b> Perfect. Change nothing.</li>
<li><b>No change in weight or waist for 2–3 weeks?</b> Drop ~150 kcal/day (trim carbs/fat) <i>or</i> add ~1,500 steps/day. One lever, then reassess.</li>
<li><b>Losing faster than ~0.7 kg/week, or strength dropping and energy tanking?</b> Cutting too hard — add ~150 kcal back. Faster isn't better; that's muscle leaving.</li>
<li><b>Near 15% and want to lock it in?</b> Slowly raise calories toward maintenance (~+100/week) and shift the goal to building strength.</li>
</ul>
<div class="callout"><b>Reality check on body-fat numbers:</b> home scales and calipers are imprecise — don't chase a decimal. Trust the trend across waist, photos, strength and how clothes fit.</div>`},
{id:'evidence',title:'08 · The evidence & disclaimer',html:`
<p>The key principles are drawn from position stands and meta-analyses, not gym folklore:</p>
<ul>
<li>ISSN Position Stand: Protein and Exercise (Jäger et al., 2017) — basis for 1.4–2.0 g/kg/day, higher when dieting; ~0.4 g/kg per meal.</li>
<li>ISSN Position Stand: Diets and Body Composition (Aragon et al., 2017) — energy balance and deficit sizing.</li>
<li>Schoenfeld &amp; Aragon (2018) — per-meal protein distribution.</li>
<li>Resistance-training dose-response meta-regressions (2024/25) — ~10+ hard sets per muscle per week, higher frequency.</li>
<li>Midlife cardiorespiratory fitness &amp; long-term mortality (JACC 2018; 2025 review) — the case for cardio at midlife.</li>
</ul>
<p class="xs muted"><b>Disclaimer:</b> general fitness and nutrition guidance based on the information provided, not medical advice. It assumes good health with no injuries or conditions. Before a new heavy-lifting program or calorie deficit, a quick doctor check-in is worthwhile. Stop and seek advice for chest pain, dizziness, joint pain, or anything that doesn't feel right.</p>`},
];

const PLAN_CONTEXT=`PROFILE: 45-year-old male, 1.72 m, 83 kg start weight, est. 20-25% body fat. Goal: body recomposition to ~15% body fat (~76-77 kg) over 12-16 weeks. Garage gym (barbell, dumbbells, kettlebells 16-32 kg, dip station, high/low pulley, bands, skipping rope). Trains Mon/Wed/Fri.
NUMBERS: BMR 1,685 kcal (Mifflin-St Jeor). TDEE ~2,450 kcal (x1.45 activity). Daily target ~2,150 kcal (-300, ~12% deficit, small to protect muscle). Protein 180 g (2.2 g/kg, 720 kcal, 33%). Carbs 190 g (760 kcal, 35%). Fat 75 g (675 kcal, 32%, ~0.9 g/kg, above hormone-health minimum). Expected fat loss 0.3-0.5 kg/week (~0.5% BW). Weigh food first 2-3 weeks.
NUTRITION RULES: ~40-45 g protein per meal across 4 meals (max muscle synthesis ~0.4 g/kg/meal). Protein non-negotiable, carbs/fat flex. Volume eating; veg at lunch+dinner free. Time carbs around training on Mon/Wed/Fri. 7-day set menu is in the app (Food > Meals): ~2,100-2,200 kcal and ~180 g protein daily, meat-forward, home-cooked, SA staples; Sunday is prep day (cook rice, boil eggs, portion meat for Mon-Wed). Swaps: proteins interchangeable (chicken/turkey/lean mince/steak/pork loin/fish/eggs/biltong), carbs (rice/potato/sweet potato/oats/wholewheat pasta/quinoa/seed bread/pita), dairy (greek yoghurt/cottage cheese/milk/whey), fats (olive oil/avo/nuts/seeds/oily fish), free veg unlimited. Supplements: whey 1-2 scoops, creatine monohydrate 5 g/day any time, vitamin D3 1000-2000 IU; optional caffeine, fish oil, magnesium. Water ~3 L/day.
TRAINING: 3 full-body sessions, 60-75 min. Progressive overload via double progression: start at bottom of rep range at RPE 7-8; when all sets hit the top of the range, add +2.5-5 kg lower body / +1.25-2.5 kg upper body and restart at bottom. Log every set.
Day A (Mon, lower+push): Back Squat 4x5 rest 2-3min; Bench Press 3x6-8 rest 2min; Romanian Deadlift 3x8-10 rest 90s; Pull-ups 3x6-10 (weight via dip belt when easy); KB Goblet Reverse Lunge 3x10/leg; Hanging Leg Raise 3x10-15; finisher KB Swings 5x20 every 60s (24-32 kg).
Day B (Wed, upper+pull): Deadlift 4x4-5 rest 2-3min; Overhead Press 3x6-8 strict; Barbell Row 3x8-10 (torso ~45deg); Weighted Dips 3x8-10; Lat Pulldown/straight-arm 3x12; superset Lateral Raise + Band Face Pull 3x15; finisher skipping 8x40s/20s rest.
Day C (Fri, full body): Front Squat 3x6-8 (or Back Squat 3x8); Incline Bench 3x8-10; Chin-ups 3xAMRAP; KB Single-leg RDL or Hip Thrust 3x10-12; superset DB Curl + Triceps Pushdown 3x12-15; core circuit (leg raises, plank, band Pallof) 3 rounds; finisher 10-12 min swing+skip complex.
Deload every 6th week: cut sets ~40%, load ~10%. Weekly volume ~10-15 hard sets per muscle.
MOBILITY/CARDIO: warm-up 8-10 min (easy skip/walk, dynamic flow, 2-3 ramp-up sets). Mobility 2x/week ~10 min: hips (couch stretch, 90/90, deep squat hold), t-spine/shoulders (open-book, dislocates, thread-the-needle), ankles (knee-to-wall). Zone 2 cardio 2-3x 30-40 min (Tue/Thu/Sat) conversational pace. Steps 8,000-10,000/day.
LIFESTYLE: sleep 7-9 h (fixed wake time, cool dark room, no screens 30 min before bed, no caffeine after 2 pm). Minimise alcohol. Manage stress (5-10 min daily breathing/walking). NEAT: stairs, post-meal walks, move hourly. Consistency beats perfection: B+ plan at 90% adherence beats A+ at 60%.
TRACKING: weigh daily, judge weekly average only (same time, morning). Waist weekly at navel. Photos every 2 weeks (same light/pose, front/side/back). Log every set. Adjust every 2-3 weeks: losing 0.3-0.6 kg/wk with lifts holding = change nothing; stalled 2-3 weeks = -150 kcal OR +1,500 steps (one lever); losing >0.7 kg/wk or strength/energy dropping = +150 kcal back; near 15% = reverse toward maintenance +100 kcal/week and shift goal to strength. Don't trust home body-fat gadgets; trust waist+photos+strength+clothes.
EVIDENCE: ISSN protein position stand (Jager 2017: 1.4-2.0 g/kg, ~0.4 g/kg/meal), ISSN diets & body composition (Aragon 2017), Schoenfeld & Aragon 2018 per-meal protein, volume meta-regressions (10+ sets/muscle/week), midlife cardiorespiratory fitness & mortality (JACC 2018).`;

function mdLite(s){return esc(s).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>')
  .split(/\n{2,}/).map(p=>`<p>${p.replace(/^[-•] /gm,'· ').replace(/\n/g,'<br>')}</p>`).join('');}
/* ---------- Coaching notes (rebuilt 2026-12-01 from the approved design, canvas row 8) ----------
   A list of notes as plain rows, a search that works offline, each note on its own page with
   "Next" and "Ask the coach about this". The owner (the person the July plan was written for)
   sees all eight with the July numbers and a box when their targets have changed since; anyone
   else in the family sees only the general notes, with their own numbers from setup. */
const NOTE_META={
  strategy:{t:'The plan in one sentence',s:'Small deficit, high protein, lift 3 days, move daily',mine:1},
  numbers:{t:'Your numbers'},
  nutrition:{t:'Food: rules and swaps',s:'What to eat most days, easy swaps, supplements'},
  training:{t:'Training, 3 days a week',s:'The full-body days and how to add weight',mine:1},
  mobility:{t:'Mobility and cardio',s:'Daily walking, skipping and a few minutes of mobility',mine:1},
  lifestyle:{t:'Sleep and recovery',s:'The things that make the rest work'},
  tracking:{t:'Tracking and adjusting',s:'What to measure, and when to change the numbers'},
  evidence:{t:'The evidence',s:'The research behind it, and when to see a doctor'}};
const NOTES_JULY={kcal:2150,protein:180,carbs:190,fat:75};
let noteOpen=null,noteQ='',notesFrom='today';
// The notes were written for the owner. A person who set up FitTrack as someone new is never the
// owner (notesMine:false); profiles made before that flag existed are matched on the plan's own stats.
function notesMine(){const p=typeof PROFILE!=='undefined'?PROFILE:null;if(!p)return true;if(p.notesMine===true||p.notesMine===false)return p.notesMine;
  return p.sex!=='female'&&Math.abs((+p.age||0)-45)<=3&&Math.abs((+p.heightCm||0)-172)<=3;}
const nfmt=n=>Math.round(+n||0).toLocaleString('en-ZA').replace(/\u00a0|\s/g,',');
function notesTargets(){const t=(SET&&SET.targets)||{};return{kcal:+t.kcal||0,protein:+t.protein||0,carbs:+t.carbs||0,fat:+t.fat||0};}
function noteNumbersHtml(mine){
  const t=notesTargets(),kv=(k,sub,v)=>`<div class="note-kv"><span class="note-k">${k}${sub?`<small>${sub}</small>`:''}</span><span class="note-v">${v}</span></div>`;
  if(mine){const J=NOTES_JULY,changed=t.kcal!==J.kcal||t.protein!==J.protein;
    return (changed?`<div class="note-box"><svg class="ic-s" aria-hidden="true"><use href="#i-info"/></svg><div><b>Your targets have changed since</b><span>Today you aim for ${nfmt(t.kcal)} kcal and ${t.protein} g protein. The notes below show the numbers from July.</span><button type="button" class="linkbtn" data-notetargets>See your targets</button></div></div>`
        :`<p class="note-ok">These still match your targets today.</p>`)
      +`<section><h3 class="note-h3">Each day, in July</h3>${kv('Calories','About 300 under what you burn',nfmt(J.kcal))}${kv('Protein','2.2 g for each kg you weigh',J.protein+' g')}${kv('Carbs','',J.carbs+' g')}${kv('Fat','',J.fat+' g')}</section>
      <section><h3 class="note-h3">How they were worked out</h3><ol class="note-ol"><li>At rest your body burns about 1,685 kcal a day, from your age, height and weight.</li><li>With daily life and three hard sessions a week, that is about 2,450 kcal.</li><li>Eating 300 less loses fat slowly enough to keep your muscle.</li><li>Protein protects muscle, fat stays above the healthy minimum, and carbs fill the rest and fuel training.</li></ol></section>
      <section><h3 class="note-h3">What to expect</h3><p>About 0.3 to 0.5 kg of fat a week. Reaching 15% body fat means losing roughly 6 to 7 kg, which takes 12 to 16 weeks. Slow on purpose.</p></section>`;}
  const p=(typeof PROFILE!=='undefined'&&PROFILE)||null,n=p&&typeof nutritionTargets==='function'?nutritionTargets(p):null;
  const kg=p&&+p.weightKg,goal=p&&p.goal&&p.goal.type||'recomp';
  const delta={fatloss:'About 500 under what you burn, to lose fat',recomp:'About 300 under what you burn',health:'About what you burn',strength:'About what you burn',muscle:'About 200 over what you burn, to build muscle'}[goal]||'';
  const own=!n||t.kcal!==n.kcal; // changed by hand in Settings: don't explain numbers that aren't the setup's
  return `<section><h3 class="note-h3">Each day</h3>${kv('Calories',own?'Set in Settings':delta,nfmt(t.kcal))}${kv('Protein',kg?`About ${Math.round(t.protein/kg*10)/10} g for each kg you weigh`:'',t.protein+' g')}${kv('Carbs','',t.carbs+' g')}${kv('Fat','',t.fat+' g')}</section>
    <section><h3 class="note-h3">How they were worked out</h3><ol class="note-ol">${n?`<li>At rest your body burns about ${nfmt(n.bmr)} kcal a day, from your age, height and weight.</li><li>With how active you are, that comes to about ${nfmt(n.tdee)} kcal.</li>`:`<li>From the age, height, weight and activity you gave in setup.</li>`}<li>The calories are set from your goal, and protein is kept high to protect muscle.</li><li>Fat stays above the healthy minimum, and carbs fill the rest and fuel training.</li></ol>
    <p>Change them any time in Settings, under daily targets.</p><button type="button" class="linkbtn" data-notetargets>See your targets</button></section>`;
}
function notePersonal(html){ // general notes for someone else: their numbers, not the owner's
  const t=notesTargets(),per=Math.round(t.protein/4/5)*5;
  return html.replace(/2,150/g,nfmt(t.kcal)).replace(/Makes 180 g\/day easy/g,`Makes ${t.protein} g a day easy`)
    .replace(/~40–45 g per meal across four meals/g,`about ${per} g per meal across four meals`)
    .replace(/<li><b>Near 15%[\s\S]*?<\/li>/g,'').replace(/Losing 0\.3–0\.6 kg\/week/g,'Losing slowly');
}
function notesList(){const mine=notesMine();
  return PLAN_SECTIONS.filter(s=>NOTE_META[s.id]&&(mine||!NOTE_META[s.id].mine)).map(s=>{const m=NOTE_META[s.id],t=notesTargets();
    return{id:s.id,title:m.t,sub:s.id==='numbers'?(mine?`${nfmt(NOTES_JULY.kcal)} kcal · ${NOTES_JULY.protein} g protein · how they were worked out`:`${nfmt(t.kcal)} kcal · ${t.protein} g protein · from your setup`):m.s,
      html:s.id==='numbers'?noteNumbersHtml(mine):(mine?s.html:notePersonal(s.html))};});}
const NOTE_CHEV='<span class="chev" aria-hidden="true">›</span>';
function noteText(html){const d=document.createElement('div');d.innerHTML=html.replace(/<div class="note-box">[\s\S]*?<\/div><\/div>/,'').replace(/<\/(h3|section)>/g,'. ').replace(/<\/(p|li|tr|h4|div)>/g,'. ');return d.textContent.replace(/\s+/g,' ').replace(/(\.\s*){2,}/g,'. ').trim();}
function noteFind(q){
  const toks=q.toLowerCase().split(/[^a-z0-9%]+/).filter(w=>w.length>1);if(!toks.length)return null;
  const out=[];
  for(const n of notesList()){const txt=noteText(n.html),low=(n.title+' '+txt).toLowerCase();if(!toks.every(w=>low.includes(w)))continue;
    const sents=txt.split(/(?<=[.!?])\s+/),hit=sents.find(x=>toks.some(w=>x.toLowerCase().includes(w)))||sents[0]||'';
    let snip=hit.length>140?hit.slice(0,137).replace(/\s\S*$/,'')+'…':hit;
    let h=esc(snip);for(const w of toks)h=h.replace(new RegExp('('+w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+')','gi'),'<mark>$1</mark>');
    out.push({n,snip:h});}
  return{toks,out};
}
function notesListHtml(){
  const r=noteFind(noteQ);
  if(!r)return `<div class="rowlist" role="list">${notesList().map(n=>`<button type="button" class="rowitem strow rowtap" data-note="${n.id}"><span class="rowmain"><span class="rowt">${esc(n.title)}</span><span class="rows">${esc(n.sub)}</span></span>${NOTE_CHEV}</button>`).join('')}</div>`;
  if(!r.out.length)return `<p class="ms-empty">Nothing in your notes mentions \u201c${esc(noteQ.trim())}\u201d.</p>`;
  return `<p class="ms-empty">Found in ${r.out.length} note${r.out.length===1?'':'s'}</p><div class="rowlist">${r.out.map(x=>`<button type="button" class="rowitem strow rowtap note-hit" data-note="${x.n.id}"><span class="rowmain"><span class="rowt">${esc(x.n.title)}</span><span class="rows">${x.snip}</span></span>${NOTE_CHEV}</button>`).join('')}</div>`;
}
function notesAskLabel(){const q=noteQ.trim();return q&&noteFind(q)?`Ask the coach about \u201c${esc(q.length>30?q.slice(0,30)+'…':q)}\u201d`:'Ask the coach about your plan';}
function renderPlan(){
  const root=$('#planBody');if(!root)return;const mine=notesMine(),list=notesList();
  const title=$('#notesTitle'),crumb=$('#notesCrumb');
  const n=noteOpen&&list.find(x=>x.id===noteOpen);
  if(!n){noteOpen=null;title.classList.remove('hidden');crumb.classList.add('hidden');
    root.innerHTML=`<p class="ms-lead">${mine?'The plan written for you on 27 July 2026. The coach reads these too, so it answers with the same numbers.':'The basics behind your plan. Your numbers come from your setup answers, so they are yours alone.'}</p>
      <label class="sh-fl" for="notesQ">Find in your notes<span class="notes-search"><svg class="ic-s" aria-hidden="true"><use href="#i-search"/></svg><input id="notesQ" type="search" autocomplete="off" placeholder="e.g. protein, sleep, alcohol" value="${esc(noteQ)}"></span></label>
      <div id="notesList">${notesListHtml()}</div>
      ${mine?'':`<p class="ms-empty">Your training plan is on Train. The coach knows your goal and can explain any of it.</p>`}
      <button type="button" class="btn-quiet" data-noteask id="notesAsk">${notesAskLabel()}</button>
      <p class="ms-empty notes-foot">General fitness guidance, not medical advice.</p>`;
    return;}
  const i=list.indexOf(n),next=list[i+1];
  title.classList.add('hidden');crumb.classList.remove('hidden');crumb.textContent=`Coaching notes · ${i+1} of ${list.length}`;
  root.innerHTML=`<h2 class="notes-h" id="noteH" tabindex="-1">${esc(n.title)}</h2>
    <div class="psb note-body">${n.html}</div>
    ${next?`<button type="button" class="rowitem strow rowtap note-next" data-note="${next.id}"><span class="rowmain"><span class="rows">Next</span><span class="rowt">${esc(next.title)}</span></span>${NOTE_CHEV}</button>`:''}
    <button type="button" class="btn-quiet" data-noteask="${n.id}">Ask the coach about this</button>`;
}
function notesSearch(v){noteQ=v;const l=$('#notesList');if(!l)return;l.innerHTML=notesListHtml();const a=$('#notesAsk');if(a)a.innerHTML=notesAskLabel();
  const r=noteFind(noteQ),live=$('#notesLive');if(live)live.textContent=!r?'':r.out.length?`Found in ${r.out.length} note${r.out.length===1?'':'s'}`:'Nothing found';}
function noteGo(id){const from=noteOpen;noteOpen=id;renderPlan();window.scrollTo(0,0);setTimeout(()=>{const h=id?$('#noteH'):(from&&$(`#planBody [data-note="${from}"]`))||$('#notesTitle');if(h)h.focus({preventScroll:!!(id||!from)});},30);}
function notesBack(){if(noteOpen)noteGo(null);else go(notesFrom&&notesFrom!=='plan'?notesFrom:'today');}
function notesAsk(id){ // the Coach with the question started in its box; nothing is sent until you do
  const n=id&&notesList().find(x=>x.id===id),q=noteQ.trim();
  const text=n?`About \u201c${n.title}\u201d in my coaching notes: `:q&&noteFind(q)?`About my coaching notes, ${q}: `:'';
  go('coach');setTimeout(()=>{const i=$('#coachInput');if(i&&i.offsetParent!==null){i.value=text;i.focus();try{i.setSelectionRange(text.length,text.length);}catch(e){}}},60);
}
document.addEventListener('input',e=>{if(e.target&&e.target.id==='notesQ')notesSearch(e.target.value);});
