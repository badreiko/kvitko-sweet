# Kvitko Sweet - Květinový obchod

Kvitko Sweet je moderní květinový obchod s ukrajinským nádechem. Nabízíme čerstvé květiny, pokojové rostliny a dárkové předměty.

## Instalace

1. Nainstalujte závislosti:
```bash
npm install
```

2. Spusťte vývojový server:
```bash
npm run dev
```

3. Otevřete `http://localhost:3000` v prohlížeči

## Struktura projektu

- `src/` - Zdrojové soubory aplikace
  - `components/` - Reusable komponenty
  - `pages/` - Stránky aplikace
  - `assets/` - Statické assets (SVG, obrázky)
  - `index.css` - Globální styly a Tailwind konfigurace

## Technologie

- React 18
- TypeScript
- Tailwind CSS
- Vite
- React Router
- Radix UI
- Lucide React icons

## Nasazení (Netlify) — proměnné prostředí

Objednávky vytváří serverová funkce `netlify/functions/create-order.cjs`
(Firebase Admin SDK): ceny, sklad, doprava, číslo objednávky `KS-YYYYMMDD-NNN`
(datum Europe/Prague) i e-maily se počítají na serveru. Klient do kolekcí
`orders` / `orderCounters` / `rateLimits` / `idempotency` / `newsletterPending` nezapisuje.

Odběr novinek používá **double opt-in** (GDPR): `netlify/functions/newsletter-signup.cjs`
vytvoří čekající záznam v `newsletterPending/{token}` a odešle potvrzovací e-mail;
teprve kliknutí na odkaz (`netlify/functions/newsletter-confirm.cjs`) přidá e-mail
do Resend audience a odešle uvítací e-mail.

V Netlify → Site settings → Environment variables nastavte:

| Proměnná | Popis |
| --- | --- |
| `FIREBASE_PROJECT_ID` | ID Firebase projektu |
| `FIREBASE_CLIENT_EMAIL` | `client_email` ze service-account JSON |
| `FIREBASE_PRIVATE_KEY` | `private_key` ze service-account JSON; lze vložit s `\n` místo zalomení řádků (funkce je převede i s případnými uvozovkami) |
| `RESEND_API_KEY` | API klíč Resend pro e-maily zákazníkovi, obchodu a newsletter |
| `ADMIN_EMAIL` | adresa obchodu pro oznámení o nové objednávce a odběratelích (výchozí `kvetiny.na.paloucku@gmail.com`) |
| `SITE_URL` | veřejná URL webu pro odkazy potvrzení odběru newsletteru (výchozí `https://kvitko-sweet.netlify.app`) |
| `RESEND_AUDIENCE_ID` | volitelné — ID Resend audience pro potvrzené odběratele newsletteru |
| `RATE_LIMIT_SALT` | volitelné — sůl pro hash klíčů v `rateLimits` a `idempotency` (výchozí = project ID) |

Bez Admin přihlašovacích údajů funkce `create-order` a `newsletter-signup` vrací 500 s obecnou chybou
(kontaktní formulář má záložní in-memory limit).

### Firestore TTL politiky

Pro automatické mazání expirovaných záznamů zapněte ve **Firebase Console → Firestore → Time-to-live**
TTL politiku na poli `expiresAt` pro následující kolekce:

- `rateLimits` (sdílený rate limiting objednávek, kontaktního formuláře a newsletteru)
- `idempotency` (klíče idempotence objednávek, platnost 24 h)
- `newsletterPending` (čekající potvrzení odběru newsletteru, platnost 48 h)

## Licence

MIT
