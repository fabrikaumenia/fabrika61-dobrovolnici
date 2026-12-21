/* Fabrika 61 – aplikácia pre dobrovoľníkov
   Jeden ES modul bez build kroku. Dáta sú v Supabase, stránka je statická. */
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm";
import { CFG } from "./config.js?v=21c0d7fb";

const sb = createClient(CFG.supabaseUrl, CFG.supabaseKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "implicit" },
});

/* ---------- constants & helpers ---------- */
const now0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
let TODAY = now0();
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
let TODAY_ISO = iso(TODAY), YEAR = TODAY.getFullYear(), MONTH = TODAY.getMonth();
const DAYS = ["ne","po","ut","st","št","pi","so"];
const MONTHS = ["jan","feb","mar","apr","máj","jún","júl","aug","sep","okt","nov","dec"];
const MONTHS_LOC = ["januári","februári","marci","apríli","máji","júni","júli","auguste","septembri","októbri","novembri","decembri"];
const THRESH = [0,3,5,7,9];

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const D = s => new Date(String(s).slice(0, 10) + "T00:00:00");
const fmtShort = d => `${DAYS[d.getDay()]} ${d.getDate()}. ${MONTHS[d.getMonth()]}`;
const fmtNum = d => `${d.getDate()}. ${d.getMonth()+1}. ${d.getFullYear()}`;
const pl = (n, one, few, many) => n === 1 ? one : (n >= 2 && n <= 4 ? few : many);
const sichty = n => `${n} ${pl(n,"dobrodružstvo","dobrodružstvá","dobrodružstiev")}`;
const initials = v => ((v.first || "")[0] || "") + ((v.last || "")[0] || "");
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const MONTHS_FULL = ["január","február","marec","apríl","máj","jún","júl","august","september","október","november","december"];
const fmtH = h => { const x = Math.round((+h || 0) * 10) / 10; return String(x).replace(".", ",") + " h"; };
// „9:00 – 13:00“ → 4, cez polnoc „19:00 – 2:00“ → 7
const hoursFromLabel = s => { const m = /(\d{1,2})[:.](\d{2})\D+(\d{1,2})[:.](\d{2})/.exec(s || ""); if (!m) return null; let d = (+m[3] * 60 + +m[4]) - (+m[1] * 60 + +m[2]); if (d <= 0) d += 1440; return d > 0 && d <= 1440 ? Math.round(d / 6) / 10 : null; };

const I = {
  home:'<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  cal:'<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  gift:'<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M5 12v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  check:'<path d="M5 12.5 10 17 19 7"/>',
  x:'<path d="M6 6l12 12M18 6 6 18"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  trash:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13M9 7V4h6v3"/>',
  camera:'<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>',
  scan:'<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16"/>',
  chev:'<path d="m9 6 6 6-6 6"/>',
  out:'<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 8l-4 4 4 4M6 12h10"/>',
  grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  people:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c1-3.5 3.5-5.5 6.5-5.5s5.5 2 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5c1.8.7 3 2.6 3.5 5.5"/>',
  news:'<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M7 9h10M7 13h10M7 17h6"/>',
  pen:'<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  smile:'<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01"/>',
  chat:'<path d="M20 15a2 2 0 0 1-2 2H8l-4 4V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2z"/>',
  bell:'<path d="M6 16v-5a6 6 0 1 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
  list:'<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  chevl:'<path d="m15 6-6 6 6 6"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  chart:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  game:'<rect x="2.5" y="7" width="19" height="11" rx="4"/><path d="M7 10.5v4M5 12.5h4"/><circle cx="15.5" cy="11.5" r=".6"/><circle cx="18" cy="13.5" r=".6"/>',
  play:'<path d="M8 5.5v13l10.5-6.5z"/>',
  trophy:'<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4.5v1.5A3 3 0 0 0 8 10.5M16 6h3.5v1.5a3 3 0 0 1-3.5 3M12 13v4M8 20h8M9.5 17h5v3h-5z"/>',
  shield:'<path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6z"/>',
};
const ico = (n, cls = "ico") => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
const logo = (variant = "outline") => `<svg viewBox="${variant === "outline" ? "0 0 260 110" : "0 0 258 106"}" role="img" aria-label="Fabrika 61"><use href="#logo-${variant}"/></svg>`;

/* ---------- state ---------- */
const DB = {game:[], vols:[], terms:[], parts:[], partners:[], benefits:[], uses:[], news:[], comments:[], reactions:[], counts:{}, vom:[]};
const S = {
  screen:"loading", authMode:"login", authMsg:null, authErr:null, me:null, isAdmin:false,
  vtab:"home", termView:"upcoming", termFilter:"all",
  atab:"overview", openTerm:null, confirmDel:null, selVol:null, peopleQ:"",
  scanVol:null, scanTerm:null, newsKind:"info", newTermType:"shift", draftPhotos:[],
  pushOn:false, pushAsk:false, pushIosHint:false, toast:null, busy:0, tgt:{mode:"all", help:[], when:[]},
  form:null, flt:null, sort:{k:"year", dir:-1}, showFilters:false, exportOpen:false, exportKind:"vols", exportCols:null, copyText:null,
  termLayout:(() => { try { return localStorage.getItem("f61-term-layout") || "list"; } catch (e){ return "list"; } })(), calMonth:null, calDay:null, termOpen:null, homeMore:{}, newsOpen:null, lightbox:null, editNews:null, keepPhotos:[], editCom:null, termKeep:[], termDraft:[],
  st:{period:"year", from:"", to:"", type:"all", benefit:"all", by:"terms"},
  voucher:null, pin:"", pinErr:null, lockUntil:{}, justUsed:null, showPins:{}, editPin:null, editTerm:null, editBenefit:null,
};

/* ---------- data layer: Supabase rows <-> app objects ---------- */
const FORM_MAP = [["first","first_name"],["last","last_name"],["nick","nick"],["bday","birthday"],["city","city"],["phone","phone"],["age","age_group"],
  ["when","avail_days"],["whenOther","avail_days_other"],["part","day_parts"],["partOther","day_parts_other"],["freq","contact_freq"],["freqOther","contact_freq_other"],
  ["channel","channels"],["channelOther","channels_other"],["social","social_link"],["help","help_forms"],["helpOther","help_other"],["hobby","hobbies"],
  ["hobbyOther","hobbies_other"],["ideas","benefit_ideas"],["source","sources"],["sourceOther","sources_other"],["photoOk","photo_consent"]];
const ARR_FIELDS = new Set(["when","part","freq","channel","help","hobby","source"]);

function vFromRow(r){
  const v = {id:r.id, uid:r.user_id, code:r.code, email:r.email, photo:r.photo_url || null, status:r.status, role:r.role, prior:r.prior_count || 0,
    origin:r.origin || "", registered:(r.created_at || "").slice(0, 10), since:+(r.created_at || "0").slice(0, 4),
    gdprAt:r.gdpr_consent_at ? r.gdpr_consent_at.slice(0, 10) : "", tags:[], notes:"", pushEnabled:r.push_enabled !== false, gamePush:r.game_push !== false};
  for (const [a, b] of FORM_MAP) v[a] = ARR_FIELDS.has(a) ? (r[b] || []) : a === "photoOk" ? !!r[b] : (r[b] ?? "");
  return v;
}
const toRow = d => Object.fromEntries(FORM_MAP.map(([a, b]) => [b, ARR_FIELDS.has(a) ? (d[a] || []) : a === "photoOk" ? !!d[a] : (String(d[a] ?? "").trim() || (a === "last" ? "" : null))]));
const tFromRow = r => ({id:r.id, type:r.kind, title:r.title, date:r.date, time:r.time_label, desc:r.description, cap:r.capacity, benefit:r.benefit !== false, hours:r.hours == null ? null : +r.hours, photos:r.photos || []});
const pFromRow = r => ({id:r.id, vId:r.volunteer_id, termId:r.term_id, label:r.label, date:r.date, status:r.status, source:r.source, hours:r.hours == null ? null : +r.hours});
const uFromRow = r => ({id:r.id, vId:r.volunteer_id, bId:r.benefit_id, pid:r.partner_id, at:r.used_at.slice(0, 10), time:new Date(r.used_at).toTimeString().slice(0, 5), year:r.year});
const nFromRow = r => ({id:r.id, kind:r.kind, title:r.title, body:r.body, date:r.created_at.slice(0, 10), photos:r.photos || [], termId:r.term_id});

function must(res){ if (res.error) throw res.error; return res.data; }

async function loadMe(){
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return null;
  const row = must(await sb.from("volunteers").select("*").eq("user_id", user.id).maybeSingle());
  return row ? vFromRow(row) : null;
}

let lastLoad = 0;
async function loadData(){
  const admin = S.isAdmin;
  const q = await Promise.all([
    sb.from("terms").select("*").order("date"),
    sb.from("participations").select("*"),
    sb.from("partners").select("id,name,place").order("created_at"),
    sb.from("benefits").select("*").eq("active", true).order("tier").order("created_at"),
    sb.from("benefit_uses").select("*"),
    sb.from("news").select("*").order("created_at", {ascending:false}).limit(60),
    admin ? sb.from("volunteers").select("*").order("last_name") : sb.from("volunteers").select("*").eq("id", S.me),
    admin ? sb.from("volunteer_admin").select("*") : Promise.resolve({data:[]}),
    admin ? sb.from("partner_pins").select("*") : Promise.resolve({data:[]}),
    sb.rpc("term_counts"),
    sb.rpc("month_leaders"),
    admin ? sb.from("push_subscriptions").select("volunteer_id") : Promise.resolve({data:[]}),
    sb.rpc("comments_feed"),
    sb.rpc("reactions_feed"),
    loadGame().catch(e => console.warn("game", e)), // hra nesmie zablokovať načítanie aplikácie
  ]);
  const [terms, parts, partners, benefits, uses, news, vols, vadmin, pins, counts, vom, subs, comments, reactions] = q.slice(0, 14).map(must);
  DB.reactions = reactions.map(r => ({newsId:r.news_id, vId:r.volunteer_id, emoji:r.emoji, at:r.created_at, name:`${r.first_name || ""} ${r.last_name || ""}`.trim()}));
  DB.comments = comments.map(r => ({id:r.id, newsId:r.news_id, termId:r.term_id, vId:r.volunteer_id, body:r.body, at:r.created_at, edited:r.edited_at || null,
    author:{id:r.volunteer_id, first:r.first_name, last:r.last_name, nick:r.nick, photo:r.photo_url}}));
  DB.subs = subs.reduce((m, s) => (m[s.volunteer_id] = (m[s.volunteer_id] || 0) + 1, m), {});
  DB.terms = terms.map(tFromRow);
  DB.parts = parts.map(pFromRow);
  const pinMap = Object.fromEntries(pins.map(p => [p.partner_id, p.pin]));
  DB.partners = partners.map(p => ({id:p.id, name:p.name, where:p.place, pin:pinMap[p.id] || ""}));
  DB.benefits = benefits.map(b => ({id:b.id, tier:b.tier, pid:b.partner_id, what:b.title, group:b.group_key || null, max:b.max_uses || null, url:b.online_url || "", code:b.online_code || ""}));
  DB.uses = uses.map(uFromRow);
  DB.news = news.map(nFromRow);
  const vaMap = Object.fromEntries(vadmin.map(a => [a.volunteer_id, a]));
  DB.vols = vols.map(r => { const v = vFromRow(r); const a = vaMap[v.id]; if (a){ v.tags = a.tags || []; v.notes = a.notes || ""; } return v; });
  DB.counts = Object.fromEntries(counts.map(c => [c.term_id, c.signed]));
  DB.vom = vom.map(r => ({v:{id:r.volunteer_id, first:r.first_name, last:r.last_name, nick:r.nick, photo:r.photo_url}, n:r.n}));
  lastLoad = Date.now();
}

async function refresh(){ TODAY = now0(); TODAY_ISO = iso(TODAY); YEAR = TODAY.getFullYear(); MONTH = TODAY.getMonth(); await loadData(); }

/* image helpers */
function readFiles(files, cb){
  const list = Array.from(files || []).slice(0, 8); if (!list.length) return;
  Promise.all(list.map(f => new Promise(res => {
    const r = new FileReader();
    r.onload = () => { const img = new Image(); img.onload = () => {
      const s = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement("canvas");
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      res(c.toDataURL("image/jpeg", .85)); }; img.onerror = () => res(null); img.src = r.result; };
    r.onerror = () => res(null);
    r.readAsDataURL(f); }))).then(arr => cb(arr.filter(Boolean)));
}
const dataUrlToBlob = u => fetch(u).then(r => r.blob());
async function uploadImage(bucket, path, dataUrl){
  const blob = await dataUrlToBlob(dataUrl);
  must(await sb.storage.from(bucket).upload(path, blob, {contentType:"image/jpeg", upsert:false}));
  return sb.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}
/* zmaže súbory odstránených fotiek z úložiska (chyba nevadí) */
async function removeNewsPhotos(urls){
  const paths = urls.map(u => (String(u).split("/object/public/news/")[1] || "").split("?")[0]).filter(Boolean);
  if (paths.length) try { await sb.storage.from("news").remove(paths); } catch (e){}
}
const rid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));

/* push notifications */
const b64ToU8 = s => { const p = "=".repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(b, c => c.charCodeAt(0)); };
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent);
const isStandalone = () => window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
let swReg = null;
async function initPush(){
  if (!("serviceWorker" in navigator)) return;
  try {
    swReg = await navigator.serviceWorker.register("./sw.js");
    const sub = await swReg.pushManager?.getSubscription();
    S.pushOn = !!sub;
  } catch (e) { console.warn("SW", e); }
}
const pushSupported = () => !!swReg && "PushManager" in window && "Notification" in window;
async function subscribeDevice(){
  let sub = await swReg.pushManager.getSubscription();
  if (!sub) sub = await swReg.pushManager.subscribe({userVisibleOnly:true, applicationServerKey:b64ToU8(CFG.vapidPublicKey)});
  const j = sub.toJSON();
  must(await sb.from("push_subscriptions").upsert({volunteer_id:S.me, endpoint:j.endpoint, p256dh:j.keys.p256dh, auth:j.keys.auth}, {onConflict:"endpoint"}));
  S.pushOn = true; S.pushAsk = false;
}
// Po prihlásení: upozornenia sú predvolene zapnuté. Ak už prehliadač dovolil, prihlási zariadenie potichu; inak ponúkne tlačidlo.
async function autoPush(){
  const m = vol(S.me); S.pushAsk = false;
  if (!m || !m.pushEnabled) { S.pushOn = false; return; }
  if (!pushSupported()){ S.pushIosHint = isIOS && !isStandalone(); return; }
  if (Notification.permission === "granted"){ try { await subscribeDevice(); } catch (e){ console.warn(e); } return; }
  if (Notification.permission === "default"){ let dismissed = false; try { dismissed = localStorage.getItem("f61-push-later") === "1"; } catch (e){} S.pushAsk = !dismissed; }
}
async function enablePush(){
  if (!pushSupported()){
    throw new Error(isIOS && !isStandalone() ? "ios-home" : "unsupported");
  }
  if (!vol(S.me).pushEnabled){ must(await sb.from("volunteers").update({push_enabled:true}).eq("id", S.me)); vol(S.me).pushEnabled = true; }
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error("denied");
  await subscribeDevice();
}
async function disablePush(){
  must(await sb.from("volunteers").update({push_enabled:false}).eq("id", S.me)); vol(S.me).pushEnabled = false;
  const sub = await swReg?.pushManager?.getSubscription();
  if (sub){ await sb.from("push_subscriptions").delete().eq("endpoint", sub.endpoint); await sub.unsubscribe(); }
  S.pushOn = false;
}
async function sendPush(title, body, opts = {}){
  const { data, error } = await sb.functions.invoke("send-push", {body:{title, body, ...opts}});
  if (error) throw error;
  return data?.sent ?? 0;
}

function errText(e){
  const m = String(e?.message || e || "");
  if (/v deň termínu/i.test(m)) return "Účasť sa dá potvrdiť až v deň termínu.";
  if (/Invalid login credentials/i.test(m)) return "Nesprávny e-mail alebo heslo.";
  if (/already registered|already been registered/i.test(m)) return "Tento e-mail už je registrovaný. Prihlás sa, alebo si obnov heslo.";
  if (/Email not confirmed/i.test(m)) return "E-mail ešte nie je potvrdený. Klikni na odkaz v e-maile, ktorý sme ti poslali po registrácii. Ak ho nenájdeš, pošli si prihlasovací odkaz.";
  if (/rate limit|too many/i.test(m)) return "Príliš veľa pokusov. Skús to o pár minút.";
  if (/Error sending .*email|sending (recovery|magic link|confirmation)/i.test(m)) return "E-mail sa nepodarilo odoslať. Skús to neskôr alebo nám napíš na dobrovolnici@fabrikaumenia.sk.";
  if (/session missing|session_not_found|refresh token/i.test(m)) return "Odkaz z e-mailu už neplatí. Požiadaj o nové heslo znova.";
  if (/should be different from the old/i.test(m)) return "Nové heslo musí byť iné ako to staré.";
  if (/Password should be/i.test(m)) return "Heslo musí mať aspoň 8 znakov.";
  if (/Failed to fetch|NetworkError|network/i.test(m)) return "Chýba pripojenie na internet. Skús to znova.";
  if (/duplicate key/i.test(m)) return "Taký záznam už existuje.";
  if (/row-level security|permission denied|forbidden/i.test(m)) return "Na túto akciu nemáš oprávnenie.";
  if (m === "ios-home") return "Na iPhone najprv pridaj aplikáciu na plochu: v Safari ťukni na Zdieľať a zvoľ Pridať na plochu. Potom ju otvor z plochy.";
  if (m === "unsupported") return "Tento prehliadač upozornenia nepodporuje.";
  if (m === "denied") return "Upozornenia sú v nastaveniach prehliadača zakázané.";
  return "Niečo sa nepodarilo: " + m;
}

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

/* ---------- intake form (same questions as the Google form) ---------- */
const OPT = {
  age:["15 – 18","19 – 25","26 – 30","31 – 45","46 – 60","60 +"],
  when:["Pracovné dni","Víkendy"],
  part:["Doobeda","Poobede","Večer","Celý deň"],
  freq:["Vždy, keď budete potrebovať pomoc","Iba keď je urgentná potreba","Raz za mesiac","Iba na veľké projekty"],
  channel:["E-mail","SMS","Facebook","Instagram","TikTok"],
  help:["Manuálne práce","Technika (svetlá, zvuk)","Grafika","Foto / video","Produkcia","Práca s ľuďmi","Sociálne siete / marketing","Finančne cez zbierky","Fundraising","Remeslá"],
  hobby:["Umenie a kultúra","Šport a pohyb","Vzdelávanie a osobný rozvoj","Aktivizmus a komunitné aktivity","Tvorivé handmade hobby","Priatelia, zábava","Cestovanie"],
  source:["Kamaráti, rodina, známi","Škola","Facebook","TikTok","Instagram"],
  status:["Nový","Aktívny","Neaktívny","Bývalý"],
};
const LONG = {"Manuálne práce":"Manuálne práce: zametanie, upratovanie, vynášanie vecí, čistenie"};
const STATUS_PILL = {"Nový":"p-accent","Aktívny":"p-good","Neaktívny":"p-muted","Bývalý":"p-bad"};
const MULTI = ["when","part","freq","channel","help","hobby","source"];
const STEPS = [
  {t:"Osobné údaje", req:["first","last","bday","city","email","phone","age"]},
  {t:"Dostupnosť", req:["when","part","freq","channel"]},
  {t:"Ako pomôžeš", req:["help"]},
  {t:"Záujmy a súhlas", req:["hobby","source"]},
];
const GDPR_TEXT = "Súhlasím so spracovaním svojich osobných údajov uvedených v tomto dotazníku pre účely evidencie dobrovoľníkov a komunikácie v rámci občianskeho združenia Fabrika Umenia, v súlade s GDPR.";
const blankVol = () => ({first:"",last:"",nick:"",bday:"",city:"",email:"",phone:"",age:"",when:[],whenOther:"",part:[],partOther:"",freq:[],freqOther:"",
  channel:[],social:"",channelOther:"",help:[],helpOther:"",hobby:[],hobbyOther:"",ideas:"",source:[],sourceOther:"",photoOk:false,gdpr:false,pass:""});
const withOther = (v, k) => [...(v[k] || []), ...(v[k + "Other"] ? [v[k + "Other"]] : [])];
const channelText = v => [...withOther(v,"channel"), v.social].filter(Boolean).join(", ");
const needsSocial = d => d.channel.some(c => ["Facebook","Instagram","TikTok"].includes(c));

function openForm(mode, vId){
  const src = vId ? vol(vId) : null;
  S.form = {mode, step:0, vId:vId || null, err:{}, data:Object.assign(blankVol(), src ? JSON.parse(JSON.stringify(src)) : {})};
  const d = S.form.data, bp = /(\d{1,2})\s*\.\s*(\d{1,2})\s*\.?\s*(\d{4})?/.exec(d.bday || "");
  Object.assign(d, {bdD:bp ? String(+bp[1]) : "", bdM:bp ? String(+bp[2]) : "", bdY:bp?.[3] || ""});
}
const AGE_GROUPS = [[15,18,"15 – 18"],[19,25,"19 – 25"],[26,30,"26 – 30"],[31,45,"31 – 45"],[46,60,"46 – 60"],[61,200,"60 +"]];
function ageOf(d){ const y = +d.bdY, m = +d.bdM, dd = +d.bdD; if (!y || !m || !dd) return null;
  let a = TODAY.getFullYear() - y; if (TODAY.getMonth() + 1 < m || (TODAY.getMonth() + 1 === m && TODAY.getDate() < dd)) a--; return a; }
// dátum narodenia z troch výberov: „21. 7. 1990“ (rok môže chýbať pri starších záznamoch)
function composeBday(d){
  if (!d.bdD && !d.bdM && !d.bdY) return;
  d.bday = d.bdD && d.bdM ? `${d.bdD}. ${d.bdM}.${d.bdY ? " " + d.bdY : ""}` : "";
  const a = ageOf(d), g = a != null && AGE_GROUPS.find(([lo, hi]) => a >= lo && a <= hi);
  if (g && !d.age) d.age = g[2];
}
function validateStep(i){
  const F = S.form, d = F.data, err = {};
  const lax = F.mode.startsWith("admin");
  if (i === 0) composeBday(d);
  for (const k of STEPS[i].req){
    if (lax && !["first","last","email"].includes(k)) continue;
    if (MULTI.includes(k)){ if (!d[k].length && !String(d[k + "Other"] || "").trim()) err[k] = "Vyber aspoň jednu možnosť."; }
    else if (!String(d[k] || "").trim()) err[k] = "Toto pole je povinné.";
  }
  if (i === 0){
    if (d.email && !/^\S+@\S+\.\S+$/.test(d.email.trim())) err.email = "Skontroluj e-mailovú adresu.";
    const yearReq = ["register","complete"].includes(F.mode);
    if (err.bday || ((d.bdD || d.bdM || d.bdY) && (!d.bdD || !d.bdM))) err.bday = "Vyber deň a mesiac narodenia.";
    else if (d.bdD && d.bdM && new Date(+d.bdY || 2000, +d.bdM - 1, +d.bdD).getDate() !== +d.bdD) err.bday = "Taký dátum neexistuje. Skontroluj deň a mesiac.";
    else if (yearReq && !d.bdY) err.bday = "Vyber aj rok narodenia.";
    if (d.phone && d.phone.replace(/\D/g,"").length < 9) err.phone = "Skontroluj telefónne číslo.";
    if (F.mode === "register" && String(d.pass || "").length < 8) err.pass = "Heslo musí mať aspoň 8 znakov.";
  }
  if (i === 3 && ["register","admin-new","complete"].includes(F.mode) && !d.gdpr) err.gdpr = "Bez súhlasu nemôžeme údaje evidovať.";
  F.err = err;
  return !Object.keys(err).length;
}
const fErr = k => S.form.err[k] ? `<p class="ferr" role="alert">${esc(S.form.err[k])}</p>` : "";
function fText(k, label, o = {}){
  const v = S.form.data[k] ?? "";
  const attrs = `id="f-${k}" data-fk="${k}" ${o.dis ? "disabled" : ""} ${o.type ? `type="${o.type}"` : ""} ${o.ph ? `placeholder="${esc(o.ph)}"` : ""} ${o.ac ? `autocomplete="${o.ac}"` : ""} ${o.im ? `inputmode="${o.im}"` : ""}`;
  return `<div class="field"><label for="f-${k}">${label}${o.req ? ' <span aria-hidden="true">*</span>' : ""}</label>
    ${o.area ? `<textarea class="input" ${attrs}>${esc(v)}</textarea>` : `<input class="input" ${attrs} value="${esc(v)}">`}${fErr(k)}</div>`;
}
function fBday(){
  const F = S.form, d = F.data, req = !F.mode.startsWith("admin");
  const sel = (k, ph, list) => `<select class="input" id="f-${k}" data-fk="${k}" aria-label="${ph}"><option value="">${ph}</option>${list.map(([v, l]) => `<option value="${v}" ${String(d[k]) === String(v) ? "selected" : ""}>${l}</option>`).join("")}</select>`;
  const years = Array.from({length:95}, (_, i) => YEAR - 8 - i).map(y => [y, y]);
  return `<div class="field"><label for="f-bdD">Dátum narodenia${req ? ' <span aria-hidden="true">*</span>' : ""}</label>
    <div class="bday">${sel("bdD", "Deň", Array.from({length:31}, (_, i) => [i + 1, i + 1]))}${sel("bdM", "Mesiac", MONTHS_FULL.map((m, i) => [i + 1, m]))}${sel("bdY", "Rok", years)}</div>${fErr("bday")}</div>`;
}
function fChips(k, label, opts, o = {}){
  const d = S.form.data, multi = MULTI.includes(k);
  return `<fieldset class="fset"><legend>${label}${o.req ? ' <span aria-hidden="true">*</span>' : ""}</legend>
    ${multi ? `<p class="muted fs13">Môžeš vybrať viac možností.</p>` : ""}
    <div class="chips">${opts.map(x => { const on = multi ? d[k].includes(x) : d[k] === x;
      return `<button type="button" class="chip ${on ? "on" : ""}" aria-pressed="${on}" data-a="fchip" data-k="${k}" data-v="${esc(x)}">${on ? ico("check") : ""}${esc(LONG[x] || x)}</button>`; }).join("")}</div>
    ${multi ? `<input class="input" id="f-${k}Other" data-fk="${k}Other" value="${esc(d[k + "Other"])}" placeholder="${esc(o.otherPh || "Iné")}" aria-label="${esc(label)}: iné">` : ""}
    ${o.extra || ""}${fErr(k)}</fieldset>`;
}

// registrácia: človek už má účet (podľa e-mailu alebo telefónu)
function existsBox(F){
  const x = F.exists, byMail = x.by === "email";
  return `<section class="dupbox" role="alert" style="margin-top:0"><div class="row" style="gap:8px">${ico("user")}<b>Vyzerá to, že už u nás máš účet</b></div>
    <p class="fs13" style="margin:6px 0 12px">${byMail ? `E-mail <b>${esc(F.data.email.trim())}</b> už má účet v aplikácii. Prihlás sa ním. Ak si nepamätáš heslo, nastav si nové.`
      : `Telefónne číslo <b>${esc(F.data.phone)}</b> už patrí účtu${x.hint ? ` s e-mailom <b>${esc(x.hint)}</b>` : ""}. Prihlás sa ${x.hint ? "týmto e-mailom" : "e-mailom, ktorý si použil/a pri registrácii"}. Ak si nepamätáš heslo, nastav si nové.`}</p>
    <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn btn-primary btn-sm" data-a="regLogin" data-v="login">Prihlásiť sa</button><button class="btn btn-ghost btn-sm" data-a="regLogin" data-v="forgot">Zabudnuté heslo</button></div>
    ${byMail ? "" : `<button class="linkbtn" style="margin-top:10px" data-a="regAnyway">Nie som to ja, pokračovať v registrácii</button>`}
  </section>`;
}

function renderForm(){
  const F = S.form, d = F.data, i = F.step, last = i === STEPS.length - 1, reg = F.mode === "register";
  const heads = {register:"Registrácia dobrovoľníka", self:"Moje údaje", complete:"Doplň svoje údaje", "admin-new":"Nový dobrovoľník", "admin-edit":`Upraviť: ${esc(d.first)} ${esc(d.last)}`};
  let body = "";
  if (i === 0) body = `
    ${reg ? `<p class="muted">Vitaj! Ak si sa dostal/a až sem, chceš nám pomôcť so starou baťovskou fabrikou č. 61 a to nás veľmi teší. Dotazník vyplníš len raz a zaberie asi 5 minút.</p>` : ""}
    ${F.mode === "admin-new" ? `<p class="muted">Na prepis papierového formulára alebo pre niekoho, kto nemá smartfón. Ak sa neskôr prihlási odkazom na tento e-mail, záznam sa mu automaticky priradí.</p>` : ""}
    ${F.mode === "complete" ? `<p class="muted">Vitaj! Kým začneš, doplň nám prosím pár údajov. Dotazník vyplníš len raz a zaberie asi 5 minút.</p>` : ""}
    <div class="grid2">${fText("first","Meno",{req:1, ac:"given-name"})}${fText("last","Priezvisko",{req:1, ac:"family-name"})}</div>
    ${fText("nick","Prezývka alebo preferované oslovenie",{ph:"Nepovinné"})}
    ${fBday()}
    ${fText("city","Mesto, kde bývaš",{req:1, ac:"address-level2"})}
    ${fText("email","E-mail, cez ktorý ti môžeme písať",{req:1, type:"email", ac:"email", dis:["self","complete"].includes(F.mode) || (F.mode === "admin-edit" && !!vol(F.vId)?.uid)})}
    ${fText("phone","Telefónne číslo",{req:1, type:"tel", ac:"tel", im:"tel"})}
    ${fChips("age","Veková kategória",OPT.age,{req:1})}
    ${reg ? fText("pass","Heslo do aplikácie",{req:1, type:"password", ph:"Aspoň 8 znakov", ac:"new-password"}) : ""}`;
  if (i === 1) body = `
    ${reg && F.known ? `<p class="note">Už ťa máme v evidencii. Po dokončení registrácie ťa prepojíme s tvojím doterajším profilom a účasťami.</p>` : ""}
    ${fChips("when","Kedy nám vieš pomáhať?",OPT.when,{req:1})}
    ${fChips("part","V tie dni môžeš skôr",OPT.part,{req:1})}
    ${fChips("freq","Ako často chceš byť oslovený/á?",OPT.freq,{req:1})}
    ${fChips("channel","Aká forma komunikácie ti vyhovuje?",OPT.channel,{req:1, extra: needsSocial(d) ? `<div style="margin-top:4px">${fText("social","Odkaz na tvoj profil",{ph:"napr. instagram.com/tvojemeno"})}</div>` : ""})}`;
  if (i === 2) body = `
    ${fChips("help","Akou formou nám vieš alebo chceš pomáhať?",OPT.help,{req:1, otherPh:"Iné, alebo aké remeslo (napr. tesár, krajčírka)"})}`;
  if (i === 3){
    const fresh = reg || F.mode === "admin-new" || F.mode === "complete";
    body = `
    ${fChips("hobby","Čomu sa rád/rada venuješ vo voľnom čase?",OPT.hobby,{req:1})}
    ${fText("ideas","Aké benefity alebo motivácie by ťa potešili?",{area:1, ph:"Nepovinné"})}
    ${fChips("source","Ako si sa o nás dozvedel/a?",OPT.source,{req:1})}
    <div class="stack" style="gap:10px">
      ${fresh ? `<label class="check"><input type="checkbox" id="f-gdpr" data-fk="gdpr" ${d.gdpr ? "checked" : ""}><span>${F.mode === "admin-new" ? "Dobrovoľník udelil súhlas so spracovaním osobných údajov, napríklad podpisom papierového formulára." : esc(GDPR_TEXT)} *</span></label>${fErr("gdpr")}`
        : `<p class="muted fs13">Súhlas so spracovaním údajov udelený ${d.gdprAt ? fmtNum(D(d.gdprAt)) : ""}.</p>`}
      <label class="check"><input type="checkbox" id="f-photoOk" data-fk="photoOk" ${d.photoOk ? "checked" : ""}><span>Súhlasím, že ma Fabrika môže zachytiť na fotkách z podujatí. Nepovinné.</span></label>
    </div>`;
  }
  const doneLabel = reg ? "Vytvoriť účet" : F.mode === "admin-new" ? "Pridať dobrovoľníka" : F.mode === "complete" ? "Hotovo" : "Uložiť zmeny";
  return `<div class="stack-lg" id="form-top">
    <div class="stack" style="gap:10px">
      <div class="row between"><span class="label">Krok ${i + 1} / ${STEPS.length} · ${STEPS[i].t}</span>
        ${reg || F.mode === "complete" ? "" : `<button class="iconbtn" aria-label="Zavrieť" data-a="fclose">${ico("x")}</button>`}</div>
      <div class="steps" aria-hidden="true">${STEPS.map((_, j) => `<i class="${j <= i ? "on" : ""}"></i>`).join("")}</div>
      <h1 style="font-size:28px">${heads[F.mode]}</h1>
    </div>
    ${i === 0 && F.exists ? existsBox(F) : ""}
    <div class="stack-lg">${body}</div>
    <div class="formfoot">
      ${i === 0 && F.mode === "complete" ? `<button class="btn btn-ghost" data-a="logout">Odhlásiť</button>` : `<button class="btn btn-ghost" data-a="fback">${i === 0 ? (reg ? "Späť na prihlásenie" : "Zrušiť") : "Späť"}</button>`}
      <button class="btn btn-primary grow" data-a="${last ? "fsave" : "fnext"}">${last ? doneLabel : "Pokračovať"}</button>
    </div>
  </div>`;
}

async function commitForm(){
  const F = S.form, d = F.data, row = toRow(d), email = String(d.email || "").trim().toLowerCase();
  const base = location.origin + location.pathname;
  if (F.mode === "register"){
    const { data, error } = await sb.auth.signUp({email, password:d.pass, options:{emailRedirectTo:base, data:{...row, gdpr:!!d.gdpr}}});
    if (error) throw error;
    S.form = null;
    if (!data.session) S.authMsg = {title:"Skontroluj si e-mail", body:`Poslali sme ti odkaz na ${email}. Kliknutím naň potvrdíš registráciu a prihlásiš sa. Ak e-mail do pár minút nepríde, pozri sa aj do nevyžiadanej pošty.`};
    return;
  }
  if (F.mode === "admin-new"){
    must(await sb.from("volunteers").insert({...row, email, status:"Nový", origin:"Zadal admin", gdpr_consent_at:d.gdpr ? new Date().toISOString() : null}).select().single());
    toast("Dobrovoľník pridaný");
  } else if (F.mode === "admin-edit"){
    const v = vol(F.vId), patch = {...row};
    if (!v.uid && email) patch.email = email;
    must(await sb.from("volunteers").update(patch).eq("id", F.vId));
    toast("Údaje uložené");
  } else {
    const patch = {...row};
    if (F.mode === "complete") patch.gdpr_consent_at = new Date().toISOString();
    must(await sb.from("volunteers").update(patch).eq("id", S.me));
    toast(F.mode === "complete" ? "Ďakujeme, vitaj vo Fabrike!" : "Údaje uložené");
  }
  S.form = null; S.panelTop = true;
  await refresh();
}

/* ---------- profile: my details ---------- */
function infoRows(v){
  return [
    ["Prezývka", v.nick], ["Telefón", v.phone], ["Mesto", v.city], ["Narodeniny", v.bday], ["Veková kategória", v.age],
    ["Kedy môžem", [...withOther(v,"when"), ...withOther(v,"part")].join(", ")],
    ["Ako často ma osloviť", withOther(v,"freq").join(", ")],
    ["Komunikácia", channelText(v)],
    ["Ako pomáham", withOther(v,"help").join(", ")],
    ["Záujmy", withOther(v,"hobby").join(", ")],
  ].filter(r => r[1]);
}
const kv = rows => `<dl class="kv">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>`;

/* ---------- admin CRM ---------- */
const F0 = () => ({status:"", age:"", when:"", part:"", city:"", channel:"", source:"", help:[], hobby:[]});
const lastPart = vId => confirmed(vId).map(partDate).sort((a, b) => b - a)[0] || null;
const bdayMonth = v => { const m = /(\d{1,2})\s*\.\s*(\d{1,2})/.exec(v.bday || ""); return m ? {d:+m[1], m:+m[2]} : null; };
const FLT_LABELS = {status:"Stav", age:"Vek", when:"Kedy", part:"Časť dňa", city:"Mesto", channel:"Komunikácia", source:"Zdroj"};

function matches(v){
  const f = S.flt, q = S.peopleQ.toLowerCase().trim();
  if (q && ![v.first, v.last, v.nick, v.email, v.phone, v.city, (v.tags || []).join(" "), v.notes, v.helpOther].join(" ").toLowerCase().includes(q)) return false;
  if (f.status && v.status !== f.status) return false;
  if (f.age && v.age !== f.age) return false;
  if (f.city && v.city !== f.city) return false;
  for (const k of ["when","part","channel","source"]) if (f[k] && !v[k].includes(f[k])) return false;
  if (f.help.length && !f.help.some(h => v.help.includes(h))) return false;
  if (f.hobby.length && !f.hobby.some(h => v.hobby.includes(h))) return false;
  return true;
}
function sortedRows(){
  const {k, dir} = S.sort;
  const key = {name: v => (v.last + " " + v.first).toLowerCase(), year: v => yearCount(v.id), total: v => totalCount(v.id),
    last: v => lastPart(v.id)?.getTime() || 0, reg: v => v.registered}[k];
  return DB.vols.filter(matches).sort((a, b) => { const x = key(a), y = key(b); return (x > y ? 1 : x < y ? -1 : 0) * dir; });
}
const activeFilters = () => Object.entries(S.flt).filter(([k, v]) => Array.isArray(v) ? v.length : v);

function aPeople(){
  const rows = sortedRows(), f = S.flt, nf = activeFilters().length;
  const cities = [...new Set(DB.vols.map(v => v.city))].sort((a, b) => a.localeCompare(b, "sk"));
  const sel = (k, opts) => `<div class="field"><label for="flt-${k}">${FLT_LABELS[k]}</label><select class="input" id="flt-${k}" data-c="flt" data-k="${k}"><option value="">Všetko</option>${opts.map(o => `<option ${f[k] === o ? "selected" : ""}>${esc(o)}</option>`).join("")}</select></div>`;
  const chipF = (k, opts) => `<div class="chips">${opts.map(o => `<button class="chip ${f[k].includes(o) ? "on" : ""}" aria-pressed="${f[k].includes(o)}" data-a="fltChip" data-k="${k}" data-v="${esc(o)}">${esc(o)}</button>`).join("")}</div>`;
  const th = (k, l, cls = "") => `<th class="${cls}"><button class="sortbtn" data-a="sort" data-v="${k}">${l}${S.sort.k === k ? (S.sort.dir > 0 ? " ↑" : " ↓") : ""}</button></th>`;
  const counts = Object.fromEntries(OPT.status.map(s => [s, DB.vols.filter(v => v.status === s).length]));
  return `<div class="stack-lg">
    <div class="row" style="flex-wrap:wrap">
      <input class="input grow" style="min-width:220px" id="people-q" placeholder="Hľadať meno, telefón, štítok, poznámku…" value="${esc(S.peopleQ)}" data-c="peopleQ" aria-label="Hľadať dobrovoľníka">
      <button class="btn btn-ghost btn-sm" data-a="toggleFilters" aria-expanded="${S.showFilters}">Filtre${nf ? ` <span class="count">${nf}</span>` : ""}</button>
      <button class="btn btn-ghost btn-sm" data-a="openExport">Export</button>
      <button class="btn btn-primary btn-sm" data-a="newVol">${ico("plus")} Pridať dobrovoľníka</button>
    </div>
    <div class="chips">
      <button class="chip ${!f.status ? "on" : ""}" data-a="fltStatus" data-v="">Všetci ${DB.vols.length}</button>
      ${OPT.status.map(s => `<button class="chip ${f.status === s ? "on" : ""}" data-a="fltStatus" data-v="${s}">${s} ${counts[s]}</button>`).join("")}
    </div>
    ${S.showFilters ? `<section class="card stack-lg">
      <div class="fgrid">${sel("age", OPT.age)}${sel("when", OPT.when)}${sel("part", OPT.part)}${sel("city", cities)}${sel("channel", OPT.channel)}${sel("source", OPT.source)}</div>
      <div class="stack" style="gap:8px"><div class="label">Ako pomáha · aspoň jedno z</div>${chipF("help", OPT.help)}</div>
      <div class="stack" style="gap:8px"><div class="label">Záujmy · aspoň jedno z</div>${chipF("hobby", OPT.hobby)}</div>
      <div class="row between"><span class="muted fs13">Filtre sa použijú aj pri exporte.</span>${nf ? `<button class="linkbtn" data-a="fltReset">Zrušiť všetky filtre</button>` : ""}</div>
    </section>` : ""}
    <div class="row between" style="flex-wrap:wrap"><span class="muted fs13">Zobrazených <b class="num">${rows.length}</b> z ${DB.vols.length} dobrovoľníkov</span>
      ${rows.length ? `<button class="linkbtn" data-a="copyEmails">Kopírovať e-maily zobrazených</button>` : ""}</div>
    <div class="tablewrap"><table class="crm"><thead><tr>
      ${th("name","Meno")}<th>Stav</th><th>Kontakt</th><th>Mesto · vek</th><th>Ako pomáha</th><th>Kedy</th>${th("year", YEAR, "n")}${th("total","Spolu","n")}${th("last","Posledná účasť","n")}
    </tr></thead><tbody>${rows.map(v => { const lp = lastPart(v.id);
      return `<tr class="${v.id === S.selVol ? "sel" : ""}" data-a="selVol" data-v="${v.id}" tabindex="0">
        <td><div class="row" style="gap:10px">${avatar(v,"sm")}<div><div style="font-weight:500">${esc(v.first)} ${esc(v.last)}${dupsOf(v).length ? ` <span class="pill p-warn">Duplicita?</span>` : ""}</div><div class="sub">${esc(v.nick || "")}${(v.tags || []).length ? `${v.nick ? " · " : ""}${esc(v.tags.join(", "))}` : ""}</div></div></div></td>
        <td><span class="pill ${STATUS_PILL[v.status]}">${esc(v.status)}</span></td>
        <td><div style="white-space:nowrap">${esc(v.phone)}</div><div class="sub">${esc(v.email)}</div></td>
        <td><div>${esc(v.city)}</div><div class="sub">${esc(v.age)}</div></td>
        <td class="wrapcell">${esc(withOther(v,"help").join(", "))}</td>
        <td class="wrapcell">${esc([...v.when, ...v.part].join(", "))}</td>
        <td class="n">${yearCount(v.id)}</td><td class="n">${totalCount(v.id)}</td><td class="n">${lp ? fmtNum(lp) : "–"}</td></tr>`; }).join("") ||
      `<tr><td colspan="9" class="empty" style="cursor:default">Nikto nevyhovuje filtrom.</td></tr>`}</tbody></table></div>
  </div>`;
}

/* ---------- možné duplicity ---------- */
const normName = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const normPhone = p => { const d = String(p || "").replace(/\D/g, ""); return d.length >= 9 ? d.slice(-9) : ""; };
function dupReasons(a, b){
  const r = [], sameName = normName(a.first + " " + a.last) === normName(b.first + " " + b.last);
  if (sameName) r.push("rovnaké meno");
  if (normPhone(a.phone) && normPhone(a.phone) === normPhone(b.phone)) r.push("rovnaký telefón");
  if (a.email && b.email && a.email.split("@")[0].toLowerCase() === b.email.split("@")[0].toLowerCase()) r.push("podobný e-mail");
  const ba = bdayMonth(a), bb = bdayMonth(b);
  if (r.length && ba && bb && ba.d === bb.d && ba.m === bb.m) r.push("rovnaké narodeniny");
  return r;
}
const dupsOf = v => DB.vols.filter(o => o.id !== v.id).map(o => ({o, r:dupReasons(v, o)})).filter(x => x.r.length);
function dupBox(v){
  const list = dupsOf(v); if (!list.length) return "";
  return `<section class="dupbox"><div class="row" style="gap:8px">${ico("people")}<b>Možná duplicita</b></div>
    <p class="fs13 muted" style="margin:4px 0 10px">Tento profil sa podobá na ${list.length === 1 ? "ďalší profil" : "ďalšie profily"}. Ak ide o toho istého človeka, zlúč ich. Účasti, benefity, štítky a poznámky sa prenesú sem.</p>
    ${list.map(({o, r}) => { const key = "merge:" + o.id, both = v.uid && o.uid;
      return `<div class="dupitem"><div class="grow"><div style="font-weight:500">${esc(o.first)} ${esc(o.last)} <span class="pill ${STATUS_PILL[o.status]}">${esc(o.status)}</span></div>
        <div class="muted fs13">${esc(o.email || "bez e-mailu")} · ${esc(o.phone || "bez telefónu")} · ${esc(o.origin)} · ${fmtNum(D(o.registered))} · ${totalCount(o.id)} ${pl(totalCount(o.id),"účasť","účasti","účastí")}</div>
        <div class="fs13" style="color:var(--warn)">${esc(r.join(", "))}</div></div>
        <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px">${both ? `<span class="fs13 muted">Oba profily majú vlastné prihlásenie, nedajú sa zlúčiť.</span>`
          : S.confirmDel === key ? `<span class="fs13" style="flex-basis:100%">Profil ${esc(o.first)} ${esc(o.last)} (${esc(o.email || "bez e-mailu")}) sa zlúči do tohto a zmaže sa. Prázdne údaje tu sa doplnia z neho. Nedá sa to vrátiť.</span>
            <button class="btn btn-sm btn-primary" data-a="mergeVol" data-v="${o.id}">Zlúčiť</button><button class="btn btn-ghost btn-sm" data-a="cancelDel">Nechať</button>`
          : `<button class="btn btn-ghost btn-sm" data-a="askDel" data-v="${key}">Zlúčiť do tohto profilu</button><button class="linkbtn" data-a="selVol" data-v="${o.id}">Otvoriť</button>`}</div></div>`; }).join("")}
  </section>`;
}

function renderDrawer(){
  const v = vol(S.selVol); if (!v) return "";
  const all = DB.parts.filter(p => p.vId === v.id).sort((a, b) => partDate(b) - partDate(a));
  const uses = DB.uses.filter(u => u.vId === v.id && D(u.at).getFullYear() === YEAR);
  const lp = lastPart(v.id), delKey = "vol:" + v.id;
  const chipList = list => list.length ? `<div class="chips">${list.map(x => `<span class="pill p-muted">${esc(x)}</span>`).join("")}</div>` : `<span class="muted">–</span>`;
  return `<div class="drawer-bg" data-a="closeDrawer"></div>
  <aside class="drawer" role="dialog" aria-modal="true" aria-label="Karta dobrovoľníka">
    <div class="row between"><span class="label">Karta dobrovoľníka</span><button class="iconbtn" aria-label="Zavrieť" data-a="closeDrawer">${ico("x")}</button></div>
    <div class="row" style="margin-top:14px">${avatar(v)}<div class="grow"><h2 style="font-size:22px">${esc(v.first)} ${esc(v.last)}</h2>
      <div class="muted fs13">${v.nick ? `Oslovovať: ${esc(v.nick)} · ` : ""}registrácia ${fmtNum(D(v.registered))} · ${esc(v.origin)} · kód ${esc(v.code)}</div>
      ${v.uid ? "" : `<div class="muted fs13">Do aplikácie sa ešte neprihlásil/a.</div>`}${v.gdprAt ? "" : `<div class="fs13" style="color:var(--warn)">Chýbajú údaje z dotazníka a súhlas GDPR. Doplní ich pri prvom prihlásení.</div>`}</div></div>
    <div class="row" style="margin-top:14px;flex-wrap:wrap">
      <select class="input" style="width:auto;height:38px" data-c="vstatus" aria-label="Stav">${OPT.status.map(s => `<option ${v.status === s ? "selected" : ""}>${s}</option>`).join("")}</select>
      <button class="btn btn-ghost btn-sm" data-a="editVol">Upraviť údaje</button>
    </div>
    ${dupBox(v)}
    <div class="stats s4" style="margin-top:18px"><div><b class="num">${yearCount(v.id)}</b><span>Do benefitov ${YEAR}</span></div><div><b class="num">${totalCount(v.id)}</b><span>Spolu</span></div><div><b class="num">${fmtH(confirmed(v.id).reduce((s, p) => s + hoursOf(p), 0))}</b><span>Hodín spolu</span></div><div><b class="num" style="font-size:18px;line-height:1.9">${lp ? fmtNum(lp) : "–"}</b><span>Posledná účasť</span></div></div>

    <section class="dsec"><h3>Kontakt</h3>
      <dl class="kv"><dt>E-mail</dt><dd>${esc(v.email)} <button class="linkbtn" data-a="copy" data-v="${esc(v.email)}">Kopírovať</button></dd>
      <dt>Telefón</dt><dd>${esc(v.phone)} <button class="linkbtn" data-a="copy" data-v="${esc(v.phone)}">Kopírovať</button></dd>
      <dt>Mesto</dt><dd>${esc(v.city)}</dd><dt>Narodeniny</dt><dd>${esc(v.bday)}</dd><dt>Veková kategória</dt><dd>${esc(v.age)}</dd></dl></section>
    <section class="dsec"><h3>Dostupnosť a komunikácia</h3>
      ${kv([["Kedy", withOther(v,"when").join(", ")], ["Časť dňa", withOther(v,"part").join(", ")], ["Ako často osloviť", withOther(v,"freq").join(", ")], ["Komunikácia", channelText(v)]])}</section>
    <section class="dsec"><h3>Ako pomáha</h3>${chipList(withOther(v,"help"))}</section>
    <section class="dsec"><h3>Záujmy</h3>${chipList(withOther(v,"hobby"))}</section>
    <section class="dsec"><h3>Z dotazníka</h3>${kv([["Nápady na benefity", v.ideas || "–"], ["Ako sa o nás dozvedel/a", withOther(v,"source").join(", ")]])}</section>

    <section class="dsec"><h3>Štítky</h3>
      <div class="chips">${(v.tags || []).map((t, i) => `<span class="pill p-ink">${esc(t)}<button class="tagx" aria-label="Odstrániť štítok ${esc(t)}" data-a="delTag" data-v="${i}">${ico("x")}</button></span>`).join("")}</div>
      <form class="row" data-f="addTag" style="margin-top:10px"><input class="input grow" style="height:38px" id="tag-in" name="tag" placeholder="Nový štítok, napr. Vodičák B" required><button class="btn btn-ghost btn-sm" type="submit">Pridať</button></form></section>
    <section class="dsec"><h3>Interné poznámky</h3>
      <textarea class="input" id="notes-${v.id}" data-vn="notes" placeholder="Vidia ich len admini">${esc(v.notes)}</textarea>
      <p class="muted fs13" id="notes-state">Ukladá sa automaticky. Dobrovoľník poznámky nevidí.</p></section>

    <section class="dsec"><h3>Účasť na šichtách a podujatiach</h3>
      ${all.map(p => { const t = p.termId && term(p.termId); if (p.termId && !t) return ""; const key = "part:" + p.id;
        return `<div class="att"><div class="grow"><div style="font-weight:500">${esc(t ? t.title : p.label)}</div><div class="muted" style="font-size:12px">${fmtNum(partDate(p))} · ${t ? (t.type === "shift" ? "šichta" : "podujatie") : "pridané ručne"}${p.status === "confirmed" && hoursOf(p) ? ` · ${fmtH(hoursOf(p))}` : ""}${t && !t.benefit ? " · mimo benefitov" : ""}</div></div>${attPill(p)}
        ${p.status === "confirmed" ? (S.confirmDel === key ? `<button class="btn btn-xs" style="background:var(--bad);color:#fff" data-a="delPart" data-v="${p.id}">Zmazať</button><button class="btn btn-ghost btn-xs" data-a="cancelDel">Nechať</button>`
          : `<button class="iconbtn" aria-label="Zmazať záznam" data-a="askDel" data-v="${key}">${ico("trash")}</button>`) : ""}</div>`; }).join("") || `<p class="empty">Zatiaľ žiadna účasť.</p>`}
      <form class="stack" data-f="manualPart" style="margin-top:12px"><div class="label">Pridať účasť ručne</div>
        <div class="row" style="flex-wrap:wrap"><input class="input grow" style="min-width:160px" id="mp-label" name="label" placeholder="Napr. Pomoc s inventúrou" required><input class="input" style="width:170px" id="mp-date" name="date" type="date" value="${TODAY_ISO}" required><input class="input num" style="width:110px" id="mp-hours" name="hours" type="number" min="0" max="48" step="0.5" inputmode="decimal" placeholder="Hodiny" aria-label="Hodiny"></div>
        <button class="btn btn-ghost btn-sm" type="submit" style="align-self:flex-start">${ico("plus")} Pridať</button></form></section>

    <section class="dsec"><h3>Použité benefity ${YEAR}</h3>
      ${uses.map(u => { const b = DB.benefits.find(x => x.id === u.bId); return b ? `<div class="att"><div class="grow">${esc(b.what)}<div class="muted" style="font-size:12px">${esc(partner(u.pid)?.name)}</div></div><span class="mono muted" style="font-size:12px">${fmtNum(D(u.at))}</span></div>` : ""; }).join("") || `<p class="empty">Zatiaľ žiadny.</p>`}</section>

    <section class="dsec"><h3>Nastavenia a súhlasy</h3>
      <div class="row"><label for="role-sel" class="grow">Rola v aplikácii</label><select class="input" id="role-sel" style="width:auto;height:38px" data-c="role"><option value="volunteer" ${v.role === "volunteer" ? "selected" : ""}>Dobrovoľník</option><option value="admin" ${v.role === "admin" ? "selected" : ""}>Admin</option></select></div>
      <div class="row" style="margin-top:10px"><label for="prior" class="grow">Dobrodružstvá z minulých rokov</label><input class="input num" id="prior" type="number" min="0" style="width:90px;height:38px" value="${v.prior}" data-c="prior"></div>
      ${kv([["Súhlas GDPR", v.gdprAt ? `udelený ${fmtNum(D(v.gdprAt))}` : "chýba"], ["Fotky z podujatí", v.photoOk ? "súhlasí" : "nesúhlasí"],
        ["Upozornenia", !v.pushEnabled ? "vypnul/a si ich" : DB.subs?.[v.id] ? `zapnuté (${DB.subs[v.id]} ${pl(DB.subs[v.id],"zariadenie","zariadenia","zariadení")})` : "ešte ich nepovolil/a v telefóne"]])}
      <div style="margin-top:16px">${S.confirmDel === delKey ? `<p class="fs13" style="margin-bottom:8px">Vymazať ${esc(v.first)} ${esc(v.last)} aj všetky jeho údaje? Počty účastí na termínoch sa zachovajú bez mena. Nedá sa to vrátiť.</p>
        <div class="row"><button class="btn btn-sm" style="background:var(--bad);color:#fff" data-a="delVol" data-v="${v.id}">Vymazať natrvalo</button><button class="btn btn-ghost btn-sm" data-a="cancelDel">Nechať</button></div>`
        : `<button class="btn btn-ghost btn-sm" style="color:var(--bad)" data-a="askDel" data-v="${delKey}">${ico("trash")} Vymazať údaje (žiadosť podľa GDPR)</button>`}</div></section>
  </aside>`;
}

/* ---------- export ---------- */
const EXP = [
  ["name","Meno a priezvisko", v => `${v.first} ${v.last}`, 1], ["nick","Prezývka", v => v.nick, 0],
  ["email","E-mail", v => v.email, 1], ["phone","Telefón", v => v.phone, 1], ["city","Mesto", v => v.city, 1],
  ["bday","Narodeniny", v => v.bday, 0], ["age","Veková kategória", v => v.age, 1], ["status","Stav", v => v.status, 1],
  ["when","Kedy môže", v => withOther(v,"when").join(", "), 0], ["part","Časť dňa", v => withOther(v,"part").join(", "), 0],
  ["freq","Ako často osloviť", v => withOther(v,"freq").join(", "), 0], ["channel","Komunikácia", channelText, 0],
  ["help","Ako pomáha", v => withOther(v,"help").join(", "), 1], ["hobby","Záujmy", v => withOther(v,"hobby").join(", "), 0],
  ["ideas","Nápady na benefity", v => v.ideas, 0], ["source","Ako sa dozvedel/a", v => withOther(v,"source").join(", "), 0],
  ["year",`Do benefitov ${YEAR}`, v => yearCount(v.id), 1], ["total","Účasť spolu", v => totalCount(v.id), 1],
  ["hours","Hodín spolu", v => String(confirmed(v.id).reduce((s, p) => s + hoursOf(p), 0)).replace(".", ","), 0],
  ["last","Posledná účasť", v => { const d = lastPart(v.id); return d ? fmtNum(d) : ""; }, 0],
  ["tags","Štítky", v => (v.tags || []).join(", "), 0], ["notes","Interné poznámky", v => v.notes, 0],
  ["registered","Registrácia", v => fmtNum(D(v.registered)), 0], ["origin","Zdroj záznamu", v => v.origin, 0],
  ["gdpr","Súhlas GDPR", v => v.gdprAt ? fmtNum(D(v.gdprAt)) : "", 0], ["photoOk","Súhlas s fotkami", v => v.photoOk ? "áno" : "nie", 0],
];
const ATT_STATUS = {confirmed:"zúčastnil sa", rsvp:"prihlásený", cancelled:"neprišiel"};
function exportTable(){
  const rows = sortedRows();
  if (S.exportKind === "vols"){
    const cols = EXP.filter(c => S.exportCols.has(c[0]));
    return {head: cols.map(c => c[1]), rows: rows.map(v => cols.map(c => String(c[2](v) ?? "")))};
  }
  const ids = new Set(rows.map(v => v.id));
  const list = DB.parts.filter(p => ids.has(p.vId) && (!p.termId || term(p.termId)) && partDate(p).getFullYear() === YEAR).sort((a, b) => partDate(a) - partDate(b));
  return {head:["Dátum","Termín","Typ","Do benefitov","Meno a priezvisko","Stav","Hodiny","Zapísané"], rows: list.map(p => { const t = p.termId && term(p.termId), v = vol(p.vId);
    return [fmtNum(partDate(p)), t ? t.title : p.label, t ? (t.type === "shift" ? "Šichta" : "Podujatie") : "Šichta", t && !t.benefit ? "nie" : "áno", `${v.first} ${v.last}`, ATT_STATUS[p.status], p.status === "confirmed" ? String(hoursOf(p)).replace(".", ",") : "", p.source === "manual" ? "ručne" : p.source === "qr" ? "QR kód" : "aplikácia"]; })};
}
const toTSV = t => [t.head, ...t.rows].map(r => r.map(c => String(c).replace(/[\t\r\n]+/g, " ")).join("\t")).join("\n");

function renderExport(){
  const t = exportTable(), nv = sortedRows().length, nf = activeFilters().length + (S.peopleQ ? 1 : 0);
  return `<div class="drawer-bg" data-a="closeExport"></div>
  <aside class="drawer wide" role="dialog" aria-modal="true" aria-label="Export">
    <div class="row between"><h2 style="font-size:22px">Export</h2><button class="iconbtn" aria-label="Zavrieť" data-a="closeExport">${ico("x")}</button></div>
    <div class="stack-lg" style="margin-top:16px">
      <div class="seg"><button class="${S.exportKind === "vols" ? "on" : ""}" data-a="exportKind" data-v="vols">Dobrovoľníci</button><button class="${S.exportKind === "att" ? "on" : ""}" data-a="exportKind" data-v="att">Účasť ${YEAR}</button></div>
      <p class="muted fs13">${S.exportKind === "vols" ? `Exportuje sa <b>${nv}</b> dobrovoľníkov` : `Exportuje sa <b>${t.rows.length}</b> záznamov o účasti ${nv} dobrovoľníkov`}${nf ? " podľa aktuálneho vyhľadávania a filtrov" : ""}.</p>
      ${S.exportKind === "vols" ? `<div><div class="row between" style="margin-bottom:8px"><span class="label">Stĺpce</span><span class="row" style="gap:12px"><button class="linkbtn" data-a="expPreset" data-v="all">Všetky</button><button class="linkbtn" data-a="expPreset" data-v="basic">Základné</button></span></div>
        <div class="colgrid">${EXP.map(c => `<label class="check"><input type="checkbox" data-c="expCol" data-k="${c[0]}" ${S.exportCols.has(c[0]) ? "checked" : ""}><span>${esc(c[1])}</span></label>`).join("")}</div></div>` : ""}
      <div><div class="label" style="margin-bottom:8px">Náhľad${t.rows.length > 6 ? `, prvých 6 z ${t.rows.length} riadkov` : ""}</div>
        <div class="tablewrap"><table class="preview"><thead><tr>${t.head.map(h => `<th>${esc(h)}</th>`).join("")}</tr></thead>
        <tbody>${t.rows.slice(0, 6).map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join("")}</tr>`).join("") || `<tr><td class="empty">Nič na export.</td></tr>`}</tbody></table></div></div>
      <div class="row" style="flex-wrap:wrap"><button class="btn btn-primary" data-a="downloadXlsx" ${t.rows.length && t.head.length ? "" : "disabled"}>Stiahnuť Excel (.xlsx)</button>
        <button class="btn btn-ghost" data-a="copyExport" ${t.rows.length && t.head.length ? "" : "disabled"}>Kopírovať</button>
        ${S.exportKind === "vols" ? `<button class="btn btn-ghost" data-a="copyEmails">Kopírovať len e-maily</button>` : ""}</div>
      ${S.copyText != null ? `<div class="field"><label for="copy-fallback">Kopírovanie nie je povolené. Označ text a skopíruj ho ručne (Ctrl+C):</label><textarea class="input mono" id="copy-fallback" readonly style="min-height:140px;font-size:12px">${esc(S.copyText)}</textarea></div>` : ""}
    </div>
  </aside>`;
}

/* ---------- admin overview extras ---------- */
function overviewPeople(){
  const bdays = DB.vols.map(v => ({v, b:bdayMonth(v)})).filter(x => x.b && x.b.m === MONTH + 1 && x.v.status !== "Bývalý").sort((a, b) => a.b.d - b.b.d);
  const fresh = DB.vols.filter(v => v.status === "Nový").sort((a, b) => b.registered.localeCompare(a.registered));
  return `<section><div class="section-h"><h2>Noví dobrovoľníci</h2><button class="linkbtn" data-a="peopleStatus" data-v="Nový">Všetci noví</button></div>
      <div class="list">${fresh.map(v => `<div class="row" style="cursor:pointer" data-a="openVol" data-v="${v.id}">${avatar(v,"sm")}<div class="grow"><div style="font-weight:500">${esc(v.first)} ${esc(v.last)}</div><div class="muted" style="font-size:13px">${esc(withOther(v,"help").slice(0,2).join(", "))}</div></div><span class="mono muted" style="font-size:12px">${fmtNum(D(v.registered))}</span></div>`).join("") || `<div class="empty">Žiadni noví.</div>`}</div>
      <p class="note" style="margin-top:10px">Ešte nemali prvú účasť. Oplatí sa ich osobne osloviť.</p></section>
    <section><div class="section-h"><h2>Narodeniny v ${MONTHS_LOC[MONTH]}</h2></div>
      <div class="list">${bdays.map(({v, b}) => `<div class="row" style="cursor:pointer" data-a="openVol" data-v="${v.id}"><span class="mono num" style="flex:none;min-width:64px;white-space:nowrap">${b.d}. ${b.m}.</span>${avatar(v,"sm")}<div class="grow">${esc(v.first)} ${esc(v.last)}</div>${b.d === TODAY.getDate() ? '<span class="pill p-accent">Dnes</span>' : b.d < TODAY.getDate() ? '<span class="pill p-muted">Bolo</span>' : ""}</div>`).join("") || `<div class="empty">Tento mesiac nikto.</div>`}</div></section>`;
}

let xlsxLoading = null;
function loadXlsx(){
  if (window.XLSX) return Promise.resolve();
  return xlsxLoading ||= new Promise((res, rej) => { const sc = document.createElement("script");
    sc.src = "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js"; sc.onload = res; sc.onerror = () => rej(new Error("Nepodarilo sa načítať Excel knižnicu."));
    document.head.appendChild(sc); });
}
async function downloadXlsx(t, sheet, file){
  await loadXlsx();
  const ws = XLSX.utils.aoa_to_sheet([t.head, ...t.rows]), wb = XLSX.utils.book_new();
  ws["!cols"] = t.head.map((h, i) => ({wch:Math.min(40, Math.max(h.length, ...t.rows.map(r => String(r[i]).length)) + 2)}));
  XLSX.utils.book_append_sheet(wb, ws, sheet);
  XLSX.writeFile(wb, file);
  toast(`Stiahnutých ${t.rows.length} riadkov`);
}

function renderAdmin(){
  const tabs = [["overview","Prehľad","grid"],["scan","Skener","scan"],["terms","Termíny","cal"],["people","Dobrovoľníci","people"],["stats","Štatistiky","chart"],["partners","Partneri a benefity","gift"],["news","Novinky","news"]];
  const views = {overview:aOverview, scan:aScan, terms:aTerms, people:aPeople, stats:aStats, partners:aPartners, news:aNews};
  return `<div class="wrap wide">
    <div class="ahead"><div class="row" style="gap:14px"><div class="logo">${logo("outline")}</div><span class="label">Administrácia</span></div>
      <div class="row" style="gap:8px"><button class="btn btn-ghost btn-sm" data-a="toVol">${ico("user")} Môj profil</button><button class="btn btn-ghost btn-sm" data-a="logout">${ico("out")} Odhlásiť</button></div></div>
    <nav class="anav" aria-label="Administrácia">${tabs.map(([k,l,i]) => `<button class="${S.atab===k?"on":""}" data-a="atab" data-v="${k}">${ico(i)}${l}</button>`).join("")}</nav>
    ${views[S.atab]()}
    <div style="height:48px"></div></div>`;
}

/* výber dobrovoľníka s vyhľadávaním: písaním filtruje (bez ohľadu na diakritiku), dá sa aj rozrolovať */
const fold = x => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
function volPicker(id, list, sel, label, style = ""){
  const cur = sel && vol(sel);
  const items = list.slice().sort((a, b) => a.last.localeCompare(b.last, "sk") || a.first.localeCompare(b.first, "sk"));
  return `<div class="vpick grow"><input class="input vp-q" type="search" autocomplete="off" spellcheck="false" style="${style}" placeholder="Začni písať meno alebo vyber zo zoznamu" aria-label="${label}" value="${cur ? esc(cur.first + " " + cur.last) : ""}"><input type="hidden" id="${id}" value="${cur ? cur.id : ""}">
    <div class="vp-list" hidden>${items.map(v => `<button type="button" data-a="pickVol" data-k="${id}" data-v="${v.id}" data-s="${esc(fold([v.first, v.last, v.first, v.nick, v.code].join(" ")))}"><span>${esc(v.last)} ${esc(v.first)}</span>${v.code ? `<span class="muted mono">${esc(v.code)}</span>` : ""}</button>`).join("")}
    <p class="vp-none muted" hidden>Nikto s takým menom.</p></div></div>`;
}

function useRow(u){
  const v = vol(u.vId), b = DB.benefits.find(x => x.id === u.bId);
  if (!v || !b) return "";
  return `<div class="row">${avatar(v,"sm")}<div class="grow"><div style="font-weight:500">${esc(v.first)} ${esc(v.last)}</div><div class="muted" style="font-size:13px">${esc(b.what)} · ${esc(partner(u.pid)?.name)}</div></div><span class="mono muted" style="font-size:12px">${fmtNum(D(u.at))}</span></div>`;
}
function aOverview(){
  // prehľad ráta všetky potvrdené účasti a hodiny; „do benefitov“ je len doplnok
  const yearParts = DB.parts.filter(p => p.status === "confirmed" && (!p.termId || term(p.termId)) && partDate(p).getFullYear() === YEAR);
  const yearBen = yearParts.filter(countsForBenefit);
  const sumH = list => list.reduce((s, p) => s + hoursOf(p), 0);
  const active = new Set(yearParts.map(p => p.vId)).size, activeBen = new Set(yearBen.map(p => p.vId)).size;
  const monthParts = DB.parts.filter(p => p.status === "confirmed" && (!p.termId || term(p.termId)) && (() => { const d = partDate(p); return d.getFullYear() === YEAR && d.getMonth() === MONTH; })());
  const monthShifts = monthParts.length, monthHours = monthParts.reduce((s, p) => s + hoursOf(p), 0);
  const {ranking, winners} = volunteersOfMonth();
  const upcoming = DB.terms.filter(t => !isPast(t)).sort((a,b) => D(a.date) - D(b.date)).slice(0,4);
  const usedYear = DB.uses.filter(u => D(u.at).getFullYear() === YEAR);
  const usedMonth = usedYear.filter(u => D(u.at).getMonth() === MONTH);
  const recent = usedYear.slice().sort((a,b) => D(b.at) - D(a.at)).slice(0,6);
  return `<div class="stack-lg">
    <div class="kpis">
      <div class="kpi"><b class="num">${active}</b><span>aktívnych dobrovoľníkov v roku ${YEAR}</span><small>${activeBen} s účasťou do benefitov</small></div>
      <div class="kpi"><b class="num">${yearParts.length}</b><span>${pl(yearParts.length,"dobrodružstvo","dobrodružstvá","dobrodružstiev")} v roku ${YEAR}</span><small>z toho ${yearBen.length} do benefitov</small></div>
      <div class="kpi"><b class="num">${fmtH(sumH(yearParts))}</b><span>odpracovaných v roku ${YEAR} · <button class="linkbtn" data-a="atab" data-v="stats">Štatistiky</button></span><small>z toho ${fmtH(sumH(yearBen))} do benefitov</small></div>
      <div class="kpi"><b class="num">${monthShifts}</b><span>${pl(monthShifts,"dobrodružstvo","dobrodružstvá","dobrodružstiev")} v ${MONTHS_LOC[MONTH]}</span><small>${fmtH(monthHours)} odpracovaných</small></div>
      <div class="kpi"><b class="num">${usedYear.length}</b><span>benefitov použitých v roku ${YEAR}</span><small>v ${MONTHS_LOC[MONTH]} ${usedMonth.length}</small></div>
    </div>
    <div class="cols">
      <div class="stack-lg">
        <section><div class="section-h"><h2>Naposledy použité benefity</h2><button class="linkbtn" data-a="atab" data-v="partners">Partneri</button></div>
          <div class="list">${recent.map(useRow).join("") || `<div class="empty">Zatiaľ nikto nepoužil benefit.</div>`}</div>
          <p class="note" style="margin-top:10px">Benefity sa udeľujú automaticky. Použitie potvrdzuje partner svojím PINom, takže tu nič neschvaľujete.</p></section>
        ${overviewPeople()}
      </div>
      <div class="stack-lg">
        <section><div class="section-h"><h2>Dobrovoľník mesiaca</h2><span class="label">${MONTHS[MONTH]} ${YEAR}</span></div>
          <div class="list">${ranking.filter(r => r.n > 0).slice(0,6).map((r,i) => `<div class="row"><span class="mono muted" style="width:18px">${i+1}</span>${avatar(r.v,"sm")}<div class="grow">${esc(r.v.first)} ${esc(r.v.last)}</div>
            ${winners.includes(r.v) ? '<span class="pill p-accent">Mesiaca</span>' : ""}<span class="num" style="width:28px;text-align:right">${r.n}</span></div>`).join("") || `<div class="empty">Tento mesiac zatiaľ nikto.</div>`}</div>
          <p class="note" style="margin-top:10px">Pri rovnakom počte dostanú titul všetci s najvyšším počtom.</p></section>
        <section><div class="section-h"><h2>Najbližšie termíny</h2><button class="linkbtn" data-a="atab" data-v="terms">Spravovať</button></div>
          <div class="list">${upcoming.map(t => `<div class="row"><div class="grow">${typeLabel(t)}<div style="font-weight:500">${esc(t.title)}</div><div class="muted" style="font-size:13px">${fmtShort(D(t.date))} · ${esc(t.time)}</div></div><span class="num">${signedCount(t)}/${t.cap}</span></div>`).join("")}</div></section>
      </div>
    </div></div>`;
}

function aScan(){
  const v = S.scanVol && vol(S.scanVol);
  const opts = DB.terms.filter(t => D(t.date) <= TODAY).sort((a, b) => D(b.date) - D(a.date)).slice(0, 30);
  if (!opts.some(t => t.id === S.scanTerm)) S.scanTerm = opts[0]?.id || null;
  let detail = "";
  if (v){
    const p = S.scanTerm && myPart(v.id, S.scanTerm);
    detail = `<section class="card stack-lg">
      <div class="row">${avatar(v)}<div class="grow"><h2 style="font-size:20px">${esc(v.first)} ${esc(v.last)}</h2><div class="muted" style="font-size:13px"><span class="num">${yearCount(v.id)}</span> tento rok · <span class="num">${totalCount(v.id)}</span> spolu · úroveň ${tierOf(yearCount(v.id)) || "–"}</div></div></div>
      ${opts.length ? `<div class="stack"><div class="field"><label for="scan-term">Účasť na termíne</label>
        <select class="input" id="scan-term" data-c="scanTerm">${opts.map(o => `<option value="${o.id}" ${o.id === S.scanTerm ? "selected" : ""}>${fmtShort(D(o.date))} · ${esc(o.title)}</option>`).join("")}</select></div>
        ${p?.status === "confirmed" ? `<div class="row"><span class="pill p-good">${ico("check")} Účasť už je započítaná</span></div>`
          : `<button class="btn btn-accent btn-block" data-a="scanConfirm">${ico("check")} Potvrdiť účasť${p?.status === "rsvp" ? " (bol prihlásený)" : ""}</button>`}</div>`
        : `<p class="muted">Dnes ani v minulosti nie je žiadny termín. Účasť sa dá potvrdiť v deň termínu.</p>`}
      <button class="btn btn-ghost btn-block" data-a="startScan">${ico("scan")} Naskenovať ďalšieho</button>
    </section>`;
  }
  return `<div class="cols side">
    <section class="card stack">
      <button class="scanbox" data-a="startScan" style="border:0;cursor:pointer;color:#F2F1EC;font:inherit">${ico("camera", "ico big")}<span>Spustiť kameru</span></button>
      <p class="muted" style="font-size:13px;text-align:center">Namier kameru na QR kód v profile dobrovoľníka.</p>
      <div class="field"><label>Alebo vyber ručne</label>
      ${volPicker("scan-vol", DB.vols.filter(x => x.status !== "Bývalý"), S.scanVol, "Vyber dobrovoľníka")}</div>
    </section>
    ${detail || `<section class="card flat"><p class="muted">Po naskenovaní tu uvidíš dobrovoľníka. Jedným ťuknutím mu potvrdíš účasť na šichte alebo podujatí.</p></section>`}
  </div>`;
}

function aTerms(){
  const et = S.editTerm && term(S.editTerm), etN = et ? signedList(et).length : 0;
  const sorted = DB.terms.slice().sort((a,b) => D(a.date) - D(b.date));
  const up = sorted.filter(t => !isPast(t)), past = sorted.filter(isPast).reverse();
  const card = t => {
    const open = S.openTerm === t.id, list = DB.parts.filter(p => p.termId === t.id);
    const confirmedN = list.filter(p => p.status === "confirmed").length;
    const others = DB.vols.filter(v => v.status !== "Bývalý" && !list.some(p => p.vId === v.id)).sort((a, b) => a.last.localeCompare(b.last, "sk"));
    const del = S.confirmDel === "term:" + t.id;
    const future = D(t.date) > TODAY;
    return `<div><div class="row" style="cursor:pointer" data-a="openTerm" data-v="${t.id}">
        <div class="datebox"><b class="num">${D(t.date).getDate()}</b><span>${MONTHS[D(t.date).getMonth()]}</span></div>
        <div class="grow"><div class="row" style="gap:8px;flex-wrap:wrap">${typeLabel(t)}${t.benefit ? benefitTag(t) : `<span class="pill p-muted">Mimo benefitov</span>`}</div><div style="font-weight:600">${esc(t.title)}</div><div class="muted" style="font-size:13px">${esc(t.time)}${t.hours ? ` · ${fmtH(t.hours)}` : ""} · ${signedCount(t)}/${t.cap} prihlásených · ${confirmedN} potvrdených</div></div>
        <span style="transform:rotate(${open?90:0}deg);transition:transform .2s;color:var(--faint)">${ico("chev")}</span></div>
      ${open ? `<div style="margin:14px 0 0 64px">
        ${t.desc ? `<p class="muted" style="font-size:14px;margin-bottom:10px;white-space:pre-line">${esc(t.desc)}</p>` : ""}
        ${t.photos.length ? `<div class="thumbs" style="margin-bottom:12px">${t.photos.map((p, i) => `<div class="thumb"><button type="button" class="ph" data-a="photo" data-v="${t.id}" data-i="${i}" aria-label="Zväčšiť fotku ${i + 1}"><img src="${esc(p)}" alt="" loading="lazy"></button></div>`).join("")}</div>` : ""}
        ${commentsOf("term", t.id).length ? `<div class="label" style="margin-bottom:4px">Komentáre</div><div class="comments" style="margin-bottom:14px">${commentList("term", t.id)}</div>` : ""}
        <div class="label" style="margin-bottom:4px">Prihlásení dobrovoľníci</div>
        ${list.length ? list.map(p => { const v = vol(p.vId); if (!v) return ""; return `<div class="att">${avatar(v,"sm")}<div class="grow" style="font-weight:500">${esc(v.first)} ${esc(v.last)}</div>${attPill(p)}
          ${p.status === "confirmed" ? `<label class="hrs" title="Odpracované hodiny"><input class="input num" type="number" min="0" max="48" step="0.5" inputmode="decimal" data-c="phours" data-v="${p.id}" value="${p.hours ?? ""}" placeholder="${t.hours ?? "–"}" aria-label="Hodiny: ${esc(v.first)} ${esc(v.last)}"><span>h</span></label>` : ""}
          ${future ? `<button class="btn btn-xs btn-off" disabled title="Dá sa až v deň termínu">${ico("check")} Bol tu</button><button class="btn btn-xs btn-off" disabled title="Dá sa až v deň termínu">Neprišiel</button>` : `${p.status !== "confirmed" ? `<button class="btn btn-primary btn-xs" data-a="attConfirm" data-v="${p.id}">${ico("check")} Bol tu</button>` : ""}
          ${p.status !== "cancelled" ? `<button class="btn btn-ghost btn-xs" data-a="attCancel" data-v="${p.id}">Neprišiel</button>` : `<button class="btn btn-ghost btn-xs" data-a="attReset" data-v="${p.id}">Vrátiť</button>`}`}</div>`; }).join("")
          : `<p class="empty">Zatiaľ sa nikto neprihlásil.</p>`}
        ${confirmedN ? `<p class="muted" style="font-size:12px;margin-top:8px">Hodiny: každý potvrdený dostane ${t.hours ? fmtH(t.hours) : "dĺžku termínu (zatiaľ nie je zadaná)"}. Ak niekto odišiel skôr alebo zostal dlhšie, prepíšte mu hodiny v políčku pri mene.</p>` : ""}
        ${future ? `<p class="muted" style="font-size:12px;margin-top:12px">Účasť potvrdíte a neprihlásených pridáte v deň termínu (${fmtNum(D(t.date))}) alebo neskôr.</p>` : ""}
        ${others.length && !future ? `<div class="row" style="margin-top:12px;flex-wrap:wrap">${volPicker("add-" + t.id, others, null, "Pridať účastníka", "height:38px")}
          <button class="btn btn-ghost btn-sm" data-a="attAdd" data-v="${t.id}">${ico("plus")} Pridať účastníka</button></div>
          <p class="muted" style="font-size:12px;margin-top:6px">Pre ľudí, ktorí prišli, ale neprihlásili sa cez aplikáciu. Účasť sa im rovno započíta.</p>` : ""}
        <div class="row" style="margin-top:16px">${del ? `<span style="font-size:13px">Zmazať termín aj všetky prihlásenia?</span><button class="btn btn-xs" style="background:var(--bad);color:#fff" data-a="delTerm" data-v="${t.id}">Zmazať</button><button class="btn btn-ghost btn-xs" data-a="cancelDel">Nechať</button>`
          : `<button class="btn btn-ghost btn-xs" data-a="editTerm" data-v="${t.id}">Upraviť</button><button class="btn btn-ghost btn-xs" style="color:var(--bad)" data-a="askDel" data-v="term:${t.id}">${ico("trash")} Zmazať termín</button>`}</div>
      </div>` : ""}</div>`;
  };
  return `<div class="cols side">
    <section class="card" id="term-form"><h2 style="font-size:18px;margin-bottom:16px">${et ? "Upraviť termín" : "Nový termín"}</h2>
      <form class="stack" data-f="${et ? "editTerm" : "newTerm"}">
        <div class="seg"><button type="button" class="${S.newTermType==="shift"?"on":""}" data-a="newTermType" data-v="shift">Šichta</button><button type="button" class="${S.newTermType==="event"?"on":""}" data-a="newTermType" data-v="event">Podujatie</button></div>
        <div class="field"><label for="nt-title">Názov</label><input class="input" id="nt-title" name="title" value="${esc(et?.title || "")}" placeholder="${S.newTermType==="shift" ? "Napr. Upratovanie skladu" : "Napr. Zimný koncert"}" required></div>
        <div class="row"><div class="field grow"><label for="nt-date">Dátum</label><input class="input" id="nt-date" name="date" type="date" ${et ? "" : `min="${TODAY_ISO}"`} value="${et ? et.date : iso(addDays(TODAY, 7))}" required></div>
          <div class="field grow"><label for="nt-time">Čas</label><input class="input" id="nt-time" name="time" value="${esc(et ? et.time : "9:00 – 13:00")}" required></div></div>
        <div class="row"><div class="field grow"><label for="nt-cap">Počet ľudí</label><input class="input" id="nt-cap" name="cap" type="number" min="1" value="${et ? et.cap : 10}" required></div>
          <div class="field grow"><label for="nt-hours">Dĺžka v hodinách</label><input class="input" id="nt-hours" name="hours" type="number" min="0" max="48" step="0.5" inputmode="decimal" value="${et?.hours ?? ""}" placeholder="Podľa času"></div></div>
        <label class="check"><input type="checkbox" id="nt-benefit" name="benefit" ${!et || et.benefit ? "checked" : ""}><span>Započítava sa do benefitov (úrovní). Aj keď nie, účasť sa ráta do štatistík a Dobrovoľníka mesiaca.</span></label>
        <div class="field"><label for="nt-desc">Popis</label><textarea class="input" id="nt-desc" name="desc" placeholder="Čo sa bude robiť, čo si priniesť">${esc(et?.desc || "")}</textarea></div>
        <div class="field"><label>Fotky <span class="muted" style="font-weight:400">(zobrazia sa v detaile termínu dole)</span></label>${photoEditor("term")}</div>
        ${et ? `<label class="check"><input type="checkbox" id="nt-notify" name="notify" ${etN ? (isPast(et) ? "" : "checked") : "disabled"}><span>Upozorniť prihlásených na zmenu${etN ? ` (${etN})` : " (nikto nie je prihlásený)"}</span></label>`
          : `<label class="check"><input type="checkbox" id="nt-push" name="push" checked><span>Poslať dobrovoľníkom upozornenie</span></label>
        ${targetPicker()}`}
        <button class="btn btn-primary btn-block" type="submit">${et ? "Uložiť zmeny" : "Zverejniť termín"}</button>
        ${et ? `<button class="btn btn-ghost btn-block" type="button" data-a="cancelEditTerm">Zrušiť úpravu</button>` : ""}
      </form></section>
    <div class="stack-lg">
      <section><div class="section-h"><h2>Nadchádzajúce</h2></div><div class="list">${up.map(card).join("") || `<div class="empty">Žiadne.</div>`}</div></section>
      <section><div class="section-h"><h2>Uskutočnené</h2></div><div class="list">${past.map(card).join("") || `<div class="empty">Zatiaľ žiadne.</div>`}</div></section>
    </div></div>`;
}

function aPartners(){
  const eb = S.editBenefit && DB.benefits.find(b => b.id === S.editBenefit);
  const usedYear = DB.uses.filter(u => D(u.at).getFullYear() === YEAR);
  const card = p => {
    const bs = DB.benefits.filter(b => b.pid === p.id), n = usedYear.filter(u => u.pid === p.id).length, shown = S.showPins[p.id];
    const editing = S.editPin === p.id, delKey = "benefit:";
    return `<section class="card stack">
      <div class="row between" style="align-items:flex-start"><div class="grow"><h2 style="font-size:18px">${esc(p.name)}</h2><div class="muted" style="font-size:13px">${esc(p.where)}</div></div>
        <div style="text-align:right"><div class="num" style="font-size:24px;font-weight:300">${n}</div><div class="muted" style="font-size:12px">použití v ${YEAR}</div></div></div>
      <div class="row" style="flex-wrap:wrap;border-top:1px solid var(--line);padding-top:12px"><span class="label grow">PIN pre pokladníka</span>
        ${editing ? `<form class="row" data-f="setPin" style="gap:6px"><input class="input mono num" style="width:96px;height:34px;text-align:center;letter-spacing:.3em" id="pin-${p.id}" name="pin" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" value="${p.pin}" required aria-label="Nový PIN"><button class="btn btn-primary btn-xs" type="submit">Uložiť</button><button class="btn btn-ghost btn-xs" type="button" data-a="editPin" data-v="">Zrušiť</button></form>`
          : `<span class="mono num" style="font-size:18px;letter-spacing:.3em">${shown ? p.pin : "••••"}</span>
             <button class="linkbtn" data-a="showPin" data-v="${p.id}">${shown ? "Skryť" : "Zobraziť"}</button>
             <button class="linkbtn" data-a="editPin" data-v="${p.id}">Zmeniť</button>
             <button class="linkbtn" data-a="newPin" data-v="${p.id}">Vygenerovať nový</button>`}</div>
      <div><div class="label" style="margin:4px 0 2px">Benefity</div>
        ${bs.map(b => { const k = delKey + b.id, cnt = usedYear.filter(u => u.bId === b.id).length;
          return `<div class="att"><span class="pill p-muted">Ú${b.tier}</span><div class="grow">${esc(b.what)}<div class="muted" style="font-size:12px">${limitText(b)}${b.group ? " · vyššia úroveň nahrádza nižšiu" : ""}${b.url && !b.code ? " · chýba zľavový kód" : ""}</div></div><span class="muted num" style="font-size:13px">${cnt}×</span>
          <button class="btn btn-ghost btn-xs" data-a="editBenefit" data-v="${b.id}">Upraviť</button>
          ${S.confirmDel === k ? `<button class="btn btn-xs" style="background:var(--bad);color:#fff" data-a="delBenefit" data-v="${b.id}">Zmazať</button><button class="btn btn-ghost btn-xs" data-a="cancelDel">Nechať</button>`
            : `<button class="iconbtn" aria-label="Zmazať benefit" data-a="askDel" data-v="${k}">${ico("trash")}</button>`}</div>`; }).join("") || `<p class="empty">Zatiaľ žiadny benefit.</p>`}</div>
    </section>`;
  };
  return `<div class="cols side">
    <div class="stack-lg">
      <section class="card" id="benefit-form"><h2 style="font-size:18px;margin-bottom:16px">${eb ? "Upraviť benefit" : "Nový benefit"}</h2>
        <form class="stack" data-f="${eb ? "editBenefit" : "newBenefit"}">
          <div class="field"><label for="nb-pid">Partner</label><select class="input" id="nb-pid" name="pid">${DB.partners.map(p => `<option value="${p.id}" ${eb?.pid === p.id ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select></div>
          <div class="field"><label for="nb-tier">Úroveň</label><select class="input" id="nb-tier" name="tier">${[1,2,3,4].map(t => `<option value="${t}" ${eb?.tier === t ? "selected" : ""}>Úroveň ${t} · od ${THRESH[t]} šichiet</option>`).join("")}</select></div>
          <div class="field"><label for="nb-what">Čo dobrovoľník dostane</label><input class="input" id="nb-what" name="what" value="${esc(eb?.what || "")}" placeholder="Napr. Zľava 15 % na nákup" required></div>
          <div class="field"><label for="nb-max">Koľkokrát za rok</label><select class="input" id="nb-max" name="max">${[["", "Opakovane, bez obmedzenia"], ["1", "Raz za rok"], ["2", "2× za rok"], ["3", "3× za rok"], ["5", "5× za rok"], ["10", "10× za rok"]].map(([v, l]) => `<option value="${v}" ${String(eb?.max || "") === v ? "selected" : ""}>${l}</option>`).join("")}</select></div>
          ${eb?.group ? `<p class="muted fs13">Tento benefit je súčasťou radu, v ktorom vyššia úroveň nahrádza nižšiu.</p>` : `<div class="field"><label for="nb-up">Je to vyššia verzia iného benefitu?</label><select class="input" id="nb-up" name="upgrade"><option value="">Nie, samostatný benefit</option>${DB.benefits.filter(b => b.id !== eb?.id).map(b => `<option value="${b.id}">Ú${b.tier} · ${esc(pname(b))} · ${esc(b.what)}</option>`).join("")}</select>
            <span class="muted fs13">Napríklad 30 % zľava, ktorá na vyššej úrovni nahradí 20 %.</span></div>`}
          <div class="field"><label for="nb-url">Odkaz na e-shop (len pri online zľave)</label><input class="input" id="nb-url" name="url" type="url" value="${esc(eb?.url || "")}" placeholder="https://"></div>
          <div class="field"><label for="nb-code">Zľavový kód na e-shop</label><input class="input mono" id="nb-code" name="code" value="${esc(eb?.code || "")}" placeholder="Nepovinné"></div>
          <button class="btn btn-primary btn-block" type="submit">${eb ? "Uložiť benefit" : "Pridať benefit"}</button>
          ${eb ? `<button class="btn btn-ghost btn-block" type="button" data-a="cancelEditBenefit">Zrušiť úpravu</button>` : ""}
        </form></section>
      <section class="card"><h2 style="font-size:18px;margin-bottom:16px">Nový partner</h2>
        <form class="stack" data-f="newPartner">
          <div class="field"><label for="npa-name">Názov</label><input class="input" id="npa-name" name="name" required></div>
          <div class="field"><label for="npa-where">Kde / poznámka</label><input class="input" id="npa-where" name="where" placeholder="Adresa alebo čo ponúka"></div>
          <p class="muted" style="font-size:13px">PIN sa vygeneruje automaticky. Odovzdajte ho partnerovi osobne.</p>
          <button class="btn btn-ghost btn-block" type="submit">${ico("plus")} Pridať partnera</button>
        </form></section>
    </div>
    <div class="stack">${DB.partners.map(card).join("")}
      <p class="note">Ako to funguje: dobrovoľník ukáže voucher v aplikácii a pokladník doň zadá PIN. Každé použitie sa zapíše. Po troch nesprávnych PINoch sa voucher na 5 minút zablokuje. Pri online zľave dobrovoľník uvidí zľavový kód a odkaz na e-shop.</p></div>
  </div>`;
}

/* nahrávanie fotiek do príspevku (news) alebo termínu (term) */
const photoLists = k => k === "term" ? [S.termKeep, S.termDraft] : [S.keepPhotos, S.draftPhotos];
function photoEditor(k){
  const photos = [].concat(...photoLists(k)), id = k === "term" ? "nt-photos" : "np-photos";
  return `${photos.length ? `<div class="thumbs">${photos.map((p, i) => `<div class="thumb"><button type="button" class="ph" data-a="draftPhoto" data-k="${k}" data-i="${i}" aria-label="Zväčšiť fotku ${i + 1}"><img src="${esc(p)}" alt=""></button>
      <button type="button" class="thumb-x" data-a="dropPhoto" data-k="${k}" data-i="${i}" aria-label="Odstrániť fotku ${i + 1}">${ico("x")}</button></div>`).join("")}</div>` : ""}
    <label class="btn btn-ghost btn-sm" for="${id}" style="align-self:flex-start">${ico("camera")} Pridať fotky</label>
    <input type="file" id="${id}" accept="image/*" multiple hidden data-c="draftPhotos" data-k="${k}">`;
}

function aNews(){
  const en = S.editNews && DB.news.find(x => x.id === S.editNews), v = k => en ? esc(en[k] || "") : "";
  const terms = DB.terms.filter(t => !isPast(t) || (en && t.id === en.termId));
  return `<div class="cols side">
    <section class="card" id="news-form"><div class="row between" style="margin-bottom:16px"><h2 style="font-size:18px">${en ? "Upraviť príspevok" : "Nový príspevok"}</h2>
        ${en ? `<button class="btn btn-ghost btn-xs" data-a="cancelEditNews">Zrušiť úpravu</button>` : ""}</div>
      <form class="stack" data-f="${en ? "editPost" : "newPost"}">
        <div class="seg">${[["info","Novinka"],["help","Hľadáme pomoc"],["photos","Fotky"]].map(([k,l]) => `<button type="button" class="${S.newsKind===k?"on":""}" data-a="newsKind" data-v="${k}">${l}</button>`).join("")}</div>
        <div class="field"><label for="np-title">Nadpis</label><input class="input" id="np-title" name="title" required value="${v("title")}"></div>
        <div class="field"><label for="np-body">Text</label><textarea class="input" id="np-body" name="body" required rows="6">${v("body")}</textarea></div>
        <div class="field"><label for="np-term">Pripojiť termín na prihlásenie</label><select class="input" id="np-term" name="term"><option value="">Bez termínu</option>${terms.map(t => `<option value="${t.id}" ${en && en.termId === t.id ? "selected" : ""}>${fmtShort(D(t.date))} · ${esc(t.title)}</option>`).join("")}</select></div>
        <div class="field"><label>Fotky</label>
          ${photoEditor("news")}</div>
        ${en ? "" : `<label class="check"><input type="checkbox" id="np-push" name="push" ${S.newsKind==="help"?"checked":""}><span>Poslať dobrovoľníkom upozornenie</span></label>
        ${targetPicker()}`}
        <button class="btn btn-primary btn-block" type="submit">${en ? "Uložiť zmeny" : "Zverejniť"}</button>
      </form></section>
    <section><div class="section-h"><h2>Zverejnené</h2></div><div class="stack">${DB.news.map(n => { const key = "news:" + n.id;
      return `<div class="card${S.editNews === n.id ? " editing" : ""}"><div class="row between"><span class="label">${fmtShort(D(n.date))} · ${({info:"Novinka",help:"Hľadáme pomoc",photos:"Fotky"})[n.kind]}${n.photos.length ? ` · ${n.photos.length} ${pl(n.photos.length,"fotka","fotky","fotiek")}` : ""}</span>
        ${S.confirmDel === key ? `<span class="row" style="gap:6px"><button class="btn btn-xs" style="background:var(--bad);color:#fff" data-a="delNews" data-v="${n.id}">Zmazať</button><button class="btn btn-ghost btn-xs" data-a="cancelDel">Nechať</button></span>`
          : `<span class="row" style="gap:6px"><button class="btn btn-ghost btn-xs" data-a="editNews" data-v="${n.id}">Upraviť</button><button class="iconbtn" aria-label="Zmazať príspevok" data-a="askDel" data-v="${key}">${ico("trash")}</button></span>`}</div>
        <div style="font-weight:600;margin-top:6px">${esc(n.title)}</div><p class="muted clamp" style="font-size:14px;margin-top:4px">${esc(n.body)}</p>
        ${(l => l.length ? `<details class="comments" style="margin-top:10px"><summary class="fs13">${REACTIONS.filter(e => l.some(r => r.emoji === e)).join(" ")} ${l.length} ${pl(l.length,"reakcia","reakcie","reakcií")}</summary><div class="rx-who" style="margin-top:8px">${REACTIONS.map(e => [e, l.filter(r => r.emoji === e)]).filter(([, x]) => x.length).map(([e, x]) => `<div><span class="rx-e">${e}</span><span class="num muted">${x.length}</span><span>${x.map(r => esc(r.name)).join(", ")}</span></div>`).join("")}</div></details>` : "")(reactionsOf(n.id))}
        ${commentsOf("news", n.id).length ? `<details class="comments" style="margin-top:10px"><summary class="fs13">${ico("chat")} ${commentsOf("news", n.id).length} ${pl(commentsOf("news", n.id).length,"komentár","komentáre","komentárov")}</summary>${commentList("news", n.id)}</details>` : ""}
        ${n.photos.length ? `<div class="thumbs" style="margin-top:10px">${n.photos.map((p, i) => `<div class="thumb"><button type="button" class="ph" data-a="photo" data-v="${n.id}" data-i="${i}" aria-label="Zväčšiť fotku ${i + 1}"><img src="${esc(p)}" alt="" loading="lazy"></button></div>`).join("")}</div>` : ""}</div>`; }).join("") || `<p class="empty">Zatiaľ nič.</p>`}</div></section>
  </div>`;
}


/* komu poslať upozornenie */
function targetCount(){
  const t = S.tgt;
  const match = DB.vols.filter(v => v.status !== "Bývalý" && v.pushEnabled && (t.mode === "all" ||
    ((!t.help.length || t.help.some(h => v.help.includes(h))) && (!t.when.length || t.when.some(w => v.when.includes(w))))));
  return {match:match.length, dev:match.filter(v => DB.subs?.[v.id]).length};
}
function targetPicker(){
  const t = S.tgt, n = targetCount();
  const chip = (k, o) => `<button type="button" class="chip ${t[k].includes(o) ? "on" : ""}" aria-pressed="${t[k].includes(o)}" data-a="tgtChip" data-k="${k}" data-v="${esc(o)}">${esc(o)}</button>`;
  return `<div class="stack" style="gap:8px;padding-left:28px">
    <div class="seg"><button type="button" class="${t.mode === "all" ? "on" : ""}" data-a="tgtMode" data-v="all">Všetkým</button><button type="button" class="${t.mode === "sel" ? "on" : ""}" data-a="tgtMode" data-v="sel">Vybraným</button></div>
    ${t.mode === "sel" ? `<div class="label">Ako pomáhajú · aspoň jedno z</div><div class="chips">${OPT.help.map(o => chip("help", o)).join("")}</div>
      <div class="label">Kedy môžu</div><div class="chips">${OPT.when.map(o => chip("when", o)).join("")}</div>` : ""}
    <p class="muted fs13">Upozornenie dostane <b>${n.dev}</b> ${pl(n.dev,"dobrovoľník","dobrovoľníci","dobrovoľníkov")} so zapnutými upozorneniami.${n.match > n.dev ? ` Ďalší ${n.match - n.dev} by sa hodili, ale upozornenia si ešte nezapli.` : ""}</p>
  </div>`;
}
const targetOpts = kind => ({kind, ...(S.tgt.mode === "sel" ? {filter:{help:S.tgt.help, when:S.tgt.when}} : {})});

/* ---------- štatistiky účasti a hodín ---------- */
function statsRange(){
  const st = S.st, y = YEAR;
  if (st.period === "month") return [new Date(y, MONTH, 1), new Date(y, MONTH + 1, 0)];
  if (st.period === "prevyear") return [new Date(y - 1, 0, 1), new Date(y - 1, 11, 31)];
  if (st.period === "custom") return [st.from ? D(st.from) : new Date(2000, 0, 1), st.to ? D(st.to) : new Date(2100, 0, 1)];
  if (st.period === "all") return [new Date(2000, 0, 1), new Date(2100, 0, 1)];
  return [new Date(y, 0, 1), new Date(y, 11, 31)];
}
function statsData(){
  const st = S.st, [from, to] = statsRange();
  const okT = t => (st.type === "all" || (t ? t.type : "shift") === st.type) && (st.benefit === "all" || (st.benefit === "yes") === (t ? t.benefit : true));
  const parts = DB.parts.filter(p => { if (p.status !== "confirmed") return false; const t = p.termId ? term(p.termId) : null; if (p.termId && !t) return false;
    const d = partDate(p); return d >= from && d <= to && okT(t); });
  const byTerm = {}, byVol = {};
  for (const p of parts){
    const t = p.termId ? term(p.termId) : null, k = t ? t.id : "m:" + p.label + p.date, h = hoursOf(p);
    (byTerm[k] ||= {t, label:t ? t.title : p.label, date:partDate(p), type:t ? t.type : "shift", benefit:t ? t.benefit : true, people:0, hours:0, manual:!t}).people++;
    byTerm[k].hours += h;
    (byVol[p.vId] ||= {v:vol(p.vId), n:0, hours:0}).n++; byVol[p.vId].hours += h;
  }
  const terms = Object.values(byTerm).sort((a, b) => b.date - a.date), vols = Object.values(byVol).filter(x => x.v).sort((a, b) => b.hours - a.hours || b.n - a.n);
  return {parts, terms, vols, hours:parts.reduce((s, p) => s + hoursOf(p), 0), noHours:parts.filter(p => !hoursOf(p)).length, from, to};
}
function statsTable(){
  const d = statsData();
  if (S.st.by === "people") return {head:["Meno a priezvisko","Účastí","Hodín"], rows:d.vols.map(x => [`${x.v.first} ${x.v.last}`, x.n, String(Math.round(x.hours * 10) / 10).replace(".", ",")])};
  return {head:["Dátum","Termín","Typ","Do benefitov","Ľudí","Hodín spolu"], rows:d.terms.map(x => [fmtNum(x.date), x.label, x.type === "shift" ? "Šichta" : "Podujatie", x.benefit ? "áno" : "nie", x.people, String(Math.round(x.hours * 10) / 10).replace(".", ",")])};
}
function aStats(){
  const st = S.st, d = statsData(), people = d.vols.length;
  const seg = (k, opts) => `<div class="seg">${opts.map(([v, l]) => `<button class="${st[k] === v ? "on" : ""}" data-a="st" data-k="${k}" data-v="${v}">${l}</button>`).join("")}</div>`;
  const per = [["month", MONTHS_FULL[MONTH]], ["year", String(YEAR)], ["prevyear", String(YEAR - 1)], ["all", "Celé obdobie"], ["custom", "Vlastné"]];
  const max = Math.max(1, ...d.vols.map(x => x.hours));
  return `<div class="stack-lg">
    <section class="card stack">
      <div class="fgrid">
        <div class="field"><label for="st-period">Obdobie</label><select class="input" id="st-period" data-c="st" data-k="period">${per.map(([v, l]) => `<option value="${v}" ${st.period === v ? "selected" : ""}>${l}</option>`).join("")}</select></div>
        ${st.period === "custom" ? `<div class="field"><label for="st-from">Od</label><input class="input" id="st-from" type="date" data-c="st" data-k="from" value="${st.from}"></div>
          <div class="field"><label for="st-to">Do</label><input class="input" id="st-to" type="date" data-c="st" data-k="to" value="${st.to}"></div>` : ""}
        <div class="field"><label for="st-type">Druh</label><select class="input" id="st-type" data-c="st" data-k="type">${[["all","Všetko"],["shift","Šichty"],["event","Podujatia"]].map(([v, l]) => `<option value="${v}" ${st.type === v ? "selected" : ""}>${l}</option>`).join("")}</select></div>
        <div class="field"><label for="st-benefit">Do benefitov</label><select class="input" id="st-benefit" data-c="st" data-k="benefit">${[["all","Všetky termíny"],["yes","Len benefitované"],["no","Len mimo benefitov"]].map(([v, l]) => `<option value="${v}" ${st.benefit === v ? "selected" : ""}>${l}</option>`).join("")}</select></div>
      </div>
    </section>
    <div class="kpis">
      <div class="kpi"><b class="num">${people}</b><span>${pl(people,"človek sa zúčastnil","ľudia sa zúčastnili","ľudí sa zúčastnilo")}</span></div>
      <div class="kpi"><b class="num">${d.parts.length}</b><span>${pl(d.parts.length,"potvrdená účasť","potvrdené účasti","potvrdených účastí")}</span></div>
      <div class="kpi"><b class="num">${fmtH(d.hours)}</b><span>odpracovaných spolu</span></div>
      <div class="kpi"><b class="num">${fmtH(people ? d.hours / people : 0)}</b><span>priemerne na človeka</span></div>
      ${(nT => `<div class="kpi"><b class="num">${nT}</b><span>${pl(nT,"termín","termíny","termínov")} s účasťou</span></div>`)(d.terms.filter(x => !x.manual).length)}
    </div>
    ${d.noHours ? `<p class="note">${d.noHours} ${pl(d.noHours,"účasť nemá","účasti nemajú","účastí nemá")} zadané hodiny, rátajú sa ako 0 h. Doplňte dĺžku pri termíne v karte Termíny.</p>` : ""}
    <div class="row between" style="flex-wrap:wrap;gap:10px">${seg("by", [["terms","Podľa termínov"],["people","Podľa ľudí"]])}
      <div class="row" style="gap:8px"><button class="btn btn-ghost btn-sm" data-a="statsCopy" ${d.parts.length ? "" : "disabled"}>Kopírovať</button><button class="btn btn-primary btn-sm" data-a="statsXlsx" ${d.parts.length ? "" : "disabled"}>Stiahnuť Excel</button></div></div>
    ${st.by === "people" ? `<div class="list">${d.vols.map((x, i) => `<div class="row" style="cursor:pointer" data-a="openVol" data-v="${x.v.id}"><span class="mono muted" style="width:22px">${i + 1}</span>${avatar(x.v, "sm")}
        <div class="grow"><div style="font-weight:500">${esc(x.v.first)} ${esc(x.v.last)}</div><div class="hbar"><i style="width:${Math.round(x.hours / max * 100)}%"></i></div></div>
        <div style="text-align:right;white-space:nowrap"><b class="num">${fmtH(x.hours)}</b><div class="muted fs13">${x.n} ${pl(x.n,"účasť","účasti","účastí")}</div></div></div>`).join("") || `<div class="empty">V tomto výbere nie je žiadna účasť.</div>`}</div>`
    : `<div class="tablewrap"><table class="crm stats-t"><thead><tr><th>Dátum</th><th>Termín</th><th class="n">Ľudí</th><th class="n">Hodín</th></tr></thead><tbody>
        ${d.terms.map(x => `<tr${x.t ? ` data-a="openTermA" data-v="${x.t.id}" tabindex="0"` : ""}><td style="white-space:nowrap">${fmtNum(x.date)}</td><td><div class="row" style="gap:8px;flex-wrap:wrap">${x.manual ? '<span class="type shift">Ručne</span>' : typeLabel(x.t)}${x.benefit ? "" : '<span class="pill p-muted">Mimo benefitov</span>'}</div><div style="font-weight:500">${esc(x.label)}</div></td><td class="n">${x.people}</td><td class="n">${fmtH(x.hours)}</td></tr>`).join("")
          || `<tr><td colspan="4" class="empty">V tomto výbere nie je žiadna účasť.</td></tr>`}
        ${d.terms.length ? `<tr class="sum"><td></td><td><b>Spolu</b></td><td class="n"><b>${d.parts.length}</b></td><td class="n"><b>${fmtH(d.hours)}</b></td></tr>` : ""}</tbody></table></div>`}
  </div>`;
}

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
