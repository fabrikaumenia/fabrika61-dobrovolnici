/* ---------- hra Hadík 61 ----------
   Retro hadík na „LCD“ displeji: ovládanie šuchnutím prsta (na počítači šípky/WASD), prechod cez steny,
   veľmi mierne zrýchľovanie, zlatý bonus v tvare loga (rovnobežník), zachvenie telefónu.
   Hra beží v samostatnej vrstve mimo #root, aby ju neprerušilo prekreslenie aplikácie. */
const G_COLS = 18, G_ROWS = 22, G_HEAD = 3;           // ihrisko 18 × 22 políčok + pás so skóre
const G_FOOD = 10, G_START = 150, G_MIN = 100;        // 10 bodov za kúsok; krok 150 ms, každý kúsok o 1 ms rýchlejšie
const G_BONUS_EVERY = 5, G_BONUS_TICKS = 40;          // bonus po každom 5. kúsku, zmizne po 40 krokoch
const LCD = {bg:"#141310", ghost:"#201f1a", px:"#EAC51E"};            // tmavý displej, žltý hadík (farba Fabriky)
const DIRS = {up:[0, -1], down:[0, 1], left:[-1, 0], right:[1, 0]};

/* rebríček */
const gName = r => esc(`${r.first} ${r.last}`.trim());
function gameBoard(kind){
  const key = kind === "month" ? "month" : kind === "prev" ? "prev" : "all";
  return DB.game.filter(r => r[key] > 0).sort((a, b) => b[key] - a[key]).map(r => ({...r, score:r[key]}));
}
function gameRank(list, vId){ const i = list.findIndex(r => r.id === vId); return i < 0 ? null : list.filter(r => r.score > list[i].score).length + 1; }
function gameChamps(){ const l = gameBoard("prev"); return l.length ? l.filter(r => r.score === l[0].score) : []; }
const myGame = () => DB.game.find(r => r.id === S.me);

function vGame(m){
  const kind = S.gameTab || "month", list = gameBoard(kind), mine = myGame(), champs = gameChamps(), champIds = new Set(champs.map(c => c.id));
  const prevMonth = (MONTH + 11) % 12, myRank = gameRank(list, m.id);
  const rows = list.slice(0, 30), meIn = rows.some(r => r.id === m.id);
  const row = r => `<div class="row g-row ${r.id === m.id ? "me" : ""}"><span class="g-rank num">${gameRank(list, r.id)}.</span>${avatar(r, "sm")}
      <div class="grow" style="min-width:0"><div class="ell">${gName(r)}${champIds.has(r.id) ? ` <span class="g-crown" title="Hráč mesiaca">${ico("trophy", "ico")}</span>` : ""}</div></div><b class="num">${r.score}</b></div>`;
  return `<div class="pagehead"><h1>Hadík 61</h1><p>Zbieraj kúsky, predlžuj svojho hadíka a predbehni ostatných dobrovoľníkov. Šuchni prstom hore, dole, doľava alebo doprava. Cez steny sa dá prejsť, len nenaraz sám do seba.</p></div>
  <div class="stack-lg">
    <section class="g-promo">
      <div class="g-mini" aria-hidden="true">${gameMiniArt()}</div>
      <div class="row between" style="gap:12px;flex-wrap:wrap">
        <div><div class="label" style="color:inherit;opacity:.7">Tvoj rekord</div><div class="g-best num">${mine?.all || 0}</div>
          <div class="fs13" style="opacity:.75">${mine?.month ? `Tento mesiac ${mine.month}` : "Tento mesiac si ešte nehral/a"}${myRank && kind === "month" ? ` · ${myRank}. miesto` : ""}</div></div>
        <button class="btn g-play" data-a="gamePlay">${ico("play")} Hrať</button>
      </div>
    </section>
    ${champs.length ? `<section class="vom">${champs.length === 1 ? avatar(champs[0]) : `<span class="avatar">${ico("trophy")}</span>`}
      <div class="grow"><div class="label">${champs.length > 1 ? "Hráči" : "Hráč"} mesiaca · ${MONTHS[prevMonth]}</div>
      <h3>${champs.map(gName).join(" a ")}</h3><p>${champIds.has(m.id) ? "To si ty! " : ""}${champs[0].score} bodov v Hadíkovi</p></div></section>` : ""}
    <section>
      <div class="section-h"><h2>Rebríček</h2></div>
      <div class="seg" role="tablist" style="margin-bottom:12px">
        <button class="${kind === "month" ? "on" : ""}" data-a="gameTab" data-v="month" role="tab" aria-selected="${kind === "month"}">Tento mesiac</button>
        <button class="${kind === "all" ? "on" : ""}" data-a="gameTab" data-v="all" role="tab" aria-selected="${kind === "all"}">Celkovo</button></div>
      ${rows.length ? `<div class="list">${rows.map(row).join("")}${!meIn && myRank ? `<div class="row g-row me"><span class="g-rank num">${myRank}.</span>${avatar(m, "sm")}<div class="grow">Ty</div><b class="num">${list.find(r => r.id === m.id).score}</b></div>` : ""}</div>`
        : `<p class="empty" style="padding-inline:4px">${kind === "month" ? `V ${MONTHS_LOC[MONTH]} ešte nikto nehral. Buď prvý/á!` : "Zatiaľ nikto nehral. Buď prvý/á!"}</p>`}
    </section>
    <section class="list">
      <div class="row between"><div class="grow"><div style="font-weight:500">Keď ma niekto predbehne</div><div class="muted fs13">Pošleme ti upozornenie, ak ťa niekto vytlačí z prvej desiatky.</div></div>
        <button class="switch ${m.gamePush ? "on" : ""}" role="switch" aria-checked="${m.gamePush}" aria-label="Upozornenie, keď ma niekto predbehne" data-a="gamePush"></button></div>
    </section>
  </div>`;
}
// malý obrázok hadíka na karte (pixely v mriežke 26 × 7)
function gameMiniArt(){
  const on = new Set(["3,3","4,3","5,3","6,3","7,3","8,3","8,2","9,2","10,2","11,2","11,3","11,4","12,4","13,4","14,4","15,4","15,3","16,3","16,2","22,3"]);
  let s = ""; for (let y = 0; y < 7; y++) for (let x = 0; x < 26; x++) s += `<rect x="${x * 4}" y="${y * 4}" width="3.4" height="3.4" fill="${on.has(x + "," + y) ? LCD.px : LCD.ghost}"/>`;
  return `<svg viewBox="0 0 104 28" preserveAspectRatio="xMidYMid meet">${s}</svg>`;
}

/* ---------- herná vrstva ---------- */
let GM = null;
function gameOpen(){
  if (GM) return;
  const el = document.createElement("div");
  el.id = "game"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Hra Hadík 61");
  el.innerHTML = `<div class="g-top"><span class="g-title">HADÍK 61</span><button class="g-x" type="button" data-g="close" aria-label="Zavrieť hru">${ico("x")}</button></div>
    <div class="g-lcd"><canvas></canvas><div class="g-msg" hidden></div></div>
    <p class="g-hint">Šuchni prstom hore, dole, doľava alebo doprava · na počítači šípky</p>`;
  document.body.appendChild(el); document.body.classList.add("game-open");
  GM = {el, cv:el.querySelector("canvas"), msg:el.querySelector(".g-msg"), timer:null, touch:null, best:myGame()?.all || 0};
  el.addEventListener("click", gameClick);
  el.addEventListener("touchstart", gameTouchStart, {passive:false});
  el.addEventListener("touchmove", gameTouchMove, {passive:false});
  el.addEventListener("touchend", gameTouchEnd);
  window.addEventListener("keydown", gameKey);
  window.addEventListener("resize", gameSize);
  document.addEventListener("visibilitychange", gameHidden);
  window.addEventListener("blur", gameHidden);
  gameSize(); gameReset();
  history.pushState({game:1}, ""); window.addEventListener("popstate", gamePop);
}
function gameClose(fromPop){
  if (!GM) return;
  clearInterval(GM.timer);
  window.removeEventListener("keydown", gameKey); window.removeEventListener("resize", gameSize);
  document.removeEventListener("visibilitychange", gameHidden); window.removeEventListener("blur", gameHidden);
  window.removeEventListener("popstate", gamePop);
  GM.el.remove(); GM = null; document.body.classList.remove("game-open");
  if (!fromPop && history.state?.game) history.back();
  render();
}
const gamePop = () => gameClose(true);
function gameSize(){
  if (!GM) return;
  const top = GM.el.querySelector(".g-top").offsetHeight, hint = GM.el.querySelector(".g-hint").offsetHeight;
  const W = Math.min(window.innerWidth - 32, 520), H = window.innerHeight - top - hint - 48;
  const c = Math.max(8, Math.floor(Math.min(W / G_COLS, H / (G_ROWS + G_HEAD))));
  const dpr = window.devicePixelRatio || 1;
  GM.cell = c; GM.cv.width = c * G_COLS * dpr; GM.cv.height = c * (G_ROWS + G_HEAD) * dpr;
  GM.cv.style.width = c * G_COLS + "px"; GM.cv.style.height = c * (G_ROWS + G_HEAD) + "px";
  GM.ctx = GM.cv.getContext("2d"); GM.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  gameDraw();
}
function gameReset(){
  const y = Math.floor(G_ROWS / 2);
  Object.assign(GM, {state:"ready", snake:[[8, y], [7, y], [6, y], [5, y]], dir:"right", queue:[], score:0, eaten:0, bonus:null, grow:0, started:0, dead:0, result:null});
  GM.food = gameFree();
  gameMsg(`<b>HADÍK 61</b><span>Šuchni prstom a hraj</span>${GM.best ? `<span>Rekord ${GM.best}</span>` : ""}`);
  gameDraw();
}
function gameFree(){
  const busy = new Set(GM.snake.map(p => p + "")); if (GM.bonus){ busy.add(GM.bonus.x + "," + GM.bonus.y); busy.add((GM.bonus.x + 1) + "," + GM.bonus.y); }
  if (GM.food) busy.add(GM.food + "");
  for (let i = 0; i < 500; i++){ const p = [Math.floor(Math.random() * G_COLS), Math.floor(Math.random() * G_ROWS)]; if (!busy.has(p + "")) return p; }
  for (let x = 0; x < G_COLS; x++) for (let y = 0; y < G_ROWS; y++) if (!busy.has(x + "," + y)) return [x, y];
  return [0, 0];
}
function gameMsg(html, buttons = ""){
  if (!html){ GM.msg.hidden = true; return; }
  GM.msg.innerHTML = html + (buttons ? `<div class="g-btns">${buttons}</div>` : ""); GM.msg.hidden = false;
}
function gameTurn(d){
  if (!GM) return;
  if (GM.state === "ready"){ gameStart(d); return; }
  if (GM.state === "paused"){ gameResume(); }
  if (GM.state !== "play") return;
  const last = GM.queue.length ? GM.queue[GM.queue.length - 1] : GM.dir;
  const [ax, ay] = DIRS[last], [bx, by] = DIRS[d];
  if (d === last || (ax + bx === 0 && ay + by === 0)) return; // rovnaký alebo opačný smer
  if (GM.queue.length < 3) GM.queue.push(d);
}
function gameStart(d = "right"){
  if (d !== "left") GM.dir = d; // doľava by narazil do seba – ostane doprava
  GM.state = "play"; GM.started = Date.now(); gameMsg(null); gameSchedule();
}
function gameSchedule(){ clearInterval(GM.timer); GM.timer = setInterval(gameTick, Math.max(G_MIN, G_START - GM.eaten)); }
function gamePause(){ if (GM?.state !== "play") return; GM.state = "paused"; clearInterval(GM.timer); gameMsg(`<b>PAUZA</b><span>Ťukni alebo šuchni a pokračuj</span>`); }
function gameResume(){ if (GM?.state !== "paused") return; GM.state = "play"; gameMsg(null); gameSchedule(); }
// odchod z aplikácie (iná karta, hovor, iné okno) hru ukončí a výsledok sa uloží – pauza nie je
const gameHidden = () => {
  if (GM?.state !== "play" || (document.visibilityState !== "hidden" && document.hasFocus())) return;
  clearInterval(GM.timer); GM.state = "over";
  gameResult(GM.score, Math.max(1, Math.round((Date.now() - GM.started) / 1000)));
};
const buzz = p => { try { navigator.vibrate?.(p); } catch (e){} };

function gameTick(){
  if (GM.queue.length) GM.dir = GM.queue.shift();
  const [dx, dy] = DIRS[GM.dir], h = GM.snake[0];
  const nh = [(h[0] + dx + G_COLS) % G_COLS, (h[1] + dy + G_ROWS) % G_ROWS];
  const tailMoves = GM.grow === 0;
  const body = tailMoves ? GM.snake.slice(0, -1) : GM.snake;
  if (body.some(p => p[0] === nh[0] && p[1] === nh[1])) return gameOver();
  GM.snake.unshift(nh);
  if (GM.grow > 0) GM.grow--; else GM.snake.pop();
  let speed = false;
  if (nh[0] === GM.food[0] && nh[1] === GM.food[1]){
    GM.score += G_FOOD; GM.eaten++; GM.grow++; speed = true; buzz(15);
    if (GM.eaten % G_BONUS_EVERY === 0 && !GM.bonus){ const p = gameFreeBonus(); if (p) GM.bonus = {x:p[0], y:p[1], t:G_BONUS_TICKS}; }
    GM.food = gameFree();
  }
  if (GM.bonus){
    const b = GM.bonus;
    if (nh[1] === b.y && (nh[0] === b.x || nh[0] === b.x + 1)){ GM.score += 20 + b.t; GM.bonus = null; buzz([20, 40, 20]); }
    else if (--b.t <= 0) GM.bonus = null;
  }
  if (speed) gameSchedule();
  gameDraw();
}
function gameFreeBonus(){
  const busy = new Set(GM.snake.map(p => p + "")); busy.add(GM.food + "");
  for (let i = 0; i < 300; i++){ const x = Math.floor(Math.random() * (G_COLS - 1)), y = Math.floor(Math.random() * G_ROWS);
    if (!busy.has(x + "," + y) && !busy.has((x + 1) + "," + y)) return [x, y]; }
  return null;
}
function gameOver(){
  clearInterval(GM.timer); GM.state = "over"; buzz(250);
  const secs = Math.max(1, Math.round((Date.now() - GM.started) / 1000)), score = GM.score;
  let blink = 0; const g = GM;
  g.timer = setInterval(() => { if (GM !== g) return clearInterval(g.timer); g.dead = ++blink; gameDraw(); if (blink >= 6){ clearInterval(g.timer); gameResult(score, secs); } }, 160);
}
async function gameResult(score, secs){
  const g = GM, rec = score > g.best;
  const again = `<button type="button" data-g="again">Hrať znova</button><button type="button" data-g="close">Rebríček</button>`;
  const show = extra => { if (GM !== g) return; gameMsg(`<b>KONIEC HRY</b><span class="g-score">${score}</span>${rec && score > 0 ? "<span>NOVÝ REKORD!</span>" : `<span>Rekord ${g.best}</span>`}${extra}`, again); };
  show(score > 0 ? "<span class=\"g-small\">Ukladám…</span>" : "");
  if (score <= 0) return;
  try {
    must(await sb.rpc("game_submit", {p_score:score, p_seconds:secs}));
    if (rec) g.best = score;
    await loadGame();
    const mr = gameRank(gameBoard("month"), S.me), ar = gameRank(gameBoard("all"), S.me);
    show(`<span class="g-small">${mr ? `Mesiac: ${mr}. miesto` : ""}${mr && ar ? " · " : ""}${ar ? `Celkovo: ${ar}. miesto` : ""}</span>`);
  } catch (e){ console.warn(e); show(`<span class="g-small">Výsledok sa nepodarilo uložiť. Skontroluj pripojenie.</span>`); }
}
async function loadGame(){
  const r = await sb.rpc("game_board"); if (r.error) throw r.error;
  DB.game = (r.data || []).map(x => ({id:x.volunteer_id, first:x.first_name, last:x.last_name, nick:x.nick, photo:x.photo_url, all:x.best_all || 0, month:x.best_month || 0, prev:x.best_prev || 0, games:x.games}));
}

/* kreslenie */
function gameDraw(){
  if (!GM?.ctx || !GM.snake) return;
  const c = GM.cell, X = GM.ctx, W = c * G_COLS, top = c * G_HEAD, u = Math.max(1, Math.round(c / 8));
  X.fillStyle = LCD.bg; X.fillRect(0, 0, W, c * (G_ROWS + G_HEAD));
  // „mŕtve“ pixely LCD
  X.fillStyle = LCD.ghost;
  for (let x = 0; x < G_COLS; x++) for (let y = 0; y < G_ROWS; y++) X.fillRect(x * c + u, top + y * c + u, c - 2 * u, c - 2 * u);
  X.fillStyle = LCD.px;
  // skóre a bonus v hornom páse
  const p = Math.max(2, Math.floor(c / 4));
  pixText(X, String(GM.score).padStart(4, "0"), u * 2, Math.round((top - 5 * p) / 2) - u, p);
  if (GM.bonus){ const s = String(GM.bonus.t).padStart(2, "0"), xd = W - 2 * u - (s.length * 4 * p - p);
    pixText(X, s, xd, Math.round((top - 5 * p) / 2) - u, p); drawBonus(X, xd - 2.5 * c, Math.round((top - c) / 2) - u, c, u); }
  X.fillRect(0, top - 2 * u, W, u);
  // jedlo: malý kosoštvorec z pixelov
  if (GM.food){ const [fx, fy] = GM.food, q = Math.max(1, Math.floor(c / 5)), ox = fx * c + Math.round((c - 3 * q) / 2), oy = top + fy * c + Math.round((c - 3 * q) / 2);
    X.fillRect(ox + q, oy, q, q); X.fillRect(ox, oy + q, q, q); X.fillRect(ox + 2 * q, oy + q, q, q); X.fillRect(ox + q, oy + 2 * q, q, q); }
  if (GM.bonus && (GM.bonus.t > 10 || GM.bonus.t % 2)) drawBonus(X, GM.bonus.x * c, top + GM.bonus.y * c, c, u);
  // hadík (pri konci hry bliká)
  if (!(GM.dead % 2)){
    GM.snake.forEach((s, i) => {
      X.fillRect(s[0] * c + u, top + s[1] * c + u, c - 2 * u, c - 2 * u);
      const n = GM.snake[i + 1];
      if (n && Math.abs(n[0] - s[0]) + Math.abs(n[1] - s[1]) === 1){ // spojenie článkov
        const mx = Math.min(n[0], s[0]), my = Math.min(n[1], s[1]);
        if (n[0] !== s[0]) X.fillRect(mx * c + c - u, top + my * c + u, 2 * u, c - 2 * u); else X.fillRect(mx * c + u, top + my * c + c - u, c - 2 * u, 2 * u);
      }
    });
    const [hx, hy] = GM.snake[0], [dx, dy] = DIRS[GM.dir], e = Math.max(1, Math.round(c / 6));
    X.fillStyle = LCD.bg; // oko
    X.fillRect(hx * c + c / 2 - e / 2 + dx * c / 5 - (dy ? c / 6 : 0), top + hy * c + c / 2 - e / 2 + dy * c / 5 - (dx ? c / 6 : 0), e, e);
  }
}
// zlatý bonus = rovnobežník z loga Fabriky 61 (cez 2 políčka)
function drawBonus(X, x, y, c, u){
  X.fillStyle = LCD.px; X.beginPath();
  X.moveTo(x + c * .6, y + c * .2); X.lineTo(x + 2 * c - u, y + c * .2); X.lineTo(x + c * 1.4, y + c * .8); X.lineTo(x + u, y + c * .8); X.closePath(); X.fill();
}
// pixelové číslice 3 × 5
const PIX = {0:"111101101101111",1:"010110010010111",2:"111001111100111",3:"111001111001111",4:"101101111001001",5:"111100111001111",6:"111100111101111",7:"111001010010010",8:"111101111101111",9:"111101111001111"};
function pixText(X, s, x, y, p){
  [...s].forEach((ch, k) => { const g = PIX[ch]; if (!g) return; for (let i = 0; i < 15; i++) if (g[i] === "1") X.fillRect(x + k * 4 * p + (i % 3) * p, y + Math.floor(i / 3) * p, p, p); });
}

/* ovládanie */
function gameKey(e){
  if (!GM) return;
  const k = {ArrowUp:"up", ArrowDown:"down", ArrowLeft:"left", ArrowRight:"right", w:"up", s:"down", a:"left", d:"right", W:"up", S:"down", A:"left", D:"right"}[e.key];
  if (k){ e.preventDefault(); e.stopPropagation(); gameTurn(k); return; }
  if (e.key === "Escape"){ e.preventDefault(); gameClose(); return; }
  // medzerník hru len spustí alebo obnoví po automatickej pauze (odchod z aplikácie) – ručná pauza nie je
  if (e.key === " "){ e.preventDefault(); if (GM.state === "paused") gameResume(); else if (GM.state === "ready") gameStart(); }
}
function gameTouchStart(e){
  if (e.target.closest("button")) return;
  e.preventDefault();
  const t = e.touches[0]; GM.touch = {x:t.clientX, y:t.clientY, moved:false};
}
function gameTouchMove(e){
  e.preventDefault();
  if (!GM.touch) return;
  const t = e.touches[0], dx = t.clientX - GM.touch.x, dy = t.clientY - GM.touch.y, min = 22;
  if (Math.abs(dx) < min && Math.abs(dy) < min) return;
  gameTurn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
  GM.touch = {x:t.clientX, y:t.clientY, moved:true}; // ďalšie šuchnutie bez zdvihnutia prsta
}
function gameTouchEnd(e){
  if (!GM?.touch) return;
  const tap = !GM.touch.moved; GM.touch = null;
  if (tap) gameTap(e.target);
}
function gameTap(target){
  if (GM.state === "paused") gameResume();
  else if (GM.state === "ready" && target.closest(".g-lcd")) gameStart();
}
function gameClick(e){
  const b = e.target.closest("[data-g]");
  if (b){ if (b.dataset.g === "close") gameClose(); else if (b.dataset.g === "again"){ gameReset(); } return; }
  gameTap(e.target);
}
