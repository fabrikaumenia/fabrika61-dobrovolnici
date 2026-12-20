/* Fabrika 61 – aplikácia pre dobrovoľníkov
   Jeden ES modul bez build kroku. Dáta sú v Supabase, stránka je statická. */
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm";
import { CFG } from "./config.js";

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
