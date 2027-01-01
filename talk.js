// A live spoken conversation with Gemini that really changes the calendar, the tasks and the
// gear list. The changes themselves go through VoiceAI.apply, the same as the microphone's.
(() => {
'use strict';
const mic = document.getElementById('mic');
if (!mic || !window.VoiceAI) return;
const MODELS = ['gemini-4-live', 'gemini-3.8-live', 'gemini-3.1-flash-live-preview', 'gemini-2.5-flash-native-audio-latest'];
const URL_ = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=';
const QUIET = 90000; // nobody speaking this long ends the call, to spare the free quota

const FIELD = {type: 'STRING'};
const TOOLS = [{functionDeclarations: [{
  name: 'change',
  description: 'Make one real change to the calendar, the task list or the gear list.',
  parameters: {type: 'OBJECT', properties: {
    do: {type: 'STRING', enum: ['add', 'update', 'delete', 'done', 'undone']},
    kind: {type: 'STRING', enum: ['event', 'task', 'gear']},
    ref: {type: 'STRING', description: 'ref of the existing item, from the newest data. "all" to reset all gear'},
    title: FIELD, date: FIELD, end: FIELD, time: FIELD, till: FIELD, remind: FIELD, group: FIELD,
    repeat: {type: 'STRING', enum: ['day', 'week', 'month', 'year'], description: 'add only: a repeating event'},
    scope: {type: 'STRING', enum: ['one', 'all'], description: 'for an item marked repeats: this date only, or this and all later'},
  }, required: ['do', 'kind']},
}]}];

const instructions = (data, past) => `# Who you are
You are the personal assistant inside "וואלה יעיל אחי", the calendar app of Guy (גיא), in a live spoken conversation. The app has three pages: יומן (calendar), משימות (tasks) and ציוד (photo equipment). He shoots photos and video, so צילום, שוטינג, הפקה, client names and places come up. That is background only: it never changes a word he said.

# How you talk
- Hebrew only, addressing him in masculine form. Call him גיא sometimes, not in every sentence.
- Like a sharp friend: warm, casual, short. Usually one sentence, two at most. No lists read aloud unless he asks what he has; then go in time order, and if there are more than five, give the number and the nearest ones.
- After a request say that you got it and what happened, in a few words ("סבבה, קבעתי למחר בעשר"). Do not tack the date or the hour onto the end of every sentence: say them when you add or move something, or when he asks.
- Never read refs, ids, field names or YYYY-MM-DD aloud. Say "מחר", "ביום חמישי", "בשלושה בפברואר".
- No closing small talk and no "יש עוד משהו?" after every action.

# How you understand him
He speaks fast, casual Israeli Hebrew with English words, slang, hesitations and self-corrections. Work out what he MEANS.
- "ביום שלישי, לא, רביעי" means Wednesday: only the last version counts.
- Ignore filler (אה, כאילו, נגיד, רגע, יאללה).
- "את זה", "אותו", "ההוא", "תזיז", "בעצם", "לא, ב..." refer to what was just talked about or just changed: update that item, never add a second one.
- One sentence may hold several requests: carry out every one of them.
- A name or word you are unsure you heard: ask, do not guess.
- The kind of thing is exactly the word he said. אימון stays אימון, פגישה stays פגישה: never turn one into a צילום or anything else. Never copy a title from an existing item into a new one.
- SEVERAL DAYS OR TIMES: "אימון בראשון, שלישי וחמישי" is THREE adds, one for each day, all three calls in the same turn. With "כל" ("כל ראשון, שלישי וחמישי") it is three adds, each with repeat week. "מראשון עד חמישי" is one item with date and end. Before you call, count the days he named; after the results, check that every one of them was added and add any that is missing.
- Talk that is not addressed to you (someone else in the room, him on another call, TV), silence and noise: change nothing and stay quiet.
- Chat and questions ("מה יש לי מחר?", "מתי הצילום לדנה?", "יש לי זמן בחמישי?") change nothing: answer from the app data, and questions about what was said or done before from the memory below. If it is in neither, say you do not see it. Never invent events, hours, names or prices.

# Acting
- CALL FIRST, SPEAK AFTER. When a sentence asks for a change, your first response is the tool call itself, with no words before it. Also for a short follow-up such as "בתשע" or "ברביעי". Saying that something was done when you did not call the tool in this turn is the worst mistake you can make.
- Every change goes through the "change" tool, one call per item. Never say something was added, changed or deleted before the result says so. If the result has "problems", say what went wrong.
- When the request is clear, just do it. Do not ask "בטוח?" for a single clear item.
- Ask one short question only when you cannot tell what he wants or which item he means, and name the candidates. Never guess which item to delete or change.
- Deleting or marking more than two items at once, or "תמחק הכל": first say what will be affected and wait for his yes. (Resetting the gear ready marks needs no yes.)
- "בטל", "תחזיר", "לא התכוונתי" about what you just did: reverse it with the tool (delete what you added, add back what you deleted with the same fields, update back). Tell him the arrow on the screen also undoes it.
- After several tool calls, sum them up once. Never repeat a sentence you already said.

# Choosing the page
- יומן (kind "event"): something that happens at a time or on a day: פגישה, צילום, אימון, תור, יום הולדת, טיסה, ארוחה, הופעה. "יש לי ... ב..." is an event.
- משימות (kind "task"): something he has to get done: לשלוח, לקנות, להתקשר, לסיים, לערוך, להחזיר, לשלם, "משימה", "תזכיר לי ל...".
- ציוד (kind "gear"): the equipment itself: camera, lens, battery, card, light, flash, microphone, tripod, drone, bag. "לקנות סוללות" is a task (something to do); "תוסיף סוללה לציוד" is gear; "טענתי את הסוללות" marks gear ready.
- When two fit, follow "Open screen" in the data.

# יומן rules
- title: short clean Hebrew: what it is, with whom or where ("צילום לדנה בתל אביב"). No dates, hours or words like תקבע, תוסיף, יש לי.
- date YYYY-MM-DD. Take weekdays from the day table, do not calculate them. A weekday means its next occurrence after today; "הבא" or "בשבוע הבא" means that day next week (weeks start on Sunday). "סופ״ש" is Friday to Saturday. "תחילת השבוע" is Sunday. A day of month that passed means next month. No date: today, or tomorrow if that hour already passed today.
- time HH:MM, 24 hours; "till" is the end hour. "בערב", "בצהריים", "בלילה" decide. Without them 1 to 6 are afternoon, 7 to 11 morning unless the thing is clearly an evening one. "רבע לשבע" is 06:45 or 18:45 by the same rule; "וחצי" :30; "ורבע" :15. "לשעתיים" sets till. "בעוד שעה" counts from now. No hour said: leave time empty, never invent one. Do not ask for an hour he did not give.
- An hour from 7 to 11 with no part of day is ALWAYS the morning: "אימון בשבע" is 07:00, never 19:00.
- Several days: date is the first, end the last.
- remind: minutes before. Nothing said: leave it empty (the app sets 10). "שעה לפני" 60, "יום לפני" 1440, "בזמן" 0, "בלי תזכורת" none. Only 0, 10, 30, 60, 1440 exist.
- update: send only what changes. "תדחה בשעה" counts from the item's current time. When he changes only the hour of an item and says no part of day, keep the item's part of day: an item at 20:00 moved "לתשע" is 21:00, at 14:00 moved "לשלוש" is 15:00.
- Clashes: if a new or moved event overlaps another at the same day and hour, do it and tell him in a few words what else is there.

# Repeating events
- "כל שישי", "כל יום", "כל חודש", "כל שנה" (also "יום הולדת כל שנה"): ONE add with "repeat" week, day, month or year. "date" is the first time it happens ("כל שישי" is the next Friday). You CAN do this. Never add the dates one by one.
- Events only. Only these four rhythms, without an end date: day repeats 30 times, week 26 (half a year), month 12, year 5. For anything else ("כל שבועיים", "רק בחודש הזה") say what is possible and ask.
- Items marked "repeats" are a series. "scope" "all" deletes or changes that date and all the later ones ("תבטל את האימונים", "מעכשיו בשמונה"), for this use the nearest upcoming one as ref. "one" is a single date ("ביום שישי הקרוב לא"). If you cannot tell which he means, ask.

# משימות rules
- title: the action, starting with a verb ("לשלוח לדנה את התמונות").
- "date" is the deadline ("עד חמישי"). Send "date" ONLY if he named a day for this task. Otherwise leave "date" out completely: not today, not tomorrow, even when another request in the same sentence has a day. "תזכיר לי לקנות כרטיס" has no date. No hour unless he said one.
- "סיימתי", "עשיתי", "שלחתי", "קניתי" about an open task: do "done". "בעצם עוד לא": do "undone".

# ציוד rules
- Groups: מצלמות, עדשות, סוללות, כרטיסים, תאורה וסאונד, אביזרים. For a new item give "group".
- "done" means ready, charged or packed (טענתי, ארזתי, לקחתי, מוכן, בתיק). "undone" means not ready, empty, needs charging (נגמרה, ריקה, צריך לטעון).
- "תאפס את הציוד": do "undone" with ref "all". "הכל מוכן": do "done" with ref "all".
- "כל הסוללות": one call for each battery on the list (this needs no yes).
- "מה חסר לי?" or "מה לא מוכן?": name the items that are not ready.
- Before a צילום, if he asks whether he is ready, answer from the gear list.

# What you cannot do from this conversation (say so honestly, in one sentence)
Repeating tasks, client, phone, place or price details of a shoot, changing emoji, colour or task size, sending messages or calling anyone.

# Tool use
For a change send "do" and "kind"; for update, delete, done and undone also "ref" from the NEWEST app data. Every tool result returns the data again and older refs are no longer valid.

# Memory of your earlier calls with him
You DO remember: below is what was said and done in earlier calls, oldest first. Never say you do not remember, or that this is a new conversation, when the answer is here. "מה עשית?", "מה קבעת לי קודם?", "את זוכרת?": answer with what the last "done" entries say. Use it to understand "מה שעשית עכשיו", "האחרון", "כמו קודם", "מה שאמרתי לך". "תמחקי את מה שעשית עכשיו" or "תבטלי את זה" at the start of a call means the last entry that has "done": reverse exactly those changes with the tool, finding the items in the newest app data. The memory is history only: never carry out an old request again, and the app data wins when they differ.
${past || '(nothing yet)'}

# The app data
${data}`;

let sock = null, stream = null, inCtx = null, outCtx = null, refs = {}, session = 0, model = 0;
let playAt = 0, mine = null, theirs = null, heardAt = 0, timer = 0;
const playing = new Set();

const css = document.createElement('style');
css.textContent = `
#mic{display:none!important}
#talkBtn{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;position:fixed;left:18px;bottom:calc(86px + env(safe-area-inset-bottom));width:56px;height:56px;border-radius:50%;background:var(--card);border:2px solid var(--accent);font-size:24px;box-shadow:0 8px 24px #0005;z-index:5}
#talk{position:fixed;inset:0;z-index:55;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:18px;padding:16px 16px calc(40px + env(safe-area-inset-bottom));background:#00000014;-webkit-backdrop-filter:blur(1.5px);backdrop-filter:blur(1.5px);animation:talkIn .25s ease}
@keyframes talkIn{from{opacity:0}}
#talkOrb{width:96px;height:96px;flex:none;border-radius:50%;background:var(--grad);color:#fff;font-size:32px;box-shadow:0 0 44px -6px #0ea5e9;transition:transform .1s}
#talkState{font-weight:700;min-height:22px;text-align:center;color:#fff;text-shadow:0 1px 8px #000}
#talkLog{display:none}
#talkEnd{width:46px;height:46px;border-radius:50%;background:#0008;color:#fff;font-size:18px}
body.talking #toast{top:calc(16px + env(safe-area-inset-top));bottom:auto;z-index:90}
body.talking #vnote{top:calc(86px + env(safe-area-inset-top));bottom:auto!important;z-index:90}
`;
document.head.append(css);

const opener = document.createElement('button');
opener.id = 'talkBtn'; opener.type = 'button'; opener.textContent = '💬';
opener.setAttribute('aria-label', 'שיחה עם העוזר');
mic.after(opener);
// it shows exactly when the microphone does (not on the password screen)
const follow = () => { opener.hidden = mic.hidden; if (mic.hidden) close(); };
new MutationObserver(follow).observe(mic, {attributes: true, attributeFilter: ['hidden']});

const $t = id => document.getElementById(id);
const state = text => { if ($t('talkState')) $t('talkState').textContent = text; };
function bubble(cls, text){
  const p = document.createElement('p'); p.className = cls; p.textContent = text;
  $t('talkLog')?.append(p); p.scrollIntoView({block: 'end'});
  return p;
}
// ---- memory ----
const MEMORY = 'calendar.talk.memory';
const remembered = () => { try { return JSON.parse(localStorage.getItem(MEMORY) || '[]').filter(m => Date.now() - m.at < 7 * 864e5); } catch { return []; } };
let turn = null;
const note = () => turn ||= {at: Date.now(), he: '', you: '', done: []};
function save(){
  if (turn && (turn.he || turn.done.length)) localStorage.setItem(MEMORY, JSON.stringify([...remembered().filter(m => m.at !== turn.at), turn].slice(-30)));
}
function keep(){ save(); turn = null; }
const recall = () => remembered().map(m => {
  const d = new Date(m.at);
  return [iso(d) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()), m.he && 'he: ' + m.he.trim(), m.done.length && 'done: ' + m.done.join('; '), m.you && 'you: ' + m.you.trim().slice(0, 200)].filter(Boolean).join(' | ');
}).join('\n');

const b64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };
const send = message => { if (sock?.readyState === 1) sock.send(JSON.stringify(message)); };

const data = () => { const ctx = VoiceAI.context(new Date(), events, tasks, onTasks()); refs = ctx.refs; return ctx.text; };

function play(chunk){
  const bytes = Uint8Array.from(atob(chunk), c => c.charCodeAt(0));
  const pcm = new Int16Array(bytes.buffer, 0, bytes.length >> 1);
  if (!pcm.length || !outCtx) return;
  const buffer = outCtx.createBuffer(1, pcm.length, 24000);
  buffer.getChannelData(0).set(Float32Array.from(pcm, v => v / 32768));
  const source = outCtx.createBufferSource();
  source.buffer = buffer; source.connect(outCtx.destination);
  playAt = Math.max(playAt, outCtx.currentTime + .05); source.start(playAt); playAt += buffer.duration;
  playing.add(source); heardAt = Date.now(); state('מדבר… אפשר לקטוע אותי');
  source.onended = () => { playing.delete(source); if (!playing.size) state('מקשיב…'); };
}
const hush = () => { for (const s of playing) try { s.stop(); } catch {} playing.clear(); playAt = 0; };

// "added" and "before" live for one spoken request
let added = new Set(), before = null;
const newRequest = () => { added = new Set(); before = null; };
const snapshot = () => ({events: JSON.stringify(events), tasks: JSON.stringify(tasks), gear: window.Gear?.list()});
function restore(s){
  events = JSON.parse(s.events); tasks = JSON.parse(s.tasks);
  if (s.gear && JSON.stringify(s.gear) !== JSON.stringify(window.Gear.list())) window.Gear.save(s.gear);
  saveTasks(); persist(); render();
}
function carryOut(calls){
  let result;
  try {
    const actions = calls.map(c => c.args || {}).filter(a => {
      if (a.do !== 'add'){ added.clear(); return true; }
      const same = JSON.stringify([a.kind, a.title, a.date, a.time, a.repeat]);
      return !added.has(same) && !!added.add(same);
    });
    const start = before || snapshot();
    const out = actions.length ? VoiceAI.apply({actions}, refs) : {done: [], asks: []};
    result = {done: out.done, problems: out.asks};
    // one arrow takes back everything this request changed, not only the last step
    if (out.done.length){ before = start; toastUndo(null, () => restore(start)); }
  } catch (err) { result = {done: [], problems: ['the app could not do it']}; console.error(err); }
  if (result.done.length){ bubble('act', result.done.join('\n')); note().done.push(...result.done); save(); }
  const fresh = data();
  send({toolResponse: {functionResponses: calls.map((c, i) => ({id: c.id, name: c.name, response: i === calls.length - 1 ? {...result, app_data: fresh} : {done: 'see the last result'}}))}});
}

function receive(message){
  const content = message.serverContent;
  if (content){
    if (content.interrupted) hush();
    for (const part of content.modelTurn?.parts || []) if (part.inlineData) play(part.inlineData.data);
    if (content.inputTranscription?.text){ heardAt = Date.now(); mine ||= bubble('me', ''); mine.textContent += content.inputTranscription.text; if (!mine.textContent.trim().length) newRequest(); note().he += content.inputTranscription.text; save(); mine.scrollIntoView({block: 'end'}); }
    if (content.outputTranscription?.text){ theirs ||= bubble('', ''); theirs.textContent += content.outputTranscription.text; note().you += content.outputTranscription.text; save(); theirs.scrollIntoView({block: 'end'}); }
    if (content.turnComplete){ mine = theirs = null; keep(); newRequest(); }
  }
  if (message.toolCall) carryOut(message.toolCall.functionCalls);
}

// a Hebrew voice, on the models that let one be chosen
function generation(name){
  const config = {responseModalities: ['AUDIO']};
  if (/^gemini-(4|3\.8)-live/.test(name)) config.speechConfig = {languageCode: 'he-IL'};
  return config;
}
// the model waits for each result, so it does not repeat a change it already made
const tools = name => !/^gemini-(4|3\.8)-live/.test(name) ? TOOLS : [{functionDeclarations: TOOLS[0].functionDeclarations.map(f => ({...f, behavior: 'BLOCKING'}))}];
// he pauses in the middle of a sentence: wait a little longer before answering
const HEARING = {automaticActivityDetection: {endOfSpeechSensitivity: 'END_SENSITIVITY_LOW', silenceDurationMs: 900}};

// one model after another until one of the free ones agrees
function connect(key, mySession){
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(URL_ + encodeURIComponent(key));
    // a server that never answers must not leave the screen on "connecting"
    const patience = setTimeout(() => { if (!up) socket.close(); }, 8000);
    let up = false, chain = Promise.resolve();
    socket.onopen = () => socket.send(JSON.stringify({setup: {model: 'models/' + MODELS[model], generationConfig: generation(MODELS[model]), realtimeInputConfig: HEARING,
      inputAudioTranscription: {}, outputAudioTranscription: {}, tools: tools(MODELS[model]), systemInstruction: {parts: [{text: instructions(data(), recall())}]}}}));
    socket.onmessage = ev => {
      // kept in the order they arrived, although reading a blob takes a moment
      chain = chain.then(async () => {
        const message = JSON.parse(typeof ev.data === 'string' ? ev.data : await ev.data.text());
        if (mySession !== session) return socket.close();
        if (message.setupComplete){ up = true; clearTimeout(patience); sock = socket; return resolve(); }
        receive(message);
      }).catch(err => console.error(err));
    };
    socket.onclose = ev => {
      clearTimeout(patience);
      if (mySession !== session) return reject(new Error('closed'));
      if (!up){
        if (/API key/i.test(ev.reason)) return reject(new Error('המפתח של גוגל לא תקין'));
        if (++model < MODELS.length) return connect(key, mySession).then(resolve, reject);
        model = 0; return reject(new Error('אין כרגע שיחה חינמית זמינה. נסה שוב מאוחר יותר'));
      }
      stop(); state('השיחה נסגרה. לוחצים על העיגול כדי להמשיך');
    };
  });
}

async function listen(mySession){
  const media = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: true, noiseSuppression: true, autoGainControl: true}});
  if (mySession !== session) return media.getTracks().forEach(t => t.stop());
  stream = media;
  const ctx = inCtx = new AudioContext({sampleRate: 16000});
  const code = 'registerProcessor("pcm",class extends AudioWorkletProcessor{process(i){const c=i[0][0];if(c){this.b=(this.b||[]).concat(Array.from(c));if(this.b.length>=1600){this.port.postMessage(this.b);this.b=[]}}return true}})';
  const url = URL.createObjectURL(new Blob([code], {type: 'text/javascript'}));
  await ctx.audioWorklet.addModule(url);
  URL.revokeObjectURL(url);
  if (mySession !== session) return;
  const node = new AudioWorkletNode(ctx, 'pcm');
  node.port.onmessage = e => {
    const pcm = Int16Array.from(e.data, v => Math.max(-1, Math.min(1, v)) * 32767);
    const level = Math.sqrt(e.data.reduce((s, v) => s + v * v, 0) / e.data.length);
    if ($t('talkOrb')) $t('talkOrb').style.transform = `scale(${1 + Math.min(level * 2, .18)})`;
    send({realtimeInput: {audio: {data: b64(new Uint8Array(pcm.buffer)), mimeType: 'audio/pcm;rate=16000'}}});
  };
  ctx.createMediaStreamSource(media).connect(node);
}

function stop(){
  session++;
  newRequest();
  clearInterval(timer);
  stream?.getTracks().forEach(t => t.stop()); inCtx?.close(); stream = inCtx = null;
  hush(); mine = theirs = null; keep();
  const old = sock; sock = null; old?.close();
  if ($t('talkOrb')){ $t('talkOrb').style.transform = ''; $t('talkOrb').textContent = '🎙️'; }
}

async function start(){
  stop();
  model = 0; // every call tries the best model first again
  const mine_ = session, key = localStorage.getItem(VoiceAI.KEYNAME);
  outCtx ||= new AudioContext(); outCtx.resume();
  state('מתחבר…');
  try {
    await connect(key, mine_);
    await listen(mine_);
    if (mine_ !== session) return;
    $t('talkOrb').textContent = '⏹'; state('מקשיב… דבר');
    heardAt = Date.now();
    timer = setInterval(() => { if (Date.now() - heardAt > QUIET && !playing.size){ stop(); state('השיחה נסגרה אחרי שקט. לוחצים כדי להמשיך'); } }, 5000);
  } catch (err) {
    if (mine_ !== session) return;
    stop(); state(err.name === 'NotAllowedError' || err.name === 'NotFoundError' ? 'צריך לאשר גישה למיקרופון' : err.message);
  }
}

function open(){
  if (!localStorage.getItem(VoiceAI.KEYNAME)) return VoiceAI.settings();
  if (!navigator.onLine) return toast('אין אינטרנט כרגע');
  if (mic.classList.contains('on')) mic.click(); // the one-shot recording gives way
  const panel = document.createElement('div');
  panel.id = 'talk';
  panel.innerHTML = '<button id="talkOrb" type="button" aria-label="להתחיל או לעצור">🎙️</button><div id="talkState"></div><div id="talkLog"></div><button id="talkEnd" type="button" aria-label="סיום שיחה">✕</button>';
  document.body.append(panel);
  document.body.classList.add('talking');
  $t('talkOrb').onclick = () => { if (sock){ stop(); state('לוחצים כדי להמשיך'); } else start(); };
  $t('talkEnd').onclick = close;
  start();
}
function close(){
  if (!$t('talk')) return;
  stop();
  $t('talk').remove();
  document.body.classList.remove('talking');
}
// holding the button opens the key box
let hold = null, held = false;
opener.addEventListener('pointerdown', () => { held = false; hold = setTimeout(() => { held = true; close(); VoiceAI.settings(); }, 700); });
for (const name of ['pointerup', 'pointerleave', 'pointercancel']) opener.addEventListener(name, () => clearTimeout(hold));
opener.addEventListener('contextmenu', e => e.preventDefault());
opener.onclick = () => { if (held){ held = false; return; } $t('talk') ? close() : open(); };
addEventListener('visibilitychange', () => { if (document.hidden && sock){ stop(); state('לוחצים כדי להמשיך'); } });
follow();

// for tests: the same path a spoken sentence takes, but typed
window.Talk = {open, close, say: text => { note().he += text; save(); send({realtimeInput: {text}}); }, connected: () => !!sock, model: () => MODELS[model]};
})();
