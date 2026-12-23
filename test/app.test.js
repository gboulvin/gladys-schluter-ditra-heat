import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { registerHandlers } from '../src/app.js';

const json = (body, status = 200) => ({
  ok: status < 400,
  status,
  text: async () => JSON.stringify(body),
});

// Fake cloud: one thermostat, never the network.
const fetchImpl = async (url) => {
  if (url.pathname === '/api/authenticate/user') return json({ SessionId: 's1' });
  if (url.pathname === '/api/thermostats') {
    return json({
      Groups: [
        {
          Thermostats: [
            { SerialNumber: 'SN1', Room: 'Bathroom', Temperature: 2150, SetPointTemp: 24 },
          ],
        },
      ],
    });
  }
  return json({});
};

test('an error of Gladys after the connection does not escape the connected listener', async () => {
  const gladys = createFakeGladys({ config: { email: 'a@b.c', password: 'pw' } });
  registerHandlers(gladys, { fetchImpl });
  const read = gladys.getConfig.bind(gladys);
  let reads = 0;
  gladys.getConfig = async () => {
    reads += 1;
    if (reads > 1) throw new Error('GET /config failed (503)');
    return read();
  };
  await gladys.connect();
  assert.equal(reads, 2);
  // The configuration the SDK read on connection is used instead.
  assert.equal(gladys.fake.discoveredDevices.length, 1);
});

test('a refused connection status does not escape the connected listener', async () => {
  const gladys = createFakeGladys();
  registerHandlers(gladys, { fetchImpl });
  let calls = 0;
  gladys.setConnectionStatus = async () => {
    calls += 1;
    throw new Error('POST /connection_status failed (429)');
  };
  await gladys.connect();
  assert.equal(calls, 1);
});
