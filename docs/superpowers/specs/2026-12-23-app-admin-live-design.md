# Admin u aplikaciji i unos uživo — dizajn (faza 1)

Datum: 23.12.2026. Projekti: `jarac` (sajt + API) i `jarac-app` (Expo aplikacija).

## Zašto

Rezultati se tokom utakmice danas unose na sajtu (`/admin/matches/:id`), što je sporo na telefonu pored terena. Korisnik želi da iz aplikacije, kao admin, jednim dodirom upiše gol, asistenciju ili autogol, i da se to **odmah** vidi na sajtu i u aplikaciji kod svih ostalih.

## Ko

Admin je korisnik i eventualno još jedan čovek. Oni dele jednu admin šifru (odluka korisnika: pristup B).

## Faze (redosled dogovoren s korisnikom)

1. **Ovaj dokument:** prijava admina u aplikaciji i live unos (golovi, asistencije, autogolovi, ocene, MVP), sa prikazom uživo na sajtu i u aplikaciji.
2. **Kasnije, poseban dizajn:** pravljenje utakmice, raspoređivanje postava i slanje obaveštenja iz aplikacije.

## Ciljevi

- Prijava u aplikaciji istom admin šifrom kao na sajtu (`ADMIN_PASSWORD`).
- Ekran „Unos uživo“: dodir na igrača daje +1 gol, +1 asistenciju ili +1 autogol. Svaka akcija ima poništavanje (−1), a rezultat se vidi odmah.
- Dva admina mogu istovremeno da unose bez gubljenja klikova.
- Promena je na sajtu i u aplikaciji kod gledalaca vidljiva u roku od oko 10 sekundi.
- Posle utakmice: ocene i MVP oznake (napadački i odbrambeni) iz aplikacije.

## Šta ne pravimo u fazi 1

- Pravljenje i brisanje utakmice, raspoređivanje postava, dodavanje igrača u utakmicu (faza 2; do tada na sajtu).
- Lični nalozi, uloge i spisak uređaja sa prijavom.
- WebSocket ili pravi push uživo: deljeni cPanel hosting ga ne podržava pouzdano, pa se koristi osvežavanje na 10 sekundi.
- Istorija svakog klika (minut gola, ko je uneo).

## Šta bi bio promašaj

- Izgubljen gol jer su dva admina kliknula u isto vreme.
- Neko bez šifre može da menja rezultat.
- Gledalac vidi stari rezultat minutima.
- Slučajni dodir upiše gol pogrešnom igraču bez lakog poništavanja.

## Pristupi

| Pristup | Ocena |
|---|---|
| A. Lični nalozi admina (tabela korisnika) | Najviše posla; korisnik ga nije izabrao. |
| **B. Zajednička šifra → token** ✅ | Izabrao korisnik. Šifra se menja na serveru; promena šifre odjavljuje sve uređaje. |
| C. WebSocket uživo | Odbačeno: hosting. Osvežavanje na 10 s daje isti utisak. |

## Sajt (`jarac`)

### Prijava i sesije

Migracija `db/migration_admin_sessions.sql`:

- `admin_sessions`: `id`, `token_hash` (CHAR(64), UNIQUE, SHA-256 tokena), `password_fp` (CHAR(64), SHA-256 trenutne admin šifre), `client` (`app` / `web`), `label` (npr. model telefona, ≤64), `created_at`, `last_used_at`, `expires_at`.

Pravila:

- Token ima 32 nasumična bajta (base64url). Šalje se samo jednom, pri prijavi, a u bazi stoji samo njegov hash.
- Važi 90 dana od poslednje upotrebe (klizno, `expires_at` se pomera najviše jednom dnevno).
- Sesija važi samo dok se `password_fp` poklapa sa trenutnom šifrom: promena `ADMIN_PASSWORD` odjavljuje sve.
- Šifra se poredi u konstantnom vremenu (`crypto.timingSafeEqual` nad SHA-256).
- Zaštita od pogađanja: najviše 5 neuspešnih pokušaja po IP adresi u 15 minuta, u memoriji procesa (jedan Passenger proces; posle restarta se brojač briše, što je prihvatljivo).

Sajt prelazi na isti sistem: kolačić `jarac_admin` sadrži token sesije (`client = web`) umesto same šifre. Time se gasi postojeći problem što je šifra u kolačiću. Postojeći kolačići prestaju da važe, pa se admin jednom ponovo prijavi.

### Admin API (`/api/v1/admin/*`)

Zaglavlje `Authorization: Bearer <token>`. Bez važećeg tokena odgovor je 401. Odgovori se ne keširaju (`no-store`).

- `POST /api/v1/admin/login` sa telom `{ password, label? }` vraća `{ token, expires_at }`. Pogrešna šifra daje 401, a previše pokušaja 429.
- `POST /api/v1/admin/logout` briše tu sesiju.
- `GET /api/v1/admin/matches?scope=live` vraća utakmice od juče do sutra (danas obično 17h i 18h), plus poslednjih 10, za izbor.
- `GET /api/v1/admin/matches/:id` vraća utakmicu, sve igrače sa statistikom i rezultat (oblik kao `MatchPayload`, uz `entry_id`).
- `POST /api/v1/admin/matches/:id/stat` sa telom `{ entry_id, field: "goals" | "assists" | "own_goals", delta: 1 | -1 }`:
  - atomski `UPDATE match_players SET <field> = GREATEST(<field> + ?, 0) WHERE id = ? AND match_id = ?`;
  - zatim `updateMatchScoreFromPlayerStats`, osvežavanje stranica sajta i vraćanje novog stanja utakmice.
- `PATCH /api/v1/admin/matches/:id/players/:entryId` sa telom `{ rating?: number | null, is_attacking_mvp?: boolean, is_defensive_mvp?: boolean }`:
  - ocena je od 0 do 10, sa jednom decimalom (kolona `DECIMAL(3,1)`, na sajtu korak 0.1), ili `null`;
  - MVP oznake se postavljaju po igraču, bez automatskog skidanja sa drugih, isto kao na sajtu.

Upis koristi postojeće funkcije iz `lib/queries.ts` gde god može. Atomski +1/−1 je nova funkcija.

### Prikaz uživo

- Svaki upis poziva `revalidatePath` za iste stranice kao admin sajta (`revalidatePublicPages` se izdvaja u `lib/revalidate.ts`).
- Stranica utakmice na sajtu: kada je utakmica u toku (od početka do +1h), mala klijentska komponenta poziva `router.refresh()` svakih 10 s, dok je tab vidljiv.
- Javni API: `GET /api/v1/matches/:id` i `/api/v1/home` šalju `max-age=5` kada je utakmica u toku, inače 30 kao sada.

## Aplikacija (`jarac-app`)

- **Prijava:** Više → „Admin“ → ekran sa šifrom. Token se čuva u `expo-secure-store`. Posle prijave Više prikazuje „Admin: prijavljen“ i „Odjavi se“.
- **Ulaz u unos:**
  - Više → Admin → lista „Danas“ (17h i 18h) i „Ranije“;
  - na ekranu utakmice dugme „Unos uživo“, vidljivo samo adminu.
- **Ekran „Unos uživo“** (`/admin/live/[id]`):
  - Gore veliki rezultat Beli : Šareni, a ispod dve kolone (Beli, Šareni) sa igračima u redosledu postave.
  - Svaki igrač je kartica sa tri velika dugmeta: **⚽ Gol**, **A**, **AG** (autogol) i brojevima pored.
  - Dodir upisuje +1 odmah na ekranu (optimistički), uz haptiku, i šalje zahtev.
  - Posle svakog upisa se 5 sekundi vidi traka „Gol: Vlačina (Beli) · Poništi“.
  - Dugi pritisak na dugme nudi −1.
  - Ako zahtev ne uspe, broj se vraća, a poruka kaže da nema veze.
  - Ekran povlači stanje sa servera svakih 5 s, pa vidi i unose drugog admina.
  - Ekran ostaje upaljen dok je otvoren (`expo-keep-awake`).
- **Posle utakmice:** na istom ekranu prekidač „Ocene i MVP“. Prikazuje ocenu po igraču (− / + po 0.5, a ocena sa sajta, npr. 7.3, ostaje kakva jeste) i oznake napadačkog i odbrambenog MVP-a.
- **Gledaoci:**
  - ekran utakmice osvežava podatke svakih 10 s dok je utakmica u toku (`refetchInterval`);
  - Početna osvežava podatke svakih 15 s ako je sledeća utakmica u toku, i prikazuje je kao „Uživo“ sa rezultatom.
- Ako token istekne ili je šifra promenjena (401), aplikacija briše token i traži ponovnu prijavu.

## Ograničenja

- Hosting je deljeni cPanel: nema trajnih konekcija, pa se koristi osvežavanje.
- Migracija se primenjuje ručno u phpMyAdmin.
- Nove native biblioteke (`expo-secure-store`, `expo-keep-awake`) traže novi EAS build.

## Odluke koje sam doneo sam

- Klizno trajanje sesije od 90 dana. Promena šifre odjavljuje sve.
- Brojač pokušaja prijave je u memoriji, a ne u bazi.
- Sajt prelazi na tokene i odmah se rešava šifra u kolačiću.
- MVP oznake i ocene slede pravila sajta. Aplikacija menja ocenu po 0.5, jer je to brže na telefonu.
- Admin ekran povlači podatke na 5 s, a gledaoci na 10 s.
- Autogol se unosi igraču koji ga je dao. Rezultat se već tako računa (autogol ide protivničkom timu).
