# Deploy sajta jarac.rs (DreamWeb cPanel)

Jedino pravilo: **na server ide samo paket napravljen skriptom, iz commitovanog koda na grani `main`.**
`main` je uvek isto što radi na jarac.rs.

## 1. Napravi paket (lokalno)

```bash
git switch main
git status                 # mora biti čisto
npm run deploy:package
```

Skripta pravi svež build i paket `_deploy/jarac-<datum>-<commit>/jarac-<datum>-<commit>.zip`.
U paketu su samo `.next-prod/`, `node_modules/` i `server.js`. Skripta sama izbacuje:

- `.env`: na serveru ostaje produkcijski. Next u build ubacuje lokalni, koji bi pregazio bazu.
- `public/`: na serveru ostaju slike i otpremljene fotografije.
- `sharp`: sajt ga ne koristi.

## Migracije baze

Ako izdanje donosi novu migraciju u `db/`, primeni je **pre** postavljanja paketa: phpMyAdmin → baza `pcnrs_jarac` → **Import** → izaberi fajl. Migracije koriste `CREATE TABLE IF NOT EXISTS`, pa je ponovno pokretanje bezbedno.

| Migracija | Za šta |
|---|---|
| `db/migration_push_notifications.sql` | obaveštenja o postavama (tabele `push_devices`, `notification_log`) |
| `db/migration_admin_sessions.sql` | admin u aplikaciji: prijave (tabela `admin_sessions`); posle postavljanja se ponovo prijavi i na sajtu |
| `db/migration_player_aliases.sql` | zapamćeni Viber nadimci (tabela `player_aliases`) |

## 2. Postavi na server (cPanel, folder `jarac.rs`)

1. **Setup Node.js App → jarac.rs → Stop App**
2. File Manager (Settings → „Show Hidden Files“), u `jarac.rs/`:
   - napravi folder `.next-backup` (ako postoji od ranije, prvo ga obriši)
   - označi `.next-prod`, `node_modules` i `server.js` → **Move** → `/jarac.rs/.next-backup`
   - **Ne diraj**: `.env`, `public`, `.htaccess`, `server.cjs`, `package.json`, `tmp`
   - `.htaccess` blokira sve što počinje sa `.next`, pa rezerva nije javno dostupna
3. Upload zip u `jarac.rs/` → desni klik → **Extract** (u `/jarac.rs`)
4. **Start App** (ili Restart)
5. Obriši zip sa servera.

## 3. Proveri

- https://jarac.rs radi i prikazuje utakmice
- https://jarac.rs/admin: login radi
- https://jarac.rs/api/v1/meta vraća `{"api_version":1,...}`
- https://jarac.rs/package.json i https://jarac.rs/.next-prod/BUILD_ID moraju dati **403**

Build se pravi sa lokalnom bazom, pa prva poseta stranice može na trenutak da pokaže stare podatke. Next ih osvežava iz produkcijske baze za nekoliko sekundi.

## 4. Posle par dana bez problema

Obriši folder `.next-backup` sa servera.

## Povratak ako nešto ne radi

Stop App → obriši nove `.next-prod`, `node_modules`, `server.js` → iz `.next-backup` ih vrati (Move) u `/jarac.rs` → Start App.

## Promenljive u `.env` na serveru

| Promenljiva | Opis |
|---|---|
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | baza `pcnrs_jarac` |
| `ADMIN_PASSWORD` | lozinka za /admin |
| `PLAYER_PHOTOS_DIR`, `GALLERY_DIR` | opciono: folderi za otpremljene slike van builda |
| `MOBILE_MIN_APP_VERSION` | opciono: najstarija verzija aplikacije koja još radi (npr. `1.0.0`) |
| `PRIVACY_CONTACT_EMAIL` | kontakt na stranici /privatnost (bez njega piše „obratite se organizatoru“) |
| `EXPO_ACCESS_TOKEN` | opciono: Expo access token, samo ako je u Expo nalogu uključen „Enhanced push security“ |

## `.htaccess` (već postavljeno 18.12.2026, ostaje)

```apache
# --- jarac: zabrani direktan pristup fajlovima aplikacije ---
<IfModule mod_rewrite.c>
RewriteEngine On
RewriteRule ^(\.next[^/]*|node_modules|tmp)(/|$) - [F,L]
RewriteRule ^(log|package\.json|package-lock\.json|server\.c?js|[^/]+\.(tar\.gz|zip|sql|log|md))$ - [F,L]
</IfModule>
```

Pravilo blokira `.next-prod`, `.next-backup`, `node_modules`, `tmp`, `server.js` i zip/sql/md fajlove.
