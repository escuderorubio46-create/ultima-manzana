// Pide al Worker de Cloudflare credenciales TURN, para quien no puede conectar directo.
// Si falla, se devuelve undefined y PeerJS usa su configuración de siempre.
export const TURN_URL = 'https://turn-manzana.escuderorubio46.workers.dev/';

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
