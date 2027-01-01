// Repeating events, shoot details, the gear page and the morning summary.
// Loaded after the main script and wraps some of its functions.
(() => {
'use strict';
const make = (tag, cls, text) => el(tag, cls, text);
const button = (text, cls, click) => { const b = make('button', cls, text); b.type = 'button'; b.onclick = click; return b; };
const chips = (names, on, pick) => { const row = make('div', 'xRow'); names.forEach(n => row.append(button(n, on(n) ? 'on' : '', () => pick(n)))); return row; };

const style = document.head.appendChild(document.createElement('style'));
style.textContent = `
.xBox{display:grid;gap:8px;margin:10px 0}.xBox[hidden]{display:none}
.xRow{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.xRow button{border:1px solid #8884;border-radius:20px;padding:7px 12px;background:none;color:inherit;font:inherit;font-size:13px}
.xRow button.on{background:var(--grad);color:#fff;border-color:transparent}
.xHead{font-size:13px;color:var(--muted)}
#gearBar{display:block;width:100%;margin:0 0 10px;padding:11px;border-radius:14px;border:0;background:var(--grad);color:#fff;font:inherit;font-weight:700}
#gearBar[hidden]{display:none}
#gear{max-width:480px;margin:0 auto;padding:calc(16px + env(safe-area-inset-top)) 16px 180px;animation:rise .3s ease}
#gear h2{margin:16px 4px 10px}
#sheet.for-gear label:has([name=date],[name=time],[name=till],[name=end],[name=remind]),#sheet.for-gear .row:has([name=date],[name=till]),#sheet.for-gear .colors,#sheet.for-gear #sheetSizes{display:none}
#gear[hidden]{display:none}
#gear h1{margin:0 0 14px}
#gear .xSum{display:grid;gap:8px;background:var(--card);border:1px solid var(--line);border-radius:20px;padding:14px 16px}
#gear .xTrack{height:8px;border-radius:8px;background:var(--line);overflow:hidden}
#gear .xTrack i{display:block;height:100%;background:var(--grad)}
.xGroup{margin:16px 4px 6px;font-size:13px;color:var(--muted)}
.xItem{display:flex;align-items:center;gap:10px;background:var(--card);border:1px solid var(--line);border-radius:16px;padding:12px;margin-bottom:8px}
.xItem small{margin-inline-start:auto;color:var(--muted)}
.xItem.ok small{color:#34d399}
.xItem button{background:none;border:0;color:var(--muted);font:inherit;padding:2px 6px}
.xTick{flex:none;width:22px;height:22px;border-radius:50%;border:2px solid var(--line);display:grid;place-items:center;font-size:13px}
.xItem.ok .xTick{background:var(--grad);border-color:transparent;color:#fff}
.xWide{width:100%;margin-top:12px;padding:12px;border-radius:22px;border:1px solid var(--accent);background:none;color:inherit;font:inherit}
dialog.xDialog{border:1px solid var(--accent);border-radius:20px;background:var(--card);color:var(--ink);padding:16px;width:min(340px,92vw);margin:auto;direction:rtl}
dialog.xDialog::backdrop{background:#000b}
dialog.xDialog input{width:100%;margin-top:10px}
.xNote{background:#f4f6fb;color:#151821;border-radius:18px;padding:13px 15px;line-height:1.7;margin:10px 0}
#tabs button{padding-inline:6px}`;
const dialog = () => { const d = document.body.appendChild(make('dialog', 'xDialog')); d.onclick = e => { if (e.target === d) d.close(); }; return d; };

// ---- repeating events: every occurrence is an event of its own ----
// ids stay digits (Google accepts nothing else): 13 for the series and 2 for the place in it
const EVERY = {'לא': '', 'כל יום': 'day', 'כל שבוע': 'week', 'כל חודש': 'month', 'כל שנה': 'year'};
const COUNT = {day: 30, week: 26, month: 12, year: 5};
const seriesOf = e => /^\d{15}$/.test(e?.id || '') ? e.id.slice(0, 13) : '';
function occurrence(day, kind, n){
  if (kind === 'day' || kind === 'week') return addDays(day, n * (kind === 'week' ? 7 : 1));
  const d = new Date(day + 'T00:00'), wanted = d.getDate();
  if (kind === 'month') d.setMonth(d.getMonth() + n, 1); else d.setFullYear(d.getFullYear() + n, d.getMonth(), 1);
  // the 31st in a short month is its last day, not the start of the next one
  d.setDate(Math.min(wanted, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return iso(d);
}

// the voice and the conversation make and change series through the same code
window.Series = {occurrence, COUNT, of: seriesOf};

// ---- shoot details and gear inside an event ----
const DETAILS = ['client', 'phone', 'place', 'price', 'paid'];
const GEAR = ['סוללות טעונות', 'כרטיסי זיכרון', 'עדשות', 'פלאש ותאורה', 'חצובה', 'מיקרופון'];
const isShoot = title => /צילום|צילומים|לצלם|שוטינג|הפקה|הפקת/.test(title);
let every = '', extra = {};
const repeatBox = make('div', 'xBox'), shootBox = make('div', 'xBox');
$('colors').before(repeatBox, shootBox);

function drawRepeat(){
  repeatBox.hidden = isTask(editing) || !!editing?.id?.startsWith('G_');
  if (seriesOf(editing)) return repeatBox.replaceChildren(make('div', 'xHead', '🔁 חלק מסדרה. שינוי כאן משנה רק את האירוע הזה'));
  repeatBox.replaceChildren(make('div', 'xHead', '🔁 חוזר'), chips(Object.keys(EVERY), n => EVERY[n] === every, n => { every = EVERY[n]; drawRepeat(); }));
}
function open(url){ window.open(url, '_blank', 'noopener'); }
function drawShoot(){
  const field = (label, key, type) => { const l = make('label', null, label), i = make('input'); i.type = type || 'text'; i.autocomplete = 'off'; i.value = extra[key] || ''; i.oninput = () => extra[key] = i.value; l.append(i); return l; };
  const pair = (a, b) => { const r = make('div', 'row'); r.append(a, b); return r; };
  const go = make('div', 'xRow');
  go.append(
    button('🧭 ניווט', 'on', () => extra.place ? open('https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(extra.place)) : toast('קודם כותבים מיקום')),
    button('💬 וואטסאפ', 'on', () => { const n = (extra.phone || '').replace(/\D/g, '').replace(/^0/, '972'); n ? open('https://wa.me/' + n) : toast('קודם כותבים טלפון'); }));
  shootBox.replaceChildren(make('div', 'xHead', '📸 פרטי הצילום'),
    pair(field('לקוח', 'client'), field('טלפון', 'phone', 'tel')), field('מיקום', 'place'),
    pair(field('מחיר ₪', 'price', 'number'), field('מקדמה ₪', 'paid', 'number')), go,
    make('div', 'xHead', `🎒 ציוד (${extra.gear.length}/${GEAR.length})`),
    chips(GEAR, n => extra.gear.includes(n), n => { extra.gear = extra.gear.includes(n) ? extra.gear.filter(g => g !== n) : [...extra.gear, n]; drawShoot(); }));
}
const showShoot = () => {
  const on = !isTask(editing) && isShoot($('form').elements.title.value);
  shootBox.hidden = !on;
  if (on && !shootBox.firstChild) drawShoot();
};
$('form').elements.title.addEventListener('input', showShoot);

const openWas = openSheet;
openSheet = function(e){
  openWas(e);
  every = '';
  extra = {gear: [...(e?.gear || [])]};
  for (const k of DETAILS) extra[k] = e?.[k] || '';
  shootBox.replaceChildren(); drawRepeat(); showShoot();
};
const readWas = read;
read = function(){
  const ev = readWas();
  // kept also when the title stops looking like a shoot, so nothing typed is lost
  for (const k of DETAILS) if (extra[k]) ev[k] = extra[k];
  if (extra.gear?.length) ev.gear = extra.gear;
  return ev;
};
const submitWas = $('form').onsubmit;
$('form').onsubmit = () => {
  const now = read(), task = isTask(editing), kind = every;
  submitWas();
  if (task || !kind || !now.title) return;
  const saved = events.find(x => x.id === now.id);
  if (!saved || seriesOf(saved)) return;
  const base = String(Date.now()), span = saved.end ? Math.round((new Date(saved.end + 'T00:00') - new Date(saved.date + 'T00:00')) / 864e5) : 0;
  const first = saved.date;
  events = events.filter(x => x !== saved);
  for (let n = 0; n < COUNT[kind]; n++){
    const date = occurrence(first, kind, n);
    const copy = {...saved, id: base + pad(n), date, end: span ? addDays(date, span) : ''};
    if (n) delete copy.gear;
    events.push(copy);
  }
  persist(); render();
};

// deleting one of a series asks which
const choose = dialog();
const removeWas = removeEvent;
removeEvent = function(e){
  const series = seriesOf(e);
  if (!series) return removeWas(e);
  const later = () => {
    const before = JSON.stringify(events);
    events = events.filter(x => !(seriesOf(x) === series && x.date >= e.date));
    persist(); render(); toastUndo(before);
  };
  const row = make('div', 'xBox');
  row.append(chips(['רק את זה', 'את זה וכל הבאים', 'ביטול'], () => false, n => { choose.close(); if (n === 'רק את זה') removeWas(e); else if (n !== 'ביטול') later(); }));
  choose.replaceChildren(make('b', null, '🔁 למחוק מהסדרה'), row);
  choose.showModal();
};

// ---- the gear page: the same rules as the tasks page ----
const GEARKEY = 'calendar.gear';
const GROUPS = ['מצלמות', 'עדשות', 'סוללות', 'כרטיסים', 'תאורה וסאונד', 'אביזרים'];
const GROUPICON = {'מצלמות': '📷', 'עדשות': '🔍', 'סוללות': '🔋', 'כרטיסים': '💾', 'תאורה וסאונד': '💡', 'אביזרים': '🎒'};
const START = [['מצלמה ראשית', 0], ['מצלמה שנייה', 0], ['עדשה 24-70', 1], ['עדשה 70-200', 1], ['סוללה 1', 2], ['סוללה 2', 2], ['סוללה 3', 2], ['כרטיס זיכרון', 3], ['פלאש', 4], ['מיקרופון אלחוטי', 4], ['חצובה', 5]];
const isGear = x => !!x && 'group' in x;
const gearEmoji = (title, group) => /מיקרופון|מיק\b|הקלטה/.test(title) ? '🎙️' : /רחפן/.test(title) ? '🚁' : /תאורה|פנס|לד\b|פלאש/.test(title) ? '💡' : /סוללה|בטריה|מטען/.test(title) ? '🔋' : /כרטיס/.test(title) ? '💾' : /עדשה/.test(title) ? '🔍' : /מצלמה/.test(title) ? '📷' : GROUPICON[group] || '🎒';
const guessGroup = title => /עדשה/.test(title) ? 'עדשות' : /סוללה|בטריה|מטען/.test(title) ? 'סוללות' : /כרטיס|דיסק|כונן/.test(title) ? 'כרטיסים' : /מצלמה|רחפן|גופרו/.test(title) ? 'מצלמות' : /פלאש|תאורה|פנס|מיקרופון|מיק\b|רמקול|הקלטה/.test(title) ? 'תאורה וסאונד' : 'אביזרים';
const menuWas = openMenu;
openMenu = function(e, tap){ menuWas(e, tap); if (isGear(e)) $('menuTitle').textContent = gearName(e) + ' ' + e.title; };
const gearName = x => x.emoji || gearEmoji(x.title, x.group);
function gearList(){
  let list = null;
  try { list = JSON.parse(localStorage.getItem(GEARKEY)); } catch {}
  if (!Array.isArray(list)) list = START.map(([title, g]) => ({title, group: GROUPS[g]}));
  // the first version kept only a name and "ready"
  return list.map((x, i) => ({id: x.id || 'g' + i, title: x.title || x.name, group: x.group || 'אביזרים', done: x.done ?? !!x.ready, emoji: x.emoji || ''}));
}
function saveGear(list){
  localStorage.setItem(GEARKEY, JSON.stringify(list));
  drawGear();
  dispatchEvent(new Event('saved'));
}
const page = make('div'); page.id = 'gear'; page.hidden = true; $('todos').after(page);
const tab = button('📸 ציוד', '', null); tab.id = 'tabGear'; $('tabs').append(tab);
let freshGear = '';
function gearRow(t){
  const box = make('div', 'task' + (t.done ? ' done' : '') + (t.id === freshGear ? ' fresh' : ''));
  box.dataset.id = t.id;
  const check = button('', 'check', ev => { ev.stopPropagation(); toggleGear(t.id); });
  if (t.done) check.innerHTML = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  check.setAttribute('aria-label', t.done ? 'להחזיר לבדיקה' : 'לסמן כמוכן');
  const text = make('span');
  text.append(make('b', null, gearName(t) + ' ' + t.title), make('small', null, t.group === 'סוללות' ? (t.done ? 'טעונה' : 'לטעון') : t.group));
  box.onclick = ev => openMenu(t, ev);
  box.append(check, text);
  return box;
}
function drawGear(){
  const list = gearList(), ready = list.filter(x => x.done).length, left = list.length - ready;
  const sum = make('div', 'progress'), line = make('div'), track = make('div', 'track'), fill = make('i');
  line.append(make('span', null, !list.length ? 'אין ציוד עדיין' : left === 1 ? 'פריט אחד נשאר' : left ? `${left} פריטים נשארו` : 'הכול מוכן'), make('small', null, list.length ? `${ready} מתוך ${list.length}` : ''));
  fill.style.width = (list.length ? ready / list.length * 100 : 0) + '%'; track.append(fill);
  sum.append(line, track);
  const sorted = [...list].sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group));
  const section = (name, items) => items.length ? [make('h2', null, name), ...items.map(gearRow)] : [];
  const rows = [...section('לבדוק', sorted.filter(x => !x.done)), ...section('מוכן', sorted.filter(x => x.done))];
  page.replaceChildren(make('h1', null, 'ציוד'), sum, ...(rows.length ? rows : [make('div', 'empty', 'אין כאן כלום')]));
  if (ready) page.append(button('↺ לאפס לקראת הצילום הבא', 'xWide', () => {
    const before = gearList();
    saveGear(before.map(x => ({...x, done: false})));
    toastUndo(null, () => saveGear(before));
  }));
  freshGear = '';
}
// ticking: it slides to its new section with a motion blur, like a task
function toggleGear(id){
  const parts = () => [...page.querySelectorAll('.task, h2')];
  const name = n => n.dataset.id || n.textContent;
  const was = new Map(parts().map(n => [name(n), n.getBoundingClientRect().top]));
  const list = gearList().map(x => x.id === id ? {...x, done: !x.done} : x);
  freshGear = id;
  saveGear(list);
  if (list.find(x => x.id === id)?.done && list.every(x => x.done)) setTimeout(confetti, 420);
  if (!page.animate || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  for (const node of parts()){
    node.style.animation = 'none';
    const top = node.getBoundingClientRect().top;
    if (!was.has(name(node))){ node.animate([{opacity: 0, filter: 'blur(5px)'}, {opacity: 1, filter: 'blur(0)'}], {duration: 320, delay: 360, fill: 'backwards'}); continue; }
    const d = was.get(name(node)) - top;
    if (!d) continue;
    const mine = node.dataset.id === id;
    node.animate(mine ? [{transform: `translateY(${d}px)`, filter: 'blur(0)'}, {transform: `translateY(${d / 2}px) scale(.985,1.07)`, filter: 'blur(2.5px)', offset: .5}, {transform: 'none', filter: 'blur(0)'}] : [{transform: `translateY(${d}px)`}, {transform: 'none'}], {duration: 520, easing: 'cubic-bezier(.45,0,.2,1)'});
  }
}
function removeGear(item){
  const before = gearList();
  poof(item.id, '#0ea5e9');
  saveGear(before.filter(x => x.id !== item.id));
  toastUndo(null, () => saveGear(before));
}
const removeTaskWas = removeTask;
removeTask = function(t){ return isGear(t) ? removeGear(t) : removeTaskWas(t); };

// the same window as for an event or a task, with the groups instead of dates
const groupBox = make('div', 'xBox'); $('colors').before(groupBox);
let group = '';
function drawGroups(){
  groupBox.replaceChildren(make('div', 'xHead', 'קבוצה'), chips(GROUPS, n => n === group, n => { group = n; editing.picked = true; drawGroups(); dress(); }));
}
const gearSheet = e => {
  const gear = isGear(e);
  $('sheet').classList.toggle('for-gear', gear);
  groupBox.hidden = !gear;
  if (!gear) return;
  $('sheetSizes').hidden = true;
  const f = $('form').elements;
  f.title.placeholder = 'למשל: עדשה 50';
  f.title.parentElement.firstChild.textContent = 'איזה ציוד?';
  group = e.group; drawGroups(); dress();
};
const dressWas = dress;
dress = function(){
  dressWas();
  if (isGear(editing)) $('sheetIcon').textContent = pickedEmoji || gearEmoji($('form').elements.title.value, group);
};
$('form').elements.title.addEventListener('input', () => {
  if (!isGear(editing) || !editing.draft || editing.picked) return;
  group = guessGroup($('form').elements.title.value); drawGroups(); dress();
});
const openGearWas = openSheet;
openSheet = function(e){ openGearWas(e); gearSheet(e); };
const submitGearWas = $('form').onsubmit;
$('form').onsubmit = () => {
  if (!isGear(editing)) return submitGearWas();
  const title = $('form').elements.title.value.trim();
  if (!title) return;
  const item = {id: editing.id, title, group, done: editing.done, emoji: pickedEmoji};
  const list = gearList();
  freshGear = item.id;
  saveGear(list.some(x => x.id === item.id) ? list.map(x => x.id === item.id ? item : x) : [...list, item]);
};
const addWas = $('add').onclick;
$('add').onclick = () => page.hidden ? addWas() : openSheet({id: 'g' + Date.now(), title: '', group: 'אביזרים', done: false, draft: true});

// speaking on this page without Gemini: add, delete, ready, reset
const clean = s => s.replace(/[.,!?]/g, ' ').replace(/\s+/g, ' ').trim();
function gearHeard(said){
  const text = clean(said), list = gearList();
  const find = name => { const words = bare(name); const hit = list.filter(x => words.every(w => bare(x.title).join(' ').includes(w))); return words.length && hit.length === 1 ? hit[0] : (toast(hit.length > 1 ? 'יש כמה כאלה. תגיד את השם המלא' : 'לא מצאתי: ' + name, 7000), null); };
  let m;
  if (/^(?:תאפס|איפוס|אפס)/.test(text)){ saveGear(list.map(x => ({...x, done: false}))); return toastUndo(null, () => saveGear(list)); }
  if ((m = text.match(/^(?:תמחק|תמחוק|תוריד|תבטל)(?: לי)?(?: את)? (.+)$/))){ const x = find(m[1]); return x && removeGear(x); }
  if ((m = text.match(/^(?:סמן|תסמן|טענתי|ארזתי|לקחתי)(?: את)? (.+?)(?: כ?מוכנ?ה?)?$/) || text.match(/^(.+?) (?:מוכן|מוכנה|טעון|טעונה|ארוז|ארוזה)$/))){ const x = find(m[1]); return x && !x.done && toggleGear(x.id); }
  const title = text.replace(/^(?:תוסיף(?: לי)?|להוסיף|יש לי) /, '').replace(/ לציוד$/, '');
  if (!title) return;
  const item = {id: 'g' + Date.now(), title, group: guessGroup(title), done: false, emoji: ''};
  freshGear = item.id;
  saveGear([...list, item]);
  toast(`נוסף לציוד: ${gearName(item)} ${title} · לתיקון לוחצים כאן`, 6000);
  $('toast').onclick = () => { $('toast').hidden = true; openSheet(item); };
}
const heardWas = heard;
heard = function(said){ return page.hidden ? heardWas(said) : gearHeard(said); };

function showGear(on){
  page.hidden = !on; tab.classList.toggle('on', on);
  if (on) document.body.classList.add('todo');
}
const showWas = showTab;
showTab = function(todo){ showGear(false); showWas(todo); };
tab.onclick = () => {
  showWas(false);
  document.querySelector('main').hidden = true; $('tabCal').classList.remove('on');
  $('add').setAttribute('aria-label', 'ציוד חדש');
  listening?.stop(); toast('', 0);
  showGear(true); drawGear();
};
// the backup may bring a list from the other device
addEventListener('visibilitychange', () => { if (!document.hidden && !page.hidden) drawGear(); });

addEventListener('gearloaded', () => { if (!page.hidden) drawGear(); });

// what the voice needs
window.Gear = {groups: GROUPS, list: gearList, save: saveGear, open: () => !page.hidden, guess: guessGroup, name: gearName};

// ---- the calendar screen ----
const bar = button('', '', null); bar.id = 'gearBar'; bar.hidden = true;
document.querySelector('main header').after(bar);
const renderWas = render;
render = function(){
  renderWas();
  for (const card of $('list').querySelectorAll('[data-id]')){
    const x = events.find(e => e.id === card.dataset.id), small = card.querySelector('small');
    if (!x || card.dataset.extra) continue;
    card.dataset.extra = '1';
    if (seriesOf(x)) small.textContent += ' · 🔁';
    if (x.place || x.price) small.after(make('small', null, [x.place && '📍 ' + x.place, x.price && '💰 ' + (+x.price).toLocaleString('he-IL') + ' ₪'].filter(Boolean).join(' · ')));
  }
  const tomorrow = addDays(iso(new Date()), 1);
  const next = events.find(e => e.date === tomorrow && isShoot(e.title));
  bar.hidden = !next;
  if (next){
    bar.textContent = `🎒 מחר: ${next.title} · ציוד ${(next.gear || []).length}/${GEAR.length}, לחץ לבדוק`;
    bar.onclick = () => openSheet(next);
  }
};

// ---- the morning summary: a notification at five, and on the first opening after that ----
const HOUR = 5, SEEN = 'calendar.morning';
function summary(day){
  const list = events.filter(e => e.date <= day && day <= (e.end || e.date)).sort((a, b) => a.time.localeCompare(b.time))
    .map(e => `${emojiOf(e)} ${e.time || 'כל היום'} ${e.title}`);
  const due = tasks.filter(t => !t.done && t.date && t.date <= day);
  if (due.length) list.push('✅ משימות: ' + due.map(t => t.title).join(', '));
  return list;
}
const upcomingWas = upcoming;
upcoming = function(now = Date.now()){
  const mornings = [];
  for (let n = 0; n < 7; n++){
    const day = addDays(iso(new Date(now)), n), at = new Date(`${day}T0${HOUR}:00`).getTime(), list = summary(day);
    if (list.length && at > now - 3600000) mornings.push({id: 'morning-' + day, at, title: 'בוקר טוב גיא ☀️', body: list.join(' · ').slice(0, 120)});
  }
  return [...upcomingWas(now), ...mornings].sort((a, b) => a.at - b.at).slice(0, 200);
};
const morning = dialog();
function greet(){
  const now = new Date(), day = iso(now);
  if (!$('lock').hidden || now.getHours() < HOUR || localStorage.getItem(SEEN) === day || document.querySelector('dialog[open]')) return;
  const list = summary(day);
  localStorage.setItem(SEEN, day);
  if (!list.length) return;
  const note = make('div', 'xNote');
  note.append(make('b', null, 'בוקר טוב גיא ☀️'), ...list.map(text => make('div', null, text)));
  const row = make('div', 'xRow'); row.append(button('סגור', 'on', () => morning.close()));
  morning.replaceChildren(make('b', null, 'סיכום הבוקר שלך'), note, row);
  morning.showModal();
}
const unlockedWas = unlocked;
unlocked = function(yes){ unlockedWas(yes); if (yes) setTimeout(greet, 400); else showGear(false); };
addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(greet, 400); });
render();
setTimeout(greet, 2200); // after the opening animation
})();
