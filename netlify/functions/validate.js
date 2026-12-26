const { getDb, json, parseBody } = require("./_shared");

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return json(405, { valid:false, error:"Método não permitido." });

  try {
    const { key, deviceId } = parseBody(event);
    if (typeof key !== "string" || !/^WM-[A-F0-9]{8}-[A-F0-9]{8}-[A-F0-9]{8}$/.test(key)) {
      return json(400, { valid:false, error:"Chave inválida." });
    }
    if (typeof deviceId !== "string" || deviceId.length < 8 || deviceId.length > 200) {
      return json(400, { valid:false, error:"Identificador do aparelho inválido." });
    }

    const ref = getDb().collection("licenses").doc(key);
    const result = await getDb().runTransaction(async tx => {
      const snap = await tx.get(ref);
      if (!snap.exists) return { valid:false, reason:"KEY_NOT_FOUND" };

      const data = snap.data();
      if (data.status !== "active") return { valid:false, reason:"KEY_BLOCKED" };

      const expiry = data.expiresAt?.toMillis?.() || new Date(data.expiresAt).getTime();
      if (!expiry || expiry <= Date.now()) return { valid:false, reason:"KEY_EXPIRED" };

      const devices = Array.isArray(data.devices) ? data.devices : [];
      const alreadyRegistered = devices.includes(deviceId);
      const limit = Number(data.deviceLimit ?? 1);

      if (!alreadyRegistered && limit !== 0 && devices.length >= limit) {
        return { valid:false, reason:"DEVICE_LIMIT_REACHED" };
      }

      if (!alreadyRegistered) {
        tx.update(ref, { devices:[...devices, deviceId] });
      }

      return { valid:true, expiresAt:expiry, devicesUsed:alreadyRegistered ? devices.length : devices.length + 1, deviceLimit:limit };
    });

    return json(result.valid ? 200 : 403, result);
  } catch (e) {
    return json(500, { valid:false, error:e.message || "Erro interno." });
  }
};
