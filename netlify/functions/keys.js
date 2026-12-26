
const { getDb, json, parseBody, requireAdmin, keyString } = require("./_shared");

exports.handler = async (event) => {
  try {
    requireAdmin(event);
    const db = getDb();
    const collection = db.collection("licenses");

    if (event.httpMethod === "GET") {
      const snap = await collection.orderBy("createdAt", "desc").limit(500).get();

      const keys = snap.docs.map(doc => {
        const d = doc.data();
        return {
          key: d.key,
          status: d.status,
          deviceLimit: d.deviceLimit,
          devices: Array.isArray(d.devices) ? d.devices : [],
          durationDays: d.durationDays,
          activatedAt: d.activatedAt?.toMillis?.() || null,
          createdAt: d.createdAt?.toMillis?.() || null,
          expiresAt: d.expiresAt?.toMillis?.() || null
        };
      });

      return json(200, { keys });
    }

    if (event.httpMethod !== "POST") {
      return json(405, { error: "Método não permitido." });
    }

    const body = parseBody(event);

    if (body.action === "create") {
      const days = Number(body.days);
      const deviceLimit = Number(body.deviceLimit);

      if (![1, 7, 30].includes(days)) {
        return json(400, { error: "Validade inválida." });
      }

      if (![0, 1, 2, 3, 5].includes(deviceLimit)) {
        return json(400, { error: "Limite de aparelhos inválido." });
      }

      let key, ref;

      for (let i = 0; i < 5; i++) {
        key = keyString();
        ref = collection.doc(key);
        if (!(await ref.get()).exists) break;
        ref = null;
      }

      if (!ref) {
        return json(500, { error: "Não foi possível gerar uma chave única." });
      }

      await ref.create({
        key,
        status: "active",
        deviceLimit,
        devices: [],
        durationDays: days,
        createdAt: new Date()
      });

      return json(201, { ok: true, key });
    }

    if (body.action === "block" || body.action === "unblock") {
      if (typeof body.key !== "string" ||
          !/^WM-[A-F0-9]{8}-[A-F0-9]{8}-[A-F0-9]{8}$/.test(body.key)) {
        return json(400, { error: "Key inválida." });
      }

      const ref = collection.doc(body.key);
      const doc = await ref.get();

      if (!doc.exists) {
        return json(404, { error: "Key não encontrada." });
      }

      await ref.update({
        status: body.action === "block" ? "blocked" : "active"
      });

      return json(200, { ok: true });
    }

    return json(400, { error: "Ação inválida." });

  } catch (e) {
    return json(e.statusCode || 500, {
      error: e.message || "Erro interno."
    });
  }
};
