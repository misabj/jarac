# Admin u aplikaciji: novi termin, postave i izmena utakmice — dizajn (faza 2)

Datum: 23.12.2026. Projekti: `jarac` (sajt + API) i `jarac-app`. Nastavlja fazu 1 (`2026-12-23-app-admin-live-design.md`): ista prijava i isti `/api/v1/admin` API.

## Zašto

Igrači se svake srede javljaju u Viber grupi, a selektor u poruci objavi timove za 17h i 18h. Admin danas tu poruku ručno prepisuje na sajtu, utakmicu po utakmicu. Korisnik želi da sve to lepo i brzo uradi iz aplikacije: da napravi termin za ceo dan, rasporedi ko igra u 17h, a ko u 18h, ko je Beli, a ko Šareni, i ko je rezerva, i da posle po potrebi izmeni vreme i postavu.

## Ciljevi

- **Novi termin za ceo dan** u jednom toku:
  - datum, unapred popunjen sledećom sredom;
  - termini 17h i/ili 18h;
  - selektor, unapred popunjen sa poslednje utakmice;
  - brojevi kola se predlažu sami;
  - postave za svaki termin;
  - jedno dugme „Sačuvaj“.
- **Postava iz Viber poruke:** lepljenje teksta u formatu iz grupe. Aplikacija sama razvrsta termine, Bele i Šarene i rezerve, i prepozna igrače po nadimku ili imenu.
- **Postava dodirom:** pretraga igrača, pa dodir na Beli, Šareni ili Rezerva. Igrač se premešta ili uklanja.
- **Izmena utakmice:**
  - vreme (17h, 18h ili bilo koje), datum, broj kola, selektor, „računa se u statistiku“, napomena;
  - izmena postave na istom ekranu kao pri pravljenju.
- Posle čuvanja aplikacija nudi **„Pošalji obaveštenje o postavama“** (isti tekst i pravila kao admin kartica na sajtu).

## Pravila koja je dao korisnik

- Šesti igrač na listi tima je **rezerva** (svaki posle petog).
- Redosled imena **nije bitan**: pozicije se ne čuvaju, teren ih raspoređuje sam (postojeće pravilo `splitTeam`).
- Vreme utakmice mora moći da se menja (17h ↔ 18h), kao na sajtu.

## Šta ne pravimo

- Brisanje utakmice iz aplikacije (ostaje na sajtu; manji rizik od slučajnog brisanja).
- Biranje pozicija na terenu (golman, odbrana, napad) iz aplikacije.
- Izmena profila igrača. Izuzetak: brzo dodavanje novog igrača (ime i nadimak) kad ga nema u bazi, npr. gost.
- Izveštaj utakmice (tekst) iz aplikacije.

## Šta bi bio promašaj

- Pogrešno prepoznat igrač tiho upisan u postavu. Svako nesigurno prepoznavanje mora da potvrdi admin.
- Isti igrač dva puta u istom terminu.
- Izmena postave briše već unete golove igrača koji ostaje u timu.
- Duplirane utakmice zbog dvostrukog dodira na „Sačuvaj“.

## Pristupi

| Pristup | Ocena |
|---|---|
| **A. Novi termin za ceo dan + izmena po utakmici** ✅ | Izabrao korisnik. Prati kako se termini dogovaraju (jedna poruka za ceo dan). |
| B. Utakmica po utakmica, kao na sajtu | Dvostruki posao za dva termina; Viber poruka se ne uklapa. |
| C. Samo lepljenje Viber poruke | Nema ispravke grešaka i novih imena. |

## Viber format

Primer iz grupe (23.12.2026):

```
17h
BELI
Vlačina
Radosavljević I.
Rajko
Spaskovski
Filips
Panta

ŠARENI
Gandra
...

18h
BELI
WH
...
```

Pravila čitanja (na serveru, `lib/lineupParser.ts`, sa testovima):

- **Red sa vremenom** započinje termin: `17h`, `17`, `17:00`, `17.00`, `u 17h`, `17h:`.
- **Red sa timom:** `BELI`, `BELI TIM`, `ŠARENI`, `SARENI`, `ŠARENI TIM`, bez obzira na velika i mala slova i kvačice, uz dozvoljenu dvotačku.
- Može i u jednom redu: `BELI: Vlačina, Rajko, ...`, sa imenima odvojenim zarezom.
- **Imena** stoje jedno po redu ili su odvojena zarezom. Uklanjaju se brojevi i znaci nabrajanja na početku (`1.`, `-`, `•`) i emoji.
- Ako poruka nema red sa vremenom, cela poruka ide u jedini izabrani termin. Kad su izabrana dva termina, admin bira u koji.
- Prazni redovi i nepoznati redovi pre prvog tima se ignorišu, uz upozorenje.

## Prepoznavanje igrača

Poređenje se radi bez velikih slova, kvačica i interpunkcije (`š→s`, `č/ć→c`, `ž→z`, `đ→dj`; tačke, zarezi i zagrade se uklanjaju; razmaci se sažimaju). Kandidati su svi igrači, a aktivni imaju prednost.

Igrač se smatra **sigurno prepoznatim** kad postoji tačno jedan kandidat, ovim redom:

1. Tačno poklapanje sa nadimkom ili sa punim imenom (`display_name` je „Prezime Ime“). Primer: `Miloš J.` = `Miloš.J`.
2. Isto, ali bez dela u zagradi i bez emojija. Primer: `Obren (BOB)` = `Obren`, a `Zoki TX🍟` se poredi kao `Zoki TX`.
3. Oblik „Reč + inicijal“ (`Radosavljević I.`, `Zoki M.`): jedna reč imena se poklapa celom rečju, a druga počinje inicijalom. Primer: `Radosavljević I.` = Radosavljević Igor.

Kad ima više kandidata, ili nijednog, ime je **nerazrešeno**. Aplikacija ga prikazuje sa ponuđenim kandidatima, pretragom svih igrača i opcijom „Dodaj novog igrača“.

## Sajt (`jarac`): novi admin API

Sve rute traže `Authorization: Bearer` (faza 1).

- `GET /api/v1/admin/players`: svi igrači (`id`, `display_name`, `nickname`, `slug`, `photo_url`, `is_active`).
- `POST /api/v1/admin/players` sa telom `{ display_name, nickname? }`:
  - pravi novog aktivnog igrača, `slug` kao na sajtu;
  - odbija ako isti `display_name` već postoji.
- `GET /api/v1/admin/termin-defaults` vraća `{ date, season, next_round, selector_name, venue }`:
  - `date`: sledeća sreda; ako je danas sreda pre 19h, onda danas;
  - `season`: aktivna sezona;
  - `next_round`: najveći broj kola u aktivnoj sezoni + 1 (iz `match_number` poput `16a`, `16b`, `6`);
  - `selector_name`: sa poslednje utakmice;
  - `venue`: `KSC Jarac`.
- `POST /api/v1/admin/lineup/parse` sa telom `{ text }`:
  - vraća `{ termini: [{ time: "17:00" | null, white: Resolved[], colored: Resolved[] }], warnings }`;
  - `Resolved` je `{ raw, player_id | null, candidates: PlayerRef[], reserve: boolean }`.
- `POST /api/v1/admin/termin`:
  - telo: `{ date, season_id, venue, selector_name, termini: [{ time, match_number, white: id[], colored: id[], white_reserves: id[], colored_reserves: id[] }] }`;
  - pravi sve utakmice i postave **u jednoj transakciji**;
  - odbija ako je isti igrač dvaput u istom terminu ili ako za taj datum i vreme već postoji utakmica (zaštita od dvostrukog dodira);
  - vraća `{ match_ids }`.
- `PATCH /api/v1/admin/matches/:id` sa telom `{ played_at?, match_number?, selector_name?, venue?, is_counted?, notes? }`.
- `PUT /api/v1/admin/matches/:id/lineup` sa telom `{ white, colored, white_reserves, colored_reserves }`. Usklađuje postavu:
  - igrač koji ostaje zadržava golove i ocene, a menja mu se samo tim i oznaka rezerve;
  - novi igrači se dodaju;
  - igrači kojih više nema se uklanjaju;
  - ako uklonjeni igrač ima unete golove, asistencije ili ocenu, odgovor je 409 sa spiskom, a uklanjanje prolazi tek uz `confirm_remove_with_stats: true`;
  - posle izmene se preračunava rezultat.
- `GET /api/v1/admin/matches/:id/notify` vraća pregled (tekst, broj uređaja, poslednje slanje). `POST` šalje obaveštenje. Koristi postojeći `lib/notifications/lineups.ts`.

Upis koristi postojeće funkcije (`createMatch`, `addPlayerToMatch`, `updateMatch`, `removeMatchPlayer`, `updateMatchScoreFromPlayerStats`) i `revalidateMatch`. Rezerva se upisuje kao na sajtu: `lineup_position = 'reserve'` i `comment = 'reserve'`.

**Broj kola:** dva termina daju `{N}a` (ranije vreme) i `{N}b`, a jedan termin daje `{N}`. Admin može da ga promeni.

## Aplikacija (`jarac-app`)

**Admin početna** (`/admin/matches`): gore dugme **„+ Novi termin“**. Svaka utakmica u listi ima „Unos uživo“ i „Izmeni“.

**Novi termin** (`/admin/termin/new`), jedan ekran od tri dela:

1. **Dan:**
   - datum (dugmići „Ova sreda“ i „Sledeća sreda“, plus izbor datuma);
   - prekidači 17h i 18h;
   - selektor;
   - brojevi kola (17a i 17b, mogu da se izmene).
2. **Postave:**
   - kartice po terminu (17h, 18h), svaka sa kolonama Beli i Šareni i listom „Rezerve“ ispod;
   - na vrhu dugme **„Nalepi iz Vibera“**, koje čita tekst iz clipboard-a ili otvara polje za lepljenje;
   - neprepoznata imena stoje gore, žuto označena, sa ponuđenim kandidatima.
3. **„Sačuvaj termin“:**
   - dugme je neaktivno dok ima nerazrešenih imena ili duplikata;
   - posle čuvanja: „Termin sačuvan“ i dugme **„Pošalji obaveštenje“**.

**Dodavanje igrača dodirom:**
- U svakom timu je red „+ Dodaj igrača“, koji otvara pretragu (bez kvačica, kao na ekranu Igrači).
- Dodir na igrača ga dodaje. Posle petog igrača svaki sledeći ide u rezerve, a admin može da ga prebaci.
- Dodir na igrača u postavi otvara meni: „U Bele“, „U Šarene“, „Rezerva“ / „U prvih 5“, „Ukloni“.

**Izmeni utakmicu** (`/admin/match/[id]`):
- polja vreme (brzi izbor 17h ili 18h, ili ručno), datum, broj kola, selektor, „računa se“, napomena;
- ispod je ista komponenta za postavu, ali za jednu utakmicu;
- čuva se dugmetom **„Sačuvaj izmene“**;
- ako uklanjaš igrača sa golovima, aplikacija traži potvrdu.

**Nove biblioteke:** `expo-clipboard` za lepljenje i `@react-native-community/datetimepicker` za izbor datuma i vremena. Instalira se preko `npx expo install`; ako nešto od toga nije u Expo Go, traži novi build.

## Ograničenja

- Sve ide preko postojeće admin prijave (faza 1).
- Nema nove migracije baze.
- Transakcija za pravljenje termina koristi jednu konekciju iz pool-a (`pool.getConnection()`).

## Odluke koje sam doneo sam

- Prepoznavanje imena radi se na serveru, gde ima testove i ceo spisak igrača.
- Dodavanje novog igrača iz aplikacije je dozvoljeno samo sa imenom i nadimkom (za goste). Ostalo se menja na sajtu.
- Uklanjanje igrača sa unetom statistikom traži potvrdu.
- Brisanje utakmice ostaje samo na sajtu.
- Podrazumevani datum: danas, ako je sreda pre 19h, inače sledeća sreda.
- Broj kola: najveći broj u aktivnoj sezoni + 1, sa slovima a i b za dva termina.
