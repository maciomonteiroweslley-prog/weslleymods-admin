const { json, parseBody, makeSession, cookieOptions } = require("./_shared");

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return json(405, { error:"Método não permitido." });
  try {
    const expected = process.env.ADMIN_PASSWORD;
    if (!expected) return json(500, { error:"Configure ADMIN_PASSWORD nas variáveis do Netlify." });
    const { password } = parseBody(event);
    if (typeof password !== "string" || password.length > 200 || password !== expected) {
      return json(401, { error:"Senha incorreta." });
    }
    return json(200, { ok:true }, { "Set-Cookie":`wm_admin=${makeSession()}; ${cookieOptions()}` });
  } catch (e) {
    return json(500, { error:e.message || "Erro interno." });
  }
};
