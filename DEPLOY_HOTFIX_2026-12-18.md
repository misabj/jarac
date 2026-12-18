# Jarac – hitna zakrpa (18.12.2026)

Paket: `jarac-hotfix-2026-12-18.zip` (u ovom folderu)

Sadrži:
- `.next-prod/` – isti live build kao do sada (sve funkcije ostaju), samo lakši CSS za telefon
- `node_modules/` – Next.js 15.0.5 (zakrpa za React2Shell, CVE-2025-55182; 15.0.6+ ne radi sa ovim buildom – kvari klijentsku navigaciju), bez `sharp`-a
- `public/` – smanjene slike igrača (35MB → 1.4MB) i galerije (16MB → 8MB)

## Koraci u cPanelu (folder `jarac.rs`)

1. **Setup Node.js App → jarac.rs → Stop App**
2. U File Manageru, u `jarac.rs/`:
   - **obriši** `jarac-deploy.tar.gz` (javno dostupan, sadrži stari `.env`!)
   - **obriši** `.next`, `.next-prod-backup` (stari buildovi, javno čitljivi)
   - preimenuj `.next-prod` → `.next-prod-old` (rezerva za povratak)
   - u `node_modules/` **obriši** foldere `next`, `@next`, `sharp`, `@img`
3. Upload `jarac-hotfix-2026-12-18.zip` u `jarac.rs/` → desni klik → **Extract** (u `/jarac.rs`), potvrdi prepisivanje
4. Otvori `.htaccess` (Edit) i **na sam vrh** dodaj (ne briši ono što već postoji):

   ```apache
   # --- jarac: zabrani direktan pristup fajlovima aplikacije ---
   <IfModule mod_rewrite.c>
   RewriteEngine On
   RewriteRule ^(\.next[^/]*|node_modules|tmp)(/|$) - [F,L]
   RewriteRule ^(log|package\.json|package-lock\.json|server\.c?js|[^/]+\.(tar\.gz|zip|sql|log|md))$ - [F,L]
   </IfModule>
   ```
5. **Setup Node.js App → Start App** (ili Restart)
6. Obriši `jarac-hotfix-2026-12-18.zip` sa servera.

## Provera posle postavljanja

- https://jarac.rs – radi, prikazuje utakmice
- https://jarac.rs/admin – login radi
- https://jarac.rs/package.json i https://jarac.rs/.next-prod/BUILD_ID → moraju dati **403**

## Povratak ako nešto ne radi

Stop App → obriši novi `.next-prod` → preimenuj `.next-prod-old` u `.next-prod` → Start App.
(Ako treba i stari `next`: u `package.json` na serveru je već `next`, klik "Run NPM Install".)

## Napomena

Ovo je privremena zakrpa. Konačno rešenje je build iz izvornog koda na Next.js 15.5.31+
(lokalni projekat je već prebačen), ali lokalnom izvornom kodu fale funkcije koje live ima
(zaključavanje statistike, MVP napada/odbrane, nedeljno bodovanje) – **ne deployovati
lokalni build dok se te funkcije ne vrate u kod.**
