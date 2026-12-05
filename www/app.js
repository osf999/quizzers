/* Quizzers di famiglia — app.js
   Struttura: costanti · storage · banca domande · audio · viste (render*) · azioni (ACT) · avvio.
   Tutte le viste scrivono in #app; i click passano da un solo listener che legge data-act. */
{
const app = document.getElementById('app');
const overlay = document.getElementById('overlay');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------- costanti ---------- */
const ICON = {
  logica:'<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>',
  scienza:'<path d="M9 3h6M10 3v6L5 19a1.5 1.5 0 0 0 1.3 2h11.4a1.5 1.5 0 0 0 1.3-2L14 9V3M7.5 15h9"/>',
  intrattenimento:'<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M8 21h8M9 2l3 4 3-4"/>',
  sport:'<circle cx="12" cy="12" r="9"/><path d="M12 7.5l4 2.8-1.5 4.6h-5L8 10.3zM12 3v4.5M21 10.3h-5M3 10.3h5M7.5 19.5l2-4.6M16.5 19.5l-2-4.6"/>',
  mondo:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  arte:'<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.7-.9 1.4-1.8-.4-1.2.4-2.2 1.6-2.2H17a4 4 0 0 0 4-4c0-5-4-10-9-10z"/><circle cx="7.5" cy="11" r="1.2"/><circle cx="10" cy="7" r="1.2"/><circle cx="15" cy="7.5" r="1.2"/>'
};
const CATS = [
  {id:'logica', name:'Matematica e Logica'},
  {id:'scienza', name:'Scienza'},
  {id:'intrattenimento', name:'Intrattenimento'},
  {id:'sport', name:'Sport'},
  {id:'mondo', name:'Il Mondo'},
  {id:'arte', name:'Arte'}
];
const catById = id => CATS.find(c => c.id === id);
const icon = id => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[id]}</svg>`;
const BANDS = [
  {id:1, label:'8–10 anni', max:10},
  {id:2, label:'11–12 anni', max:12},
  {id:3, label:'13–14 anni', max:14},
  {id:4, label:'15–16 anni', max:16},
  {id:5, label:'Adulti', max:999}
];
const PAWNS = [{id:'blu',name:'Blu',col:'#2d6fd6'},{id:'rosso',name:'Rosso',col:'#d62828'},{id:'giallo',name:'Giallo',col:'#f5c400'},{id:'verde',name:'Verde',col:'#2fa84f'}];
const pawnCol = id => (PAWNS.find(x => x.id === id) || {}).col;
const AVATARS = ['🦊','🐼','🐯','🦁','🐸','🐙','🦄','🐧','🐢','🦖','🐝','🦉','🚀','⚽','🎸','🎨','🌟','🍕'];
const YEAR_MS = 31557600000;

/* ---------- storage (localStorage, sempre protetto da try/catch) ---------- */
const store = {
  get(k, d){ try { const v = localStorage.getItem('qz.' + k); return v ? JSON.parse(v) : d; } catch(e){ return d; } },
  set(k, v){ try { localStorage.setItem('qz.' + k, JSON.stringify(v)); } catch(e){} }
};
const DEFAULT_SETTINGS = {baseTime:60, ageTime:false, times:{1:90,2:80,3:70,4:60,5:45}, sound:true, vibrate:true, packUrl:'https://osf999.github.io/quizzers/questions/index.json'};
const S = {
  players: store.get('players', []),
  settings: Object.assign({}, DEFAULT_SETTINGS, store.get('settings', {})),
  used: new Set(store.get('used', [])),
  flagged: store.get('flagged', []),
  extra: store.get('extra', []),
  game: store.get('game', null)
};
function save(){
  store.set('players', S.players); store.set('settings', S.settings); store.set('used', [...S.used]);
  store.set('flagged', S.flagged); store.set('extra', S.extra); store.set('game', S.game);
}

/* ---------- giocatori ---------- */
const ageOf = p => p.age + Math.floor((Date.now() - p.ageSetAt) / YEAR_MS);
const bandOf = age => (BANDS.find(b => age <= b.max) || BANDS[4]).id;
const bandLabel = id => BANDS.find(b => b.id === id).label;
const pById = id => S.players.find(p => p.id === id);
const newStats = () => ({games:0, wins:0, byCat:{}});
const timeFor = p => S.settings.ageTime ? (+S.settings.times[bandOf(ageOf(p))] || S.settings.baseTime) : S.settings.baseTime;

/* ---------- banca domande ---------- */
let QB = [];
const validQ = q => q && q.id && catById(q.c) && q.b >= 1 && q.b <= 5 && q.q && Array.isArray(q.a) && q.a.length === 3 && q.k >= 0 && q.k <= 2;
async function loadQuestions(){
  let list = [];
  try {
    const idx = await (await fetch('questions/index.json', {cache:'no-cache'})).json();
    for (const f of idx.packs) {
      try { const d = await (await fetch('questions/' + f, {cache:'no-cache'})).json(); list = list.concat(d.questions || d); } catch(e){}
    }
  } catch(e){}
  mergeQuestions(list);
}
function mergeQuestions(list){
  const map = new Map(QB.map(q => [q.id, q]));
  for (const q of [...list, ...S.extra]) if (validQ(q)) map.set(q.id, q);
  QB = [...map.values()];
}
const flaggedIds = () => new Set(S.flagged.map(f => f.id));
function pickQuestion(cat, band){
  const fl = flaggedIds();
  const tryBands = [band, band - 1, band + 1, band - 2, band + 2].filter(b => b >= 1 && b <= 5);
  for (const b of tryBands) {
    const pool = QB.filter(q => q.c === cat && q.b === b && !fl.has(q.id));
    if (!pool.length) continue;
    let fresh = pool.filter(q => !S.used.has(q.id));
    if (!fresh.length) { pool.forEach(q => S.used.delete(q.id)); fresh = pool; toast('Domande finite in questa categoria: ricominciamo il giro'); }
    const q = fresh[Math.floor(Math.random() * fresh.length)];
    S.used.add(q.id); save();
    return q;
  }
  return null;
}
// Fisher-Yates: mescolamento uniforme (sort con Math.random è sbilanciato)
function shuffle(arr){ for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; }
function shuffled(q){
  const order = shuffle([0,1,2]);
  return {answers: order.map(i => q.a[i]), correct: order.indexOf(q.k)};
}

/* ---------- audio e vibrazione ---------- */
let actx = null;
function tone(freq, dur = .15, type = 'sine', vol = .2, delay = 0){
  if (!S.settings.sound) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const t = actx.currentTime + delay, o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + dur);
  } catch(e){}
}
const buzz = ms => { if (S.settings.vibrate) try { navigator.vibrate && navigator.vibrate(ms); } catch(e){} };
const sfx = {
  tick(){ tone(880, .12, 'square', .12); buzz(120); },
  end(){ tone(220, .5, 'sawtooth', .18); buzz([200,80,200]); },
  ok(){ tone(523, .15); tone(659, .15, 'sine', .2, .12); tone(784, .3, 'sine', .2, .24); buzz(60); },
  ko(){ tone(196, .35, 'sawtooth', .15); tone(147, .45, 'sawtooth', .15, .2); buzz([80,60,80]); },
  dice(){ for (let i = 0; i < 6; i++) tone(300 + Math.random() * 300, .04, 'triangle', .1, i * .08); }
};

/* ---------- UI helper ---------- */
let toastT;
function toast(msg){ const t = document.getElementById('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600); }
const avatar = p => `<span class="av ${p.pawn ? 'pawn' : ''}" style="--pc:${pawnCol(p.pawn) || 'transparent'}">${esc(p.avatar)}</span>`;
function sheet(html){ overlay.innerHTML = `<div class="sheet" role="dialog">${html}</div>`; }
function closeSheet(){ overlay.innerHTML = ''; }
let view = 'home', tmp = {};
function go(v, opts = {}){ view = v; Object.assign(tmp, opts); render(); window.scrollTo(0, 0); }

/* ---------- viste ---------- */
function champ(){
  const best = S.players.reduce((b, p) => (p.stats.wins > (b ? b.stats.wins : 0) ? p : b), null);
  return best ? `<div class="champ">👑 ${esc(best.name)} · ${best.stats.wins} ${best.stats.wins === 1 ? 'vittoria' : 'vittorie'}</div>` : '';
}
function render(){ app.innerHTML = (VIEWS[view] || VIEWS.home)(); }
const VIEWS = {
  home(){
    return `<div class="logo"><b>QUIZZERS</b><span>Sfida di famiglia a colpi di domande</span></div>
    <div class="stripes">${CATS.map(c => `<i style="background:var(--${c.id})">${icon(c.id)}</i>`).join('')}</div>
    <div class="stack">
      ${S.game ? `<button class="btn gold block" data-act="resume">▶ Riprendi la partita</button>` : ''}
      <button class="btn block" data-act="newGame">Nuova partita</button>
      <button class="btn ghost block" data-act="go" data-v="stats">Statistiche e campioni</button>
      <button class="btn ghost block" data-act="go" data-v="settings">Impostazioni</button>
    </div>
    ${champ()}
    <div class="spacer"></div>
    <p class="muted" style="text-align:center">${QB.length} domande disponibili · ${S.used.size} già ${S.used.size === 1 ? 'uscita' : 'uscite'}</p>`;
  },
  players(){
    const sel = tmp.sel;
    return `<div class="topbar"><button class="icon-btn" data-act="go" data-v="home" aria-label="Indietro">←</button><h2>Chi gioca?</h2></div>
    <p class="muted">Tocca chi gioca questa partita (massimo 4). I giocatori registrati restano salvati per le prossime.</p>
    <div class="plist">${S.players.length ? S.players.map(p => `
      <div class="pcard ${sel.has(p.id) ? 'sel' : ''}">
        <button class="row grow" style="text-align:left" data-act="toggleP" data-id="${p.id}">
          ${avatar(p)}<span class="who"><b>${esc(p.name)}</b><small>${ageOf(p)} anni</small></span>
          <span class="check">${sel.has(p.id) ? '✓' : ''}</span>
        </button>
        <button class="icon-btn" style="background:transparent" data-act="editP" data-id="${p.id}" aria-label="Modifica">✎</button>
      </div>`).join('') : `<div class="empty">Nessun giocatore ancora.<br>Aggiungi il primo!</div>`}
    </div>
    <button class="btn ghost block" data-act="editP">＋ Nuovo giocatore</button>
    <div class="spacer"></div>
    <button class="btn block" data-act="toOrder" ${sel.size ? '' : 'disabled'}>Avanti: ordine di gioco (${sel.size})</button>`;
  },
  order(){
    const o = tmp.order;
    return `<div class="topbar"><button class="icon-btn" data-act="go" data-v="players" aria-label="Indietro">←</button><h2>Ordine di gioco</h2></div>
    <p class="muted">Usa le frecce per decidere chi tira il dado per primo.</p>
    <div class="plist">${o.map((id, i) => { const p = pById(id); return `
      <div class="pcard"><span class="pos">${i + 1}</span>${avatar(p)}<span class="who"><b>${esc(p.name)}</b><small>${ageOf(p)} anni</small></span>
      <button class="icon-btn" data-act="mv" data-i="${i}" data-d="-1" ${i ? '' : 'disabled style="opacity:.3"'} aria-label="Su">▲</button>
      <button class="icon-btn" data-act="mv" data-i="${i}" data-d="1" ${i < o.length - 1 ? '' : 'disabled style="opacity:.3"'} aria-label="Giù">▼</button></div>`; }).join('')}
    </div>
    <button class="btn ghost block" data-act="shuffle">🔀 Ordine casuale</button>
    <div class="spacer"></div>
    <button class="btn gold block" data-act="start">Inizia la partita!</button>`;
  },
  turn(){
    const g = S.game, p = pById(g.order[g.cur]);
    const pend = g.final[p.id];
    return `<div class="topbar"><button class="icon-btn" data-act="menu" aria-label="Menu">☰</button>
      <div class="chips grow">${g.order.map((id, i) => { const x = pById(id); return `<span class="chip ${i === g.cur ? 'on' : ''}" title="${esc(x.name)}" role="img" aria-label="${esc(x.name)}${i === g.cur ? ' (di turno)' : ''}">${avatar(x)}${g.final[id] ? '<span class="flag">★</span>' : ''}</span>`; }).join('')}</div></div>
    <div class="now">${avatar(p)}<div class="grow"><small>Tocca a</small><b>${esc(p.name)}</b><small>${ageOf(p)} anni · ${timeFor(p)} secondi per rispondere</small></div></div>
    ${pend ? `<div class="banner">★ ${esc(p.name)} è sull'ultima casella ma ha sbagliato la domanda finale: tira il dado e torna indietro di altrettante caselle, poi scegli il colore della casella.</div>
      <button class="btn gold block" data-act="dice" data-ctx="back">🎲 Tira e torna indietro</button>`
    : !g.rolled ? `<button class="bigdie" data-act="dice" data-ctx="start"><span class="die mini">${'<i></i>'.repeat(4)}<i class="v"></i>${'<i></i>'.repeat(4)}</span>Tira il dado</button>
      <button class="linkbtn" data-act="manualRoll">Usiamo il dado vero: vai alle categorie →</button>`
    : `<p class="muted" style="margin:2px 0 -4px">Muovi la pedina e scegli il colore della casella:</p>
    <div class="cats">${CATS.map(c => `<button class="cat" style="background:var(--${c.id})" data-act="ask" data-c="${c.id}">${icon(c.id)}${esc(c.name)}</button>`).join('')}</div>
    <button class="btn gold block" data-act="finalPick">★ Domanda Finale</button>`}
    `;
  },
  question(){
    const Q = tmp.q, c = catById(Q.q.c), p = pById(S.game.order[S.game.cur]);
    const ph = Q.phase, total = Q.time, left = Q.left;
    const R = 42, C = 2 * Math.PI * R, off = ph === 'ready', frac = off ? 0 : Math.max(0, left / total);
    const ans = Q.answers.map((a, i) => {
      let cls = '';
      if (ph === 'picked' && i === Q.pick) cls = 'picked';
      if (ph === 'done') cls = i === Q.correct ? 'ok' : (i === Q.pick ? 'ko' : 'dim');
      return `<button class="ans ${cls}" data-act="pick" data-i="${i}" ${ph === 'running' ? '' : 'disabled'}><b class="lt">${'ABC'[i]}</b>${esc(a)}</button>`;
    }).join('');
    let foot = '';
    if (ph === 'ready') foot = `<button class="btn block" data-act="startTimer">⏱ Avvia il cronometro</button>
      <button class="linkbtn" data-act="flag">⚑ Segnala e cambia domanda</button>`;
    else if (ph === 'running') foot = `<p class="muted" style="text-align:center;margin:0">Tocca la risposta data da ${esc(p.name)}</p>`;
    else if (ph === 'picked') foot = `<p class="muted" style="margin:0" aria-hidden="true">&nbsp;</p>`;
    else {
      const ok = Q.pick === Q.correct;
      foot = `<div class="verdict">${ok ? 'Risposta esatta! 🎉' : (Q.pick == null ? 'Tempo scaduto! ⏰' : 'Risposta sbagliata')}</div>
      ${ok ? (Q.final ? `<button class="btn gold block" data-act="win">🏆 Vai alla vittoria</button>`
                      : `<button class="btn block" data-act="dice" data-ctx="advance">🎲 Tira il dado e avanza</button>`)
           : `<button class="btn block" data-act="next">Passa il turno a ${esc(pById(nextId()).name)} →</button>`}
      <button class="linkbtn" data-act="flag">⚑ Segnala questa domanda</button>`;
    }
    return `<div class="qscreen" style="--cc:var(--${c.id})">
      <div class="qhead">${avatar(p)}<div class="grow"><b>${esc(p.name)}</b><small>${Q.final ? '<span class="badge">FINALE</span>' : ''}${icon(c.id)}<span>${esc(c.name)} · ${esc(bandLabel(Q.q.b))}</span></small></div>
        <div class="timer ${off ? 'off' : ''} ${ph === 'running' && left <= 10 ? 'big' : ''} ${ph === 'running' && left <= 3 ? 'hot' : ''}"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="${R}" stroke="rgba(255,255,255,.25)" stroke-width="9" fill="none"/>
        <circle cx="50" cy="50" r="${R}" stroke="#fff" stroke-width="9" fill="none" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - frac)}"/></svg><span class="tnum">${Math.ceil(off ? total : left)}</span></div></div>
      <div class="qmid"><div class="qtext">${esc(Q.q.q)}</div>
      <div class="answers">${ans}</div></div>
      <div class="qfoot">${foot}</div></div>`;
  },
  win(){
    const p = pById(tmp.winner);
    return `<div class="win">${avatar(p)}<h1>${esc(p.name)}<br>è il campione!</h1><p>Ha risposto giusto alla domanda finale.</p>
      <button class="btn gold block" data-act="rematch">Rivincita con gli stessi giocatori</button>
      <button class="btn ghost block" data-act="go" data-v="home">Torna alla home</button></div>
      <div class="confetti">${Array.from({length:60}, (_, i) => `<i style="left:${Math.random()*100}%;background:var(--${CATS[i%6].id});animation-duration:${2+Math.random()*2.5}s;animation-delay:${Math.random()*1.5}s"></i>`).join('')}</div>`;
  },
  stats(){
    const ps = [...S.players].sort((a, b) => b.stats.wins - a.stats.wins);
    return `<div class="topbar"><button class="icon-btn" data-act="go" data-v="home" aria-label="Indietro">←</button><h2>Statistiche</h2></div>
    ${ps.length ? ps.map((p, i) => {
      const tot = Object.values(p.stats.byCat).reduce((s, v) => [s[0] + v[0], s[1] + v[1]], [0, 0]);
      return `<div class="panel"><div class="row">${avatar(p)}<h3 class="grow">${i === 0 && p.stats.wins ? '👑 ' : ''}${esc(p.name)}</h3></div>
      <div class="kpis"><div><b>${p.stats.games}</b>partite</div><div><b>${p.stats.wins}</b>vittorie</div><div><b>${tot[1] ? Math.round(tot[0] / tot[1] * 100) : 0}%</b>risposte giuste</div></div>
      ${CATS.map(c => { const v = p.stats.byCat[c.id] || [0, 0]; const pc = v[1] ? Math.round(v[0] / v[1] * 100) : 0;
        return `<div class="srow"><span>${esc(c.name.replace('Matematica e ', ''))}</span><div class="bar"><i style="width:${pc}%;background:var(--${c.id})"></i></div><span>${v[0]}/${v[1]}</span></div>`; }).join('')}
      </div>`; }).join('') : '<div class="empty">Ancora nessuna partita giocata.</div>'}`;
  },
  settings(){
    const st = S.settings;
    const sw = (k, label) => `<div class="tog"><span>${label}</span><button class="switch ${st[k] ? 'on' : ''}" data-act="tgl" data-k="${k}" aria-label="${label}"></button></div>`;
    return `<div class="topbar"><button class="icon-btn" data-act="go" data-v="home" aria-label="Indietro">←</button><h2>Impostazioni</h2></div>
    <div class="panel"><h3>Cronometro</h3>
      <div class="tog"><span>Secondi per rispondere</span><input class="num" type="number" min="10" max="300" value="${st.baseTime}" data-set="baseTime"></div>
      ${sw('ageTime', 'Tempo diverso in base all\'età')}
      ${st.ageTime ? `<div class="tgrid">${BANDS.map(b => `<label>${esc(b.label.replace(' anni', ''))}<input class="num" type="number" min="10" max="300" value="${st.times[b.id]}" data-time="${b.id}"></label>`).join('')}</div>` : ''}
    </div>
    <div class="panel"><h3>Suoni</h3>${sw('sound', 'Effetti sonori')}${sw('vibrate', 'Vibrazione (Android)')}</div>
    <div class="panel"><h3>Domande</h3>
      <p class="muted">${QB.length} domande caricate · ${S.used.size} già ${S.used.size === 1 ? 'uscita' : 'uscite'} · ${S.flagged.length} segnalate</p>
      <button class="btn ghost small" data-act="resetUsed">Rimetti in gioco tutte le domande</button>
      <button class="btn ghost small" data-act="updateOnline">🔄 Aggiorna domande da internet</button>
      <details class="adv"><summary>Avanzate</summary>
        <label class="btn ghost small" style="text-align:center">📥 Importa pacchetto (.json)<input type="file" accept=".json,application/json" hidden data-file="pack"></label>
        <div class="field"><span class="muted">Indirizzo pacchetti online</span><input data-set="packUrl" value="${esc(st.packUrl)}" placeholder="https://…/questions/index.json"></div>
      </details>
    </div>
    <div class="panel"><h3>Domande segnalate</h3>
      <p class="muted">Copia l'elenco e incollalo in una chat del progetto per farle correggere.</p>
      <button class="btn ghost small" data-act="copyFlags" ${S.flagged.length ? '' : 'disabled'}>Copia elenco segnalazioni</button>
      <button class="btn ghost small" data-act="clearFlags" ${S.flagged.length ? '' : 'disabled'}>Svuota segnalazioni</button>
    </div>
    <div class="panel"><h3>Backup</h3>
      <p class="muted">Per passare giocatori e statistiche su un altro telefono o nell'app installata: copia il backup qui e incollalo là con "Importa backup".</p>
      <button class="btn ghost small" data-act="backup">Copia backup giocatori e statistiche</button>
      <button class="btn ghost small" data-act="importBackup">Importa backup</button>
    </div>
    <p class="muted" style="text-align:center">Quizzers di famiglia · v0.7.1</p>`;
  }
};

/* ---------- logica di partita ---------- */
const curP = () => pById(S.game.order[S.game.cur]);
const nextId = () => S.game.order[(S.game.cur + 1) % S.game.order.length];
let timerI = null, lastSec = null;
function stopTimer(){ clearInterval(timerI); timerI = null; }
function ask(cat, final){
  const p = curP(), q = pickQuestion(cat, bandOf(ageOf(p)));
  if (!q) { toast('Nessuna domanda per questa categoria: importa un pacchetto'); return; }
  const sh = shuffled(q), t = timeFor(p);
  tmp.q = {q, answers: sh.answers, correct: sh.correct, final: !!final, phase:'ready', time:t, left:t, pick:null};
  go('question');
}
function startTimer(){
  const Q = tmp.q, end = Date.now() + Q.time * 1000;
  Q.phase = 'running'; lastSec = null; render();
  timerI = setInterval(() => {
    Q.left = Math.max(0, (end - Date.now()) / 1000);
    const s = Math.ceil(Q.left);
    if (s !== lastSec) {
      lastSec = s;
      if (s <= 3 && s > 0) { sfx.tick(); const n = document.createElement('div'); n.className = 'count3'; n.textContent = s; document.body.appendChild(n); setTimeout(() => n.remove(), 900); }
    }
    if (Q.left <= 0) { stopTimer(); sfx.end(); finish(null); return; }
    const num = app.querySelector('.timer .tnum'), ring = app.querySelectorAll('.timer circle')[1];
    if (num) { num.textContent = s; const tm = app.querySelector('.timer'); tm.classList.toggle('hot', s <= 3); tm.classList.toggle('big', s <= 10);
      const C = 2 * Math.PI * 42; ring.setAttribute('stroke-dashoffset', C * (1 - Q.left / Q.time)); }
  }, 100);
}
function finish(pick){
  const Q = tmp.q, p = curP();
  Q.pick = pick;
  const ok = pick === Q.correct;
  const v = p.stats.byCat[Q.q.c] || [0, 0]; v[1]++; if (ok) v[0]++; p.stats.byCat[Q.q.c] = v;
  if (!ok && Q.final) S.game.final[p.id] = true;
  Q.phase = 'done'; save(); render();
  ok ? sfx.ok() : (pick != null && sfx.ko());
}
function nextTurn(){ S.game.cur = (S.game.cur + 1) % S.game.order.length; S.game.rolled = false; save(); go('turn'); }

function diceSheet(ctx){
  const pips = n => ({1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]})[n];
  const face = n => Array.from({length:9}, (_, i) => `<i class="${pips(n).includes(i) ? 'v' : ''}"></i>`).join('');
  const title = ctx === 'back' ? 'Tira e torna indietro' : ctx === 'advance' ? 'Bravo! Tira e avanza' : `Tira il dado, ${esc(curP().name)}`;
  sheet(`<h2 style="text-align:center">${title}</h2>
    <button class="die" data-act="roll" aria-label="Tira il dado">${face(6)}</button>
    <div class="dieres">Tocca il dado</div>
    <button class="btn block" data-act="diceDone" data-ctx="${ctx}" hidden>Fatto</button>`);
  overlay.dataset.ctx = ctx; overlay._face = face;
}
function rollDie(){
  const die = overlay.querySelector('.die'); if (!die || die.dataset.busy) return;
  die.dataset.busy = 1; die.classList.remove('roll'); void die.offsetWidth; die.classList.add('roll'); sfx.dice();
  let n = 0, k = 0;
  const it = setInterval(() => {
    n = 1 + Math.floor(Math.random() * 6); die.innerHTML = overlay._face(n);
    if (++k > 8) { clearInterval(it); delete die.dataset.busy; buzz(40);
      const ctx = overlay.dataset.ctx;
      overlay.querySelector('.dieres').textContent = ctx === 'back' ? `Torna indietro di ${n} ${n === 1 ? 'casella' : 'caselle'}` : `Avanza di ${n} ${n === 1 ? 'casella' : 'caselle'}`;
      overlay.querySelector('[data-act=diceDone]').hidden = false; }
  }, 70);
}

/* ---------- azioni ---------- */
const ACT = {
  go: d => { stopTimer(); go(d.v); },
  newGame(){ tmp.sel = new Set(S.game ? S.game.order : []); go('players'); },
  resume(){ go('turn'); },
  toggleP: d => {
    if (tmp.sel.has(d.id)) tmp.sel.delete(d.id);
    else { if (tmp.sel.size >= 4) return toast('Massimo 4 giocatori, come i segnaposto'); tmp.sel.add(d.id); }
    render();
  },
  editP: d => {
    const p = d.id ? pById(d.id) : null; const taken = S.players.filter(x => x.id !== p?.id).map(x => x.pawn);
    tmp.edit = {id: p?.id, avatar: p?.avatar || AVATARS[Math.floor(Math.random() * AVATARS.length)], pawn: p?.pawn || (PAWNS.find(x => !taken.includes(x.id)) || PAWNS[0]).id};
    sheet(`<h2>${p ? 'Modifica giocatore' : 'Nuovo giocatore'}</h2>
      <label class="field">Nome<input id="fName" maxlength="16" value="${esc(p?.name || '')}" autocomplete="off"></label>
      <label class="field">Età<input id="fAge" type="number" inputmode="numeric" min="4" max="110" value="${p ? ageOf(p) : ''}"></label>
      <div class="field">Colore del segnaposto<div class="pawns">${PAWNS.map(x => `<button data-act="pickPawn" data-a="${x.id}" class="${x.id === tmp.edit.pawn ? 'on' : ''}" style="--pc:${x.col}"><i></i>${x.name}</button>`).join('')}</div></div>
      <div class="field">Icona<div class="avgrid">${AVATARS.map(a => `<button data-act="pickAv" data-a="${a}" class="${a === tmp.edit.avatar ? 'on' : ''}">${a}</button>`).join('')}</div></div>
      <button class="btn block" data-act="saveP">Salva</button>
      ${p ? `<button class="btn ghost block" data-act="delP" data-id="${p.id}">Elimina giocatore</button>` : ''}
      <button class="btn ghost block" data-act="closeSheet">Annulla</button>`);
    setTimeout(() => document.getElementById('fName')?.focus(), 50);
  },
  pickPawn: d => { tmp.edit.pawn = d.a; overlay.querySelectorAll('.pawns button').forEach(b => b.classList.toggle('on', b.dataset.a === d.a)); },
  pickAv: d => { tmp.edit.avatar = d.a; overlay.querySelectorAll('.avgrid button').forEach(b => b.classList.toggle('on', b.dataset.a === d.a)); },
  saveP(){
    const name = document.getElementById('fName').value.trim(), age = parseInt(document.getElementById('fAge').value, 10);
    if (!name) return toast('Scrivi il nome'); if (!(age >= 4 && age <= 110)) return toast('Inserisci un\'età valida');
    const e = tmp.edit;
    if (e.id) { const p = pById(e.id); Object.assign(p, {name, avatar:e.avatar, pawn:e.pawn, age, ageSetAt:Date.now()}); }
    else { const id = 'p' + Date.now().toString(36); S.players.push({id, name, avatar:e.avatar, pawn:e.pawn, age, ageSetAt:Date.now(), stats:newStats()}); if (tmp.sel.size < 4) tmp.sel.add(id); }
    save(); closeSheet(); render();
  },
  delP: d => {
    if (S.game && S.game.order.includes(d.id)) return toast('Sta giocando una partita in corso');
    S.players = S.players.filter(p => p.id !== d.id); tmp.sel.delete(d.id); save(); closeSheet(); render();
  },
  closeSheet,
  toOrder(){
    const ps = S.players.filter(p => tmp.sel.has(p.id));
    const noPawn = ps.find(p => !p.pawn); if (noPawn) return toast(`Scegli il colore del segnaposto di ${noPawn.name} (✎)`);
    const seen = {}; for (const p of ps) { if (seen[p.pawn]) return toast(`${seen[p.pawn]} e ${p.name} hanno lo stesso segnaposto: cambiane uno (✎)`); seen[p.pawn] = p.name; }
    tmp.order = ps.map(p => p.id); go('order');
  },
  mv: d => { const o = tmp.order, i = +d.i, j = i + +d.d; if (j < 0 || j >= o.length) return; [o[i], o[j]] = [o[j], o[i]]; render(); },
  shuffle(){ shuffle(tmp.order); render(); },
  start(){
    S.game = {order:[...tmp.order], cur:0, final:{}, started:Date.now()};
    S.game.order.forEach(id => pById(id).stats.games++); save(); go('turn');
  },
  rematch(){ tmp.order = [...tmp.lastOrder]; ACT.start(); },
  menu(){ sheet(`<h2>Partita in corso</h2>
      <button class="btn block" data-act="closeSheet">Continua a giocare</button>
      <button class="btn ghost block" data-act="passAsk">Passa il turno</button>
      <button class="btn ghost block" data-act="pauseHome">Torna alla home (la partita resta salvata)</button>
      <button class="btn ghost block" data-act="endGame">Termina la partita</button>`); },
  pauseHome(){ closeSheet(); go('home'); },
  endGame(){ S.game = null; save(); closeSheet(); go('home'); },
  ask: d => ask(d.c, false),
  finalPick(){ sheet(`<h2>★ Domanda Finale</h2><p>${esc(curP().name)}, scegli l'argomento che preferisci.</p>
      <div class="cats">${CATS.map(c => `<button class="cat" style="background:var(--${c.id})" data-act="askFinal" data-c="${c.id}">${icon(c.id)}${esc(c.name)}</button>`).join('')}</div>
      <button class="btn ghost block" data-act="closeSheet">Annulla</button>`); },
  askFinal: d => { closeSheet(); ask(d.c, true); },
  startTimer,
  pick: d => {
    const Q = tmp.q; if (Q.phase !== 'running') return;
    stopTimer(); Q.pick = +d.i; Q.phase = 'picked'; render(); tone(440, .08, 'triangle', .12);
    setTimeout(() => finish(Q.pick), 2200);
  },
  next(){ nextTurn(); },
  passAsk(){ sheet(`<h2>Passare il turno di ${esc(curP().name)}?</h2>
      <button class="btn block" data-act="pass">Sì, passa il turno</button>
      <button class="btn ghost block" data-act="closeSheet">Annulla</button>`); },
  pass(){ closeSheet(); nextTurn(); },
  win(){
    const p = curP(); p.stats.wins++; tmp.winner = p.id; tmp.lastOrder = [...S.game.order];
    S.game = null; save(); go('win');
  },
  dice: d => diceSheet(d.ctx),
  roll: rollDie,
  diceDone: d => { closeSheet(); if (d.ctx === 'back') delete S.game.final[curP().id]; S.game.rolled = true; save(); go('turn'); },
  manualRoll(){ S.game.rolled = true; save(); render(); },
  flag(){
    sheet(`<h2>Segnala la domanda</h2><p class="muted">${esc(tmp.q.q.q)}</p>
      ${['La risposta giusta è sbagliata', 'Domanda poco chiara', 'Troppo difficile per l\'età', 'Troppo facile per l\'età'].map(r => `<button class="btn ghost block" data-act="doFlag" data-r="${esc(r)}">${esc(r)}</button>`).join('')}
      <button class="btn ghost block" data-act="closeSheet">Annulla</button>`);
  },
  doFlag: d => {
    const Q = tmp.q;
    S.flagged.push({id:Q.q.id, motivo:d.r, domanda:Q.q.q, risposte:Q.q.a, giusta:Q.q.a[Q.q.k], data:new Date().toLocaleDateString('it-IT')});
    save(); closeSheet(); toast('Segnalata: non uscirà più');
    if (Q.phase === 'ready') ask(Q.q.c, Q.final);
  },
  tgl: d => { S.settings[d.k] = !S.settings[d.k]; save(); render(); },
  resetUsed(){ S.used.clear(); save(); render(); toast('Tutte le domande sono di nuovo in gioco'); },
  async updateOnline(){
    const url = S.settings.packUrl.trim(); if (!url) return toast('Inserisci prima l\'indirizzo');
    try {
      const base = url.replace(/[^/]*$/, ''), idx = await (await fetch(url, {cache:'no-cache'})).json();
      let n = 0, all = [];
      for (const f of idx.packs) { const d = await (await fetch(base + f, {cache:'no-cache'})).json(); all = all.concat(d.questions || d); }
      const before = QB.length; const ok = all.filter(validQ);
      const known = new Set(S.extra.map(q => q.id)); ok.forEach(q => { if (!known.has(q.id)) S.extra.push(q); else S.extra = S.extra.map(x => x.id === q.id ? q : x); });
      mergeQuestions(ok); save(); n = QB.length - before; render(); toast(`Aggiornate: ${n} domande nuove`);
    } catch(e){ toast('Aggiornamento non riuscito: controlla la connessione'); }
  },
  copyFlags(){ copy(JSON.stringify(S.flagged, null, 1), 'Elenco copiato'); },
  clearFlags(){ S.flagged = []; save(); render(); },
  backup(){ copy(JSON.stringify({qzBackup:1, players:S.players, settings:S.settings, flagged:S.flagged}, null, 1), 'Backup copiato'); },
  importBackup(){ sheet(`<h2>Importa backup</h2><p class="muted">Incolla qui il testo copiato con "Copia backup". I giocatori con lo stesso nome vengono aggiornati, gli altri aggiunti.</p>
      <textarea id="bkText" placeholder="{ ... }"></textarea>
      <button class="btn block" data-act="doImportBackup">Importa</button><button class="btn ghost block" data-act="closeSheet">Annulla</button>`); },
  doImportBackup(){
    let d; try { d = JSON.parse(document.getElementById('bkText').value); } catch(e){ return toast('Testo non valido'); }
    if (!d || !Array.isArray(d.players)) return toast('Non è un backup di Quizzers');
    let add = 0, upd = 0;
    for (const p of d.players) {
      if (!p || !p.name || !(p.age >= 1)) continue;
      const clean = {id:p.id || ('p' + Date.now().toString(36) + add), name:String(p.name).slice(0, 16), avatar:p.avatar || AVATARS[0], pawn:PAWNS.some(x => x.id === p.pawn) ? p.pawn : undefined, age:+p.age, ageSetAt:+p.ageSetAt || Date.now(), stats:Object.assign(newStats(), p.stats || {})};
      const ex = S.players.find(x => x.name.toLowerCase() === clean.name.toLowerCase());
      if (ex) { Object.assign(ex, clean, {id:ex.id}); upd++; } else { S.players.push(clean); add++; }
    }
    if (d.settings) S.settings = Object.assign({}, DEFAULT_SETTINGS, d.settings);
    if (Array.isArray(d.flagged)) { const ids = new Set(S.flagged.map(f => f.id)); d.flagged.forEach(f => f && f.id && !ids.has(f.id) && S.flagged.push(f)); }
    save(); closeSheet(); render(); toast(`Backup importato: ${add} nuovi, ${upd} aggiornati`);
  }
};
function copy(text, msg){
  const done = () => toast(msg);
  try { navigator.clipboard.writeText(text).then(done, () => fallbackCopy(text)); } catch(e){ fallbackCopy(text); }
}
function fallbackCopy(text){ sheet(`<h2>Copia il testo</h2><textarea readonly>${esc(text)}</textarea><button class="btn block" data-act="closeSheet">Chiudi</button>`); }

/* ---------- eventi ---------- */
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]');
  if (!t) { if (e.target === overlay && !overlay.querySelector('.die')) closeSheet(); return; }
  const f = ACT[t.dataset.act]; if (f) { e.preventDefault(); f({...t.dataset}, t); }
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.dataset.set) { S.settings[t.dataset.set] = t.type === 'number' ? Math.max(10, Math.min(300, +t.value || 60)) : t.value; save(); }
  if (t.dataset.time) { S.settings.times[t.dataset.time] = Math.max(10, Math.min(300, +t.value || 60)); save(); }
  if (t.dataset.file === 'pack' && t.files[0]) {
    try {
      const d = JSON.parse(await t.files[0].text()), list = (d.questions || d).filter(validQ), before = QB.length;
      const known = new Set(S.extra.map(q => q.id)); list.forEach(q => { if (!known.has(q.id)) S.extra.push(q); });
      mergeQuestions(list); save(); render(); toast(`Importate ${QB.length - before} domande nuove`);
    } catch(err){ toast('File non valido'); }
  }
});

/* ---------- avvio ---------- */
// Pulizia: partita salvata con giocatori eliminati
if (S.game && !S.game.order.every(pById)) S.game = null;
S.players.forEach(p => { p.stats = p.stats || newStats(); });
if (!S.settings.packUrl) S.settings.packUrl = DEFAULT_SETTINGS.packUrl;
if ('serviceWorker' in navigator && location.protocol === 'https:' && location.hostname.endsWith('github.io')) {
  try { navigator.serviceWorker.register('sw.js').catch(() => {}); } catch(e){}
}
loadQuestions().then(render);
}
