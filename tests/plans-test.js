// Stage-2a: plans as entities (migration, active plan, library UI, sessions carry planId)
const { chromium } = require('playwright');
const APP = 'http://localhost:8099/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('  ✓', m); } else { fail++; console.log('  ✗', m); } };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const p = await require('./dlg')(await ctx.newPage()); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  const ready = () => p.waitForSelector('body[data-ready="1"]', { timeout: 15000 });
  await p.goto(APP); await p.waitForSelector('#view-auth:not(.hidden)'); await p.click('#authSkip'); await ready();

  console.log('A. fresh device seeds a default plan');
  ok(await p.evaluate(() => PLANS.length === 1 && PROG.id === 'plan-default' && Object.keys(PROG.days).length === 3), 'plan-default active with 3 days');
  ok(await p.evaluate(() => idbGetAll('plans').then(a => a.length === 1 && a[0].up === undefined)), 'seeded plan is unstamped (never pushed until edited)');
  ok(await p.evaluate(() => idbGet('kv', 'program').then(v => !v)), 'no legacy kv.program written any more');
  await p.evaluate(() => go('train')); await p.waitForTimeout(200);
  ok((await p.textContent('#dayBtns')).includes('Default plan'), 'Train shows the active plan name');

  console.log('B. editing a day writes the plan record (stamped)');
  await p.locator('#view-train [data-editday="A"]').first().dispatchEvent('click'); await p.waitForSelector('#view-dayedit:not(.hidden) #deName');
  await p.fill('#deName', 'Day A — Legs'); await p.dispatchEvent('#deName', 'change'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => idbGet('plans', 'plan-default').then(pl => pl.days.A.title === 'Day A — Legs' && pl.up > 0)), 'edit persisted to plans store with an up stamp');

  console.log('C. legacy device: kv.program migrates into plan-legacy');
  await p.evaluate(async () => { await idbClear('plans'); await idbDel('kv', 'activePlan'); await idbPut('kv', { k: 'program', v: { days: { Z: { title: 'Day Z — Legacy', ex: [{ name: 'Back Squat', target: '5 × 5', type: 'barbell-lower', rest: 150 }] } }, schedule: { Tue: 'Z' } } }, true); });
  await p.reload(); await ready();
  ok(await p.evaluate(() => PROG.id === 'plan-legacy' && PROG.days.Z && PROG.schedule.Tue === 'Z'), 'legacy program became the active plan-legacy');
  ok(await p.evaluate(() => idbGet('plans', 'plan-legacy').then(pl => pl.up === undefined)), 'migrated plan unstamped');

  console.log('D. plan library: new / switch / duplicate / rename / delete');
  await p.evaluate(() => go('train')); await p.waitForTimeout(200);
  p.on('dialog', d => d.accept(d.type() === 'prompt' ? 'Beginner plan' : undefined));
  await p.locator('[data-planlib]').first().dispatchEvent('click'); await p.waitForSelector('#plList');
  ok((await p.textContent('#plList')).includes('Main plan'), 'plan list marks the main plan');
  await p.click('#plNew'); await p.waitForSelector('#view-planview:not(.hidden)'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => PLANS.length === 2 && curView === 'planview' && PROG.id === 'plan-legacy' && planById(PV).name === 'Beginner plan'), 'new plan is created and OPENED, the main plan is unchanged');
  ok((await p.textContent('#pvBody')).includes('No workouts in this plan yet'), 'empty plan explains what to do');
  await p.click('[data-planmain]'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => PROG.name === 'Beginner plan' && Object.keys(PROG.days).length === 0), 'Make this my main plan switches explicitly');
  ok(await p.evaluate(() => idbGet('kv', 'activePlan').then(a => a.v === PROG.id && a.up > 0)), 'explicit active choice is stamped (syncs)');
  await p.click('#pvBack'); await p.waitForTimeout(200);
  ok((await p.textContent('#dayBtns')).includes('no training days yet'), 'empty-plan hint shown');
  await p.locator('[data-planlib]').first().dispatchEvent('click'); await p.waitForSelector('#plList');
  await p.click('[data-plan="plan-legacy"]'); await p.waitForSelector('#view-planview:not(.hidden)'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => PROG.name === 'Beginner plan' && PV === 'plan-legacy' && !document.querySelector('#modalRoot').children.length), 'tapping a plan opens it without switching');
  ok((await p.textContent('#pvBody')).includes('Back Squat') || (await p.$$('#pvBody .pvday')).length > 0, 'plan screen lists its workouts and exercises');
  await p.click('[data-planmain="plan-legacy"]'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => PROG.id === 'plan-legacy'), 'switched back to plan-legacy');
  await p.click('[data-plandup="plan-legacy"]'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => PLANS.length === 3 && PLANS.some(x => x.name === 'My program (copy)')), 'duplicated');
  const copyId = await p.evaluate(() => PLANS.find(x => x.name === 'My program (copy)').id);
  ok(await p.evaluate(id => PV === id, copyId), 'the copy is opened');
  await p.click(`[data-planren="${copyId}"]`); await p.waitForTimeout(300);
  ok(await p.evaluate(id => PLANS.find(x => x.id === id).name === 'Beginner plan', copyId), 'renamed via prompt');
  await p.click(`[data-plandel="${copyId}"]`); await p.waitForTimeout(400);
  ok(await p.evaluate(() => PLANS.length === 2 && curView === 'train'), 'deleted (non-active) plan');
  ok(await p.evaluate(() => idbGet('kv', 'tombstones').then(t => t && t.v.some(x => x.store === 'plans'))), 'delete left a plans tombstone for sync');
  console.log('D2. a new workout: exercises from the library, edit sets/reps, sequence instead of weekdays');
  await p.locator('#view-train [data-addday]').first().dispatchEvent('click'); await p.waitForSelector('#view-dayedit:not(.hidden) #deAdd');
  await p.fill('#deName', 'Mobility flow'); await p.dispatchEvent('#deName', 'change');
  ok(await p.evaluate(() => !Object.values(PROG.days).some(d => d.title === 'Mobility flow')), 'an empty workout is not written to the plan');
  await p.click('#deAdd'); await p.fill('#pickQ', 'goblet squat'); await p.waitForSelector('#pickList [data-pick]'); await p.click('#pickList [data-pick]'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => { const d = Object.values(PROG.days).find(d => d.title === 'Mobility flow'); return !!d && d.ex.length === 1 && d.ex[0].target === '3 × 8–10' && !!d.ex[0].tgt; }), 'picked exercise is saved with a default target');
  await p.click('[data-deedit="0"]'); await p.waitForSelector('#exSave'); await p.fill('#exSets', '4'); await p.fill('#exMin', '12'); await p.fill('#exMax', '15'); await p.fill('#exRest', '45'); await p.click('#exSave'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => { const e = Object.values(PROG.days).find(d => d.title === 'Mobility flow').ex[0]; return e.target === '4 × 12–15' && e.rest === 45; }), 'editing an exercise in place changes its target and rest');
  await p.click('#deAdd'); await p.fill('#pickQ', 'plank'); await p.waitForSelector('#pickList [data-pick]'); await p.click('#pickList [data-pick]'); await p.waitForTimeout(300);
  await p.click('[data-dedown="0"]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => { const d = Object.values(PROG.days).find(d => d.title === 'Mobility flow'); return d.ex.length === 2 && /squat/i.test(d.ex[1].name); }), 'Down reorders exercises');
  await p.click('[data-derm="0"]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => Object.values(PROG.days).find(d => d.title === 'Mobility flow').ex.length === 1), 'Remove takes an exercise out');
  await p.click('#toast .toastbtn'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => Object.values(PROG.days).find(d => d.title === 'Mobility flow').ex.length === 2), 'Undo puts it back');
  await p.click('#deBack'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => curView === 'train' && !/\((Mon|Wed|Fri)\)/.test(document.querySelector('#dayBtns').textContent)), 'Train shows workouts without weekday labels');
  ok(await p.evaluate(() => { const ws = [{ id: 'a', date: '2026-01-05', ts: 1, dayKey: 'Z', planId: PROG.id, exercises: [{ sets: [{ weight: 1, reps: 1 }] }] }]; const k = Object.keys(PROG.days); return nextWorkout([]).key === k[0] && nextWorkout(ws).key === k[(k.indexOf('Z') + 1) % k.length] && nextWorkout([{ ...ws[0], kind: 'activity' }]).key === k[0] && nextWorkout([{ ...ws[0], planId: 'other' }]).key === k[0]; }), 'next workout follows the last one done; activities and other plans do not move it');

  console.log('E. sessions record their plan');
  await p.locator('#view-train [data-startday="Z"]').first().dispatchEvent('click'); await p.waitForSelector('#view-session:not(.hidden) #woSave');
  await p.fill('#view-session .setrow input[aria-label="Set 1 weight, kg"]', '80'); await p.fill('#view-session .setrow input[aria-label^="Set 1 reps"]', '5');
  await p.click('#woSave', { force: true }); await p.waitForTimeout(300);
  ok(await p.evaluate(() => idbGetAll('workouts').then(a => a.length === 1 && a[0].planId === 'plan-legacy')), 'workout stored with planId');

  ok(!errs.length, 'no console errors ' + JSON.stringify(errs));
  await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
