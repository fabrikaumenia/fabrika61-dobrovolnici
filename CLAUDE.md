# Fabrika 61 – aplikácia pre dobrovoľníkov

Pokyny a kontext pre Claude. Odpovedaj po slovensky. Používateľ (Martin, OZ Fabrika Umenia) nie je programátor:
vysvetľuj jednoducho, bez technického žargónu, a pred väčšími zmenami sa krátko opýtaj.

## O čom to je
Občianske združenie Fabrika Umenia robí kultúru v starej Baťovej fabrike č. 61 v Partizánskom.
Aplikácia slúži ich dobrovoľníkom (~200 ľudí) a nahrádza CRM Raynet – všetka evidencia dobrovoľníkov je len tu.

- **Šichta** = brigáda vo fabrike (upratovanie, opravy). **Podujatie** = koncert, výstava…; pomoc na podujatí sa tiež počíta.
- **Úrovne** podľa počtu potvrdených účastí v aktuálnom roku: 3 / 5 / 7 / 9 (úroveň 1–4). Ročne sa nuluje, celkový počet sa vedie (+ `prior_count` = šichty z minulých rokov).
- **Dobrovoľník mesiaca**: pri rovnosti vyhrávajú všetci.
- **Benefity** od partnerov podľa úrovne. Voucher: dobrovoľník ukáže voucher, partner zadá 4-miestny PIN (bez schvaľovania adminom), po 3 chybných PIN-och zámok. Limit použití nastaviteľný pri každom benefite (zľavy opakovane, napr. Hvezdáreň/LAJF raz ročne); vyššia verzia benefitu v tej istej skupine (`group_key`) nahrádza nižšiu. Online benefity = zľavový kód + odkaz.
- **Push notifikácie** (namiesto Wallet): predvolene zapnuté, dobrovoľník ich môže vypnúť. Pripomienka deň vopred o 16:00 (pg_cron), cielenie podľa foriem pomoci a dní, status „Bývalý“ nedostáva nič, notifikácia pri potvrdenej účasti a novej úrovni, pri úprave termínu len prihláseným. iPhone: len ak je app pridaná na plochu. Každé upozornenie má odkaz (`link`): `#termin=ID` (nový termín, zmena, pripomienka, komentár pri termíne), `#novinka=ID` (novinka, komentár, reakcia), `#benefity` (nová úroveň), `#domov` (potvrdená účasť), `#hra`. Ťuknutie otvorí aplikáciu priamo tam (`openLink` v `50-actions.js`; ak je app otvorená, `sw.js` pošle odkaz cez postMessage). Pripomienky posiela Edge Function `send-push` (zdroj v `supabase/functions/send-push`, nasadená verzia 5).
- **Účasť** sa dá potvrdiť („Bol tu“/„Neprišiel“, ručné pridanie) až v deň termínu alebo po ňom – pri budúcich termínoch sú tlačidlá vyblednuté a neaktívne (kontroluje aj databáza).
- **Registrácia**: vstupný formulár (4 kroky, GDPR text Fabrika Umenia). Pri registrácii sa existujúci profil spáruje podľa e-mailu, inak podľa telefónu (len ak sa zhoduje s práve jedným nepripojeným profilom). Už po 1. kroku formulár overí (RPC `registration_check`), či e-mail/telefón nepatrí existujúcemu účtu – vtedy ponúkne prihlásenie / zabudnuté heslo so skrytou nápovedou e-mailu (napr. `ja•••@gmail.com`); pri zhode len podľa telefónu sa dá pokračovať („Nie som to ja“).
- **Termíny**: dobrovoľník ich vidí ako zoznam alebo kalendár (prepínač, pamätá sa v prehliadači); kliknutím sa otvorí detail (popis, dĺžka, obsadenosť, prihlásenie). Domov: Šichty / Podujatia / Novinky, z každého 2 a „Zobraziť viac“.
- **Novinky**: kartička sa dá rozkliknúť (detail s celým textom, klikateľné odkazy, galéria); ťuknutím na fotku sa zväčší (listovanie šípkami/potiahnutím). Admin môže zverejnený príspevok upraviť (text, druh, termín, pridať/odobrať fotky – odobraté sa zmažú aj z úložiska).
- **Fotky pri termínoch** (`terms.photos`, migrácia 012): admin ich pridá pri úprave termínu (bucket `news`, priečinok `terms/`); dobrovoľník ich vidí len v detaile termínu úplne dole, ťuknutím sa zväčšia.
- **Počítadlo** účastí sa volá „dobrodružstvá“. Na Domove dve dlaždice (`.tiles`): vľavo „Tento rok“ = veľké číslo všetkých potvrdených účastí tento rok + „Spolu od začiatku“; vpravo „Do benefitov“ s darčekom, tenký kruh (`benefitRing`, 9 = plný kruh, zárezy a malé značky Ú1–Ú4) s počtom benefitovaných v strede, pod ním úroveň a koľko chýba do ďalšej (`levelLines`). Texty pod číslom a kruhom sú v oboch dlaždiciach zarovnané. Na Domove nie je sekcia „Moje najbližšie“.
- **Komentáre** (`comments`, migrácia 013): pod novinkami a termínmi (v detaile, úplne dole). Vidia všetci prihlásení (RPC `comments_feed` s menom autora), píše dobrovoľník za seba (nie „Bývalý“), zmazať môže autor alebo admin, upraviť len autor (migrácia 014, `edited_at`, zobrazí sa „(upravené)“). Pri novom komentári trigger `notify_admins_comment` pošle push adminom (cez `send-push`, tajný kľúč v `private.app_config`, prevzatý z cron úlohy).
- **Reakcie na novinky** (`news_reactions`, migrácia 016): 10 emoji (❤️ 👍 😂 😮 🎉 👏 😢 🙏 💪 🔥), jedna reakcia na človeka a novinku (nová nahradí predošlú, ťuknutím na tú istú sa zruší), môžu všetci prihlásení vrátane „Bývalých“. Na kartičke aj v detaile tlačidlo „Reagovať“ + súhrn; ťuknutím na súhrn sa ukáže, kto reagoval (RPC `reactions_feed`). Admin dostane push pri prvej reakcii človeka na novinku (trigger `notify_admins_reaction`, `private.reaction_notified`). V admin Novinkách súhrn reakcií.
- **Do benefitov** (`terms.benefit`): len takto označené termíny sa rátajú do úrovní a benefitov (`year_count`); ostatné sa rátajú do celkového počtu, štatistík a Dobrovoľníka mesiaca. Úrovne v Benefitoch majú zelený (aktívne) / červený (neaktívne) krúžok.
- **Hodiny**: `terms.hours` (pri zadaní termínu, inak sa vypočíta z času, aj cez polnoc) + `participations.hours` = úprava pri človeku. Admin **Prehľad**: kartičky rátajú všetky potvrdené účasti a hodiny (aktívni, dobrodružstvá a hodiny za rok, december), pod čiarou „z toho do benefitov“. Admin karta **Štatistiky**: obdobie, druh, benefitované; podľa termínov / ľudí; export do Excelu.
- **Dátum narodenia**: výber deň / mesiac / rok (rok povinný pri registrácii a prvom vyplnení), uloží sa ako text `21. 7. 1990`; veková kategória sa doplní sama.
- **Výber dobrovoľníka** (admin: ručné pridanie účastníka k termínu, Skener „Alebo vyber ručne“): `volPicker` – písaním filtruje (bez diakritiky, meno aj priezvisko, kód), dá sa aj rozrolovať; Enter vyberie prvého.
- **Duplicity**: v CRM štítok „Duplicita?“ a na karte dobrovoľníka tlačidlo „Zlúčiť do tohto profilu“ (RPC `admin_merge_volunteers`).
- **Hra Hadík 61** (záložka „Hra“, `src/25-game.js`, migrácia 015): retro pixelový hadík – tmavý displej, žltý hadík a kúsky (`#EAC51E`), ovládanie šuchnutím (počítač: šípky/WASD), prechod cez steny, veľmi mierne zrýchľovanie (150 ms → min. 100 ms), 10 bodov za kúsok, po každom 5. kúsku bonus (rovnobežník z loga, 20 + zostávajúce kroky), zachvenie (len Android). Pauza nie je: medzerník hru len spustí, odchod z aplikácie (iná karta, hovor, iné okno) hru ukončí a výsledok uloží. Hra beží vo vrstve `#game` mimo `#root`. Výsledky v `game_scores` len cez RPC `game_submit` (kontrola: max ~30 bodov/s, hry sa nesmú prekrývať) a `game_board` (najlepšie skóre celkovo / tento mesiac / minulý mesiac = Hráč mesiaca, pri rovnosti všetci). Hrať môžu aj „Bývalí“. Pri predbehnutí v top 10 príde push (max. raz za 6 h, `private.game_notified`, vypínač `volunteers.game_push`), odkaz `#hra` otvorí záložku hry.
- Dizajn: minimalistický (Apple/Tesla), logo FABRIKA 61 (rovnobežník), čierna/biela/žltá `#EAC51E`, svetlý aj tmavý režim.
- Oslavnú animáciu (jazvečík) sme zvažovali, ale **nepridávame ju**.

## Technika
- Statická app bez build nástrojov: vanilla JS (ES modul), `src/*.js` sa spájajú v poradí názvov.
  - `00-core.js` stav `S`, dáta `DB`, dátumy, ikony · `10-data.js` načítanie zo Supabase, push · `20-volunteer.js` pohľad dobrovoľníka, benefity, voucher · `30-form-crm.js` formulár, CRM, duplicity, export · `40-admin.js` administrácia · `50-actions.js` akcie `A`, render, boot.
  - `styles.html` (CSS), `logo-symbols.html`, `public/` (service worker `sw.js`, manifest, ikony).
- **Build:** `python3 build.py && rm -rf docs && cp -r dist docs && python3 demo/build-demo.py`
  - `docs/` = to, čo beží naostro (GitHub Pages z `main` / `docs`). Bez skopírovania do `docs/` sa zmena neprejaví.
  - `demo/index.html` = klikací prototyp s vymyslenými dátami (`demo/mock-demo.js`, falošný Supabase klient, PIN partnerov 1234). Zverejnený ako artefakt „Fabrika 61 Dobrovoľníci“ (slug `5656fd58-43af-4682-adff-68247015dba5`). Pri nových RPC doplň aj mock v `mock-demo.js`.
  - Pred nasadením otestuj demo v Playwright (prihlásenie cez výber „Prihlásiť ako“).
- **Supabase** (projekt `yvjqasfknlzquvoqcwni`, eu-west-1, free plán): Postgres 17, RLS, SECURITY DEFINER RPC, Storage (avatars, news), pg_cron + pg_net, Edge Function `send-push` (web-push, VAPID; cron volá s hlavičkou `x-cron-secret`).
  - Migrácie v `supabase/migrations/` (001–017). Všetky sú už nasadené. Nové zmeny databázy = nový súbor `018_…sql`, nasadiť cez Supabase SQL editor alebo Management API (potrebuje Supabase token od Martina).
  - Kľúčové funkcie: `handle_new_user` (registrácia/párovanie), `protect_volunteer` (dobrovoľník nemôže meniť rolu/stav/e-mail…), `redeem_voucher`, `month_leaders`, `term_counts`, `admin_delete_volunteer` (GDPR), `admin_merge_volunteers`, `registration_check`, `check_attendance_date`, `comments_feed`, `notify_admins_comment`, `reactions_feed`, `notify_admins_reaction`, `game_submit`, `game_board`, `ping`.
- **GitHub Actions:** `keepalive.yml` (2× týždenne ping, aby sa free projekt neuspal), `backup.yml` (nedeľa, šifrovaný pg_dump ako artifact na 90 dní; secrets `SUPABASE_DB_PASSWORD`, `BACKUP_PASSPHRASE` má len Martin).
- Auth: heslo, magic link, obnova hesla. E-maily idú cez vlastné SMTP Websupport (`dobrovolnici@fabrikaumenia.sk`, smtp.m1.websupport.sk:465; vo Websupporte musí byť pri schránke povolené prihlásenie z **Írska**, inak chyba 535). Šablóny e-mailov sú slovenské, s logom `public/email-logo.png` (načítava sa z GitHub Pages). Limit 150 e-mailov/hod. (zvýšené z 30 pred vianočnou večerou 20. 12. 2026; Websupport má aj vlastný limit). Potvrdenie e-mailu pri registrácii je zapnuté (od 9. 12. 2026).
  - Odkaz na obnovu hesla: `#…type=recovery` sa zachytí pri štarte (`50-actions.js`) → obrazovka „Nové heslo“; `enterApp` vtedy neprepína obrazovku.

## Bezpečnosť
- **Repozitár je verejný.** Nikdy doň nedávaj tokeny, heslá, PIN-y partnerov ani osobné údaje dobrovoľníkov. `config.json` obsahuje len verejný anon kľúč – to je v poriadku.
- Skutočné údaje dobrovoľníkov nepatria do dema ani do artefaktov.
- Supabase token (Management API) si vypýtaj od Martina, len keď treba meniť databázu, a nikam ho neukladaj do repozitára.

## Otvorené / nápady
- Vlastná subdoména (napr. dobrovolnici.fabrika61.sk), text zásad ochrany osobných údajov.
- Epurshoes: chýba zľavový kód (zistí Martin).
- Rozhodnutie o Supabase Pro (zatiaľ free + zálohy).
