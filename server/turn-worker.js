// Cloudflare Worker: entrega al juego credenciales TURN que caducan en 4 horas.
// Necesita dos secretos en el Worker: TURN_KEY_ID y TURN_KEY_API_TOKEN.
const ORIGIN = 'https://escuderorubio46-create.github.io';

export default {
  async fetch(request, env) {
    const headers = { 'Access-Control-Allow-Origin': ORIGIN, 'Cache-Control': 'no-store' };
    if (request.headers.get('Origin') !== ORIGIN) return new Response('No permitido', { status: 403, headers });
    const answer = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.TURN_KEY_API_TOKEN}`, 'Content-Type': 'application/json' },
      // 4 horas: de sobra para una partida. El filtro de Origin solo frena a otras webs;
      // fuera del navegador se puede falsear, así que la caducidad corta limita el abuso.
      body: JSON.stringify({ ttl: 14400 }),
    });
    return new Response(answer.body, { status: answer.status, headers: { ...headers, 'Content-Type': 'application/json' } });
  },
};
