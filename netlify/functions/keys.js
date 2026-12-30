const { getDb, json, parseBody, requireAdmin, keyString } = require("./_shared");

const KEY_REGEX = /^WM-[A-F0-9]{8}-[A-F0-9]{8}-[A-F0-9]{8}$/;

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
      const count = body.count === undefined ? 1 : Number(body.count);

      if (![1, 7, 30].includes(days)) {
        return json(400, { error: "Validade inválida." });
      }

      if (![0, 1, 2, 3, 5].includes(deviceLimit)) {
        return json(400, { error: "Limite de aparelhos inválido." });
      }

      if (!Number.isInteger(count) || count < 1 || count > 100) {
        return json(400, { error: "A quantidade deve ser de 1 a 100." });
      }

      const generated = [];

      for (let i = 0; i < count; i++) {
        let saved = false;

        for (let attempt = 0; attempt < 10; attempt++) {
          const key = keyString();
          const ref = collection.doc(key);

          try {
            await ref.create({
              key,
              status: "active",
              deviceLimit,
              devices: [],
              durationDays: days,
              createdAt: new Date()
            });

            generated.push(key);
            saved = true;
            break;
          } catch (error) {
            if (error.code !== 6 && error.code !== "already-exists") {
              throw error;
            }
          }
        }

        if (!saved) {
          throw new Error("Não foi possível gerar uma key única.");
        }
      }

      return json(201, {
        ok: true,
        count: generated.length,
        keys: generated,
        key: generated.length === 1 ? generated[0] : undefined
      });
    }

    if (body.action === "block" || body.action === "unblock") {
      if (typeof body.key !== "string" || !KEY_REGEX.test(body.key)) {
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

    if (body.action === "deleteMany") {
      if (!Array.isArray(body.keys) || body.keys.length < 1 || body.keys.length > 400) {
        return json(400, { error: "Seleção inválida. Escolha de 1 a 400 keys." });
      }

      const keys = [...new Set(body.keys)];

      if (!keys.every(key => typeof key === "string" && KEY_REGEX.test(key))) {
        return json(400, { error: "A seleção contém uma key inválida." });
      }

      const batch = db.batch();

      for (const key of keys) {
        batch.delete(collection.doc(key));
      }

      await batch.commit();

      return json(200, { ok: true, deleted: keys.length });
    }

    if (body.action === "deleteAll") {
      let deleted = 0;

      while (true) {
        const snap = await collection.limit(400).get();

        if (snap.empty) break;

        const batch = db.batch();

        snap.docs.forEach(doc => batch.delete(doc.ref));

        await batch.commit();
        deleted += snap.size;

        if (snap.size < 400) break;
      }

      return json(200, { ok: true, deleted });
    }

    return json(400, { error: "Ação inválida." });

  } catch (e) {
    return json(e.statusCode || 500, {
      error: e.message || "Erro interno."
    });
  }
};
