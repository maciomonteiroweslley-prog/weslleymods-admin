
const { getDb, json, parseBody } = require("./_shared");

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return json(405, { valid: false, error: "Método não permitido." });
  }

  try {
    const { key, deviceId } = parseBody(event);

    if (typeof key !== "string" ||
        !/^WM-[A-F0-9]{8}-[A-F0-9]{8}-[A-F0-9]{8}$/.test(key)) {
      return json(400, { valid: false, error: "Chave inválida." });
    }

    if (typeof deviceId !== "string" ||
        deviceId.length < 8 || deviceId.length > 200) {
      return json(400, {
        valid: false,
        error: "Identificador do aparelho inválido."
      });
    }

    const db = getDb();
    const ref = db.collection("licenses").doc(key);

    const result = await db.runTransaction(async tx => {
      const snap = await tx.get(ref);

      if (!snap.exists) {
        return { valid: false, reason: "KEY_NOT_FOUND" };
      }

      const data = snap.data();

      if (data.status !== "active") {
        return { valid: false, reason: "KEY_BLOCKED" };
      }

      const devices = Array.isArray(data.devices) ? data.devices : [];
      const alreadyRegistered = devices.includes(deviceId);
      const limit = Number(data.deviceLimit ?? 1);

      if (!alreadyRegistered && limit !== 0 && devices.length >= limit) {
        return { valid: false, reason: "DEVICE_LIMIT_REACHED" };
      }

      const now = Date.now();
      let activatedAt = data.activatedAt?.toMillis?.() || null;
      let expiresAt = data.expiresAt?.toMillis?.() || null;

      // Compatibilidade com chaves antigas que já possuem expiração.
      if (!expiresAt && data.expiresAt) {
        const parsed = new Date(data.expiresAt).getTime();
        if (Number.isFinite(parsed)) expiresAt = parsed;
      }

      if (!activatedAt && !expiresAt) {
        const days = Number(data.durationDays);

        if (![1, 7, 30].includes(days)) {
          return {
            valid: false,
            reason: "INVALID_KEY_DURATION"
          };
        }

        activatedAt = now;
        expiresAt = now + days * 24 * 60 * 60 * 1000;
      }

      if (!expiresAt || expiresAt <= now) {
        return { valid: false, reason: "KEY_EXPIRED" };
      }

      const updates = {};

      if (!data.activatedAt) {
        updates.activatedAt = new Date(activatedAt);
      }

      if (!data.expiresAt) {
        updates.expiresAt = new Date(expiresAt);
      }

      if (!alreadyRegistered) {
        updates.devices = [...devices, deviceId];
      }

      if (Object.keys(updates).length > 0) {
        tx.update(ref, updates);
      }

      return {
        valid: true,
        activatedAt,
        expiresAt,
        devicesUsed: alreadyRegistered ? devices.length : devices.length + 1,
        deviceLimit: limit
      };
    });

    return json(result.valid ? 200 : 403, result);

  } catch (e) {
    return json(500, {
      valid: false,
      error: e.message || "Erro interno."
    });
  }
};
