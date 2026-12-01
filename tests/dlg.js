// The app shows its own confirm/prompt dialogs (uiConfirm / uiPrompt in app/util.js), not the
// browser's. This shim lets suites keep answering them the Playwright way:
//   page.on('dialog', d => d.accept())      page.once('dialog', d => d.dismiss())
//   d.type() is 'confirm' or 'prompt', d.message() is the text, d.accept('text') fills a prompt.
// With no handler registered a dialog is dismissed, like Playwright does for native dialogs.
// Usage: const p = await require('./dlg')(await ctx.newPage());   (before the first goto)
module.exports = async function (page) {
  const on = [], once = [];
  const origOn = page.on.bind(page), origOnce = page.once.bind(page);
  page.on = (ev, fn) => (ev === 'dialog' ? (on.push(fn), page) : origOn(ev, fn));
  page.once = (ev, fn) => (ev === 'dialog' ? (once.push(fn), page) : origOnce(ev, fn));
  await page.exposeFunction('__appDialog', async info => {
    let res = { accept: false, text: null }; let answered = false; // the first handler to answer wins, like a real dialog
    const d = {
      type: () => info.type, message: () => info.message,
      accept: async t => { if (answered) return; answered = true; res = { accept: true, text: t == null ? null : t }; },
      dismiss: async () => { if (answered) return; answered = true; res = { accept: false, text: null }; },
    };
    const fns = [...(once.length ? [once.shift()] : []), ...on];
    for (const fn of fns) await fn(d);
    return res;
  });
  await page.addInitScript(() => {
    const seen = new WeakSet();
    new MutationObserver(async () => {
      const el = document.querySelector('#dialogRoot .dlg'); if (!el || seen.has(el)) return; seen.add(el);
      if (!el.querySelector('#dlgMsg')) return; // a custom dialog (e.g. type ERASE): the suite drives it itself
      const inp = el.querySelector('#dlgIn');
      const r = await window.__appDialog({ type: inp ? 'prompt' : 'confirm', message: el.querySelector('#dlgMsg').textContent });
      if (!document.contains(el)) return;
      if (inp && r.accept && r.text != null) inp.value = r.text;
      el.querySelector(`[data-dlg="${r.accept ? 1 : 0}"]`).click();
    }).observe(document, { childList: true, subtree: true });
  });
  return page;
};
