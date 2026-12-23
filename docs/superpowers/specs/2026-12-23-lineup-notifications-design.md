# Obaveštenja o postavama — dizajn

Datum: 23.12.2026. Projekti: `jarac` (sajt + API) i `jarac-app` (Expo aplikacija).

## Zašto

Danas se postave objavljuju ručno u Viber grupi (ko igra u 17h, ko u 18h, ko je Beli, a ko Šareni). Cilj je da svako ko ima aplikaciju dobije obaveštenje čim selektor rasporedi timove i jednim dodirom vidi teren sa postavama.

## Ciljevi

- **Jedno obaveštenje za ceo dan**, sa svim terminima tog dana koji imaju postavu. Nekad su to dva termina (17h i 18h), a nekad samo jedan, obično 18h.
- Ista poruka za sve, bez ličnog obaveštenja (odluka korisnika: opcija B).
- Imena kao na terenu u aplikaciji: nadimak, a ako ga nema, puno ime.
- Slanje pokreće admin dugmetom, jer se postave čuvaju više puta dok se raspoređuju.
- Tap na obaveštenje otvara aplikaciju na toj utakmici.
- Korisnik može da isključi obaveštenja u aplikaciji.

## Šta ne pravimo

- Igrač ne bira ko je on, a aplikacija nema prijavu.
- Nema automatskog slanja pri svakom čuvanju postave.
- Nema obaveštenja o golovima, rezultatima ni MVP-u (možda kasnije).
- Nema zakazanog slanja (npr. u 12h na dan utakmice).

## Šta bi bio promašaj

- Ljudi dobiju više obaveštenja za istu stvar.
- Obaveštenje sadrži pogrešan termin ili pogrešan tim.
- Na serveru se čuvaju lični podaci uz token uređaja.

## Izabrani pristup

| Pristup | Ocena |
|---|---|
| **Expo Push servis, slanje sa sajta** ✅ | Sajt čuva Expo push tokene u MySQL-u i šalje preko `https://exp.host/--/api/v2/push/send`. Expo dostavlja preko Firebase-a (Android) i APNs-a (iOS, kasnije). Bez novog servera i bez novog naloga osim Firebase projekta. |
| Firebase Cloud Messaging direktno | Više ključeva i koda na serveru, a iOS posebno. Ne donosi ništa više. |
| OneSignal ili sličan servis | Dodatni nalog i SDK, a podaci o uređajima idu trećoj strani. |

Pristup je izabran u razgovoru (korisnik je prepustio odluku).

## Poruka

Primer za dan sa dva termina:

```
Naslov: ⚽ Postave za sredu, 23.12.
Tekst:
17h • BELI: Vlačina, Radosavljević I., Rajko, Spaskovski, Filips, Panta
17h • ŠARENI: Gandra, Vatrogasac, Šomi, Ajde, Miloš J., Duca
18h • BELI: WH, Ogi, Đef, Moša, Zoki P.
18h • ŠARENI: Dili, Zoki M., Obren (BOB), Draško, Nedim
```

- Ulaze utakmice sa **istim datumom** kao izabrana utakmica i sa bar jednim igračem u postavi, poređane po vremenu. Dan sa jednim terminom daje samo njegove dve linije.
- Ime termina je sat početka (`17h`, `18h`, `18:30h` ako nije pun sat).
- Redosled igrača je kao na terenu: golman, odbrana, napad, pa rezerve sa oznakom „(r)“.
- Ako je za taj datum već poslato obaveštenje, naslov počinje sa „🔁 Izmena postava za …“.
- Podaci uz poruku: `{ type: "lineups", matchId, date }`, gde je `matchId` prvi termin tog dana. Tap otvara `/match/{matchId}`.
- Android kanal: `lineups`, naziv „Postave“, visok prioritet.

## Sajt (`jarac`)

**Baza** (`db/migration_push_notifications.sql`, primenjuje se ručno u phpMyAdmin, kao i ranije migracije):

- `push_devices`: `id`, `token` (VARCHAR 255, UNIQUE), `platform` (`android` / `ios`), `enabled` (TINYINT), `app_version`, `created_at`, `last_seen_at`, `disabled_reason`. Bez imena i bez IP adrese.
- `notification_log`: `id`, `kind` (`lineups`), `play_date` (DATE), `match_ids`, `title`, `body`, `sent_count`, `error_count`, `created_at`. Služi za oznaku „poslato u …“ i za naslov „Izmena postava“.

**API:**

- `POST /api/v1/devices` sa telom `{ token, platform, app_version, enabled }` radi upsert po tokenu.
- Token mora da odgovara obliku `ExponentPushToken[...]` ili `ExpoPushToken[...]`. Telo je najviše 2 KB i radi se parametrizovan upit.
- Javna ruta bez prijave: najgore što zloupotreba može je da doda lažne tokene, koje Expo odbije i server zatim isključi.

**Slanje** (`lib/push.ts`):

- Poruke idu u paketima od po 100.
- Ticket sa greškom `DeviceNotRegistered` isključuje token (`enabled = 0`, `disabled_reason`).
- Ako postoji `EXPO_ACCESS_TOKEN` u `.env`, šalje se kao Bearer (opciona zaštita na Expo strani).
- Rezultat se upisuje u `notification_log`.

**Admin** (`/admin/matches/[id]`): nova kartica „Obaveštenje o postavama“ sadrži:

- pregled tačnog teksta koji će biti poslat,
- broj uključenih uređaja,
- kada je poslednji put poslato za taj datum,
- dugme „Pošalji obaveštenje“ (server action uz `isAdmin()` proveru) i prikaz rezultata („Poslato na 23 uređaja“).

Dugme je neaktivno kad nema postave.

**Privatnost:** stranica `/privatnost` se dopunjuje pre objave. Aplikacija uz dozvolu čuva anonimni token uređaja da bi slala obaveštenja o postavama. Isključuje se u aplikaciji, a token se ne povezuje sa imenom.

## Aplikacija (`jarac-app`)

- **`expo-notifications`**: config plugin, Android kanal `lineups` i `android.googleServicesFile` (`google-services.json` iz Firebase-a).
- **Dozvola:** ne traži se pri prvom pokretanju. Na početnom ekranu je kartica „Uključi obaveštenja o postavama“ sa dugmetom, koje tek tada otvara sistemski upit. Kartica se ne prikazuje kad je odgovor već dat.
- **Registracija:** posle dozvole aplikacija uzima Expo push token (`projectId` iz `app.json`) i šalje `POST /api/v1/devices`. Ponavlja se pri svakom pokretanju (osvežava `last_seen_at` i token ako se promeni).
- **Prekidač** u ekranu „Više“: „Obaveštenja o postavama“. Isključivanje šalje `enabled: false`.
- **Tap:** obrađuje se i kad je aplikacija otvorena i kad je pokrenuta iz obaveštenja, i otvara `/match/{matchId}`.
- **Novi build:** obaveštenja ne rade u Expo Go, potreban je EAS build.

## Ograničenja

- Za Android je potreban Firebase projekat: `google-services.json` u aplikaciji i FCM V1 servisni ključ postavljen u EAS (`eas credentials`). Ovo radi vlasnik naloga; vodič je u README-u aplikacije.
- Hosting je deljeni cPanel. Slanje je jedan HTTP poziv ka Expo servisu iz server akcije, a za par stotina uređaja traje ispod sekunde.
- Migraciju na produkcijsku bazu primenjuje korisnik u phpMyAdmin.

## Odluke koje sam doneo sam

- Rezerve ulaze u poruku sa oznakom „(r)“.
- Po danu se šalje samo onoliko obaveštenja koliko puta admin klikne. Ponovni klik daje „Izmena postava“, uz potvrdu u adminu.
- Ticket-i se obrađuju odmah. Kasnije proveravanje potvrda isporuke (receipts) se ne radi u v1.
- Platforma `web` se ne registruje.
