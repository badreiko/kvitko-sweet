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

## Nasazení (Netlify)

Objednávky vytváří serverová funkce `netlify/functions/create-order.cjs`
(Firebase Admin SDK): ceny, sklad, doprava, číslo objednávky `KS-YYYYMMDD-NNN`
(datum Europe/Prague) i e-maily se počítají na serveru. Pokladna do kolekcí
`orders` / `orderCounters` / `rateLimits` / `idempotency` / `newsletterPending` nezapisuje.

Odběr novinek používá **double opt-in** (GDPR): `netlify/functions/newsletter-signup.cjs`
vytvoří čekající záznam v `newsletterPending/{token}` a odešle potvrzovací e-mail;
teprve kliknutí na odkaz (`netlify/functions/newsletter-confirm.cjs`) uloží kontakt
v Resend a poté odešle uvítací e-mail. Pokud uložení selže, odkaz zůstane platný
do původní doby vypršení.

### Osobní odběr a doručení

Výchozí režim je osobní odběr. V administraci na `/admin/stores` udržujte aktivní
prodejnu, její adresu a otevírací dobu. Při jediné aktivní prodejně se použije
její adresa a rozvrh i v kontaktech, v patičce a na úvodní stránce. Pokladna
ji vybere automaticky. V obecném nastavení zůstávají záložní údaje.

Vlastní rozvoz zapnete na `/admin/delivery-settings` přepínačem
„Собственная доставка“. Nejdříve ověřte aktivní zóny, ceny a časy.
Změna se uloží okamžitě do `settings/general.deliveryEnabled`. Pokud hodnota
chybí nebo není přesně `true`, pokladna i funkce `create-order` rozvoz odmítnou.
Vypnutím zůstávají zóny a snímky uložené. Viditelnost bloku na úvodní stránce
ovládá samostatné nastavení, které nemění nabídku v pokladně.

Volitelná adresa na Wolt pouze odkazuje na externí stránku obchodu.
Prázdné pole odkaz skryje. Objednávky ani obsah košíku se na Wolt nepřenášejí.

### Potvrzení ceny a sklad

Společná pravidla výpočtu cen jsou v `src/lib/pricing.mjs`. Pokladna, košík,
konfigurátor kytic, editace objednávek i server používají stejné funkce.
Cena jedné kytice zahrnuje květiny, jedno balení a doplňky. Mezisoučet
se zaokrouhluje na dvě desetinná místa před porovnáním s limitem dopravy
zdarma. Server vždy načítá ceny a ověřuje dostupnost přímo ve Firestore.

Pokladnu a funkci `create-order` nasazujte společně. Povinné pole `expectedTotal`
obsahuje částku v Kč včetně dopravy, kterou zákazník viděl při potvrzení.
Server ji porovnává s vlastním výpočtem v transakci. Při rozdílu vrátí HTTP 409
s aktuální nabídkou v `quote`. Objednávka vznikne až po potvrzení nové částky.

Při opakování požadavku po ztrátě spojení používá pokladna stejný náhodný
klíč v rámci karty prohlížeče. V `sessionStorage` je uložen jen klíč pokusu.
Po dobu 24 hodin server vrátí původní číslo objednávky, pokud se údaje shodují.
Při změně údajů vrátí HTTP 409 s polem `idempotencyKey` a pokladna ponechá
košík beze změny. Novou objednávku musí zákazník zahájit výslovně.

Nové objednávky obsahují v `stockDebits` skutečně odepsané množství zboží a
součástí kytic. Při zrušení objednávky v administraci se toto množství vrátí
ve stejné transakci jako změna stavu. Při obnovení se dostupnost znovu ověří.
U starších objednávek bez `stockDebits` se při zrušení použije složení objednávky
a aktuální nastavení skladu. U dříve zrušených objednávek se předpokládá, že
zboží nebylo automaticky vráceno. Historické záznamy se hromadně nepřepočítávají.

### Proměnné prostředí

V Netlify → Site settings → Environment variables nastavte:

| Proměnná | Popis |
| --- | --- |
| `FIREBASE_PROJECT_ID` | ID Firebase projektu |
| `FIREBASE_CLIENT_EMAIL` | `client_email` ze service-account JSON |
| `FIREBASE_PRIVATE_KEY` | `private_key` ze service-account JSON; lze vložit s `\n` místo zalomení řádků (funkce je převede i s případnými uvozovkami) |
| `RESEND_API_KEY` | API klíč Resend pro e-maily zákazníkovi, obchodu a newsletter |
| `ADMIN_EMAIL` | adresa obchodu pro oznámení o nové objednávce a odběratelích (výchozí `kvetiny.na.paloucku@gmail.com`) |
| `SITE_URL` | veřejná URL webu pro odkazy potvrzení odběru newsletteru (výchozí `https://kvitko-sweet.netlify.app`) |
| `RESEND_AUDIENCE_ID` | volitelné — ID seznamu pro odběr novinek. Bez něj se odběratel uloží do obecných kontaktů Resend bez přiřazení k segmentu. |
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
