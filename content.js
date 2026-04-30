// ─── Constants ────────────────────────────────────────────────────────────────

const LOG = (msg, ...args) => console.log(`[RefFarm] ${msg}`, ...args);

const DEFAULT_TEMPLATE =
  "Hey {firstName}, my name is {myName}, and I'm a {year} at {school}. " +
  "I noticed you're a SWE at {company}. I was wondering if you could refer me.";

const DEFAULT_SAME_SCHOOL_TEMPLATE =
  "Hey {firstName}, I noticed we both went to {school}! " +
  "My name is {myName} and I'm a {year} there. " +
  "I saw you're a SWE at {company} and wanted to ask if you could refer me.";

const NAME_SELECTORS = [
  'h1.text-heading-xlarge',
  'h1[class*="inline"]',
  'h1[class*="heading"]',
  '.pv-text-details__left-panel h1',
  '.ph5 h1',
  'main h1',
  'h1',
  // LinkedIn now uses h2 for profile names in the topcard
  'section h2',
  'h2',
];

// Headline selectors — the subtitle line under the name on a profile
const HEADLINE_SELECTORS = [
  '.text-body-medium.break-words',
  '.pv-text-details__left-panel .text-body-medium',
  '.ph5 .text-body-medium',
  'div[data-generated-suggestion-target] .text-body-medium',
  '.profile-info-subheader .text-body-medium',
  '.pv-top-card--list .text-body-medium',
  '[class*="headline"]',
];

// ─── Utilities ────────────────────────────────────────────────────────────────

function waitForElement(selector, timeout = 5000) {
  return new Promise((resolve) => {
    const existing = document.querySelector(selector);
    if (existing) return resolve(existing);

    const observer = new MutationObserver(() => {
      const el = document.querySelector(selector);
      if (el) { observer.disconnect(); resolve(el); }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    setTimeout(() => { observer.disconnect(); resolve(null); }, timeout);
  });
}

function isProfileHeading(el) {
  const text = el.innerText.trim();
  if (text.length < 3) return false;
  if (/notification/i.test(text)) return false;
  if (el.closest('[role="dialog"], [role="alertdialog"], nav, [role="navigation"], [role="banner"]')) return false;
  return true;
}

function extractName() {
  // Try specific selectors first (more precise), then fall back to generic h1/h2 scan
  for (const sel of NAME_SELECTORS.slice(0, -2)) {
    const el = document.querySelector(sel);
    if (el && isProfileHeading(el)) return el.innerText.trim();
  }
  // Generic scan — return first valid profile heading in DOM order
  for (const el of document.querySelectorAll('h1, h2')) {
    if (isProfileHeading(el)) return el.innerText.trim();
  }
  return null;
}

function extractCompany() {
  // LinkedIn's current DOM uses "SWE @ Microsoft" or "SWE at Microsoft" in a <p>
  // right after the <h2> name in the topcard section.
  // Try all <p> elements (not inside dialogs) for "@ Company" or "at Company" patterns.
  for (const el of document.querySelectorAll('p, [class*="headline"], .text-body-medium')) {
    if (el.closest('[role="dialog"]') || el.closest('[role="alertdialog"]')) continue;
    const text = el.innerText.trim();
    if (!text || text.length > 200) continue;
    // "SWE @ Microsoft" pattern
    const atSignMatch = text.match(/@\s*(.+?)(?:\s*[·|]|$)/);
    if (atSignMatch) return atSignMatch[1].trim();
    // "Software Engineer at Google" pattern
    const atWordMatch = text.match(/\bat\s+(.+?)(?:\s*[·|]|$)/i);
    if (atWordMatch) return atWordMatch[1].trim();
  }

  return null;
}

function schoolsMatch(a, b) {
  if (!a || !b) return false;
  const norm = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  return norm(a).includes(norm(b)) || norm(b).includes(norm(a));
}

function extractSchool() {
  const schoolPattern = /\b(university|college|institute|school|academy)\b/i;
  for (const el of document.querySelectorAll('p, span')) {
    if (el.closest('[role="dialog"]') || el.closest('[role="alertdialog"]')) continue;
    const text = el.innerText.trim();
    if (!text || text.length > 300) continue;
    const parts = text.split(/\s*[·•|]\s*/);
    for (const part of parts) {
      if (schoolPattern.test(part)) return part.trim();
    }
  }
  return null;
}

function buildMessage(settings, profileData) {
  const sameSchool = schoolsMatch(profileData.school, settings.school);
  const template = sameSchool
    ? (settings.sameSchoolTemplate || DEFAULT_SAME_SCHOOL_TEMPLATE)
    : (settings.template || DEFAULT_TEMPLATE);

  if (sameSchool) LOG(`Same school detected (${profileData.school}), using same-school template`);

  const firstName = (profileData.name || '').split(' ')[0] || 'there';

  return template
    .replace(/{firstName}/g,    firstName)
    .replace(/{myName}/g,       settings.myName       || '')
    .replace(/{theirName}/g,    profileData.name       || 'there')
    .replace(/{company}/g,      profileData.company    || 'your company')
    .replace(/{school}/g,       settings.school        || '')
    .replace(/{theirSchool}/g,  profileData.school     || '')
    .replace(/{year}/g,         settings.year          || '')
    .replace(/{referralLink}/g, settings.referralLink  || '');
}

// React-controlled inputs ignore plain .value = x assignments.
// We must use the native property setter and dispatch a synthetic input event.
function fillTextarea(textarea, value) {
  // Use the element's own window so the native setter and Event work across iframes
  const win = textarea.ownerDocument.defaultView || window;
  textarea.focus();
  const nativeSetter = Object.getOwnPropertyDescriptor(win.HTMLTextAreaElement.prototype, 'value').set;
  nativeSetter.call(textarea, value);
  textarea.dispatchEvent(new win.Event('input', { bubbles: true }));
  textarea.dispatchEvent(new win.Event('change', { bubbles: true }));
}

async function getSettings() {
  try {
    const { settings = {} } = await chrome.storage.local.get('settings');
    return settings;
  } catch {
    return {};
  }
}

async function logHistory(entry) {
  try {
    const { history = [] } = await chrome.storage.local.get('history');
    history.unshift(entry);
    if (history.length > 500) history.length = 500;
    await chrome.storage.local.set({ history });
  } catch {
    // Extension context invalidated — skip logging
  }
}

// ─── Modal detection ─────────────────────────────────────────────────────────

const TEXTAREA_SEL = 'textarea[name="message"], textarea#custom-message, .connect-button-send-invite__custom-message';

function deepQuery(sel, root = document) {
  const hit = root.querySelector(sel);
  if (hit) return hit;
  for (const el of root.querySelectorAll('*')) {
    if (el.shadowRoot) {
      const found = deepQuery(sel, el.shadowRoot);
      if (found) return found;
    }
  }
  return null;
}

function findModalTextarea() {
  return deepQuery(TEXTAREA_SEL);
}

function setupModalObserver(profileData) {
  if (window.__refFarmModalObserver) {
    window.__refFarmModalObserver.disconnect();
    window.__refFarmModalObserver = null;
  }
  if (window.__refFarmPollTimer) {
    clearInterval(window.__refFarmPollTimer);
    window.__refFarmPollTimer = null;
  }

  let filled = false;

  function fill() {
    if (filled) return;
    const textarea = findModalTextarea();
    if (!textarea) return;
    LOG('Textarea located in', textarea.ownerDocument === document ? 'main doc' : 'iframe');
    filled = true;
    if (window.__refFarmModalObserver) { window.__refFarmModalObserver.disconnect(); window.__refFarmModalObserver = null; }
    if (window.__refFarmPollTimer) { clearInterval(window.__refFarmPollTimer); window.__refFarmPollTimer = null; }
    LOG('Textarea found, filling…');
    onModalDetected(textarea, profileData);
  }

  LOG('Modal observer armed for', profileData.name);

  // MutationObserver — fires on DOM changes
  const observer = new MutationObserver(fill);
  observer.observe(document.body, { childList: true, subtree: true });
  window.__refFarmModalObserver = observer;

  // Polling fallback — catches cases the observer misses (e.g. already-in-DOM textarea)
  window.__refFarmPollTimer = setInterval(fill, 500);

  // Stop polling after 5 minutes
  setTimeout(() => {
    if (window.__refFarmPollTimer) { clearInterval(window.__refFarmPollTimer); window.__refFarmPollTimer = null; }
  }, 300000);
}

async function onModalDetected(textarea, profileData) {
  const settings = await getSettings();
  const message = buildMessage(settings, profileData);
  fillTextarea(textarea, message);
  LOG(`Filled message for ${profileData.name} @ ${profileData.company}`);

  await logHistory({
    name:        profileData.name    || 'Unknown',
    company:     profileData.company || 'Unknown',
    linkedinUrl: location.href,
    date:        new Date().toISOString(),
    status:      'sent',
  });
}

// ─── Profile page init ────────────────────────────────────────────────────────

function waitForProfileHeading(timeout = 10000) {
  const start = Date.now();
  return new Promise((resolve) => {
    function check() {
      // Scan all h1/h2 elements in DOM order and return the first valid profile heading
      for (const el of document.querySelectorAll('h1, h2')) {
        if (isProfileHeading(el)) return resolve(el);
      }
      if (Date.now() - start > timeout) return resolve(null);
      setTimeout(check, 200);
    }
    check();
  });
}

async function initProfilePage() {
  if (window.__refFarmModalObserver) {
    window.__refFarmModalObserver.disconnect();
    window.__refFarmModalObserver = null;
  }

  const foundHeading = await waitForProfileHeading(10000);

  // Diagnostic: show what's actually in the DOM at extraction time
  const headings = [...document.querySelectorAll('h1, h2')]
    .filter(el => !el.closest('[role="dialog"]') && !el.closest('[role="alertdialog"]'))
    .map(el => `<${el.tagName.toLowerCase()}> "${el.innerText.trim().slice(0, 60)}" [${el.className.slice(0, 40)}]`);
  const paras = [...document.querySelectorAll('p')]
    .filter(el => !el.closest('[role="dialog"]'))
    .map(el => `"${el.innerText.trim().slice(0, 80)}"`)
    .filter(t => t.length > 3)
    .slice(0, 8);
  LOG('heading elements:', headings.slice(0, 6));
  LOG('p elements (sample):', paras);

  const name = extractName() || (foundHeading && foundHeading.innerText.trim()) || null;

  const profileData = {
    name,
    company: extractCompany(),
    school:  extractSchool(),
  };

  LOG(`Profile detected: ${profileData.name} @ ${profileData.company}`);
  setupModalObserver(profileData);
}

// ─── SPA navigation detection ─────────────────────────────────────────────────

let lastProcessedUrl = '';

function onUrlChange(url) {
  if (/linkedin\.com\/in\/[^/]+\/?/.test(url) && url !== lastProcessedUrl) {
    lastProcessedUrl = url;
    initProfilePage();
  }
}

// Monkey-patch history API (LinkedIn uses pushState for SPA navigation)
const _pushState = history.pushState.bind(history);
history.pushState = (...args) => { _pushState(...args); onUrlChange(location.href); };

const _replaceState = history.replaceState.bind(history);
history.replaceState = (...args) => { _replaceState(...args); onUrlChange(location.href); };

window.addEventListener('popstate', () => onUrlChange(location.href));

// Title-change fallback (catches any missed navigations)
const titleEl = document.querySelector('title');
if (titleEl) {
  let lastTitle = document.title;
  new MutationObserver(() => {
    if (document.title !== lastTitle) {
      lastTitle = document.title;
      onUrlChange(location.href);
    }
  }).observe(titleEl, { childList: true });
}

// Handle initial page load
onUrlChange(location.href);
