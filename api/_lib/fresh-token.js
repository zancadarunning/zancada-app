// El token guardado de Wahoo, COROS y Huawei dura 1 o 2 horas: con uno vencido la revocación fallaba en silencio y el permiso de Zancada seguía activo en la cuenta de la marca. Se renueva antes.
const { decToken } = require('./token-crypto');

async function freshAccessToken(base, headers, userId, conn, refresh) {
  const exp = Number(conn.expires_at);
  const refreshToken = decToken(conn.refresh_token);
  if (refreshToken && Number.isFinite(exp) && exp < Math.floor(Date.now() / 1000) + 60) {
    const refreshed = await refresh(base, headers, userId, refreshToken);
    if (refreshed && refreshed.accessToken) return refreshed.accessToken;
  }
  return decToken(conn.access_token);
}

module.exports = { freshAccessToken };
