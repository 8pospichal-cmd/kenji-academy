'use strict';
const Mail = require('./_mail.js');

// Záložní cesta pro „Zapomenuté heslo". Primárně posílá e-mail Supabase Auth
// (auth.js → resetPasswordForEmail). Když to selže (limit odesílání, chyba SMTP),
// prohlížeč zavolá tuhle funkci: odkaz pro obnovu vytvoří Supabase admin API
// a e-mail odejde přímo přes Resend.
//
// Neexistující účet nic nedostane a nic se nezaloží — odpověď je navenek vždy
// stejná, ať se přes funkci nedá zjišťovat, kdo má účet.

// Návratová adresa musí být v Supabase → Authentication → URL Configuration.
// Povolená je adresa bez www; Netlify ji přesměruje na www i s tokenem za #.
const RESET_PAGE = 'https://kenjiacademy.cz/obnova-hesla.html';

// Krátké přibrždění opakovaných žádostí na stejný e-mail (v rámci běžící instance).
const recent = new Map();
const THROTTLE_MS = 60 * 1000;

function json(statusCode, body) {
  return { statusCode, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, body: JSON.stringify(body) };
}

function validEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 254;
}

async function recoveryLink(email) {
  const res = await fetch(`${process.env.SUPABASE_URL}/auth/v1/admin/generate_link`, {
    method: 'POST',
    headers: {
      apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ type: 'recovery', email, redirect_to: RESET_PAGE })
  });
  if (!res.ok) {
    // 404/422 = účet neexistuje; ostatní stavy zalogujeme.
    if (res.status !== 404 && res.status !== 422) console.warn(`password-reset: generate_link ${res.status}: ${await res.text()}`);
    return null;
  }
  const data = await res.json();
  return data.action_link || (data.properties && data.properties.action_link) || null;
}

function resetEmail(link) {
  const body =
    Mail.heading('Nastavení nového hesla') +
    Mail.paragraph('Někdo (nejspíš ty) požádal o nové heslo do Kenji Academy. Klikni na tlačítko a nastav si ho — odkaz platí hodinu.') +
    Mail.button(link, 'Nastavit nové heslo') +
    Mail.paragraph(`Tlačítko nefunguje? Zkopíruj do prohlížeče tenhle odkaz:<br><a href="${Mail.esc(link)}" style="color:#8A5A14;word-break:break-all;">${Mail.esc(link)}</a>`) +
    Mail.paragraph('Pokud jsi o nové heslo nežádal, e-mail klidně ignoruj — heslo zůstává beze změny.');
  return {
    html: Mail.layout({ title: 'Nastavení nového hesla', preheader: 'Odkaz pro nastavení nového hesla do Kenji Academy', body }),
    text: 'Nastavení nového hesla do Kenji Academy\n\nOdkaz (platí hodinu):\n' + link + '\n\nPokud jsi o nové heslo nežádal, e-mail ignoruj.'
  };
}

exports.handler = async function handler(event) {
  if (event.httpMethod !== 'POST') return json(405, { ok: false });
  let email = '';
  try { email = String(JSON.parse(event.body || '{}').email || '').trim().toLowerCase(); } catch (e) {}
  if (!validEmail(email)) return json(400, { ok: false, err: 'Zadej platný e-mail.' });
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.error('password-reset: chybí SUPABASE_URL nebo SUPABASE_SERVICE_ROLE_KEY');
    return json(500, { ok: false });
  }

  const now = Date.now();
  if (now - (recent.get(email) || 0) < THROTTLE_MS) return json(200, { ok: true });
  recent.set(email, now);

  try {
    const link = await recoveryLink(email);
    if (link) {
      const mail = resetEmail(link);
      const sent = await Mail.sendEmail({ to: email, subject: 'Nastavení nového hesla', html: mail.html, text: mail.text });
      if (!sent) return json(502, { ok: false });
    }
    return json(200, { ok: true });
  } catch (e) {
    console.error('password-reset:', e.message);
    return json(500, { ok: false });
  }
};
