#!/usr/bin/env node
// Upload di un AAB su Google Play tramite Play Developer API v3, con service account.
// Nessuna dipendenza esterna: JWT RS256 via node:crypto + fetch globale (Node >= 18).
//
// Env:
//   PLAY_SERVICE_ACCOUNT_JSON  chiave JSON privada del service account (secret Actions)
//   PLAY_PACKAGE_NAME          applicationId (default com.tecmat.emanager)
//   PLAY_TRACK                 traccia di destinazione (default "alpha" = test chiusi; alias: closed->alpha, open->beta)
//   PLAY_RELEASE_NAME          nome della release (default: GITHUB_REF_NAME o nome file)
//   DRY_RUN=1                  stampa il piano senza chiamate di rete
//
// Uso: node scripts/play-upload.mjs [percorso/app.aab]

import { existsSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { createPrivateKey, sign as cryptoSign } from 'node:crypto';

const aabPath = process.argv[2] || 'apps/web/app.aab';
const dryRun = process.env.DRY_RUN === '1';
const pkg = (process.env.PLAY_PACKAGE_NAME || 'com.tecmat.emanager').trim() || 'com.tecmat.emanager';
// API v3: gli id traccia di default sono production / beta (open) / alpha (CLOSED testing) / internal.
// La Console li mostra come "Produzione / Test aperti / Test chiusi / Test interni": alias per comodita'.
const TRACK_ALIASES = { closed: 'alpha', open: 'beta', chiusi: 'alpha', aperti: 'beta' };
const trackRaw = (process.env.PLAY_TRACK || 'alpha').trim() || 'alpha';
const track = TRACK_ALIASES[trackRaw.toLowerCase()] ?? trackRaw;
const releaseName =
  (process.env.PLAY_RELEASE_NAME || process.env.GITHUB_REF_NAME || `aab-${basename(aabPath)}`).trim();

function fail(msg) {
  console.error(`::error::${msg}`);
  process.exit(1);
}

if (!existsSync(aabPath)) fail(`AAB non trovato: ${aabPath}`);
const bytes = readFileSync(aabPath);

const saRaw = process.env.PLAY_SERVICE_ACCOUNT_JSON;
if (!saRaw && !dryRun) {
  fail('PLAY_SERVICE_ACCOUNT_JSON mancante: impostalo come secret Actions (chiave JSON del service account)');
}
let sa = null;
if (saRaw) {
  try {
    sa = JSON.parse(saRaw);
  } catch {
    fail('PLAY_SERVICE_ACCOUNT_JSON non e\' un JSON valido');
  }
  if (!sa?.client_email || !sa?.private_key) fail('JSON del service account incompleto (client_email/private_key mancanti)');
}

console.log(
  `AAB ${aabPath} (${(bytes.length / 1048576).toFixed(2)} MiB) -> package=${pkg} track="${track}" release="${releaseName}"`,
);

if (dryRun) {
  console.log('DRY_RUN=1: nessuna rete. Piano: JWT service account -> access token -> nuova edit -> upload bundle -> set track -> commit');
  process.exit(0);
}

const b64url = (buf) => Buffer.from(buf).toString('base64url');

function makeJwt() {
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = b64url(
    JSON.stringify({
      iss: sa.client_email,
      scope: 'https://www.googleapis.com/auth/androidpublisher',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    }),
  );
  const input = `${header}.${claims}`;
  const signature = cryptoSign('RSA-SHA256', Buffer.from(input), createPrivateKey(sa.private_key));
  return `${input}.${b64url(signature)}`;
}

async function getAccessToken() {
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: makeJwt(),
    }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.access_token) {
    fail(`OAuth token fallito (${res.status}): ${JSON.stringify(body).slice(0, 400)}`);
  }
  return body.access_token;
}

// URL sovrascrivibili via env solo per test con mock locale (default: produzione)
const API = (process.env.PLAY_API_BASE || 'https://androidpublisher.googleapis.com/androidpublisher/v3').replace(/\/$/, '');
// gli upload media (bundle AAB) vanno sull'host /upload/...: sul path normale il server
// si aspetta JSON e parse il binario -> 400 "Invalid JSON payload"
const UPLOAD_API = (process.env.PLAY_UPLOAD_API_BASE || 'https://androidpublisher.googleapis.com/upload/androidpublisher/v3').replace(/\/$/, '');
const TOKEN_URL = process.env.OAUTH_TOKEN_URL || 'https://oauth2.googleapis.com/token';

async function api(token, method, path, body, raw, base = API) {
  const res = await fetch(`${base}/applications/${encodeURIComponent(pkg)}/${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': raw ? 'application/octet-stream' : 'application/json',
    },
    // raw=true: body e' il bundle AAB (Buffer) da inviare così com'è
    body: raw ? body : (body !== undefined ? JSON.stringify(body) : undefined),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} -> HTTP ${res.status}: ${text.slice(0, 500)}`);
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    return {};
  }
}

const token = await getAccessToken();
console.log(`Access token ottenuto per ${sa.client_email}`);

let editId = null;
try {
  const edit = await api(token, 'POST', 'edits', {});
  editId = edit.id;
  console.log(`Edit creato: ${editId}`);

  // upload media: host /upload/ + uploadType=media, body = AAB raw
  // versionCode = X*10000+Y*100+Z dalla versione del tag (usato anche nel percorso idempotente sotto)
  const refV = (process.env.GITHUB_REF_NAME || '').replace(/^v/, '');
  const [vX, vY, vZ] = refV.split('.').map((n) => Number(n) || 0);
  let versionCode = vX * 10000 + vY * 100 + vZ || null;
  try {
    const uploaded = await api(token, 'POST', `edits/${editId}/bundles?uploadType=media`, bytes, true, UPLOAD_API);
    versionCode = uploaded.versionCode;
    if (!versionCode) throw new Error('upload bundle OK ma versionCode mancante nella risposta');
    console.log(`Bundle caricato: versionCode=${versionCode}`);
  } catch (e) {
    // re-tag della stessa versione: il versionCode risulta gia' usato -> riuso quello e continuo con la traccia
    if (e instanceof Error && e.message.includes('already been used') && versionCode) {
      console.log(`versionCode ${versionCode} gia' caricato in precedenza: salto l'upload e aggiorno la traccia (idempotente)`);
    } else {
      throw e;
    }
  }

  try {
    await api(token, 'PUT', `edits/${editId}/tracks/${encodeURIComponent(track)}`, {
      releases: [{ name: releaseName, versionCodes: [Number(versionCode)], status: 'completed' }],
    });
  } catch (e) {
    if (e instanceof Error && e.message.includes('HTTP 404')) {
      const list = await api(token, 'GET', `edits/${editId}/tracks`).catch(() => null);
      const names = list?.tracks?.map((t) => t.track).join(', ') || '(impossibile leggerle)';
      throw new Error(`Traccia "${track}" non trovata. Tracce disponibili: ${names}. Imposta PLAY_TRACK (repository variable) con uno di questi nomi.`);
    }
    throw e;
  }
  console.log(`Traccia "${track}" impostata con versionCode ${versionCode} (status=completed)`);

  await api(token, 'POST', `edits/${editId}:commit`, {});
  console.log(`::notice::Edit ${editId} committata: ${pkg} v${versionCode} su traccia "${track}" ("${releaseName}")`);
} catch (err) {
  if (editId) {
    try {
      await api(token, 'DELETE', `edits/${editId}`);
      console.log(`Edit ${editId} annullata (abort)`);
    } catch (abortErr) {
      console.error(`::warning::abort dell'edit ${editId} fallito: ${abortErr.message}`);
    }
  }
  fail(err.message);
}
