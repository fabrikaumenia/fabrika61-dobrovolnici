/* ---------- render ---------- */
const root = document.getElementById("root");
function renderLoading(){ return `<div class="wrap auth"><div class="logo">${logo("solid")}</div><p class="muted">Načítavam…</p></div>`; }
function render(keepScroll = true){
  const y = window.scrollY;
  const kindOf = el => el ? (el.classList.contains("wide") ? "export" : el.classList.contains("drawer") ? "drawer:" + S.selVol : "sheet") : null;
  const oldPanel = document.querySelector(".drawer, .sheet"), panelKind = kindOf(oldPanel), panelY = oldPanel?.scrollTop || 0;
  const focusId = document.activeElement?.id, selStart = document.activeElement?.selectionStart;
  let main = "";
  if (S.screen === "loading") main = renderLoading();
  else if (S.screen === "auth") main = renderAuth();
  else if (S.screen === "admin") main = renderAdmin();
  else main = renderVol();
  let sheet = "";
  if (S.screen === "vol" && S.voucher) sheet = renderVoucher();
  else if (S.screen === "vol" && S.newsOpen && DB.news.some(x => x.id === S.newsOpen)) sheet = renderNewsV();
  else if (S.screen === "vol" && S.termOpen && term(S.termOpen)) sheet = renderTermV();
  else if (S.form && S.form.mode !== "register") sheet = `<div class="sheet" role="dialog" aria-modal="true"><div class="wrap" style="max-width:640px;padding-block:20px 0">${renderForm()}</div></div>`;
  else if (S.screen === "admin" && S.exportOpen) sheet = renderExport();
  else if (S.screen === "admin" && S.atab === "people" && S.selVol && vol(S.selVol)) sheet = renderDrawer();
  document.body.classList.toggle("sheet-open", !!sheet);
  const keep = {};
  if (!S.formReset) document.querySelectorAll("#root form[data-f] [id]:not([data-fk]):not([data-c])").forEach(el => { keep[el.id] = el.type === "checkbox" ? el.checked : el.value; });
  S.formReset = false;
  root.innerHTML = main + sheet + (S.busy ? `<div class="busybar" aria-hidden="true"></div>` : "") + (S.toast ? `<div class="toast" role="status">${esc(S.toast)}</div>` : "") + renderLightbox();
  document.body.classList.toggle("lb-open", !!S.lightbox);
  document.body.classList.toggle("has-tabs", S.screen === "vol" && !sheet);
  for (const [id, val] of Object.entries(keep)){ const el = document.getElementById(id); if (!el || el.type === "file") continue; if (el.type === "checkbox") el.checked = val; else el.value = val; }
  const panel = document.querySelector(".drawer, .sheet");
  if (S.panelTop){ S.panelTop = false; if (panel) panel.scrollTop = 0; else window.scrollTo(0, 0); }
  else { if (keepScroll) window.scrollTo(0, y); if (panel && kindOf(panel) === panelKind) panel.scrollTop = panelY; }
  if (panel && kindOf(panel) !== panelKind && panel.classList.contains("drawer")) panel.classList.add("in");
  if (focusId === "people-q"){ const i = document.getElementById("people-q"); if (i){ i.focus(); try { i.setSelectionRange(selStart, selStart); } catch (e){} } }
  if (S.focusErr){ S.focusErr = false; document.querySelector(".ferr")?.scrollIntoView({block:"center"}); }
}
let toastT;
function toast(msg){ S.toast = msg; clearTimeout(toastT); toastT = setTimeout(() => { S.toast = null; render(); }, 3200); }
const toTop = () => { S.panelTop = true; };
function copyText(text, okMsg){
  S.copyText = null;
  try {
    navigator.clipboard.writeText(text).then(() => toast(okMsg), () => { S.copyText = text; S.exportOpen = true; render(); });
  } catch (e){ S.copyText = text; S.exportOpen = true; }
}

/* ---------- QR scanner overlay (outside the re-rendered root) ---------- */
let scanner = null;
async function startScan(){
  const ov = document.getElementById("scan-overlay");
  ov.hidden = false; document.body.classList.add("sheet-open");
  document.getElementById("scan-msg").textContent = "Namier kameru na QR kód dobrovoľníka.";
  try {
    if (typeof Html5Qrcode === "undefined") throw new Error("Skener sa nenačítal. Skontroluj pripojenie.");
    scanner = new Html5Qrcode("scan-reader", {verbose:false});
    await scanner.start({facingMode:"environment"}, {fps:10, qrbox:{width:240, height:240}}, async text => {
      const code = text.trim().toUpperCase(), v = DB.vols.find(x => x.code === code);
      if (!v){ document.getElementById("scan-msg").textContent = `Kód ${code} nepoznáme.`; return; }
      await stopScan(); S.scanVol = v.id; S.atab = "scan"; render();
      if (navigator.vibrate) navigator.vibrate(60);
    }, () => {});
  } catch (e){
    document.getElementById("scan-msg").textContent = /Permission|NotAllowed/i.test(String(e)) ? "Prístup ku kamere je zakázaný. Povoľ ho v nastaveniach prehliadača." : String(e.message || e);
  }
}
async function stopScan(){
  try { if (scanner){ await scanner.stop(); scanner.clear(); } } catch (e){}
  scanner = null;
  document.getElementById("scan-overlay").hidden = true; document.body.classList.remove("sheet-open");
}
document.getElementById("scan-close").addEventListener("click", () => { stopScan(); });

/* ---------- actions ---------- */
const A = {
  // auth
  authMode: el => { S.authErr = null; S.authMode = el.dataset.v; if (S.authMode === "register") openForm("register"); },
  authBack: () => { S.authMsg = null; S.authErr = null; S.authMode = "login"; },
  magic: async () => {
    const email = (document.getElementById("a-email")?.value || "").trim();
    if (!/^\S+@\S+\.\S+$/.test(email)){ S.authErr = "Najprv napíš svoj e-mail."; return; }
    const { error } = await sb.auth.signInWithOtp({email, options:{emailRedirectTo:location.origin + location.pathname}});
    if (error) throw error;
    S.authMsg = {title:"Skontroluj si e-mail", body:`Poslali sme prihlasovací odkaz na ${email}. Otvor ho v tomto prehliadači.`};
  },
  logout: async () => { await stopScan(); await sb.auth.signOut(); },
  toAdmin: () => { S.screen = "admin"; toTop(); },
  toVol: () => { S.screen = "vol"; S.vtab = "home"; toTop(); },

  // registration / profile form
  fchip: el => { const F = S.form, k = el.dataset.k, v = el.dataset.v;
    if (MULTI.includes(k)){ const a = F.data[k]; const i = a.indexOf(v); if (i >= 0) a.splice(i, 1); else a.push(v); }
    else F.data[k] = F.data[k] === v ? "" : v;
    delete F.err[k]; },
  fnext: async () => { const F = S.form; if (!validateStep(F.step)){ S.focusErr = true; return; }
    if (F.mode === "register" && F.step === 0){
      let r = null;
      try { const { data, error } = await sb.rpc("registration_check", {p_email:F.data.email.trim(), p_phone:F.data.phone}); if (!error) r = data; } catch (e){}
      F.known = r?.status === "profile";
      if (r?.status === "account" && !(r.by === "phone" && F.phoneOk === F.data.phone)){ F.exists = r; toTop(); return; }
    }
    F.exists = null; F.step++; toTop(); },
  regLogin: el => { const F = S.form; S.loginEmail = F.exists?.by === "email" ? F.data.email.trim() : ""; S.form = null; S.authErr = null; S.authMode = el.dataset.v || "login"; toTop(); },
  regAnyway: () => { const F = S.form; F.phoneOk = F.data.phone; F.exists = null; F.step++; toTop(); },
  fback: () => { const F = S.form; if (F.step > 0){ F.step--; F.err = {}; toTop(); } else { if (F.mode === "register") S.authMode = "login"; S.form = null; } },
  fclose: () => { S.form = null; },
  fsave: () => { if (!validateStep(S.form.step)){ S.focusErr = true; return; } return commitForm(); },
  editSelf: () => { openForm("self", S.me); },

  // volunteer
  vtab: el => { S.vtab = el.dataset.v; toTop(); },
  gamePlay: () => { gameOpen(); return "skip"; },
  gameTab: el => { S.gameTab = el.dataset.v; },
  gamePush: async () => { const m = me(), v = !m.gamePush;
    must(await sb.from("volunteers").update({game_push:v}).eq("id", S.me)); m.gamePush = v; },
  termView: el => { S.termView = el.dataset.v; },
  termLayout: el => { S.termLayout = el.dataset.v; S.termView = "upcoming"; try { localStorage.setItem("f61-term-layout", S.termLayout); } catch (e){} },
  calNav: el => { const b = S.calMonth ? D(S.calMonth) : new Date(TODAY.getFullYear(), TODAY.getMonth(), 1); S.calMonth = iso(new Date(b.getFullYear(), b.getMonth() + +el.dataset.v, 1)); S.calDay = null; },
  calDay: el => { S.calDay = el.dataset.v && el.dataset.v !== S.calDay ? el.dataset.v : null; },
  openTermV: el => { S.termOpen = el.dataset.v; S.newsOpen = null; toTop(); },
  openNews: el => { S.newsOpen = el.dataset.v; toTop(); },
  closeNews: () => { S.newsOpen = null; },
  photo: el => { const n = DB.news.find(x => x.id === el.dataset.v) || term(el.dataset.v); S.lightbox = {photos:n ? n.photos : [el.querySelector("img")?.src], i:+el.dataset.i || 0}; },
  draftPhoto: el => { S.lightbox = {photos:[].concat(...photoLists(el.dataset.k)), i:+el.dataset.i || 0}; },
  lbClose: () => { if (Date.now() - (S.lbSwiped || 0) < 500) return "skip"; S.lightbox = null; },
  lbGo: el => { lbGo(+el.dataset.v); return "skip"; },
  closeTermV: () => { S.termOpen = null; },
  homeMore: el => { S.homeMore[el.dataset.v] = !S.homeMore[el.dataset.v]; },
  termFilter: el => { S.termFilter = el.dataset.v; },
  gotoTerm: el => { S.vtab = "terms"; S.termView = "upcoming"; S.termFilter = "all"; render(); document.getElementById("term-" + el.dataset.v)?.scrollIntoView({block:"center"}); return "skip"; },
  rsvp: async el => { const t = term(el.dataset.v);
    must(await sb.from("participations").insert({volunteer_id:S.me, term_id:t.id, status:"rsvp", source:"app"}));
    await refresh(); toast(`Si prihlásený: ${t.title}`); },
  unrsvp: async el => { must(await sb.from("participations").delete().eq("volunteer_id", S.me).eq("term_id", el.dataset.v).eq("status", "rsvp")); await refresh(); toast("Prihlásenie zrušené"); },
  togglePush: async () => { if (S.pushOn && me().pushEnabled){ await disablePush(); toast("Upozornenia vypnuté"); } else { await enablePush(); toast("Upozornenia zapnuté"); } },
  pushYes: async () => { await enablePush(); toast("Upozornenia zapnuté"); },
  pushLater: () => { S.pushAsk = false; try { localStorage.setItem("f61-push-later", "1"); } catch (e){} },
  iosLater: () => { try { localStorage.setItem("f61-ios-later", "1"); } catch (e){} },
  tgtMode: el => { S.tgt.mode = el.dataset.v; },
  tgtChip: el => { const a = S.tgt[el.dataset.k], i = a.indexOf(el.dataset.v); if (i >= 0) a.splice(i, 1); else a.push(el.dataset.v); },
  openVoucher: el => { S.voucher = el.dataset.v; S.pin = ""; S.pinErr = null; S.justUsed = null; },
  closeVoucher: () => { S.voucher = null; S.pin = ""; S.pinErr = null; S.justUsed = null; },
  pinKey: el => {
    if ((S.lockUntil[S.voucher] || 0) > Date.now() || S.justUsed || S.pinBusy) return;
    if (el.dataset.v === "del"){ S.pin = S.pin.slice(0, -1); return; }
    if (S.pin.length >= 4) return;
    S.pin += el.dataset.v; S.pinErr = null;
    if (S.pin.length < 4) return;
    return (async () => {
      S.pinBusy = true;
      try {
        const r = must(await sb.rpc("redeem_voucher", {p_benefit:S.voucher, p_pin:S.pin}));
        S.pin = "";
        if (r.ok){ await refresh(); S.justUsed = {at:TODAY_ISO, time:new Date().toTimeString().slice(0, 5), pid:DB.benefits.find(b => b.id === S.voucher)?.pid}; }
        else if (r.error === "wrong_pin") S.pinErr = `Nesprávny PIN. ${r.left === 1 ? "Zostáva 1 pokus" : `Zostávajú ${r.left} pokusy`}.`;
        else if (r.error === "locked") S.lockUntil[S.voucher] = new Date(r.locked_until).getTime();
        else if (r.error === "used"){ await refresh(); S.pinErr = "Tento benefit si už tento rok vyčerpal/a."; }
        else if (r.error === "tier") S.pinErr = "Na tento benefit ešte nemáš dosť šichiet.";
        else if (r.error === "superseded") S.pinErr = "Máš už vyššiu úroveň. Použi väčšiu zľavu.";
        else S.pinErr = "Voucher sa nepodarilo overiť.";
      } finally { S.pinBusy = false; S.pin = ""; }
    })();
  },

  // admin navigation
  atab: el => { S.atab = el.dataset.v; S.confirmDel = null; toTop(); },
  askDel: el => { S.confirmDel = el.dataset.v; },
  cancelDel: () => { S.confirmDel = null; },
  editCom: el => { S.editCom = el.dataset.v; S.confirmDel = null; S.formReset = true; render(); const t = document.getElementById("ecom-" + el.dataset.v); if (t){ t.focus(); t.setSelectionRange(t.value.length, t.value.length); } return "skip"; },
  cancelEditCom: () => { S.editCom = null; S.formReset = true; },
  delCom: async el => { must(await sb.from("comments").delete().eq("id", el.dataset.v)); S.confirmDel = null; await refresh(); toast("Komentár zmazaný"); },
  newTermType: el => { S.newTermType = el.dataset.v; },
  editTerm: el => { const x = term(el.dataset.v); S.editTerm = x.id; S.termKeep = [...x.photos]; S.termDraft = []; S.newTermType = x.type; S.formReset = true; S.confirmDel = null; render(); document.getElementById("term-form")?.scrollIntoView({block:"start", behavior:"smooth"}); return "skip"; },
  cancelEditTerm: () => { S.editTerm = null; S.termKeep = []; S.termDraft = []; S.newTermType = "shift"; S.formReset = true; },
  newsKind: el => { S.newsKind = el.dataset.v; },
  editNews: el => { const n = DB.news.find(x => x.id === el.dataset.v); S.editNews = n.id; S.newsKind = n.kind; S.keepPhotos = [...n.photos]; S.draftPhotos = []; S.formReset = true; S.confirmDel = null; render(); document.getElementById("news-form")?.scrollIntoView({block:"start", behavior:"smooth"}); return "skip"; },
  cancelEditNews: () => { S.editNews = null; S.newsKind = "info"; S.keepPhotos = []; S.draftPhotos = []; S.formReset = true; },
  dropPhoto: el => { const i = +el.dataset.i, [keep, draft] = photoLists(el.dataset.k); if (i < keep.length) keep.splice(i, 1); else draft.splice(i - keep.length, 1); },
  openTerm: el => { S.openTerm = S.openTerm === el.dataset.v ? null : el.dataset.v; S.confirmDel = null; },
  openTermA: el => { S.atab = "terms"; S.openTerm = el.dataset.v; render(); document.querySelector(`[data-a="openTerm"][data-v="${el.dataset.v}"]`)?.scrollIntoView({block:"center"}); return "skip"; },
  st: el => { S.st[el.dataset.k] = el.dataset.v; },
  statsXlsx: () => downloadXlsx(statsTable(), "Štatistiky", `fabrika61-statistiky-${S.st.by === "people" ? "ludia" : "terminy"}-${TODAY_ISO}.xlsx`),
  statsCopy: () => { const t = statsTable(); copyText(toTSV(t), `Skopírovaných ${t.rows.length} riadkov. Vlož ich do Excelu cez Ctrl+V.`); },

  // scanner & attendance
  startScan: () => { S.scanVol = null; render(); startScan(); return "skip"; },
  scanConfirm: async () => {
    const p = myPart(S.scanVol, S.scanTerm), before = yearCount(S.scanVol);
    if (p) must(await sb.from("participations").update({status:"confirmed", source:p.source === "app" ? "app" : "qr", decided_at:new Date().toISOString()}).eq("id", p.id));
    else must(await sb.from("participations").insert({volunteer_id:S.scanVol, term_id:S.scanTerm, status:"confirmed", source:"qr", decided_at:new Date().toISOString()}));
    await refresh(); toast(`Účasť započítaná. ${vol(S.scanVol).first} má ${sichty(yearCount(S.scanVol))} tento rok.`);
    notifyConfirm(S.scanVol, term(S.scanTerm)?.title, before, term(S.scanTerm)?.benefit === false); },
  attConfirm: async el => { const p = DB.parts.find(x => x.id === el.dataset.v), before = yearCount(p.vId);
    must(await sb.from("participations").update({status:"confirmed", decided_at:new Date().toISOString()}).eq("id", p.id)); await refresh();
    notifyConfirm(p.vId, term(p.termId)?.title, before, term(p.termId)?.benefit === false); },
  attCancel: async el => { must(await sb.from("participations").update({status:"cancelled", decided_at:new Date().toISOString()}).eq("id", el.dataset.v)); await refresh(); },
  attReset: async el => { must(await sb.from("participations").update({status:"rsvp", decided_at:null}).eq("id", el.dataset.v)); await refresh(); },
  rxPick: el => { S.rxOpen = S.rxOpen === el.dataset.v ? null : el.dataset.v; S.rxWho = null; },
  rxWho: el => { S.rxWho = S.rxWho === el.dataset.v ? null : el.dataset.v; S.rxOpen = null; },
  react: el => {
    const id = el.dataset.v, e = el.dataset.e, mine = DB.reactions.find(r => r.newsId === id && r.vId === S.me), m = me();
    S.rxOpen = null;
    // hneď prekresliť, uloženie beží na pozadí
    if (mine && mine.emoji === e) DB.reactions = DB.reactions.filter(r => r !== mine);
    else if (mine) mine.emoji = e;
    else DB.reactions.push({newsId:id, vId:S.me, emoji:e, at:new Date().toISOString(), name:`${m.first} ${m.last}`});
    render();
    const q = sb.from("news_reactions"), save = mine && !DB.reactions.includes(mine) ? q.delete().eq("news_id", id).eq("volunteer_id", S.me)
      : mine ? q.update({emoji:e}).eq("news_id", id).eq("volunteer_id", S.me) : q.insert({news_id:id, volunteer_id:S.me, emoji:e});
    save.then(must).catch(async err => { toast(errText(err)); await refresh(); render(); });
    return "skip";
  },
  pickVol: el => { const w = el.closest(".vpick"), q = w.querySelector(".vp-q"), h = w.querySelector("input[type=hidden]");
    const v = vol(el.dataset.v); h.value = el.dataset.v; q.value = v ? `${v.first} ${v.last}` : ""; w.querySelector(".vp-list").hidden = true;
    if (el.dataset.k === "scan-vol"){ S.scanVol = el.dataset.v; return; }
    return "skip"; },
  attAdd: async el => { const sel = document.getElementById("add-" + el.dataset.v); if (!sel) return;
    if (!sel.value) return toast("Najprv vyhľadaj a vyber dobrovoľníka zo zoznamu."); const before = yearCount(sel.value);
    must(await sb.from("participations").insert({volunteer_id:sel.value, term_id:el.dataset.v, status:"confirmed", source:"manual", decided_at:new Date().toISOString()}));
    await refresh(); toast(`${vol(sel.value).first} pridaný ako účastník`); notifyConfirm(sel.value, term(el.dataset.v)?.title, before, term(el.dataset.v)?.benefit === false); },
  delTerm: async el => { const t = term(el.dataset.v); must(await sb.from("terms").delete().eq("id", t.id)); S.confirmDel = null;
    if (S.editTerm === t.id){ S.editTerm = null; S.termKeep = []; S.termDraft = []; S.formReset = true; }
    await removeNewsPhotos(t.photos); await refresh(); toast(`Termín „${t.title}“ zmazaný`); },
  delPart: async el => { must(await sb.from("participations").delete().eq("id", el.dataset.v)); S.confirmDel = null; await refresh(); toast("Záznam zmazaný"); },
  delNews: async el => { const n = DB.news.find(x => x.id === el.dataset.v); must(await sb.from("news").delete().eq("id", el.dataset.v)); S.confirmDel = null;
    if (S.editNews === el.dataset.v){ S.editNews = null; S.keepPhotos = []; S.draftPhotos = []; S.formReset = true; }
    await removeNewsPhotos(n?.photos || []); await refresh(); toast("Príspevok zmazaný"); },

  // partners & benefits
  showPin: el => { S.showPins[el.dataset.v] = !S.showPins[el.dataset.v]; },
  editPin: el => { S.editPin = el.dataset.v || null; },
  newPin: async el => { const p = partner(el.dataset.v), pin = genPin();
    must(await sb.from("partner_pins").upsert({partner_id:p.id, pin})); await refresh(); S.showPins[p.id] = true; toast(`Nový PIN pre ${p.name}: ${pin}`); },
  editBenefit: el => { S.editBenefit = el.dataset.v; S.formReset = true; S.confirmDel = null; render(); document.getElementById("benefit-form")?.scrollIntoView({block:"start", behavior:"smooth"}); return "skip"; },
  cancelEditBenefit: () => { S.editBenefit = null; S.formReset = true; },
  delBenefit: async el => { must(await sb.from("benefits").update({active:false}).eq("id", el.dataset.v)); S.confirmDel = null; await refresh(); toast("Benefit odstránený z ponuky"); },

  // CRM
  newVol: () => { openForm("admin-new"); },
  editVol: () => { openForm("admin-edit", S.selVol); },
  selVol: el => { S.selVol = el.dataset.v; S.confirmDel = null; },
  openVol: el => { S.atab = "people"; S.selVol = el.dataset.v; },
  peopleStatus: el => { S.atab = "people"; S.flt = F0(); S.flt.status = el.dataset.v; S.selVol = null; toTop(); },
  closeDrawer: () => { S.selVol = null; S.confirmDel = null; },
  toggleFilters: () => { S.showFilters = !S.showFilters; },
  fltChip: el => { const a = S.flt[el.dataset.k], i = a.indexOf(el.dataset.v); if (i >= 0) a.splice(i, 1); else a.push(el.dataset.v); },
  fltStatus: el => { S.flt.status = el.dataset.v; },
  fltReset: () => { S.flt = F0(); },
  sort: el => { const k = el.dataset.v; S.sort = S.sort.k === k ? {k, dir:-S.sort.dir} : {k, dir:k === "name" ? 1 : -1}; },
  openExport: () => { S.exportOpen = true; S.copyText = null; toTop(); },
  closeExport: () => { S.exportOpen = false; S.copyText = null; },
  exportKind: el => { S.exportKind = el.dataset.v; },
  expPreset: el => { S.exportCols = new Set(EXP.filter(c => el.dataset.v === "all" || c[3]).map(c => c[0])); },
  downloadXlsx: () => downloadXlsx(exportTable(), S.exportKind === "vols" ? "Dobrovoľníci" : "Účasť", `fabrika61-${S.exportKind === "vols" ? "dobrovolnici" : "ucast"}-${TODAY_ISO}.xlsx`),
  copyExport: () => { const t = exportTable(); copyText(toTSV(t), `Skopírovaných ${t.rows.length} riadkov. Vlož ich do Excelu cez Ctrl+V.`); },
  copyEmails: () => { const r = sortedRows(); copyText(r.map(v => v.email).join(", "), `Skopírovaných ${r.length} e-mailových adries`); },
  copy: el => { copyText(el.dataset.v, "Skopírované"); },
  delTag: async el => { const v = vol(S.selVol), tags = v.tags.filter((_, i) => i !== +el.dataset.v); await saveAdminInfo(v, {tags}); },
  mergeVol: async el => { const keep = vol(S.selVol), drop = vol(el.dataset.v);
    must(await sb.rpc("admin_merge_volunteers", {p_keep:keep.id, p_drop:drop.id}));
    if (S.scanVol === drop.id) S.scanVol = keep.id;
    S.confirmDel = null; await refresh(); toast(`Profily zlúčené: ${keep.first} ${keep.last}`); },
  delVol: async el => { const v = vol(el.dataset.v);
    must(await sb.rpc("admin_delete_volunteer", {p:v.id}));
    if (S.scanVol === v.id) S.scanVol = null;
    S.selVol = null; S.confirmDel = null; await refresh(); toast(`Údaje o ${v.first} ${v.last} sú vymazané`); },
};

async function notifyConfirm(vId, title, before, outsideBenefit = false){
  try {
    const after = yearCount(vId), tb = tierOf(before), ta = tierOf(after);
    if (after <= before){
      if (outsideBenefit) await sendPush(`Účasť potvrdená: ${title || "termín"}`, "Ďakujeme za pomoc! Tento termín sa nepočíta do benefitov.", {to:[vId], kind:"confirm", link:"./#domov"});
      return;
    }
    const up = ta > tb;
    await sendPush(up ? `Odomkla sa ti úroveň ${ta}!` : `Účasť potvrdená: ${title || "šichta"}`,
      up ? `Máš ${sichty(after)} tento rok. Pozri si nové benefity v aplikácii.` : `Máš ${sichty(after)} tento rok. Ďakujeme!`, {to:[vId], kind:"confirm", link:up ? "./#benefity" : "./#domov"});
  } catch (e){ console.warn("notify", e); }
}

async function saveAdminInfo(v, patch){
  const row = {volunteer_id:v.id, tags:patch.tags ?? v.tags, notes:patch.notes ?? v.notes, updated_at:new Date().toISOString()};
  must(await sb.from("volunteer_admin").upsert(row));
  v.tags = row.tags; v.notes = row.notes;
}

/* výber dobrovoľníka s vyhľadávaním (volPicker) */
function vpFilter(q){
  const w = q.closest(".vpick"), list = w.querySelector(".vp-list"), words = fold(q.value).split(/\s+/).filter(Boolean);
  let n = 0;
  list.querySelectorAll("[data-s]").forEach(b => { const ok = words.every(x => b.dataset.s.includes(x)); b.hidden = !ok; if (ok) n++; });
  list.querySelector(".vp-none").hidden = n > 0; list.hidden = false;
}
document.addEventListener("focusin", e => { if (e.target.matches(".vp-q")){ vpFilter(e.target); e.target.select(); } });
document.addEventListener("input", e => { if (!e.target.matches(".vp-q")) return; e.target.closest(".vpick").querySelector("input[type=hidden]").value = ""; vpFilter(e.target); });
document.addEventListener("keydown", e => {
  if (!e.target.matches(".vp-q")) return;
  const list = e.target.closest(".vpick").querySelector(".vp-list");
  if (e.key === "Escape"){ list.hidden = true; e.stopPropagation(); }
  if (e.key === "Enter"){ e.preventDefault(); const first = list.querySelector("[data-s]:not([hidden])"); if (first && !list.hidden) first.click(); }
  if (e.key === "ArrowDown"){ e.preventDefault(); list.hidden = false; list.querySelector("[data-s]:not([hidden])")?.focus(); }
}, true);
document.addEventListener("keydown", e => {
  if (!e.target.matches(".vp-list [data-s]")) return;
  const vis = [...e.target.parentNode.querySelectorAll("[data-s]:not([hidden])")], i = vis.indexOf(e.target);
  if (e.key === "ArrowDown"){ e.preventDefault(); vis[i + 1]?.focus(); }
  if (e.key === "ArrowUp"){ e.preventDefault(); (vis[i - 1] || e.target.closest(".vpick").querySelector(".vp-q")).focus(); }
  if (e.key === "Escape"){ e.target.closest(".vp-list").hidden = true; }
});
document.addEventListener("click", e => {
  document.querySelectorAll(".vp-list:not([hidden])").forEach(l => { if (!l.parentNode.contains(e.target)) l.hidden = true; });
  if (e.target.closest("a[href]") && !e.target.closest("a[href]").dataset.a) return;
  const el = e.target.closest("[data-a]"); if (!el) return;
  const fn = A[el.dataset.a]; if (!fn) return;
  e.preventDefault();
  if (S.busy && el.dataset.a !== "vtab") return;
  run(() => fn(el, e));
});
document.addEventListener("keydown", e => {
  if (S.lightbox){ if (e.key === "Escape"){ S.lightbox = null; render(); } else if (e.key === "ArrowLeft") lbGo(-1); else if (e.key === "ArrowRight") lbGo(1); return; }
  if (e.key === "Escape" && S.newsOpen){ S.newsOpen = null; render(); return; }
  if (e.key === "Enter" && e.target.matches("tr[data-a]")) e.target.click();
});
async function uploadTermPhotos(keep){
  const photos = [...keep];
  for (const ph of S.termDraft) photos.push(await uploadImage("news", `terms/${YEAR}/${rid()}.jpg`, ph));
  return photos;
}
/* galéria: listovanie šípkami a potiahnutím prstom */
function lbGo(d){ const L = S.lightbox; if (!L || L.photos.length < 2) return; L.i = (L.i + d + L.photos.length) % L.photos.length; render(); }
let lbX = null;
document.addEventListener("touchstart", e => { lbX = S.lightbox && e.touches.length === 1 ? e.touches[0].clientX : null; }, {passive:true});
document.addEventListener("touchend", e => { if (lbX === null || !S.lightbox) return; const dx = e.changedTouches[0].clientX - lbX; lbX = null; if (Math.abs(dx) > 50){ S.lbSwiped = Date.now(); lbGo(dx < 0 ? 1 : -1); } }, {passive:true});
function run(fn){
  let r;
  try { r = fn(); } catch (err){ toast(errText(err)); render(); return; }
  if (r && typeof r.then === "function"){
    S.busy++; render();
    r.then(() => {}, err => { console.error(err); if (S.screen === "auth") S.authErr = errText(err); else toast(errText(err)); })
     .finally(() => { S.busy--; render(); });
  } else if (r !== "skip") render();
}

document.addEventListener("change", e => {
  const el = e.target;
  if (el.dataset.fk && S.form && el.type === "checkbox"){ S.form.data[el.dataset.fk] = el.checked; delete S.form.err[el.dataset.fk]; return; }
  const c = el.dataset.c; if (!c) return;
  if (c === "photo") return readFiles(el.files, a => run(async () => {
    const url = await uploadImage("avatars", `${me().uid}/${rid()}.jpg`, a[0]);
    must(await sb.from("volunteers").update({photo_url:url}).eq("id", S.me));
    await refresh(); toast("Fotka uložená");
  }));
  if (c === "draftPhotos") return readFiles(el.files, a => { const [keep, draft] = photoLists(el.dataset.k); draft.push(...a.slice(0, Math.max(0, 20 - keep.length - draft.length))); render(); });
  if (c === "st"){ S.st[el.dataset.k] = el.value; }
  if (c === "phours") return run(async () => { const v = String(el.value).replace(",", ".").trim(), h = v === "" ? null : Math.max(0, Math.min(48, parseFloat(v)));
    must(await sb.from("participations").update({hours:Number.isNaN(h) ? null : h}).eq("id", el.dataset.v)); await refresh(); toast(h == null || Number.isNaN(h) ? "Hodiny podľa termínu" : `Uložené: ${fmtH(h)}`); });
  if (c === "scanVol"){ S.scanVol = el.value || null; }
  if (c === "scanTerm"){ S.scanTerm = el.value; }
  if (c === "flt"){ S.flt[el.dataset.k] = el.value; }
  if (c === "expCol"){ const k = el.dataset.k; if (S.exportCols.has(k)) S.exportCols.delete(k); else S.exportCols.add(k); }
  if (c === "vstatus") return run(async () => { must(await sb.from("volunteers").update({status:el.value}).eq("id", S.selVol)); await refresh(); toast(`Stav zmenený na ${el.value}`); });
  if (c === "role") return run(async () => { must(await sb.from("volunteers").update({role:el.value}).eq("id", S.selVol)); await refresh(); toast(el.value === "admin" ? "Má teraz prístup do administrácie" : "Rola zmenená na dobrovoľníka"); });
  if (c === "prior") return run(async () => { must(await sb.from("volunteers").update({prior_count:Math.max(0, parseInt(el.value, 10) || 0)}).eq("id", S.selVol)); await refresh(); });
  render();
});

let notesT;
document.addEventListener("input", e => {
  const fk = e.target.dataset.fk;
  if (fk && S.form){ S.form.data[fk] = e.target.type === "checkbox" ? e.target.checked : e.target.value; delete S.form.err[fk]; return; }
  if (e.target.dataset.vn === "notes" && S.selVol){
    const v = vol(S.selVol), val = e.target.value; v.notes = val;
    const st = document.getElementById("notes-state"); if (st) st.textContent = "Ukladám…";
    clearTimeout(notesT); notesT = setTimeout(async () => {
      try { await saveAdminInfo(v, {notes:val}); const s2 = document.getElementById("notes-state"); if (s2) s2.textContent = "Uložené. Dobrovoľník poznámky nevidí."; }
      catch (err){ toast(errText(err)); }
    }, 700);
    return;
  }
  if (e.target.dataset.c === "peopleQ"){ S.peopleQ = e.target.value; render(); }
});

document.addEventListener("submit", e => {
  const f = e.target, kind = f.dataset.f; if (!kind) return;
  e.preventDefault();
  const fd = Object.fromEntries(new FormData(f));
  run(async () => {
    await handleSubmit(kind, fd, f);
    S.formReset = true;
  });
});
const numH = s => { const v = parseFloat(String(s ?? "").replace(",", ".")); return Number.isFinite(v) && v >= 0 ? Math.min(48, v) : null; };
// hodiny: zadané ručne, inak vypočítané z času („9:00 – 13:00“ → 4 h)
const termExtra = fd => ({hours:numH(fd.hours) ?? hoursFromLabel(fd.time), benefit:!!fd.benefit});
async function handleSubmit(kind, fd, f){
  {
    if (kind === "login"){
      S.authErr = null;
      const { error } = await sb.auth.signInWithPassword({email:fd.email.trim().toLowerCase(), password:fd.pass});
      if (error) throw error;
    }
    if (kind === "forgot"){
      const { error } = await sb.auth.resetPasswordForEmail(fd.email.trim().toLowerCase(), {redirectTo:location.origin + location.pathname});
      if (error) throw error;
      S.authMsg = {title:"Skontroluj si e-mail", body:`Ak u nás máš účet, poslali sme odkaz na nastavenie hesla na ${fd.email.trim()}.`};
    }
    if (kind === "newpass"){
      const { error } = await sb.auth.updateUser({password:fd.pass});
      if (error) throw error;
      S.authMode = "login"; await enterApp(); toast("Heslo zmenené");
    }
    if (kind === "newTerm"){
      const photos = await uploadTermPhotos([]);
      const row = must(await sb.from("terms").insert({kind:S.newTermType, title:fd.title.trim(), date:fd.date, time_label:fd.time.trim(), description:fd.desc.trim(), capacity:parseInt(fd.cap, 10) || 10, created_by:S.me, photos, ...termExtra(fd)}).select().single());
      S.termDraft = []; S.openTerm = row.id; f.reset(); await refresh();
      if (fd.push){ const n = await sendPush((row.kind === "shift" ? "Nová šichta: " : "Nové podujatie: ") + row.title, `${fmtShort(D(row.date))} · ${row.time_label}. Prihlás sa v aplikácii.`, {...targetOpts("term"), link:`./#termin=${row.id}`}); S.tgt = {mode:"all", help:[], when:[]}; toast(`Zverejnené. Upozornenie odišlo na ${n} ${pl(n,"zariadenie","zariadenia","zariadení")}.`); }
      else toast("Termín zverejnený");
    }
    if (kind === "editTerm"){
      const id = S.editTerm, people = [...new Set(signedList(term(id)).map(p => p.vId))], oldPhotos = term(id).photos;
      const photos = await uploadTermPhotos(S.termKeep);
      must(await sb.from("terms").update({kind:S.newTermType, title:fd.title.trim(), date:fd.date, time_label:fd.time.trim(), description:fd.desc.trim(), capacity:parseInt(fd.cap, 10) || 10, photos, ...termExtra(fd)}).eq("id", id));
      await removeNewsPhotos(oldPhotos.filter(p => !photos.includes(p)));
      S.editTerm = null; S.termKeep = []; S.termDraft = []; S.newTermType = "shift"; S.openTerm = id; await refresh();
      if (fd.notify && people.length){ const n = await sendPush(`Zmena: ${fd.title.trim()}`, `${fmtShort(D(fd.date))} · ${fd.time.trim()}. Pozri si podrobnosti v aplikácii.`, {to:people, kind:"term-change", link:`./#termin=${id}`}); toast(`Zmeny uložené. Upozornenie odišlo na ${n} ${pl(n,"zariadenie","zariadenia","zariadení")}.`); }
      else toast("Zmeny uložené");
    }
    if (kind === "comment"){
      const body = (fd.body || "").trim(); if (!body) return;
      must(await sb.from("comments").insert({[f.dataset.k === "news" ? "news_id" : "term_id"]:f.dataset.v, volunteer_id:S.me, body}));
      f.reset(); S.formReset = true; await refresh(); toast("Komentár pridaný");
    }
    if (kind === "editComment"){
      const body = (fd.body || "").trim(); if (!body) return;
      must(await sb.from("comments").update({body, edited_at:new Date().toISOString()}).eq("id", f.dataset.v));
      S.editCom = null; await refresh(); toast("Komentár upravený");
    }
    if (kind === "newPost"){
      const photos = [];
      for (const ph of S.draftPhotos) photos.push(await uploadImage("news", `${YEAR}/${rid()}.jpg`, ph));
      const post = must(await sb.from("news").insert({kind:S.newsKind, title:fd.title.trim(), body:fd.body.trim(), term_id:fd.term || null, photos, created_by:S.me}).select().single());
      S.draftPhotos = []; f.reset(); await refresh();
      if (fd.push){ const n = await sendPush(fd.title.trim(), fd.body.trim().slice(0, 120), {...targetOpts("news"), link:`./#novinka=${post.id}`}); S.tgt = {mode:"all", help:[], when:[]}; toast(`Zverejnené. Upozornenie odišlo na ${n} ${pl(n,"zariadenie","zariadenia","zariadení")}.`); }
      else toast("Príspevok zverejnený");
    }
    if (kind === "editPost"){
      const id = S.editNews, old = DB.news.find(x => x.id === id), photos = [...S.keepPhotos];
      for (const ph of S.draftPhotos) photos.push(await uploadImage("news", `${YEAR}/${rid()}.jpg`, ph));
      must(await sb.from("news").update({kind:S.newsKind, title:fd.title.trim(), body:fd.body.trim(), term_id:fd.term || null, photos}).eq("id", id));
      await removeNewsPhotos((old?.photos || []).filter(p => !photos.includes(p)));
      S.editNews = null; S.newsKind = "info"; S.keepPhotos = []; S.draftPhotos = []; f.reset(); await refresh(); toast("Zmeny uložené");
    }
    if (kind === "setPin"){ const p = partner(S.editPin); must(await sb.from("partner_pins").upsert({partner_id:p.id, pin:fd.pin})); S.editPin = null; S.showPins[p.id] = true; await refresh(); toast(`PIN pre ${p.name} zmenený`); }
    if (kind === "newBenefit" || kind === "editBenefit"){
      let group = null;
      if (fd.upgrade){ const base = DB.benefits.find(b => b.id === fd.upgrade); group = base.group || ("g-" + rid().slice(0, 8));
        if (!base.group) must(await sb.from("benefits").update({group_key:group}).eq("id", base.id)); }
      else if (kind === "editBenefit") group = DB.benefits.find(b => b.id === S.editBenefit)?.group || null;
      const row = {tier:parseInt(fd.tier, 10), partner_id:fd.pid, title:fd.what.trim(), max_uses:fd.max ? parseInt(fd.max, 10) : null,
        group_key:group, online_url:(fd.url || "").trim() || null, online_code:(fd.code || "").trim() || null};
      if (kind === "editBenefit"){ must(await sb.from("benefits").update(row).eq("id", S.editBenefit)); S.editBenefit = null; await refresh(); toast("Benefit uložený"); }
      else { must(await sb.from("benefits").insert(row)); await refresh(); toast("Benefit pridaný. Dobrovoľníci ho uvidia hneď."); }
    }
    if (kind === "newPartner"){
      const p = must(await sb.from("partners").insert({name:fd.name.trim(), place:(fd.where || "").trim()}).select().single()), pin = genPin();
      must(await sb.from("partner_pins").insert({partner_id:p.id, pin})); f.reset(); await refresh(); S.showPins[p.id] = true; toast(`Partner pridaný. PIN: ${pin}`);
    }
    if (kind === "addTag"){ const v = vol(S.selVol), t = fd.tag.trim(); if (t && !v.tags.includes(t)) await saveAdminInfo(v, {tags:[...v.tags, t]}); }
    if (kind === "manualPart"){
      const before = yearCount(S.selVol);
      must(await sb.from("participations").insert({volunteer_id:S.selVol, term_id:null, label:fd.label.trim(), date:fd.date, status:"confirmed", source:"manual", decided_at:new Date().toISOString(), hours:numH(fd.hours)}));
      await refresh(); toast("Účasť pridaná"); notifyConfirm(S.selVol, fd.label.trim(), before);
    }
  }
}

/* ---------- boot ---------- */
S.flt = F0();
S.exportCols = new Set(EXP.filter(c => c[3]).map(c => c[0]));

/* odkaz z push upozornenia: #termin=ID, #novinka=ID, #benefity, #hra, #domov */
function openLink(hash){
  const m = String(hash || "").match(/#(termin|novinka|benefity|hra|domov)(?:=([\w-]+))?/); if (!m || !S.me) return false;
  const [, k, id] = m;
  Object.assign(S, {screen:"vol", lightbox:null, rxOpen:null, rxWho:null});
  if (k === "termin" && term(id)){ S.vtab = "terms"; S.newsOpen = null; S.termOpen = id; }
  else if (k === "novinka" && DB.news.some(n => n.id === id)){ S.vtab = "home"; S.termOpen = null; S.newsOpen = id; }
  else { S.newsOpen = null; S.termOpen = null; S.vtab = {benefity:"benefits", hra:"game"}[k] || "home"; }
  if (location.hash.startsWith("#" + k)) history.replaceState(null, "", location.pathname + location.search);
  toTop(); return true;
}
// aplikácia už je otvorená a používateľ ťukne na upozornenie – service worker pošle odkaz
navigator.serviceWorker?.addEventListener("message", e => {
  if (e.data?.type !== "open") return;
  const go = () => { if (openLink(e.data.link)) render(); };
  if (Date.now() - lastLoad > 5000) refresh().then(go, go); else go();
});
async function enterApp(){
  const m = await loadMe();
  if (!m){ S.screen = "auth"; S.authErr = "K tomuto účtu sme nenašli profil dobrovoľníka. Napíš nám prosím."; await sb.auth.signOut(); return; }
  S.me = m.id; S.isAdmin = m.role === "admin";
  await refresh();
  await swReady; await autoPush();
  if (S.authMode === "newpass") return;
  if (S.screen !== "vol" && S.screen !== "admin") S.screen = S.isAdmin && location.hash === "#admin" ? "admin" : "vol";
  openLink(location.hash);
  if (!me().gdprAt) openForm("complete", S.me);
}

// odkaz z e-mailu: obnova hesla alebo neplatný/expirovaný odkaz (zistíme skôr, než Supabase adresu vyčistí)
{
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.get("type") === "recovery"){ S.screen = "auth"; S.authMode = "newpass"; }
  else if (h.get("error_code") || h.get("error")){
    S.authErr = /expired/i.test(h.get("error_code") + h.get("error_description")) ? "Odkaz z e-mailu už neplatí alebo bol použitý. Požiadaj o nový." : "Odkaz z e-mailu sa nepodarilo použiť. Skús to znova.";
    history.replaceState(null, "", location.pathname + location.search);
  }
}
let booted = false;
sb.auth.onAuthStateChange((event, session) => {
  if (event === "PASSWORD_RECOVERY"){ S.screen = "auth"; S.authMode = "newpass"; render(); return; }
  if (event === "SIGNED_OUT" || !session){
    Object.assign(S, {screen:"auth", authMode:"login", me:null, isAdmin:false, form:null, selVol:null, exportOpen:false, voucher:null});
    render(); return;
  }
  if ((event === "SIGNED_IN" || event === "INITIAL_SESSION") && S.authMode !== "newpass" && (!booted || !S.me)){
    booted = true;
    setTimeout(() => run(async () => { await enterApp(); }), 0);
  }
});
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && S.me && Date.now() - lastLoad > 60000 && !S.busy) run(() => refresh());
});
const swReady = initPush(); swReady.then(() => render());
render();
