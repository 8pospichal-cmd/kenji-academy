# E-mailové šablony

Kam: Supabase → **Authentication** → **Emails** → záložka **Templates**.
Odesílá se přes Resend (custom SMTP), odesílatel `noreply@kenjiacademy.cz`.

## Které tři šablony vyměnit

| V dashboardu klikni na | Vlož obsah souboru | Do pole *Subject heading* dej | Kdy tenhle e-mail chodí |
|---|---|---|---|
| **Magic link or OTP** | `magic-link.html` | `Tvoje přihlášení do Kenji Academy` | Přihlášení **stávajícího** člena bez hesla |
| **Confirm sign up** | `confirm-signup.html` | `Vítej v Kenji Academy — potvrď e-mail` | **První** přihlášení nového e-mailu |
| **Reset password** | `reset-password.html` | `Nastavení nového hesla` | Kliknutí na „Zapomněl jsem heslo" |

Ostatní šablony v seznamu (Invite user, Change email address, Reauthentication
a celá sekce Security) web nepoužívá — nech je být.

**Důležité:** `signInWithOtp` posílá novým lidem šablonu **Confirm sign up**, ne
Magic link. Proto musí být hezky obě, jinak nováček dostane jiný e-mail než stálý člen.

## Nutné pro obnovu hesla

Authentication → **URL Configuration** → **Redirect URLs** → přidat:

```
https://kenjiacademy.cz/obnova-hesla.html
https://www.kenjiacademy.cz/obnova-hesla.html
https://www.kenjiacademy.cz/**
```

Bez toho Supabase odkaz z e-mailu odmítne a vrátí člověka na Site URL.
Web má pro jistotu dvě pojistky: posílá adresu bez www (Netlify ji přesměruje
na www i s tokenem) a odkaz pro obnovu, který přistane jinde, sám přesměruje
na `obnova-hesla.html`.

## Záloha odesílání

Když Supabase e-mail pro obnovu hesla nepošle (limit odesílání, chyba SMTP),
prohlížeč zavolá `netlify/functions/password-reset.js`: ta vytvoří odkaz přes
Supabase admin API a pošle ho přímo přes Resend. Potřebuje v Netlify
`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` a `RESEND_API_KEY` (už nastavené
kvůli platbám a e-mailům po nákupu).

## Proměnné v šablonách

`{{ .ConfirmationURL }}` — Supabase ji nahradí odkazem. Je v každé šabloně
dvakrát: v tlačítku a v záložním textovém odkazu pod ním.
Dál jdou použít `{{ .Email }}`, `{{ .Token }}` (šestimístný kód), `{{ .SiteURL }}`.
