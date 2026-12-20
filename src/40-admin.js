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
