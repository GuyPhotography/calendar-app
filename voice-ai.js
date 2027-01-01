// Voice through Google's Gemini: the recording itself is sent, with today's date and what is
// already in the calendar, and the answer is a list of actions. Without a key, or when Google
// does not answer, the microphone works as before.
(() => {
'use strict';
const KEYNAME = 'calendar.gemini';
const MODELS = ['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite', 'gemini-flash-lite-latest'];
const THINKING = 'medium';
const API = 'https://generativelanguage.googleapis.com/v1beta/models/';
const WEEK = ['ראשון','שני','שלישי','רביעי','חמישי','שישי','שבת'];

const SYSTEM = `You are the voice of a personal Hebrew calendar and task app. One man speaks to it, in casual spoken Israeli Hebrew, often mixed with English words, names of clients and places. You get his recording (or its text) and the app's current data. Work out what he MEANS and return actions. Never just copy his sentence into a title.

Work in this order:
1. "heard": write down exactly what the recording says, in Hebrew. Only words he actually said: never take a sentence, name or hour from the data below. The existing titles may only help you spell a word or name that you did hear.
2. Decide how many separate things he asked for. One recording may hold several ("אימון מחר בשבע ותזכיר לי להתקשר לאמא"): one action each.
3. For each, choose "do":
   add    - a new event or task
   update - change an existing one: move, postpone, bring forward, rename, change hour, length or reminder
   delete - cancel or remove an existing one
   done   - mark an existing task as finished, or a gear item as ready
   undone - take that mark back
   ask    - you cannot tell what he wants, or which existing item he means. Put one short Hebrew question in "question". Never guess which item to delete or change.

Correcting himself: "ביום שלישי, לא, רביעי" means Wednesday. Only the last version counts. Ignore hesitations and filler (אה, כאילו, נגיד, רגע, טוב, אז, יאללה, בבקשה).
Silence, noise or talk that asks for nothing: return an empty actions list.

kind:
- gear: a piece of photo equipment on the gear list (camera, lens, battery, card, light, microphone, tripod). Only when he talks about the equipment itself: adding it to the list, removing it, renaming it, or saying it is ready, charged or packed (done), or not ready, empty, needs charging (undone). "תאפס את הציוד" is undone with ref "all". When the open screen is gear, assume he means gear. For a new item give "group".
- event: happens at a certain time or day (פגישה, צילום, אימון, תור, יום הולדת, טיסה, ארוחה).
- task: something he has to get done (לשלוח, לקנות, להתקשר, לסיים, לערוך, "משימה", "תזכיר לי ל...").
- When both fit, follow the open screen given in the data. "יש לי ..." with an hour is an event.

title: short and clean Hebrew, what it is and with whom or where ("צילום לדנה בתל אביב"). No dates, hours, reminder words or commands such as תוסיף, תקבע, תרשום, יש לי.

Dates (YYYY-MM-DD). Use the day table in the data, do not calculate weekdays yourself.
- A weekday name means its next occurrence after today. "הבא" or "בשבוע הבא" with a weekday means that day in next week (weeks start on Sunday).
- "סופ״ש" is Friday to Saturday. "תחילת השבוע" is Sunday. "סוף החודש" is the last day of the month.
- A day of month that already passed means next month; a date with a month that passed means next year.
- A new event without a date is today; if he gave an hour that has already passed today, it is tomorrow. A new task without a date has no date.
- A range of days: "date" is the first and "end" the last. For a task, "עד X" is the date X.

Times (HH:MM, 24 hours). "till" is the end hour.
- With a part of day, obey it: 8 בערב is 20:00, 2 בצהריים is 14:00, 12 בלילה is 00:00.
- Without one: 1 to 6 mean afternoon (13:00-18:00). 7 to 11 are morning, unless the thing is clearly an evening one (מסיבה, ארוחת ערב, הופעה, בר) or that hour passed today and the evening hour did not.
- "רבע לשבע" is 06:45 or 18:45 by the same rule. "וחצי" is :30, "ורבע" is :15.
- "לשעתיים", "לחצי שעה" set "till". "בעוד שעה", "עוד רבע שעה" are counted from the current time.
- No hour said: leave "time" empty. Never invent an hour.

Repeating events: "כל שישי", "כל יום", "כל חודש", "כל שנה" are ONE add with "repeat" day, week, month or year; "date" is the first time it happens. Events only, not tasks. Only these four exist (no "כל שבועיים", no end date: a day repeats 30 times, a week 26, a month 12, a year 5). Items marked "repeats" belong to a series: for delete or update, "scope" "all" changes that one and all later ones ("תבטל את האימונים", "מעכשיו בשמונה"), "one" only that date ("ביום שישי הקרוב"). If you cannot tell which, ask.

remind: minutes before, as a string. "שעה לפני" is "60", "יום לפני" is "1440", "בזמן עצמו" is "0", "בלי תזכורת" is "none". If he said nothing, leave it empty (the app sets 10).

Existing items: each has a "ref". For update, delete, done and undone, return that ref. He may describe it loosely ("את האימון", "הפגישה עם הבנק", "מה שיש לי בחמישי בבוקר"). Combine all his clues: first keep only items whose title matches the words he used (a "צילום" is not a "פגישה"), then narrow by the day or hour he said. If exactly one is left, use it without asking. If several are left, ask and name only those. If none fits, ask.
In "update" return ONLY the fields that change. Postponing by an amount ("בשעה", "ביום") is counted from the item's current time or date. Moving an afternoon item "לשבע" means 19:00.`;

const FIELD = {type: 'STRING'};
const SCHEMA = {
  type: 'OBJECT',
  properties: {
    heard: FIELD,
    actions: {type: 'ARRAY', items: {type: 'OBJECT', properties: {
      do: {type: 'STRING', enum: ['add', 'update', 'delete', 'done', 'undone', 'ask']},
      kind: {type: 'STRING', enum: ['event', 'task', 'gear']},
      ref: FIELD, title: FIELD, date: FIELD, end: FIELD, time: FIELD, till: FIELD, remind: FIELD, group: FIELD, question: FIELD, repeat: FIELD, scope: FIELD,
    }, required: ['do', 'kind'], propertyOrdering: ['do', 'kind', 'ref', 'title', 'date', 'end', 'time', 'till', 'remind', 'repeat', 'scope', 'group', 'question']}},
  },
  required: ['heard', 'actions'], propertyOrdering: ['heard', 'actions'],
};

// what the model is told about now and about what already exists
function context(now, events, tasks, onTaskScreen, gear = window.Gear){
  const today = iso(now);
  const days = [];
  for (let i = 0; i < 22; i++){ const d = addDays(today, i); days.push(`${d} ${WEEK[new Date(d + 'T00:00').getDay()]}${i === 0 ? ' (היום)' : i === 1 ? ' (מחר)' : ''}`); }
  const refs = {};
  const day = d => d && d + ' יום ' + WEEK[new Date(d + 'T00:00').getDay()];
  const line = (ref, x) => [ref, x.title, day(x.date), x.end && '-> ' + day(x.end), x.time, x.till && '- ' + x.till].filter(Boolean).join(' | ');
  const soon = events.filter(e => (e.end || e.date) >= addDays(today, -7))
    .sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || ''))).slice(0, 250);
  const open = tasks.filter(t => !t.done).slice(0, 60);
  const ev = soon.map((e, i) => (refs['e' + i] = {task: false, id: e.id}, line('e' + i, e) + (window.Series?.of(e) ? ' | repeats' : '')));
  const ts = open.map((t, i) => (refs['t' + i] = {task: true, id: t.id}, line('t' + i, t)));
  const gs = (gear?.list() || []).slice(0, 80).map((g, i) => (refs['g' + i] = {gear: true, id: g.id}, ['g' + i, g.title, g.group, g.done ? 'ready' : 'not ready'].join(' | ')));
  const text = `Now: ${today} ${pad(now.getHours())}:${pad(now.getMinutes())}, יום ${WEEK[now.getDay()]}
Open screen: ${gear?.open() ? 'gear' : onTaskScreen ? 'tasks' : 'calendar'}
Days:
${days.join('\n')}
Events:
${ev.join('\n') || '(none)'}
Open tasks:
${ts.join('\n') || '(none)'}
Gear (groups: ${gear?.groups.join(', ') || ''}):
${gs.join('\n') || '(none)'}`;
  return {text, refs};
}

// input: {text} or {audio: base64 wav}
async function ask(input, ctx, key, models = MODELS, thinking = THINKING){
  const said = input.audio ? {inlineData: {mimeType: input.mime || 'audio/wav', data: input.audio}} : {text: 'He said: ' + input.text};
  const body = JSON.stringify({
    systemInstruction: {parts: [{text: SYSTEM}]},
    contents: [{role: 'user', parts: [said, {text: 'The app data (not something he said):\n' + ctx.text}]}],
    generationConfig: {thinkingConfig: {thinkingLevel: thinking}, responseMimeType: 'application/json', responseSchema: SCHEMA},
  });
  // the one that answered last goes first; when all of them refuse (closed, or not free any
  // more) the newest flash models Google lists are tried
  const good = models === MODELS && localStorage.getItem(KEYNAME + '.model');
  const queue = [...new Set([good, ...models].filter(Boolean))];
  let again = models === MODELS;
  let last, looked = models !== MODELS;
  for (let i = 0; ; i++){
    if (i === queue.length){
      // busy servers usually answer a moment later
      if (again && last?.status === 503){ again = false; queue.push(...models); await new Promise(r => setTimeout(r, 1500)); }
    }
    if (i === queue.length){
      if (looked || !last?.status) break;
      looked = true;
      queue.push(...(await others(key)).filter(m => !queue.includes(m)).slice(0, 3));
      if (i === queue.length) break;
    }
    const model = queue[i];
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 12000);
    try {
      const res = await fetch(API + model + ':generateContent', {method: 'POST', signal: stop.signal, headers: {'Content-Type': 'application/json', 'x-goog-api-key': key}, body});
      if (!res.ok){
        const why = (await res.json().catch(() => null))?.error?.message || '';
        throw Object.assign(new Error(why), {status: res.status});
      }
      const data = await res.json();
      const text = (data.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('');
      const out = JSON.parse(text);
      if (!Array.isArray(out.actions)) throw new Error('bad answer');
      // only a newly found model is remembered: the listed ones keep their order
      if (models === MODELS) MODELS.includes(model) ? localStorage.removeItem(KEYNAME + '.model') : localStorage.setItem(KEYNAME + '.model', model);
      return {...out, model};
    } catch (err) {
      last = err;
      if (err.status === 401 || err.status === 403 || /API key/i.test(err.message)) break; // the key itself
    } finally { clearTimeout(timer); }
  }
  throw last;
}

// flash models, newest first, lite before full
async function others(key){
  try {
    const res = await fetch(API.slice(0, -1) + '?pageSize=200', {headers: {'x-goog-api-key': key}});
    const version = m => parseFloat(m.split('-')[1]);
    return (await res.json()).models.map(m => m.name.replace('models/', ''))
      .filter(m => /^gemini-[\d.]+-flash(-lite)?$/.test(m))
      .sort((a, b) => version(b) - version(a) || b.endsWith('lite') - a.endsWith('lite'));
  } catch { return []; }
}

const DATE = s => /^\d{4}-\d\d-\d\d$/.test(s || '') && !isNaN(new Date(s + 'T00:00')) ? s : '';
const TIME = s => /^([01]\d|2[0-3]):[0-5]\d$/.test(s || '') ? s : '';
const REMIND = s => ['0', '10', '30', '60', '1440'].includes(s) ? s : /^\d+$/.test(s || '') ? ['0', '10', '30', '60', '1440'].reduce((a, b) => Math.abs(b - s) < Math.abs(a - s) ? b : a) : '';

// carries the answer out; one arrow takes all of it back
function apply(out, refs, now = new Date()){
  const beforeEvents = JSON.stringify(events), beforeTasks = JSON.stringify(tasks);
  const done = [], asks = [];
  const beforeGear = window.Gear?.list();
  let gear = beforeGear, touchedGear = false;
  let touchedEvents = false, touchedTasks = false, day = '', newest = null;
  for (const a of out.actions.slice(0, 10)){
    if (a.do === 'ask'){ asks.push(a.question || 'לא הבנתי, תגיד שוב'); continue; }
    const title = (a.title || '').trim().slice(0, 120);
    const date = DATE(a.date), end = DATE(a.end), time = TIME(a.time), till = TIME(a.till);
    if (gear && (a.kind === 'gear' || refs[a.ref]?.gear)){
      const group = window.Gear.groups.includes(a.group) ? a.group : '';
      if (a.do === 'add'){
        if (!title) continue;
        gear = [...gear, {id: 'g' + (Date.now() + done.length), title, group: group || window.Gear.guess(title), done: false, emoji: ''}];
        done.push(`נוסף לציוד: ${title}`);
      } else if (a.ref === 'all' && (a.do === 'done' || a.do === 'undone')){
        gear = gear.map(g => ({...g, done: a.do === 'done'}));
        done.push(a.do === 'done' ? 'כל הציוד מוכן' : 'הציוד אופס');
      } else {
        const g = refs[a.ref]?.gear && gear.find(x => x.id === refs[a.ref].id);
        if (!g){ asks.push('לא מצאתי את הציוד הזה'); continue; }
        if (a.do === 'delete'){ gear = gear.filter(x => x !== g); done.push(`נמחק מהציוד: ${g.title}`); }
        else {
          const next = {...g, title: a.do === 'update' && title || g.title, group: group || g.group, done: a.do === 'done' ? true : a.do === 'undone' ? false : g.done};
          gear = gear.map(x => x === g ? next : x);
          done.push(`${a.do === 'done' ? 'מוכן' : a.do === 'undone' ? 'לא מוכן' : 'עודכן'}: ${next.title}`);
        }
      }
      touchedGear = true;
      continue;
    }
    if (a.do === 'add'){
      if (!title) continue;
      const task = a.kind === 'task';
      const x = {id: String(Date.now() + done.length), title, date: date || (task ? '' : iso(now)), end: '', time, till: time ? till : '',
        remind: a.remind === 'none' ? '' : REMIND(a.remind) || '10'};
      if (end && end > x.date) x.end = end;
      x.color = autoColor(title);
      const series = !task && window.Series?.COUNT[a.repeat] ? a.repeat : '';
      if (task){ x.done = false; x.doneAt = 0; tasks.unshift(x); touchedTasks = true; }
      else if (series){
        const base = String(Date.now() + done.length), span = x.end ? Math.round((new Date(x.end + 'T00:00') - new Date(x.date + 'T00:00')) / 864e5) : 0;
        for (let n = 0; n < Series.COUNT[series]; n++){
          const on = Series.occurrence(x.date, series, n);
          events.push({...x, id: base + pad(n), date: on, end: span ? addDays(on, span) : ''});
        }
        touchedEvents = true; day = x.date;
      }
      else { events.push(x); touchedEvents = true; day = x.date; }
      newest = x;
      done.push(`נוסף${task ? ' למשימות' : series ? ' אירוע חוזר ' + {day: 'כל יום', week: 'כל שבוע', month: 'כל חודש', year: 'כל שנה'}[series] : ''}: ${emojiOf(x)} ${title}${x.date ? ' · ' + short(x.date) : ''}${time ? ' ' + time : ''}`);
      continue;
    }
    const ref = refs[a.ref];
    const x = ref && (ref.task ? tasks : events).find(e => e.id === ref.id);
    if (!x){ asks.push('לא מצאתי למה התכוונת'); continue; }
    if (ref.task) touchedTasks = true; else touchedEvents = true;
    // this one and all the later ones of a series
    const series = !ref.task && a.scope === 'all' && window.Series?.of(x);
    if (series && (a.do === 'delete' || a.do === 'update')){
      const from = x.date, later = events.filter(e => Series.of(e) === series && e.date >= from);
      day = from;
      if (a.do === 'delete'){
        events = events.filter(e => !later.includes(e));
        done.push(`נמחקו ${later.length} מועדים: ${x.title}`);
      } else {
        const length = x.time && x.till ? minutes(x.till) - minutes(x.time) : 0;
        // a new day for the series moves every later one by the same number of days
        const shift = date ? Math.round((new Date(date + 'T00:00') - new Date(from + 'T00:00')) / 864e5) : 0;
        for (const e of later){
          if (title) e.title = title;
          if (shift){ e.date = addDays(e.date, shift); if (e.end) e.end = addDays(e.end, shift); }
          if (time){ e.time = time; e.till = till || (length > 0 && minutes(time) + length < 1440 ? hhmm(minutes(time) + length) : ''); }
          else if (till) e.till = till;
          if (a.remind) e.remind = a.remind === 'none' ? '' : REMIND(a.remind) || e.remind;
          delete e.notified;
        }
        done.push(`עודכנו ${later.length} מועדים: ${x.title}${x.time ? ' · ' + x.time : ''}`);
      }
      continue;
    }
    if (a.do === 'delete'){
      if (ref.task) tasks = tasks.filter(t => t !== x);
      else { events = events.filter(e => e !== x); day = x.date; }
      done.push(`נמחק: ${x.title}`);
    }
    else if (a.do === 'done' || a.do === 'undone'){
      if (!ref.task) continue;
      x.done = a.do === 'done'; x.doneAt = x.done ? Date.now() : 0;
      done.push(`${x.done ? 'בוצע' : 'חזר לביצוע'}: ${x.title}`);
    }
    else {
      if (title) x.title = title;
      if (date){
        if (x.end) x.end = addDays(x.end, Math.round((new Date(date + 'T00:00') - new Date(x.date + 'T00:00')) / 864e5));
        x.date = date;
      }
      if (end) x.end = end > x.date ? end : '';
      if (time){
        const length = x.time && x.till ? minutes(x.till) - minutes(x.time) : 0;
        x.time = time;
        x.till = till || (length > 0 && minutes(time) + length < 1440 ? hhmm(minutes(time) + length) : '');
        x.date ||= iso(now);
      } else if (till) x.till = till;
      if (a.remind) x.remind = a.remind === 'none' ? '' : REMIND(a.remind) || x.remind;
      delete x.notified;
      if (!ref.task) day = x.date;
      done.push(`עודכן: ${x.title}${x.date ? ' · ' + short(x.date) : ''}${x.time ? ' ' + x.time : ''}`);
    }
  }
  if (!done.length){ toast(asks[0] || 'לא שמעתי בקשה. נסה שוב', 8000); return {done, asks}; }
  if (touchedGear) window.Gear.save(gear);
  if (touchedTasks) saveTasks();
  if (touchedEvents){
    if (day){ selected = day; view = new Date(day + 'T00:00'); view.setDate(1); }
    persist(); render();
  }
  if (newest?.remind && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission();
  toastUndo(beforeEvents, () => {
    events = JSON.parse(beforeEvents); tasks = JSON.parse(beforeTasks);
    if (touchedGear) window.Gear.save(beforeGear);
    if (touchedTasks) saveTasks();
    if (touchedEvents){ persist(); render(); }
  });
  note([...done, ...asks].join('\n'));
  return {done, asks};
}

// what was understood, above the undo arrow
function note(text){
  let box = document.getElementById('vnote');
  if (!box){
    box = document.body.appendChild(document.createElement('div'));
    box.id = 'vnote';
    box.style.cssText = 'position:fixed;left:16px;right:16px;bottom:calc(160px + env(safe-area-inset-bottom));z-index:60;background:var(--card);border:1px solid var(--accent);border-radius:14px;padding:10px 14px;white-space:pre-line;text-align:center;pointer-events:none;box-shadow:0 8px 24px #0005';
  }
  box.textContent = text; box.hidden = false;
  clearTimeout(box.timer);
  box.timer = setTimeout(() => box.hidden = true, 5000);
}

// 16kHz mono WAV: small, and Google always accepts it
async function wav(blob){
  const audio = new AudioContext();
  const source = await audio.decodeAudioData(await blob.arrayBuffer());
  audio.close();
  const off = new OfflineAudioContext(1, Math.ceil(source.duration * 16000), 16000);
  const node = off.createBufferSource();
  node.buffer = source; node.connect(off.destination); node.start();
  const samples = (await off.startRendering()).getChannelData(0);
  const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const word = (at, s) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  word(0, 'RIFF'); view.setUint32(4, 36 + samples.length * 2, true); word(8, 'WAVEfmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, 16000, true); view.setUint32(28, 32000, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  word(36, 'data'); view.setUint32(40, samples.length * 2, true);
  samples.forEach((v, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 32767, true));
  return new Promise(done => {
    const reader = new FileReader();
    reader.onload = () => done(reader.result.split(',')[1]);
    reader.readAsDataURL(new Blob([view]));
  });
}

window.VoiceAI = {ask, apply, context, wav, settings, MODELS, SYSTEM, KEYNAME};

const mic = document.getElementById('mic');
if (!mic) return;
const plain = mic.onclick; // the browser's own speech recognition
let recording = null, busy = false, brokenUntil = 0;

async function record(){
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: true, noiseSuppression: true, autoGainControl: true}}); }
  catch { toast('צריך לאשר גישה למיקרופון'); return; }
  const recorder = new MediaRecorder(stream), chunks = [];
  const audio = new AudioContext(), meter = audio.createAnalyser();
  meter.fftSize = 1024;
  audio.createMediaStreamSource(stream).connect(meter);
  const wave = new Float32Array(meter.fftSize), started = Date.now();
  let floor = 1, spoke = 0, quietSince = 0;
  // stops by itself: after a pause that follows speech
  const watch = setInterval(() => {
    meter.getFloatTimeDomainData(wave);
    const loud = Math.sqrt(wave.reduce((s, v) => s + v * v, 0) / wave.length), t = Date.now() - started;
    floor = Math.min(floor, Math.max(loud, .002));
    if (loud > Math.max(.015, floor * 3)){ spoke++; quietSince = 0; }
    else quietSince ||= Date.now();
    if ((spoke > 2 && quietSince && Date.now() - quietSince > 2000) || t > 60000 || (!spoke && t > 8000)) stop();
  }, 100);
  const stop = () => { if (recorder.state === 'recording') recorder.stop(); };
  recorder.ondataavailable = e => chunks.push(e.data);
  recorder.onstop = async () => {
    clearInterval(watch); audio.close(); stream.getTracks().forEach(t => t.stop());
    const dropped = recording?.dropped;
    recording = null; mic.classList.remove('on');
    if (dropped) return toast('', 0);
    if (!spoke) return toast('לא שמעתי, נסה שוב');
    busy = true;
    toast('חושב...', 0);
    try {
      const data = await wav(new Blob(chunks, {type: recorder.mimeType}));
      const ctx = context(new Date(), events, tasks, onTasks());
      apply(await ask({audio: data}, ctx, localStorage.getItem(KEYNAME)), ctx.refs);
    } catch (err) {
      // nothing free answers: stay with the old way for hours, so recordings are not wasted
      brokenUntil = Date.now() + (err.status === 429 || err.status === 404 ? 6 * 3600000 : 120000);
      const why = err.status === 429 ? 'נגמרה המכסה החינמית כרגע' : err.status === 401 || err.status === 403 || /API key/i.test(err.message) ? 'המפתח של גוגל לא תקין' : 'גוגל לא ענה';
      toast(why + '. לוחצים שוב על המיקרופון ועובדים כמו קודם', 7000);
    }
    busy = false;
  };
  recording = {stop, dropped: false};
  recorder.start();
  mic.classList.add('on');
  toast('מקשיב... תדבר חופשי', 0);
}

// holding the microphone opens the key box
function settings(){
  if (document.getElementById('vkey')) return;
  const box = document.body.appendChild(document.createElement('div'));
  box.id = 'vkey';
  box.style.cssText = 'position:fixed;inset:0;z-index:80;background:#000a;display:flex;align-items:center;justify-content:center;padding:20px';
  box.innerHTML = `<form style="background:var(--card);border:1px solid var(--accent);border-radius:18px;padding:18px;width:100%;max-width:360px;display:grid;gap:10px">
    <b>דיבור חכם (Gemini)</b>
    <span style="font-size:14px">להדביק כאן את המפתח מ-Google AI Studio. הוא נשמר רק במכשיר הזה. ההקלטות ושמות האירועים נשלחים לגוגל.</span>
    <input type="password" autocomplete="off" dir="ltr" placeholder="API key">
    <button type="submit">שמור</button>
    <button type="button" data-off>כבה ומחק מפתח</button>
    <button type="button" data-close>סגור</button>
  </form>`;
  const input = box.querySelector('input');
  box.querySelector('form').onsubmit = e => {
    e.preventDefault();
    const key = input.value.trim();
    if (!key) return;
    localStorage.setItem(KEYNAME, key); brokenUntil = 0; box.remove(); toast('הדיבור החכם פועל ✓');
  };
  box.querySelector('[data-off]').onclick = () => { localStorage.removeItem(KEYNAME); box.remove(); toast('הדיבור החכם כבוי'); };
  box.querySelector('[data-close]').onclick = () => box.remove();
}

let hold = null, held = false;
mic.addEventListener('pointerdown', () => { held = false; hold = setTimeout(() => { held = true; settings(); }, 700); });
for (const name of ['pointerup', 'pointerleave', 'pointercancel']) mic.addEventListener(name, () => clearTimeout(hold));
mic.addEventListener('contextmenu', e => e.preventDefault());

mic.onclick = () => {
  if (held){ held = false; return; }
  if (recording) return recording.stop();
  if (busy) return;
  if (!localStorage.getItem(KEYNAME) || Date.now() < brokenUntil || !navigator.onLine || !window.MediaRecorder) return plain.call(mic);
  recording = {stop(){}, dropped: false}; // taken until the microphone opens
  record().finally(() => { if (recording && !mic.classList.contains('on')) recording = null; });
};
document.addEventListener('visibilitychange', () => { if (document.hidden && recording){ recording.dropped = true; recording.stop(); } });
})();
