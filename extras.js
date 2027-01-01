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
#gear{max-width:480px;margin:0 auto;padding:calc(16px + env(safe-area-inset-top)) 16px 180px}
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

// ---- the gear page ----
const GEARKEY = 'calendar.gear';
const GROUPS = ['מצלמות', 'עדשות', 'סוללות', 'כרטיסים', 'תאורה וסאונד', 'אביזרים'];
const START = [['מצלמה ראשית', 0], ['מצלמה שנייה', 0], ['עדשה 24-70', 1], ['עדשה 70-200', 1], ['סוללה 1', 2], ['סוללה 2', 2], ['סוללה 3', 2], ['כרטיס זיכרון', 3], ['פלאש', 4], ['מיקרופון אלחוטי', 4], ['חצובה', 5]];
function gearList(){
  try { const list = JSON.parse(localStorage.getItem(GEARKEY)); if (Array.isArray(list)) return list; } catch {}
  return START.map(([name, g]) => ({name, group: GROUPS[g], ready: false}));
}
function saveGear(list){
  localStorage.setItem(GEARKEY, JSON.stringify(list));
  drawGear();
  dispatchEvent(new Event('saved'));
}
const page = make('div'); page.id = 'gear'; page.hidden = true; $('todos').after(page);
const tab = button('📸 ציוד', '', null); tab.id = 'tabGear'; $('tabs').append(tab);
const adder = dialog();
function drawGear(){
  const list = gearList(), ready = list.filter(x => x.ready).length;
  const track = make('div', 'xTrack'), fill = make('i'); fill.style.width = (list.length ? ready / list.length * 100 : 0) + '%'; track.append(fill);
  const sum = make('div', 'xSum'); sum.append(make('b', null, `${ready} מתוך ${list.length} מוכנים`), track);
  const parts = [make('h1', null, 'ציוד'), sum];
  for (const group of GROUPS){
    const items = list.map((item, i) => [item, i]).filter(([item]) => item.group === group);
    if (!items.length) continue;
    parts.push(make('div', 'xGroup', group));
    for (const [item, i] of items){
      const row = make('div', 'xItem' + (item.ready ? ' ok' : ''));
      const state = group === 'סוללות' ? (item.ready ? '🔋 טעונה' : '🪫 לטעון') : (item.ready ? '✓ מוכן' : 'לבדוק');
      const x = button('✕', '', ev => {
        ev.stopPropagation();
        const before = localStorage.getItem(GEARKEY) || JSON.stringify(list);
        saveGear(list.filter((o, j) => j !== i));
        toastUndo(null, () => saveGear(JSON.parse(before)));
      });
      x.setAttribute('aria-label', 'מחיקה');
      row.append(make('span', 'xTick', item.ready ? '✓' : ''), make('b', null, item.name), make('small', null, state), x);
      row.onclick = () => saveGear(list.map((o, j) => j === i ? {...o, ready: !o.ready} : o));
      parts.push(row);
    }
  }
  parts.push(button('↺ לאפס לקראת הצילום הבא', 'xWide', () => saveGear(list.map(x => ({...x, ready: false})))));
  page.replaceChildren(...parts);
}
function openAdder(){
  const name = make('input'); name.placeholder = 'למשל: עדשה 50'; name.autocomplete = 'off';
  let group = 'אביזרים';
  const groups = make('div', 'xBox');
  const draw = () => groups.replaceChildren(chips(GROUPS, n => n === group, n => { group = n; draw(); }));
  draw();
  const row = make('div', 'xRow');
  row.append(button('הוסף', 'on', () => { if (name.value.trim()){ saveGear([...gearList(), {name: name.value.trim(), group, ready: false}]); adder.close(); } }), button('סגור', '', () => adder.close()));
  adder.replaceChildren(make('b', null, 'ציוד חדש'), name, groups, row);
  adder.showModal();
}
const addWas = $('add').onclick;
$('add').onclick = () => page.hidden ? addWas() : openAdder();
function showGear(on){
  page.hidden = !on; tab.classList.toggle('on', on);
  if (on) $('mic').hidden = true; else if ($('lock').hidden) $('mic').hidden = false;
}
const showWas = showTab;
showTab = function(todo){ showGear(false); showWas(todo); };
tab.onclick = () => {
  showWas(false);
  document.querySelector('main').hidden = true; $('tabCal').classList.remove('on');
  $('add').setAttribute('aria-label', 'ציוד חדש');
  showGear(true); drawGear();
};
// the backup may bring a list from the other device
addEventListener('visibilitychange', () => { if (!document.hidden && !page.hidden) drawGear(); });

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
unlocked = function(yes){ unlockedWas(yes); if (yes) setTimeout(greet, 400); else { showGear(false); $('mic').hidden = true; } };
addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(greet, 400); });
render();
setTimeout(greet, 2200); // after the opening animation
})();
