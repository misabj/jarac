import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Politika privatnosti • Jarac',
  description: 'Kako sajt jarac.rs i mobilna aplikacija Jarac postupaju sa podacima.',
};

// Static page; the contact address comes from the server's .env (PRIVACY_CONTACT_EMAIL).
export const dynamic = 'force-dynamic';

const UPDATED = '23.12.2026.';

export default function PrivacyPage() {
  const email = process.env.PRIVACY_CONTACT_EMAIL?.trim();

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 py-8 sm:py-12">
      <header className="mb-8">
        <div className="chip mb-3">
          <span className="h-1.5 w-1.5 rounded-full bg-primary" />
          Ažurirano {UPDATED}
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">Politika privatnosti</h1>
        <p className="text-muted mt-2">
          Za sajt <span className="text-text">jarac.rs</span> i mobilnu aplikaciju <span className="text-text">Jarac</span> (Android i iOS).
        </p>
      </header>

      <div className="card p-5 sm:p-8 space-y-7 text-[15px] leading-relaxed text-text/90">
        <Section title="Ukratko">
          <p>
            Jarac je statistika rekreativnog fudbalskog termina u KSC Jarac. Aplikacija i sajt prikazuju rezultate,
            postave timova i statistiku igrača. <strong>Aplikacija ne traži nalog, ne prikuplja lične podatke o korisniku,
            ne koristi reklame ni alate za praćenje i ne deli podatke sa trećim licima.</strong>
          </p>
        </Section>

        <Section title="Mobilna aplikacija">
          <ul className="list-disc pl-5 space-y-2">
            <li>
              Aplikacija čita javne podatke sa sajta jarac.rs: utakmice, tabelu, igrače i galeriju. Ne šalje
              serveru nikakve lične podatke korisnika.
            </li>
            <li>
              <strong>Obaveštenja o postavama</strong> su opciona i uključuju se samo uz dozvolu korisnika. Tada
              aplikacija serveru šalje anonimni token uređaja koji izdaje Expo (servis za slanje obaveštenja), uz
              platformu (Android ili iOS) i verziju aplikacije. Token se ne povezuje sa imenom, nalogom ni IP
              adresom i služi samo za slanje obaveštenja o postavama timova. Obaveštenja se dostavljaju preko
              servisa Expo, Google Firebase Cloud Messaging (Android) i Apple Push Notification (iOS).
            </li>
            <li>
              Obaveštenja se isključuju u aplikaciji (ekran „Više“) ili u podešavanjima telefona. Token uređaja koji
              više ne prima obaveštenja server automatski deaktivira.
            </li>
            <li>
              Da bi radila i bez interneta, aplikacija poslednje preuzete podatke i fotografije čuva na samom
              telefonu (do 7 dana). Ovi podaci se brišu brisanjem podataka aplikacije ili njenim uklanjanjem.
            </li>
            <li>
              Osim dozvole za obaveštenja, aplikacija ne traži pristup kameri, mikrofonu, lokaciji, kontaktima ni fotografijama na telefonu.
            </li>
            <li>
              Kao i svaki internet zahtev, pristup serveru beleži tehničke podatke (IP adresa, vreme, tip uređaja) u
              standardnim serverskim logovima hosting provajdera. Oni služe samo za rad i bezbednost servera.
            </li>
          </ul>
        </Section>

        <Section title="Sajt jarac.rs">
          <ul className="list-disc pl-5 space-y-2">
            <li>Sajt ne koristi reklame, analitiku ni kolačiće za praćenje.</li>
            <li>
              Jedini kolačić služi za prijavu administratora u administratorski deo sajta. Posetioci ga ne dobijaju.
            </li>
          </ul>
        </Section>

        <Section title="Podaci o igračima">
          <p>
            Sajt i aplikacija prikazuju ime, nadimak, fotografiju, poziciju, ocene veština i sportsku statistiku
            igrača termina, kao i imena onih koji su podržali „kasu za pivo“, ako su pristali na javni prikaz. Ove
            podatke unosi organizator termina.
          </p>
          <p className="mt-3">
            Igrač može u svakom trenutku da zatraži izmenu ili uklanjanje svojih podataka ili fotografije, i zahtev
            će biti ispunjen bez odlaganja.
          </p>
        </Section>

        <Section title="Kontakt">
          <p>
            Za pitanja o privatnosti i zahteve za izmenu ili brisanje podataka:{' '}
            {email ? (
              <a href={`mailto:${email}`} className="text-secondary hover:underline">
                {email}
              </a>
            ) : (
              <span>obratite se organizatoru termina.</span>
            )}
          </p>
        </Section>

        <Section title="Izmene">
          <p>
            Ako se način obrade podataka promeni, ova stranica će biti ažurirana pre nego što izmena stupi na
            snagu.
          </p>
        </Section>
      </div>

      <p className="mt-6 text-center text-sm text-muted">
        <Link href="/" className="hover:text-text">← Nazad na početnu</Link>
      </p>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="font-display text-xl font-bold mb-2 text-text">{title}</h2>
      {children}
    </section>
  );
}
