/**
 * formDom.js
 *
 * DOM-facing helpers shared by the form filler and the runner:
 *   - markApplicationRoot: find the REAL application form (never a cookie banner,
 *     a hidden country-code dropdown or any other stray [role="dialog"]).
 *   - extractFields: read every visible control and its ACTUAL current value, so
 *     "filled" means verified-in-the-page, not "we tried to type something".
 *   - dismissConsentBanner / detectCaptcha / chooseComboboxOption.
 */

const ROOT_ATTR = 'data-aab-root';
const ROOT_SELECTOR = `[${ROOT_ATTR}="1"]`;

/**
 * Marks the element that holds the application form with data-aab-root="1" and
 * returns a short description of it. Chooses the candidate (form / dialog) with the
 * most visible controls, with a bonus for a file input and for being a <form>.
 * Candidates with fewer than two visible controls (banners, hidden dropdowns) lose.
 */
async function markApplicationRoot(page) {
  try {
    return await page.evaluate((attr) => {
      document.querySelectorAll(`[${attr}]`).forEach((e) => e.removeAttribute(attr));
      const controlsIn = (root) =>
        [...root.querySelectorAll('input, select, textarea, [role="combobox"], [role="textbox"]')].filter((e) => {
          const t = (e.getAttribute('type') || '').toLowerCase();
          if (['hidden', 'submit', 'button', 'reset', 'search'].includes(t)) return false;
          if (t === 'file') return true;
          const r = e.getBoundingClientRect();
          return r.width > 0 && r.height > 0;
        });
      const candidates = [...document.querySelectorAll('form, [role="dialog"], [role="alertdialog"], .jobs-easy-apply-modal')];
      let best = null;
      let bestScore = 0;
      for (const el of candidates) {
        const n = controlsIn(el).length;
        if (n < 2) continue;
        const score = n + (el.querySelector('input[type="file"]') ? 5 : 0) + (el.tagName === 'FORM' ? 1 : 0);
        if (score > bestScore) { best = el; bestScore = score; }
      }
      const root = best || document.body;
      root.setAttribute(attr, '1');
      return `${root.tagName.toLowerCase()}${root.id ? `#${root.id}` : ''}`;
    }, ROOT_ATTR);
  } catch {
    return null;
  }
}

/**
 * Reads all visible fields inside the marked root, with their current values.
 * Returns [{ label, value, required, fieldType, options }].
 * Unidentifiable helper inputs (react-select proxies, country search boxes) are skipped.
 */
async function extractFields(page, resumeUploaded = false) {
  try {
    return await page.evaluate(({ sel, hasResume }) => {
      const root = document.querySelector(sel) || document.body;
      const clean = (t) => String(t || '').replace(/[*✱]/g, '').replace(/\s+/g, ' ').trim();
      const isVisible = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
      const textOf = (id) => (document.getElementById(id) ? document.getElementById(id).innerText : '');
      const GENERIC = /^(attach|upload|choose file|browse|select file|drop)/i;

      const reqFlag = (el, raw) =>
        el.required || el.getAttribute('aria-required') === 'true' || /[*✱]|\(required\)/i.test(raw || '');

      const labelOf = (el) => {
        const lb = el.getAttribute('aria-labelledby');
        if (lb) {
          const raw = lb.split(/\s+/).map(textOf).join(' ').trim();
          if (raw) return { text: clean(raw), raw };
        }
        if (el.id) {
          const l = root.querySelector(`label[for="${CSS.escape(el.id)}"]`);
          if (l && !GENERIC.test(l.innerText.trim()) && l.innerText.trim()) return { text: clean(l.innerText), raw: l.innerText };
        }
        const aria = el.getAttribute('aria-label');
        if (aria) return { text: clean(aria), raw: aria };
        // Walk up to the nearest ancestor that carries a label and holds only this one control
        // (so we never borrow a neighbouring field's label).
        const isCheckable = (c) => ['checkbox', 'radio'].includes((c.getAttribute('type') || '').toLowerCase());
        let anc = el.parentElement;
        for (let depth = 0; anc && anc !== root && depth < 5; depth += 1, anc = anc.parentElement) {
          const controls = [...anc.querySelectorAll('input, select, textarea')].filter(
            (c) => !['hidden', 'submit', 'button'].includes((c.getAttribute('type') || '').toLowerCase()) && !isCheckable(c),
          );
          if (controls.length > 1) break;
          const l2 = [...anc.querySelectorAll('label, legend, [class*="label"]')].find(
            (n) => !n.classList.contains('visually-hidden') && !GENERIC.test(n.innerText.trim()) && n.innerText.trim() && !n.contains(el.closest('[class*="select"]') || document.createElement('i')),
          ) || (anc.tagName === 'LABEL' && anc.innerText.trim() ? anc : null);
          if (l2) {
            const lt = l2.querySelector('[class*="label"]') || l2;
            return { text: clean(lt.innerText), raw: lt.innerText };
          }
        }
        if ((el.getAttribute('type') || '') === 'file') {
          const idHint = `${el.id} ${el.name || ''}`.toLowerCase();
          if (/resume|cv/.test(idHint)) return { text: 'Resume/CV', raw: 'Resume/CV' };
          if (/cover/.test(idHint)) return { text: 'Cover Letter', raw: 'Cover Letter' };
        }
        const ph = el.getAttribute('placeholder') || '';
        return { text: clean(ph), raw: ph };
      };

      const comboValue = (el) => {
        // Start above the input: its own class ("select__input") would otherwise match.
        const up = el.parentElement;
        const ctl = up && (up.closest('[class*="control"], [class*="select-shell"]') || up.closest('[class*="select"]') || up);
        const single = ctl && ctl.querySelector('[class*="single-value"], [class*="multi-value"]');
        if (single) return clean(single.innerText);
        return String(el.value || '').trim();
      };

      const groupLabel = (el) => {
        const fs = el.closest('fieldset, [role="group"], [role="radiogroup"]');
        // Lever puts one <li> per option, so the question wrapper must win over "li".
        const q = el.closest('.application-question') || el.closest('li');
        const lg = (fs && fs.querySelector('legend, [class*="label"]')) || (q && q.querySelector('.application-label, [class*="label"]'));
        if (lg && lg.innerText.trim()) return { text: clean(lg.innerText), raw: lg.innerText, fsReq: !!fs && fs.getAttribute('aria-required') === 'true' };
        return null;
      };

      const out = [];
      const seenGroups = new Set();
      const seenLabels = new Map();
      const controls = root.querySelectorAll('input, select, textarea, [role="combobox"], [role="textbox"]');

      for (const el of controls) {
        const type = (el.getAttribute('type') || '').toLowerCase();
        if (['hidden', 'submit', 'button', 'reset', 'search', 'image'].includes(type)) continue;
        if (el.closest('[class*="iti__dropdown"], [class*="iti__country"]')) continue; // intl-tel-input internals
        if (type !== 'file' && !isVisible(el)) continue;
        const identifiable = el.id || el.name || el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.getAttribute('placeholder');
        if (!identifiable) continue; // e.g. react-select proxy inputs

        // Checkbox / radio groups
        if ((type === 'checkbox' || type === 'radio') && el.name) {
          const gk = `${type}:${el.name}`;
          if (seenGroups.has(gk)) continue;
          seenGroups.add(gk);
          const members = [...root.querySelectorAll(`input[type="${type}"]`)].filter((m) => m.name === el.name);
          const optLabel = (m) => {
            const l = m.id && root.querySelector(`label[for="${CSS.escape(m.id)}"]`);
            return clean((l && l.innerText) || (m.closest('label') && m.closest('label').innerText) || m.value);
          };
          const grouped = members.length > 1 || /\[\]$/.test(el.name);
          const gl = groupLabel(el);
          const own = labelOf(el);
          const label = (members.length > 1 || (gl && grouped)) && gl ? gl.text : own.text;
          const required = members.some((m) => m.required || m.getAttribute('aria-required') === 'true') || (gl && (gl.fsReq || /[*✱]/.test(gl.raw))) || /[*✱]/.test(own.raw || '');
          const checked = members.filter((m) => m.checked).map(optLabel).filter(Boolean);
          const isMulti = type === 'checkbox' && members.length > 1;
          const single = type === 'checkbox' && !isMulti;
          out.push({
            label: label || el.name,
            value: single ? (checked.length ? 'true' : '') : checked.join(', '),
            required,
            fieldType: type === 'radio' ? 'radio' : 'checkbox',
            options: single ? [] : members.map(optLabel).filter(Boolean).slice(0, 20),
          });
          continue;
        }

        const { text, raw } = labelOf(el);
        if (!text) continue;
        const tag = el.tagName.toLowerCase();
        const role = (el.getAttribute('role') || '').toLowerCase();
        const isCombo = role === 'combobox' || /select__input/.test(el.className || '');
        const fieldType = tag === 'select' ? 'select' : tag === 'textarea' ? 'textarea' : isCombo ? 'combobox' : type || 'text';

        let value;
        let options = [];
        if (tag === 'select') {
          const opt = el.selectedOptions && el.selectedOptions[0];
          value = opt && opt.value !== '' && !/^select/i.test(opt.text.trim()) ? opt.text.trim() : '';
          options = [...el.options].map((o) => o.text.trim()).filter((t) => t && !/^select/i.test(t)).slice(0, 30);
        } else if (type === 'file') {
          value = hasResume && el.files && el.files.length ? 'Resume attached' : '';
        } else if (isCombo) {
          value = comboValue(el);
        } else {
          value = String(el.value !== undefined ? el.value : el.textContent || '').trim();
        }

        // Disambiguate repeated labels (e.g. two "Acknowledge" boxes) instead of dropping one.
        const n = (seenLabels.get(text.toLowerCase()) || 0) + 1;
        seenLabels.set(text.toLowerCase(), n);
        out.push({ label: n > 1 ? `${text} (${n})` : text, value, required: reqFlag(el, raw), fieldType, options });
      }
      return out;
    }, { sel: ROOT_SELECTOR, hasResume: resumeUploaded });
  } catch (err) {
    console.warn('[FormDom] Field extraction failed:', err.message);
    return [];
  }
}

/**
 * Dismisses a cookie/consent banner, preferring the privacy-preserving choice
 * (deny/reject) and falling back to accept only if nothing else exists.
 */
async function dismissConsentBanner(page) {
  const containers = [
    '#onetrust-banner-sdk', '#onetrust-consent-sdk', '[id*="cookie" i]', '[class*="cookie" i]',
    '[id*="consent" i]', '[class*="consent" i]', '[class*="privacy-notice" i]', '[role="dialog"]', '[role="alertdialog"]',
  ];
  const prefer = [/^(deny|reject( all)?|decline|only necessary|necessary only|essential only)$/i, /^(accept( all)?( cookies)?|allow all|agree|i agree|got it|ok|okay)$/i];
  for (const re of prefer) {
    for (const sel of containers) {
      try {
        const btn = page.locator(sel).locator('button, [role="button"], a.button').filter({ hasText: re }).first();
        if ((await btn.count()) > 0 && (await btn.isVisible())) {
          await btn.click({ timeout: 1500 });
          return true;
        }
      } catch { /* try the next selector */ }
    }
  }
  return false;
}

/** Returns 'recaptcha' | 'hcaptcha' | 'turnstile' | null when a captcha widget is on the page. */
async function detectCaptcha(page) {
  try {
    return await page.evaluate(() => {
      const srcs = [...document.querySelectorAll('iframe')].map((f) => f.src || '').join(' ');
      if (/hcaptcha\.com/i.test(srcs) || document.querySelector('.h-captcha, [name="h-captcha-response"]')) return 'hcaptcha';
      if (/recaptcha/i.test(srcs) || document.querySelector('.g-recaptcha, [name="g-recaptcha-response"]')) return 'recaptcha';
      if (/challenges\.cloudflare\.com/i.test(srcs) || document.querySelector('.cf-turnstile, [name="cf-turnstile-response"]')) return 'turnstile';
      return null;
    });
  } catch {
    return null;
  }
}

/**
 * Picks the best visible option for `value`: exact > startsWith > contains.
 * Returns the chosen option text, or null (and leaves nothing half-typed) if none match.
 * Never falls back to "first option": on a page with several lists that is how a
 * hidden country-code entry gets selected by mistake.
 */
async function chooseComboboxOption(page, input, value) {
  const want = String(value).trim().toLowerCase();
  const options = page.locator('[role="option"]:visible');
  // Value matched on whole words: "no" must not select "Not sure".
  const asWord = new RegExp(`(^|[^\\p{L}\\p{N}])${want.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}\\p{N}])`, 'iu');
  const deadline = Date.now() + 3000;
  let texts = [];
  let idx = -1;
  // Remote suggestion lists (places, schools) can take a second or more to arrive.
  for (;;) {
    texts = (await options.allInnerTexts().catch(() => [])).slice(0, 60).map((t) => t.trim());
    idx = texts.findIndex((t) => t.toLowerCase() === want);
    if (idx < 0) {
      const hits = texts.map((t, i) => (asWord.test(t) ? i : -1)).filter((i) => i >= 0);
      if (hits.length === 1) [idx] = hits; // several candidates: the user decides, not us
    }
    if (idx >= 0 || Date.now() > deadline) break;
    await page.waitForTimeout(200);
  }
  if (idx < 0) {
    await input.press('Escape').catch(() => {});
    await input.fill('').catch(() => {});
    return null;
  }
  await options.nth(idx).click({ timeout: 2000 });
  return texts[idx];
}

module.exports = {
  ROOT_SELECTOR,
  markApplicationRoot,
  extractFields,
  dismissConsentBanner,
  detectCaptcha,
  chooseComboboxOption,
};
