import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadIce } from '../js/net/ice.js';

const answer = body => async () => ({ ok: true, json: async () => body });

test('las credenciales TURN pasan a las opciones de PeerJS', async () => {
  const iceServers = [{ urls: ['turn:turn.cloudflare.com:3478'], username: 'u', credential: 'c' }];
  assert.deepEqual(await loadIce('x', answer({ iceServers })), { config: { iceServers } });
});

test('si Cloudflare da un solo servidor, también vale', async () => {
  const one = { urls: ['turn:turn.cloudflare.com:3478'] };
  assert.deepEqual(await loadIce('x', answer({ iceServers: one })), { config: { iceServers: [one] } });
});

test('sin Worker se juega con la conexión directa de siempre', async () => {
  assert.equal(await loadIce('x', async () => { throw new Error('sin red'); }), undefined);
  assert.equal(await loadIce('x', async () => ({ ok: false, json: async () => ({}) })), undefined);
  assert.equal(await loadIce('x', answer({})), undefined);
});

test('un Worker que no contesta no deja la sala esperando', async () => {
  const hang = (url, { signal }) => new Promise((_, fail) => signal.addEventListener('abort', () => fail(new Error('tarde'))));
  assert.equal(await loadIce('x', hang, 20), undefined);
});
