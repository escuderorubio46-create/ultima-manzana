import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHost, resumeHost } from '../js/net/host.js';
import { joinRoom } from '../js/net/guest.js';
import { network, memory } from './net-fake.js';

const wait = (ms = 30) => new Promise(r => setTimeout(r, ms));

// Guarda las conexiones que abre el invitado, para poder cortarlas.
function room(extra = {}) {
  const peerFactory = network(), links = [], views = [], errors = [];
  const spy = id => {
    const peer = peerFactory(id);
    const connect = peer.connect;
    peer.connect = to => { const c = connect(to); links.push(c); return c; };
    return peer;
  };
  const host = createHost({ peerFactory, storage: memory(), name: 'Ana', onState() {}, probeMs: 5 });
  const guest = joinRoom({ peerFactory: spy, code: host.code, name: 'Leo', retryMs: 5,
    onState: v => views.push(v), onError: m => errors.push(m), ...extra });
  return { host, guest, links, views, errors };
}

test('si se corta la conexión, el invitado vuelve a entrar solo en su sitio', async () => {
  const t = room();
  await wait();
  const before = t.views.length;
  t.links[0].close();
  await wait();
  assert.equal(t.links.length, 2);
  assert.ok(t.views.length > before);
  assert.deepEqual(t.views.at(-1).players.map(p => p.name), ['Ana', 'Leo']);
  assert.match(t.errors[0], /reintentando/);
  t.guest.leave();
});

test('al salir a propósito no reintenta', async () => {
  const t = room();
  await wait();
  t.guest.leave();
  await wait();
  assert.equal(t.links.length, 1);
  assert.deepEqual(t.errors, []);
});

test('si la sala no vuelve, se rinde y lo dice', async () => {
  const peerFactory = network(), errors = [], links = [];
  let alive = true;
  const spy = id => {
    const peer = peerFactory(id);
    const connect = peer.connect;
    // Sin anfitrión, los intentos siguientes fallan como en PeerJS.
    peer.connect = to => {
      if (alive) { const c = connect(to); links.push(c); return c; }
      queueMicrotask(() => peer.emit('error', { type: 'peer-unavailable' }));
      return { on() {}, send() {}, close() {} };
    };
    return peer;
  };
  const host = createHost({ peerFactory, storage: memory(), name: 'Ana', onState() {} });
  joinRoom({ peerFactory: spy, code: host.code, name: 'Leo', retryMs: 1, retries: 3, onState() {}, onError: m => errors.push(m) });
  await wait();
  alive = false;
  links[0].close();
  await wait(100);
  assert.equal(errors.filter(m => /reintentando/.test(m)).length, 3);
  assert.match(errors.at(-1), /Recarga/);
});

const started = () => {
  const storage = memory(), peerFactory = network();
  const host = createHost({ peerFactory, storage, name: 'Ana', onState() {} });
  assert.ok(host.start({ difficulty: 'easy', mission: 'salida' }).ok);
  const saved = () => JSON.parse(storage.getItem(`um-${host.code}`));
  const resume = () => resumeHost({ peerFactory: network(), storage, code: host.code, onState() {} });
  return { storage, host, saved, resume };
};

test('una partida guardada con otra versión del juego no se retoma', () => {
  const t = started();
  assert.equal(t.saved().version, 1);
  t.storage.setItem(`um-${t.host.code}`, JSON.stringify({ ...t.saved(), version: 0 }));
  assert.throws(t.resume, /otra versión/);
});

test('las partidas guardadas antes de numerar versiones se siguen retomando', () => {
  const t = started();
  const { version, ...old } = t.saved();
  t.storage.setItem(`um-${t.host.code}`, JSON.stringify(old));
  assert.doesNotThrow(t.resume);
});
