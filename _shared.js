const admin = require("firebase-admin");
const crypto = require("crypto");

function getDb() {
  if (!admin.apps.length) {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    if (!raw) throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON não configurada no Netlify.");
    let serviceAccount;
    try { serviceAccount = JSON.parse(raw); }
    catch { throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON não é um JSON válido."); }
    admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
  }
  return admin.firestore();
}

function cookieOptions() {
  return "Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=43200";
}

function sign(value) {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("Configure SESSION_SECRET com pelo menos 32 caracteres.");
  return crypto.createHmac("sha256", secret).update(value).digest("hex");
}

function makeSession() {
  const payload = Buffer.from(JSON.stringify({ exp: Date.now() + 12 * 60 * 60 * 1000 })).toString("base64url");
  return payload + "." + sign(payload);
}

function validSession(event) {
  const header = event.headers.cookie || event.headers.Cookie || "";
  const match = header.match(/wm_admin=([^;]+)/);
  if (!match) return false;
  const parts = match[1].split(".");
  if (parts.length !== 2) return false;
  const expected = sign(parts[0]);
  const a = Buffer.from(parts[1]);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const data = JSON.parse(Buffer.from(parts[0], "base64url").toString());
    return Number(data.exp) > Date.now();
  } catch { return false; }
}

function requireAdmin(event) {
  if (!validSession(event)) {
    const err = new Error("Sessão expirada. Entre novamente.");
    err.statusCode = 401;
    throw err;
  }
}

function json(statusCode, body, extraHeaders = {}) {
  return {
    statusCode,
    headers: {
      "Content-Type":"application/json; charset=utf-8",
      "Cache-Control":"no-store",
      "X-Content-Type-Options":"nosniff",
      ...extraHeaders
    },
    body: JSON.stringify(body)
  };
}

function parseBody(event) {
  try { return JSON.parse(event.body || "{}"); }
  catch { return {}; }
}

function keyString() {
  const part = () => crypto.randomBytes(4).toString("hex").toUpperCase();
  return `WM-${part()}-${part()}-${part()}`;
}

module.exports = { getDb, cookieOptions, makeSession, requireAdmin, json, parseBody, keyString };
