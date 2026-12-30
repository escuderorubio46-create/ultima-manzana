// Pide al Worker de Cloudflare credenciales TURN, para quien no puede conectar directo.
// Si falla, se devuelve undefined y PeerJS usa su configuración de siempre.
// Codificada para que no salga a simple vista; en la pestaña de red del navegador sí se ve.
export const TURN_URL = atob('aHR0cHM6Ly90dXJuLW1hbnphbmEuZXNjdWRlcm9ydWJpbzQ2LndvcmtlcnMuZGV2Lw==');

export async function loadIce(url = TURN_URL, fetcher = fetch, timeoutMs = 4000) {
  try {
    const answer = await fetcher(url, { cache: 'no-store', signal: AbortSignal.timeout(timeoutMs) });
    if (!answer.ok) return undefined;
    const { iceServers } = await answer.json();
    return iceServers ? { config: { iceServers: [iceServers].flat() } } : undefined;
  } catch {
    return undefined;
  }
}
