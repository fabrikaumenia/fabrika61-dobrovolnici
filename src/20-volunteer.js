/* ---------- domain logic ---------- */
const vol = id => DB.vols.find(v => v.id === id);
const me = () => vol(S.me);
const term = id => DB.terms.find(t => t.id === id);
const partDate = p => p.termId ? D(term(p.termId).date) : D(p.date);
const confirmed = vId => DB.parts.filter(p => p.vId === vId && p.status === "confirmed" && (p.termId ? term(p.termId) : true));
// do úrovne a benefitov sa rátajú len termíny označené „Do benefitov“ (a ručne pridané účasti)
const countsForBenefit = p => !p.termId || term(p.termId)?.benefit !== false;
const yearCount = vId => confirmed(vId).filter(p => countsForBenefit(p) && partDate(p).getFullYear() === YEAR).length;
const hoursOf = p => p.hours ?? (p.termId ? term(p.termId)?.hours : null) ?? 0;
const DAYS_FULL = ["nedeľa","pondelok","utorok","streda","štvrtok","piatok","sobota"];
const monthCount = vId => confirmed(vId).filter(p => { const d = partDate(p); return d.getFullYear() === YEAR && d.getMonth() === MONTH; }).length;
const totalCount = vId => (vol(vId)?.prior || 0) + confirmed(vId).length;
const tierOf = n => n >= 9 ? 4 : n >= 7 ? 3 : n >= 5 ? 2 : n >= 3 ? 1 : 0;
const isPast = t => D(t.date) < TODAY;
const signedList = t => DB.parts.filter(p => p.termId === t.id && p.status !== "cancelled");
const signedCount = t => S.isAdmin ? signedList(t).length : (DB.counts[t.id] || 0);
const myPart = (vId, tId) => DB.parts.find(p => p.vId === vId && p.termId === tId);
function volunteersOfMonth(){
  if (!S.isAdmin) return {max:DB.vom[0]?.n || 0, winners:DB.vom.map(x => x.v), ranking:[]};
  const counts = DB.vols.map(v => ({v, n:monthCount(v.id)})).sort((a, b) => b.n - a.n);
  const max = counts[0]?.n || 0;
  return {max, winners:max > 0 ? counts.filter(c => c.n === max).map(c => c.v) : [], ranking:counts};
}
const genPin = () => String(Math.floor(Math.random() * 10000)).padStart(4, "0");
const partner = id => DB.partners.find(p => p.id === id);
const pname = b => partner(b.pid)?.name || "";
const usesOf = (vId, bId) => DB.uses.filter(u => u.vId === vId && u.bId === bId && u.year === YEAR).sort((a, b) => b.at.localeCompare(a.at));
function useOf(vId, bId){ return usesOf(vId, bId)[0]; }
function supersededBy(vId, b){ if (!b.group) return null; const n = yearCount(vId); return DB.benefits.filter(h => h.group === b.group && h.tier > b.tier && n >= THRESH[h.tier]).sort((a, c) => c.tier - a.tier)[0] || null; }
function benefitState(vId, b){
  if (yearCount(vId) < THRESH[b.tier]) return "locked";
  if (supersededBy(vId, b)) return "superseded";
  if (b.max && usesOf(vId, b.id).length >= b.max) return "used";
  return "available";
}
const limitText = b => b.url ? "Online zľava s kódom" : b.max ? (b.max === 1 ? "Raz za rok" : `${b.max}× za rok`) : "Opakovane počas roka";
function progressText(n){
  const t = tierOf(n);
  if (t === 4) return "Máš najvyššiu úroveň. Všetky benefity sú odomknuté.";
  const miss = THRESH[t + 1] - n;
  const verb = miss === 1 ? "chýba" : miss <= 4 ? "chýbajú" : "chýba";
  return (t ? `Úroveň ${t}. ` : "") + `Do úrovne ${t + 1} ti ${verb} ${sichty(miss)}.`;
}
const avatar = (v, cls = "") => `<span class="avatar ${cls}">${v.photo ? `<img src="${esc(v.photo)}" alt="">` : esc(initials(v))}</span>`;
function benefitPill(state, u, b, vId){
  const n = b && vId ? usesOf(vId, b.id).length : 0;
  if (state === "available") return `<span class="pill p-accent">${b?.url ? "Online zľava" : "Dostupné"}</span>${n ? `<span class="pill p-muted">Použité ${n}× tento rok${b.max ? ` · zostáva ${b.max - n}×` : ""}</span>` : ""}`;
  if (state === "used") return `<span class="pill p-good">${ico("check")} Použité ${fmtNum(D(u.at))}${b?.max > 1 ? ` · ${b.max}× z ${b.max}` : ""}</span>`;
  if (state === "superseded") return `<span class="pill p-muted">Nahradené vyššou úrovňou</span>`;
  return "";
}
function attPill(p){
  if (p.status === "confirmed") return `<span class="pill p-good">${ico("check")} Bol tu${p.source === "manual" ? " · ručne" : ""}</span>`;
  if (p.status === "cancelled") return `<span class="pill p-bad">Neprišiel</span>`;
  return `<span class="pill p-muted">Prihlásený</span>`;
}
const typeLabel = t => `<span class="type ${t.type}">${t.type === "shift" ? "Šichta" : "Podujatie"}</span>`;
const benefitTag = t => t.benefit ? `<span class="btag" role="img" aria-label="Do benefitov" title="Započítava sa do benefitov">${ico("gift")}</span>` : "";

/* ---------- auth screens ---------- */
function renderAuth(){
  if (S.authMode === "register" && S.form) return `<div class="wrap" style="padding-block:28px 0"><div class="logo" style="width:120px;margin-bottom:28px">${logo("solid")}</div>${S.authErr ? `<p class="ferr" role="alert" style="margin-bottom:16px">${esc(S.authErr)}</p>` : ""}${renderForm()}</div>`;
  const head = `<div class="logo">${logo("solid")}</div>`;
  const err = S.authErr ? `<p class="ferr" role="alert">${esc(S.authErr)}</p>` : "";
  if (S.authMsg) return `<div class="wrap auth">${head}<div class="stack-lg"><div class="stack"><h1>${esc(S.authMsg.title)}</h1><p class="muted">${esc(S.authMsg.body)}</p></div>
    <button class="btn btn-ghost btn-block" data-a="authBack">Späť na prihlásenie</button></div></div>`;
  if (S.authMode === "newpass") return `<div class="wrap auth">${head}<div class="stack-lg"><div class="stack"><h1>Nové heslo</h1><p class="muted">Zadaj nové heslo do aplikácie.</p></div>
    <form class="stack" data-f="newpass"><div class="field"><label for="np-pass">Nové heslo</label><input class="input" id="np-pass" name="pass" type="password" minlength="8" autocomplete="new-password" placeholder="Aspoň 8 znakov" required></div>${err}
    <button class="btn btn-primary btn-block" type="submit">Uložiť heslo</button></form></div></div>`;
  if (S.authMode === "forgot") return `<div class="wrap auth">${head}<div class="stack-lg"><div class="stack"><h1>Zabudnuté heslo</h1><p class="muted">Pošleme ti e-mail s odkazom na nastavenie nového hesla.</p></div>
    <form class="stack" data-f="forgot"><div class="field"><label for="fg-email">E-mail</label><input class="input" id="fg-email" name="email" type="email" autocomplete="email" value="${esc(S.loginEmail || "")}" required></div>${err}
    <button class="btn btn-primary btn-block" type="submit">Poslať odkaz</button></form><button class="linkbtn" style="align-self:center" data-a="authBack">Späť na prihlásenie</button></div></div>`;
  return `<div class="wrap auth">${head}
    <div class="stack-lg">
      <div class="stack"><h1>Dobrovoľníci Fabriky&nbsp;61</h1>
      <p class="muted">Sleduj svoje dobrodružstvá, prihlasuj sa na podujatia a uplatňuj benefity.</p></div>
      <div class="seg" role="tablist"><button class="on" data-a="authMode" data-v="login">Prihlásenie</button><button data-a="authMode" data-v="register">Registrácia</button></div>
      <form class="stack" data-f="login">
        <div class="field"><label for="a-email">E-mail</label><input class="input" id="a-email" name="email" type="email" autocomplete="email" value="${esc(S.loginEmail || "")}" required></div>
        <div class="field"><label for="a-pass">Heslo</label><input class="input" id="a-pass" name="pass" type="password" autocomplete="current-password" required></div>
        ${err}
        <button class="btn btn-primary btn-block" type="submit">Prihlásiť sa</button>
        <button class="linkbtn" type="button" style="align-self:flex-start" data-a="authMode" data-v="forgot">Zabudnuté heslo?</button>
      </form>
      <div class="divider">alebo</div>
      <button class="btn btn-ghost btn-block" data-a="magic">Poslať prihlasovací odkaz e-mailom</button>
      <p class="muted fs13" style="text-align:center">Vypĺňal/a si už náš dotazník? Stačí sa prihlásiť odkazom na ten istý e-mail.</p>
    </div></div>`;
}

/* ---------- volunteer screens ---------- */
function renderVol(){
  const m = me();
  const views = {home:vHome, terms:vTerms, benefits:vBenefits, game:vGame, profile:vProfile};
  const tabs = [["home","Domov","home"],["terms","Termíny","cal"],["benefits","Benefity","gift"],["game","Hra","game"],["profile","Profil","user"]];
  return `<div class="wrap">
      <div class="topbar"><div class="logo">${logo("outline")}</div>
        <div class="row" style="gap:8px">${S.isAdmin ? `<button class="btn btn-ghost btn-xs" data-a="toAdmin">${ico("shield")} Administrácia</button>` : ""}
        <button data-a="vtab" data-v="profile" aria-label="Profil">${avatar(m, "sm")}</button></div></div>
      ${views[S.vtab](m)}
    </div>
    <nav class="tabbar" aria-label="Hlavné menu"><div class="in">${tabs.map(([k, l, i]) =>
      `<button class="${S.vtab === k ? "on" : ""}" data-a="vtab" data-v="${k}" ${S.vtab === k ? 'aria-current="page"' : ""}>${ico(i)}${l}</button>`).join("")}</div></nav>`;
}

/* tenký kruh úrovní: 9 = plný kruh, zárezy a značky Ú1–Ú4 pri 3/5/7/9 benefitovaných dobrodružstvách */
function benefitRing(n){
  const R = 30, C = 2 * Math.PI * R, v = Math.min(n, 9);
  const ang = lv => lv / 9 * 2 * Math.PI;
  let s = `<circle cx="36" cy="36" r="${R}" class="r-tr"/>`;
  if (v) s += `<circle cx="36" cy="36" r="${R}" class="r-fill" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - v / 9)).toFixed(1)}" transform="rotate(-90 36 36)"/>`;
  [3, 5, 7, 9].forEach((lv, k) => {
    s += `<line x1="36" y1="${36 - R - 5}" x2="36" y2="${36 - R + 5}" transform="rotate(${lv / 9 * 360} 36 36)" class="r-tk"/>`;
    s += `<text x="${(36 + 41 * Math.sin(ang(lv))).toFixed(1)}" y="${(36 - 41 * Math.cos(ang(lv))).toFixed(1)}" class="r-lv${n >= lv ? " on" : ""}">Ú${k + 1}</text>`;
  });
  return `<div class="ring" role="img" aria-label="${n} ${pl(n,"dobrodružstvo","dobrodružstvá","dobrodružstiev")} do benefitov, úroveň ${tierOf(n) || 0} zo 4">
    <svg viewBox="-11 -11 94 94" aria-hidden="true">${s}</svg><b class="num" aria-hidden="true">${n}</b></div>`;
}
function levelLines(n){
  const t = tierOf(n);
  if (t === 4) return ["Úroveň 4", "všetky benefity odomknuté"];
  return [t ? `Úroveň ${t}` : "Zatiaľ bez úrovne", `ešte ${THRESH[t + 1] - n} do úrovne ${t + 1}`];
}

function vHome(m){
  const n = yearCount(m.id), {winners, max} = volunteersOfMonth();
  const all = confirmed(m.id).filter(p => partDate(p).getFullYear() === YEAR).length;
  const up = DB.terms.filter(t => !isPast(t)).sort((a, b) => D(a.date) - D(b.date));
  const iWin = winners.some(w => w.id === m.id);
  let iosLater = false; try { iosLater = localStorage.getItem("f61-ios-later") === "1"; } catch (e){}
  const pushCard = S.pushAsk ? `<section class="card stack" style="gap:10px"><div class="row" style="gap:10px">${ico("bell")}<b>Zapni si upozornenia</b></div>
      <p class="muted fs13">Dáme ti vedieť o nových šichtách a podujatiach a deň vopred ti pripomenieme termín, na ktorý si prihlásený/á. Vypnúť ich môžeš kedykoľvek v profile.</p>
      <div class="row" style="flex-wrap:wrap"><button class="btn btn-primary btn-sm" data-a="pushYes">Zapnúť upozornenia</button><button class="linkbtn" data-a="pushLater">Teraz nie</button></div></section>`
    : S.pushIosHint && m.pushEnabled && !iosLater ? `<section class="card stack" style="gap:10px"><div class="row" style="gap:10px">${ico("bell")}<b>Pridaj si aplikáciu na plochu</b></div>
      <p class="muted fs13">Na iPhone ti upozornenia na nové šichty a pripomienky chodia, len keď aplikáciu otvoríš z plochy. V Safari ťukni na Zdieľať a zvoľ Pridať na plochu.</p>
      <button class="linkbtn" style="align-self:flex-start" data-a="iosLater">Rozumiem</button></section>` : "";
  return `<div class="pagehead"><h1>Ahoj, ${esc(m.nick || m.first)}</h1></div>
  <div class="stack-lg">${pushCard}
    <div class="tiles">
      <section class="card tile"><div class="label t-lab">Tento rok</div><div class="t-main"><div class="hero-num num">${all}</div></div>
        <div class="t1">${pl(all,"dobrodružstvo","dobrodružstvá","dobrodružstiev")}</div><div class="t2">Spolu od začiatku <span class="num">${totalCount(m.id)}</span></div></section>
      <section class="card tile"><div class="label t-lab">Do benefitov <span class="btag">${ico("gift")}</span></div><div class="t-main">${benefitRing(n)}</div>
        <div class="t1 fg"><b>${levelLines(n)[0]}</b></div><div class="t2">${levelLines(n)[1]}</div></section>
    </div>
    ${winners.length ? `<section class="vom">
      ${winners.length === 1 ? avatar(winners[0]) : `<span class="avatar">${ico("check")}</span>`}
      <div class="grow"><div class="label">Dobrovoľník mesiaca · ${MONTHS[MONTH]}</div>
      <h3>${winners.map(w => esc(w.first + " " + w.last)).join(" a ")}</h3>
      <p>${iWin ? "To si ty! " : ""}${sichty(max)} v ${MONTHS_LOC[MONTH]}</p></div></section>` : ""}
    ${homeBlock("shift", "Šichty", up.filter(t => t.type === "shift"), t => `<div>${termRow(t, m, true)}</div>`, "Zatiaľ nie sú vypísané žiadne šichty.")}
    ${homeBlock("event", "Podujatia", up.filter(t => t.type === "event"), t => `<div>${termRow(t, m, true)}</div>`, "Zatiaľ nie sú vypísané žiadne podujatia.")}
    ${homeBlock("news", "Novinky a aktuality", DB.news, postCard, "Zatiaľ žiadne novinky.")}
  </div>`;
}
// na domovskej karte: z každého druhu 2, ďalšie po „Zobraziť viac“
function homeBlock(key, title, items, card, empty){
  const isNews = key === "news", open = S.homeMore[key], shown = open ? items : items.slice(0, 2), more = items.length - shown.length;
  return `<section class="${isNews ? "stack" : ""}"><div class="section-h"><h2>${title}</h2>${items.length ? `<span class="label">${items.length}</span>` : ""}</div>
    ${items.length ? (isNews ? shown.map(card).join("") : `<div class="list">${shown.map(card).join("")}</div>`) : `<p class="empty" style="padding-inline:4px">${empty}</p>`}
    ${more > 0 ? `<button class="btn btn-ghost btn-sm" style="margin-top:10px" data-a="homeMore" data-v="${key}">Zobraziť viac (${more})</button>`
      : open && items.length > 2 ? `<button class="btn btn-ghost btn-sm" style="margin-top:10px" data-a="homeMore" data-v="${key}">Zobraziť menej</button>` : ""}
  </section>`;
}

const NEWS_KINDS = {help:'<span class="pill p-accent">Hľadáme pomoc</span>', photos:'<span class="label">Fotky</span>', info:'<span class="label">Novinka</span>'};
/* odkazy v texte novinky sú klikateľné */
const linkify = s => esc(s).replace(/https?:\/\/[^\s<]+[^\s<.,;:!?)"']/g, u => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`);
/* náhľady fotiek – ťuknutím sa zväčšia */
function photoGrid(n, max = 3){
  if (!n.photos.length) return "";
  const shown = n.photos.slice(0, max), rest = n.photos.length - shown.length;
  return `<div class="photos ${n.photos.length === 1 ? "n1" : ""}" style="--n:${Math.min(n.photos.length, max)}">${shown.map((p, i) =>
    `<button type="button" class="ph" data-a="photo" data-v="${n.id}" data-i="${i}" aria-label="Zväčšiť fotku ${i + 1}"><img src="${esc(p)}" alt="Fotka k príspevku ${esc(n.title)}" loading="lazy">${rest && i === shown.length - 1 ? `<span class="ph-more">+${rest}</span>` : ""}</button>`).join("")}</div>`;
}
function postCard(n, inDetail = false){
  const t = !inDetail && n.termId && term(n.termId), link = t && !isPast(t);
  return `<article class="card post tap" data-a="openNews" data-v="${n.id}">
    <div class="row between">${NEWS_KINDS[n.kind] || NEWS_KINDS.info}<span class="label">${fmtShort(D(n.date))}</span></div>
    <h3>${esc(n.title)}</h3><p class="clamp4" style="white-space:pre-line">${esc(n.body)}</p>
    <div class="row" style="gap:10px;margin-top:12px;flex-wrap:wrap">
      ${link ? `<button class="btn btn-ghost btn-sm" data-a="openTermV" data-v="${t.id}">${myPart(S.me, t.id) ? "Podrobnosti" : "Prihlásiť sa"}: ${esc(t.title)} ${ico("chev")}</button>` : ""}
      <span class="linkbtn">Čítať ďalej</span>${comCount("news", n.id)}</div>
    ${reactionBar(n)}
    ${photoGrid(n)}
  </article>`;
}

/* reakcie na novinky: jedna na človeka, ťuknutím na rovnakú sa zruší */
const REACTIONS = ["❤️","👍","😂","😮","🎉","👏","😢","🙏","💪","🔥"];
const reactionsOf = id => DB.reactions.filter(r => r.newsId === id);
function reactionBar(n){
  const list = reactionsOf(n.id), mine = list.find(r => r.vId === S.me), open = S.rxOpen === n.id, who = S.rxWho === n.id;
  const groups = REACTIONS.map(e => [e, list.filter(r => r.emoji === e)]).filter(([, l]) => l.length).sort((a, b) => b[1].length - a[1].length);
  return `<div class="rx">
    <div class="rx-row">
      <button type="button" class="rx-me${mine ? " on" : ""}" data-a="rxPick" data-v="${n.id}" aria-expanded="${open}" aria-label="${mine ? "Zmeniť reakciu" : "Pridať reakciu"}">${mine ? `<span class="rx-e">${mine.emoji}</span>Tvoja reakcia` : `${ico("smile")}Reagovať`}</button>
      ${groups.length ? `<button type="button" class="rx-sum" data-a="rxWho" data-v="${n.id}" aria-expanded="${who}" aria-label="Kto reagoval">${groups.slice(0, 3).map(([e]) => `<span class="rx-e">${e}</span>`).join("")}<span class="num">${list.length}</span></button>` : ""}
    </div>
    ${open ? `<div class="rx-pick" role="group" aria-label="Vyber reakciu">${REACTIONS.map(e => `<button type="button" class="${mine?.emoji === e ? "on" : ""}" data-a="react" data-v="${n.id}" data-e="${e}" aria-label="Reakcia ${e}" aria-pressed="${mine?.emoji === e}">${e}</button>`).join("")}</div>` : ""}
    ${who && groups.length ? `<div class="rx-who">${groups.map(([e, l]) => `<div><span class="rx-e">${e}</span><span class="num muted">${l.length}</span><span>${l.map(r => esc(r.vId === S.me ? "Ty" : r.name)).join(", ")}</span></div>`).join("")}</div>` : ""}
  </div>`;
}

/* komentáre pod novinkou (kind "news") alebo termínom (kind "term") */
const commentsOf = (kind, id) => DB.comments.filter(c => (kind === "news" ? c.newsId : c.termId) === id);
const comCount = (kind, id) => { const n = commentsOf(kind, id).length; return n ? `<span class="ccount" title="${n} ${pl(n,"komentár","komentáre","komentárov")}">${ico("chat")}<span class="num">${n}</span></span>` : ""; };
const fmtWhen = iso => { const d = new Date(iso); return `${d.getDate()}. ${d.getMonth() + 1}.${d.getFullYear() !== YEAR ? " " + d.getFullYear() : ""} o ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`; };
function commentList(kind, id){
  return commentsOf(kind, id).map(c => { const key = "com:" + c.id, mine = c.vId === S.me;
    return `<div class="cmt">${avatar(c.author, "sm")}<div class="grow"><div class="row between" style="gap:8px"><div><b>${esc(c.author.first)} ${esc(c.author.last)}</b> <span class="muted fs13">${fmtWhen(c.at)}</span></div>
      ${S.editCom === c.id ? "" : mine || S.isAdmin ? (S.confirmDel === key ? `<span class="row" style="gap:6px"><button class="btn btn-xs" style="background:var(--bad);color:#fff" data-a="delCom" data-v="${c.id}">Zmazať</button><button class="btn btn-ghost btn-xs" data-a="cancelDel">Nechať</button></span>`
        : `<span class="row" style="gap:2px">${mine ? `<button class="iconbtn" aria-label="Upraviť komentár" data-a="editCom" data-v="${c.id}">${ico("pen")}</button>` : ""}<button class="iconbtn" aria-label="Zmazať komentár" data-a="askDel" data-v="${key}">${ico("trash")}</button></span>`) : ""}</div>
      ${S.editCom === c.id ? `<form class="cmt-form cmt-edit" data-f="editComment" data-v="${c.id}">
          <textarea class="input" id="ecom-${c.id}" name="body" rows="3" maxlength="1000" aria-label="Upraviť komentár" required>${esc(c.body)}</textarea>
          <div class="row" style="gap:6px"><button class="btn btn-primary btn-sm" type="submit">Uložiť</button><button class="btn btn-ghost btn-sm" type="button" data-a="cancelEditCom">Zrušiť</button></div></form>`
        : `<p class="cmt-body">${linkify(c.body)}${c.edited ? ` <span class="muted fs13">(upravené)</span>` : ""}</p>`}</div></div>`; }).join("");
}
function commentsBlock(kind, id){
  const list = commentList(kind, id), n = commentsOf(kind, id).length, m = me(), fid = `com-${id}`;
  return `<section class="stack comments"><h2 style="font-size:18px">Komentáre${n ? ` <span class="muted num" style="font-weight:400">${n}</span>` : ""}</h2>
    ${list || `<p class="muted fs13">Zatiaľ žiadne komentáre. Napíš prvý.</p>`}
    ${m && m.status !== "Bývalý" ? `<form class="cmt-form" data-f="comment" data-k="${kind}" data-v="${id}">
      <textarea class="input" id="${fid}" name="body" rows="2" maxlength="1000" placeholder="Napíš komentár…" aria-label="Komentár" required></textarea>
      <button class="btn btn-primary btn-sm" type="submit">Odoslať</button></form>` : ""}
  </section>`;
}

/* detail novinky */
function renderNewsV(){
  const n = DB.news.find(x => x.id === S.newsOpen); if (!n) return "";
  const t = n.termId && term(n.termId);
  return `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(n.title)}"><div class="wrap" style="max-width:640px">
    <div class="row between" style="padding-block:16px 8px"><span class="label">Novinky a aktuality</span><button class="btn btn-ghost btn-sm" data-a="closeNews">Zavrieť</button></div>
    <div class="stack-lg">
      <div class="stack" style="gap:10px"><div class="row between">${NEWS_KINDS[n.kind] || NEWS_KINDS.info}<span class="label">${fmtNum(D(n.date))}</span></div>
        <h1 style="font-size:30px;line-height:1.1">${esc(n.title)}</h1></div>
      ${n.body ? `<p class="news-body" style="white-space:pre-line">${linkify(n.body)}</p>` : ""}
      ${t ? `<button class="btn ${isPast(t) ? "btn-ghost" : "btn-primary"} btn-block" data-a="openTermV" data-v="${t.id}">${isPast(t) || myPart(S.me, t.id) ? "Podrobnosti" : "Prihlásiť sa"}: ${esc(t.title)} ${ico("chev")}</button>` : ""}
      ${n.photos.length ? `<div class="gallery">${n.photos.map((p, i) => `<button type="button" class="ph" data-a="photo" data-v="${n.id}" data-i="${i}" aria-label="Zväčšiť fotku ${i + 1}"><img src="${esc(p)}" alt="Fotka ${i + 1} k príspevku ${esc(n.title)}" loading="lazy"></button>`).join("")}</div>` : ""}
      ${reactionBar(n)}
      ${commentsBlock("news", n.id)}
    </div></div></div>`;
}

/* zväčšená fotka */
function renderLightbox(){
  const L = S.lightbox; if (!L) return "";
  const n = L.photos.length, i = L.i;
  return `<div class="lbox" role="dialog" aria-modal="true" aria-label="Fotka ${i + 1} z ${n}">
    <button class="lb-x" data-a="lbClose" aria-label="Zavrieť">${ico("x")}</button>
    <img src="${esc(L.photos[i])}" alt="Fotka ${i + 1} z ${n}" data-a="lbClose">
    ${n > 1 ? `<button class="lb-nav lb-prev" data-a="lbGo" data-v="-1" aria-label="Predchádzajúca">${ico("chevl")}</button>
      <button class="lb-nav lb-next" data-a="lbGo" data-v="1" aria-label="Ďalšia">${ico("chev")}</button>
      <span class="lb-count">${i + 1} / ${n}</span>` : ""}
  </div>`;
}

function termAct(t, m){
  const p = myPart(m.id, t.id), n = signedCount(t);
  let act = "";
  if (!isPast(t)){
    if (p && p.status === "rsvp") act = `<span class="pill p-good">${ico("check")} Prihlásený</span><button class="linkbtn" data-a="unrsvp" data-v="${t.id}">Zrušiť</button>`;
    else if (p && p.status === "confirmed") act = `<span class="pill p-good">${ico("check")} Účasť potvrdená</span>`;
    else if (p && p.status === "cancelled") act = `<span class="pill p-muted">Účasť zrušená organizátorom</span>`;
    else act = `<button class="btn btn-primary btn-sm" data-a="rsvp" data-v="${t.id}" ${n >= t.cap ? "disabled" : ""}>${n >= t.cap ? "Obsadené" : "Prihlásiť sa"}</button>`;
  } else if (p?.status === "confirmed") act = `<span class="pill p-good">${ico("check")} Bol/a si tu</span>`;
  return act;
}
function termRow(t, m, compact = false){
  const d = D(t.date), n = signedCount(t), past = isPast(t), act = termAct(t, m);
  return `<div class="term tap" id="term-${t.id}" data-a="openTermV" data-v="${t.id}">
    <div class="datebox"><b class="num">${d.getDate()}</b><span>${MONTHS[d.getMonth()]}</span></div>
    <div class="grow"><div class="row" style="gap:8px;flex-wrap:wrap">${typeLabel(t)}${benefitTag(t)}</div><h3 style="margin-top:4px">${esc(t.title)}</h3>
      <div class="meta">${DAYS[d.getDay()]} · ${esc(t.time)}${t.hours ? ` · ${fmtH(t.hours)}` : ""}${past ? "" : ` · <span class="num">${n}/${t.cap}</span> prihlásených`}${comCount("term", t.id)}</div>
      ${t.desc && !compact ? `<p class="desc clamp">${esc(t.desc)}</p>` : ""}
      <div class="acts">${act}<button class="linkbtn" data-a="openTermV" data-v="${t.id}">Podrobnosti</button></div></div>
    <span class="tchev" aria-hidden="true">${ico("chev")}</span></div>`;
}

/* detail termínu pre dobrovoľníka */
function renderTermV(){
  const t = term(S.termOpen); if (!t) return "";
  const m = me(), d = D(t.date), n = signedCount(t), past = isPast(t), p = myPart(m.id, t.id), news = DB.news.filter(x => x.termId === t.id);
  const free = t.cap - n;
  return `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(t.title)}"><div class="wrap" style="max-width:640px">
    <div class="row between" style="padding-block:16px 8px"><span class="label">Podrobnosti termínu</span><button class="btn btn-ghost btn-sm" data-a="closeTermV">Zavrieť</button></div>
    <div class="stack-lg">
      <div class="stack" style="gap:10px"><div class="row" style="gap:8px;flex-wrap:wrap">${typeLabel(t)}${benefitTag(t)}</div>
        <h1 style="font-size:30px;line-height:1.1">${esc(t.title)}</h1>
        <p class="muted">${DAYS_FULL[d.getDay()]} ${fmtNum(d)} · ${esc(t.time)}</p></div>
      <div class="card">${kv([
        ["Dátum", `${DAYS_FULL[d.getDay()]} ${fmtNum(d)}`], ["Čas", t.time], ["Dĺžka", t.hours ? fmtH(t.hours) : ""],
        ["Obsadenosť", past ? "" : `${n} z ${t.cap} prihlásených${free > 0 ? ` · voľné ${free} ${pl(free,"miesto","miesta","miest")}` : " · obsadené"}`],
        ["Do benefitov", t.benefit ? "Áno, účasť sa započíta do úrovne a benefitov" : "Nie, účasť sa započíta do celkového počtu a Dobrovoľníka mesiaca"],
        ["Moja účasť", p ? ({rsvp:"Som prihlásený/á", confirmed:"Účasť potvrdená", cancelled:"Zrušená organizátorom"})[p.status] : ""]].filter(r => r[1]))}</div>
      ${t.desc ? `<section><h2 style="font-size:18px;margin-bottom:8px">${t.type === "shift" ? "Čo sa bude robiť" : "O podujatí"}</h2><p style="white-space:pre-line">${esc(t.desc)}</p></section>` : ""}
      ${news.length ? `<section class="stack"><h2 style="font-size:18px">Súvisiace novinky</h2>${news.map(x => postCard(x, true)).join("")}</section>` : ""}
      <div class="acts row" style="flex-wrap:wrap;gap:10px">${termAct(t, m) || `<span class="muted fs13">Termín už prebehol.</span>`}</div>
      ${t.photos.length ? `<section class="stack"><h2 style="font-size:18px">Fotky</h2><div class="gallery">${t.photos.map((p, i) => `<button type="button" class="ph" data-a="photo" data-v="${t.id}" data-i="${i}" aria-label="Zväčšiť fotku ${i + 1}"><img src="${esc(p)}" alt="Fotka ${i + 1} – ${esc(t.title)}" loading="lazy"></button>`).join("")}</div></section>` : ""}
      ${commentsBlock("term", t.id)}
    </div></div></div>`;
}

/* kalendár termínov */
function calView(m, ok){
  const base = S.calMonth ? D(S.calMonth) : new Date(TODAY.getFullYear(), TODAY.getMonth(), 1);
  const y = base.getFullYear(), mo = base.getMonth(), off = (new Date(y, mo, 1).getDay() + 6) % 7, days = new Date(y, mo + 1, 0).getDate();
  const inMonth = DB.terms.filter(t => ok(t) && D(t.date).getFullYear() === y && D(t.date).getMonth() === mo).sort((a, b) => D(a.date) - D(b.date));
  const byDay = {}; inMonth.forEach(t => (byDay[D(t.date).getDate()] ||= []).push(t));
  const selDay = S.calDay && D(S.calDay).getFullYear() === y && D(S.calDay).getMonth() === mo ? D(S.calDay).getDate() : null;
  const cells = [];
  for (let i = 0; i < off; i++) cells.push(`<span class="blank"></span>`);
  for (let d = 1; d <= days; d++){
    const dt = new Date(y, mo, d), list = byDay[d] || [], key = iso(dt);
    const cls = [dt < TODAY ? "past" : "", key === TODAY_ISO ? "today" : "", d === selDay ? "sel" : "", list.length ? "has" : ""].join(" ");
    cells.push(`<button class="${cls}" data-a="calDay" data-v="${key}" aria-label="${d}. ${MONTHS_FULL[mo]}${list.length ? `, ${list.length} ${pl(list.length,"termín","termíny","termínov")}` : ""}" ${list.length ? "" : "disabled"}>
      <span class="num">${d}</span><span class="dots">${list.slice(0, 3).map(t => `<i class="${t.type}${myPart(m.id, t.id) ? " mine" : ""}"></i>`).join("")}</span></button>`);
  }
  const shown = selDay ? byDay[selDay] || [] : inMonth;
  return `<section class="card" style="padding:14px">
    <div class="row between" style="margin-bottom:10px"><button class="iconbtn" data-a="calNav" data-v="-1" aria-label="Predchádzajúci mesiac">${ico("chevl")}</button>
      <b style="font-size:16px">${MONTHS_FULL[mo]} ${y}</b><button class="iconbtn" data-a="calNav" data-v="1" aria-label="Ďalší mesiac">${ico("chev")}</button></div>
    <div class="cal">${["po","ut","st","št","pi","so","ne"].map(w => `<span class="wd">${w}</span>`).join("")}${cells.join("")}</div>
    <div class="row muted fs13" style="gap:14px;flex-wrap:wrap;margin-top:10px"><span><i class="ldot shift"></i>šichta</span><span><i class="ldot event"></i>podujatie</span><span><i class="ldot mine"></i>som prihlásený/á</span></div>
  </section>
  <div class="section-h" style="margin-top:6px"><h2 style="font-size:16px">${selDay ? `${DAYS_FULL[new Date(y, mo, selDay).getDay()]} ${selDay}. ${mo + 1}.` : `Termíny v mesiaci ${MONTHS_FULL[mo]}`}</h2>${selDay ? `<button class="linkbtn" data-a="calDay" data-v="">Celý mesiac</button>` : ""}</div>
  ${shown.length ? `<div class="list">${shown.map(t => `<div>${termRow(t, m, true)}</div>`).join("")}</div>` : `<p class="empty" style="padding-inline:4px">V tomto mesiaci nie sú žiadne termíny.</p>`}`;
}

function vTerms(m){
  const f = S.termFilter, ok = t => f === "all" || t.type === f;
  let body;
  if (S.termView === "upcoming" && S.termLayout === "cal") body = calView(m, ok);
  else if (S.termView === "upcoming"){
    const list = DB.terms.filter(t => !isPast(t) && ok(t)).sort((a, b) => D(a.date) - D(b.date));
    body = list.length ? `<div class="list">${list.map(t => `<div>${termRow(t, m)}</div>`).join("")}</div>` : `<p class="empty">Zatiaľ nie sú vypísané žiadne termíny.</p>`;
  } else {
    const mine = confirmed(m.id).filter(p => !p.termId || ok(term(p.termId))).sort((a, b) => partDate(b) - partDate(a));
    const hYear = mine.filter(p => partDate(p).getFullYear() === YEAR).reduce((s, p) => s + hoursOf(p), 0), hAll = mine.reduce((s, p) => s + hoursOf(p), 0);
    body = mine.length ? `<div class="stats"><div><b class="num">${mine.length}</b><span>${pl(mine.length,"účasť","účasti","účastí")} spolu</span></div><div><b class="num">${fmtH(hYear)}</b><span>v roku ${YEAR}</span></div><div><b class="num">${fmtH(hAll)}</b><span>hodín spolu</span></div></div>
      <div class="list">${mine.map(p => { const t = p.termId ? term(p.termId) : null, d = partDate(p), h = hoursOf(p);
      return `<div class="term${t ? " tap" : ""}"${t ? ` data-a="openTermV" data-v="${t.id}"` : ""}><div class="datebox"><b class="num">${d.getDate()}</b><span>${MONTHS[d.getMonth()]}</span></div>
        <div class="grow">${t ? typeLabel(t) : '<span class="type shift">Šichta</span>'}<h3 style="margin-top:4px">${esc(t ? t.title : p.label)}</h3>
        <div class="meta">${d.getFullYear()} · započítané${p.source === "manual" ? " ručne" : ""}${h ? ` · ${fmtH(h)}` : ""}${t && !t.benefit ? " · mimo benefitov" : ""}</div></div></div>`; }).join("")}</div>`
      : `<p class="empty">Zatiaľ tu nič nie je. Po prvom dobrodružstve sa tu objaví.</p>`;
  }
  return `<div class="pagehead"><h1>Termíny</h1><p>Šichty sú brigády na oprave a upratovaní Fabriky. Na podujatiach pomáhaš pri bare, vstupe alebo šatni. Do úrovne a benefitov sa započítavajú termíny označené <span class="btag" role="img" aria-label="darčekom">${ico("gift")}</span></p></div>
  <div class="stack">
    <div class="seg"><button class="${S.termView === "upcoming" ? "on" : ""}" data-a="termView" data-v="upcoming">Termíny</button><button class="${S.termView === "history" ? "on" : ""}" data-a="termView" data-v="history">Moja história</button></div>
    ${S.termView === "upcoming" ? `<div class="row between" style="flex-wrap:wrap;gap:8px"><span></span><div class="seg seg-sm" role="group" aria-label="Zobrazenie">
      <button class="${S.termLayout === "list" ? "on" : ""}" data-a="termLayout" data-v="list" aria-pressed="${S.termLayout === "list"}">${ico("list")} Zoznam</button><button class="${S.termLayout === "cal" ? "on" : ""}" data-a="termLayout" data-v="cal" aria-pressed="${S.termLayout === "cal"}">${ico("cal")} Kalendár</button></div></div>` : ""}
    <div class="chips">${[["all","Všetko"],["shift","Šichty"],["event","Podujatia"]].map(([k, l]) => `<button class="chip ${f === k ? "on" : ""}" data-a="termFilter" data-v="${k}">${l}</button>`).join("")}</div>
    ${body}
  </div>`;
}

function vBenefits(m){
  const n = yearCount(m.id), t = tierOf(n);
  return `<div class="pagehead"><h1>Benefity</h1><p>Odomykajú sa podľa počtu účastí na termínoch označených „Do benefitov“ v roku ${YEAR} a platia aj na všetkých vyšších úrovniach. Počítadlo sa 1. januára vynuluje, celkový počet ti zostáva v profile. Pri použití ukážeš voucher a pokladník ho potvrdí svojím PINom. Keď dosiahneš vyššiu úroveň, väčšia zľava nahradí tú menšiu.</p></div>
  <section class="card row" style="gap:14px;margin-bottom:24px"><span class="tdot big ${t ? "on" : ""}" aria-hidden="true"></span><div class="grow"><b>${t ? `Máš aktívnu úroveň ${t}` : "Zatiaľ nemáš aktívnu úroveň"}</b>
    <div class="muted fs13">${n} ${pl(n,"započítaná účasť","započítané účasti","započítaných účastí")} v roku ${YEAR}. ${progressText(n)}</div>
    <div class="muted fs13" style="margin-top:4px"><span class="tdot sm on"></span> aktívne · <span class="tdot sm"></span> zatiaľ neaktívne</div></div></section>
  <div class="stack-lg">${[1,2,3,4].map(tier => {
    const open = n >= THRESH[tier], miss = THRESH[tier] - n, list = DB.benefits.filter(b => b.tier === tier);
    return `<section><div class="tier-head"><h2><span class="tdot ${open ? "on" : ""}" aria-hidden="true"></span>Úroveň ${tier}</h2>
      <span class="tstate ${open ? "on" : ""}">${open ? "Aktívne" : `Neaktívne · od ${THRESH[tier]} · ${pl(miss,"chýba","chýbajú","chýba")} ${miss}`}</span></div>
      <div class="list">${list.map(b => {
        const st = benefitState(m.id, b), u = useOf(m.id, b.id);
        return `<div class="benefit ${st === "superseded" ? "locked" : st}"><div><div class="partner">${esc(pname(b))} · ${limitText(b)}</div><div class="what">${esc(b.what)}</div></div>
          ${st === "locked" ? "" : `<div class="state">${benefitPill(st, u, b, m.id)}${st === "available" ? `<button class="btn btn-primary btn-xs" data-a="openVoucher" data-v="${b.id}">${b.url ? "Zobraziť kód" : "Použiť"}</button>` : ""}</div>`}</div>`;
      }).join("") || `<div class="empty">Na tejto úrovni zatiaľ nie je žiadny benefit.</div>`}</div></section>`;
  }).join("")}</div>`;
}

function vProfile(m){
  const pushHint = isIOS && !isStandalone()
    ? "Na iPhone fungujú upozornenia, keď si aplikáciu pridáš na plochu: v Safari ťukni na Zdieľať a zvoľ Pridať na plochu. Potom ju otvor z plochy."
    : "Nové šichty, podujatia, výzvy o pomoc, pripomienka deň pred termínom a potvrdenie účasti.";
  return `<div class="pagehead"><h1>Profil</h1></div>
  <div class="stack-lg">
    <section class="stack" style="align-items:center;text-align:center">
      <label style="position:relative;display:inline-block;cursor:pointer" for="photo-in" title="Zmeniť fotku">
        <span class="avatar lg">${m.photo ? `<img src="${esc(m.photo)}" alt="">` : esc(initials(m))}</span>
        <span style="position:absolute;right:-2px;bottom:-2px;width:32px;height:32px;border-radius:50%;background:var(--fg);color:var(--bg);display:grid;place-items:center;border:3px solid var(--bg)">${ico("camera")}</span>
      </label>
      <input type="file" id="photo-in" accept="image/*" hidden data-c="photo">
      <div><h2 style="font-size:24px">${esc(m.first)} ${esc(m.last)}</h2><p class="muted" style="font-size:14px">${esc(m.email)} · dobrovoľník od ${m.since}</p></div>
    </section>
    <div class="stats s4">
      <div><b class="num">${yearCount(m.id)}</b><span>Do benefitov ${YEAR}</span></div>
      <div><b class="num">${monthCount(m.id)}</b><span>V ${MONTHS_LOC[MONTH]}</span></div>
      <div><b class="num">${totalCount(m.id)}</b><span>Dobrodružstvá spolu</span></div>
      <div><b class="num">${fmtH(confirmed(m.id).reduce((s, p) => s + hoursOf(p), 0))}</b><span>Odpracované</span></div>
    </div>
    <section><div class="section-h"><h2>Moje údaje</h2><button class="linkbtn" data-a="editSelf">Upraviť</button></div>
      <div class="card">${kv(infoRows(m))}</div></section>
    <section class="card" style="text-align:center">
      <div class="label">Môj kód</div>
      <div class="qr" style="margin-top:14px">${qrSvg(m.code)}</div>
      <p class="qr-code">${esc(m.code)}</p>
      <p class="muted" style="font-size:13px;margin-top:10px">Ukáž ho pri príchode na šichtu alebo podujatie. Naskenovaním sa ti započíta účasť.</p>
    </section>
    <section class="list">
      <div class="row between"><div class="grow"><div style="font-weight:500">Upozornenia</div><div class="muted" style="font-size:13px">Nové šichty, podujatia a výzvy o pomoc</div></div>
        <button class="switch ${S.pushOn && m.pushEnabled ? "on" : ""}" role="switch" aria-checked="${S.pushOn && m.pushEnabled}" aria-label="Upozornenia" data-a="togglePush"></button></div>
      <div class="muted" style="font-size:13px">${pushHint}</div>
    </section>
    <button class="btn btn-ghost btn-block" data-a="logout">${ico("out")} Odhlásiť sa</button>
  </div>`;
}

function qrSvg(text){
  try {
    if (typeof qrcode === "undefined") throw 0;
    const q = qrcode(0, "M"); q.addData(text); q.make();
    return q.createSvgTag({cellSize:4, margin:0, scalable:true});
  } catch (e){ return `<div style="aspect-ratio:1;display:grid;place-items:center;color:#6C6B65;font-family:var(--mono);font-size:12px">${esc(text)}</div>`; }
}

/* ---------- voucher sheet ---------- */
function renderVoucher(){
  const m = me(), b = DB.benefits.find(x => x.id === S.voucher); if (!b) return "";
  const p = partner(b.pid), lock = (S.lockUntil[b.id] || 0) - Date.now(), u = S.justUsed, online = !!b.url;
  const keys = ["1","2","3","4","5","6","7","8","9","","0","del"];
  return `<div class="sheet" role="dialog" aria-modal="true" aria-label="Voucher"><div class="wrap">
    <div class="row between" style="padding-block:16px 8px"><span class="label">Voucher</span><button class="btn btn-ghost btn-sm" data-a="closeVoucher">${u ? "Hotovo" : "Zavrieť"}</button></div>
    <div class="ticket ${u ? "used" : ""}">
      <div class="row between"><span class="tlogo">${logo("outline")}</span><span class="label">Úroveň ${b.tier}</span></div>
      <div><div class="label" style="margin-top:22px">${esc(p?.name)}</div><div class="twhat">${esc(b.what)}</div></div>
      <div class="row" style="margin-top:20px">${avatar(m, "sm")}<div class="grow"><div style="font-weight:600;font-size:14px">${esc(m.first)} ${esc(m.last)}</div><div style="font-size:12px;opacity:.7">Platí do 31. 12. ${YEAR}</div></div>
        ${u ? "" : `<div style="text-align:right"><div class="mono num" id="vclock" style="font-size:15px">${new Date().toTimeString().slice(0, 8)}</div><div style="font-size:10.5px;opacity:.65">živý voucher</div></div>`}</div>
      ${u ? "" : '<div class="shimmer" aria-hidden="true"></div>'}
    </div>
    ${u ? `<div class="stack" style="align-items:center;text-align:center;padding-block:32px">
        <span class="okmark">${ico("check")}</span><h2 style="font-size:24px">Použité</h2>
        <p class="muted">${fmtNum(D(u.at))} o ${u.time} · ${esc(p?.name)}</p>
        <p class="muted" style="font-size:13px">Záznam je uložený. ${b.max && usesOf(m.id, b.id).length >= b.max ? "Tento rok sa už použiť nedá." : "Zľavu môžeš použiť aj nabudúce."}</p></div>`
    : online ? `<div class="stack" style="align-items:center;text-align:center;padding-block:28px">
        ${b.code ? `<div class="label">Zľavový kód</div><div class="mono" style="font-size:28px;letter-spacing:.08em;user-select:all">${esc(b.code)}</div>
          <button class="btn btn-ghost btn-sm" data-a="copy" data-v="${esc(b.code)}">Kopírovať kód</button>`
          : `<p class="muted">Kód zatiaľ nie je zadaný. Napíš nám a pošleme ti ho.</p>`}
        <a class="btn btn-primary" href="${esc(b.url)}" target="_blank" rel="noopener">Otvoriť e-shop</a>
        <p class="muted fs13">Kód zadáš pri objednávke na e-shope.</p></div>`
    : lock > 0 ? `<div class="stack" style="align-items:center;text-align:center;padding-block:32px">
        <h2 style="font-size:20px">Voucher je dočasne zablokovaný</h2>
        <p class="muted">Trikrát nesprávny PIN. Skús znova o <b class="mono num" id="lockcd">${fmtCd(lock)}</b>.</p></div>`
    : `<div class="stack" style="align-items:center;padding-block:24px 8px">
        <p style="font-weight:600">Podaj mobil pokladníkovi</p>
        <p class="muted" style="font-size:13px;text-align:center;margin-top:-6px">Zadá PIN partnera ${esc(p?.name)} a voucher sa označí ako použitý.</p>
        <div class="dots ${S.pinErr ? "err" : ""}" aria-label="Zadané číslice: ${S.pin.length} zo 4">${[0,1,2,3].map(i => `<i class="${i < S.pin.length ? "on" : ""}"></i>`).join("")}</div>
        <p class="pinerr" role="alert">${S.pinErr ? esc(S.pinErr) : "&nbsp;"}</p>
        <div class="keypad">${keys.map(k => k === "" ? "<span></span>" : `<button data-a="pinKey" data-v="${k}" aria-label="${k === "del" ? "Zmazať" : k}">${k === "del" ? ico("x") : k}</button>`).join("")}</div>
      </div>`}
  </div></div>`;
}
const fmtCd = ms => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
setInterval(() => {
  if (!S.voucher) return;
  const c = document.getElementById("vclock"); if (c) c.textContent = new Date().toTimeString().slice(0, 8);
  const lock = (S.lockUntil[S.voucher] || 0) - Date.now(), cd = document.getElementById("lockcd");
  if (cd){ if (lock > 0) cd.textContent = fmtCd(lock); else { S.pinErr = null; render(); } }
}, 1000);
