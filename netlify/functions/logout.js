const { json } = require("./_shared");

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return json(405, { error:"Método não permitido." });
  return json(200, { ok:true }, {
    "Set-Cookie":"wm_admin=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0"
  });
};
