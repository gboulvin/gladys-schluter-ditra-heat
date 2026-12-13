import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { createClient, normalizeTemperature, BASE_URL } from '../src/schluter.js';
import { createService, HEATING_CHANGED_TRIGGER } from '../src/devices/index.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { WIDGETS, FLOOR_STATUS_WIDGET } from '../src/widgets.js';
import { normalizeConfig } from '../src/config.js';

const json = (body, status = 200) => ({
  ok: status < 400,
  status,
  text: async () => JSON.stringify(body),
});

// Fake cloud: records the calls, serves the thermostats in `state.list`.
function fakeCloud(state) {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ path: url.pathname, query: Object.fromEntries(url.searchParams), ...options });
    if (url.pathname === '/api/authenticate/user') {
      return state.badLogin ? json({}, 401) : json({ SessionId: `s${calls.length}` });
    }
    if (url.pathname === '/api/thermostats') {
      return json({ Groups: [{ Thermostats: state.list }] });
    }
    return json({});
  };
  return { calls, fetchImpl };
}

const raw = (over = {}) => ({
  SerialNumber: 'SN1',
  Room: 'Bathroom',
  Temperature: 2150,
  SetPointTemp: 24,
  MinTemp: 5,
  MaxTemp: 40,
  Heating: false,
  ...over,
});

function setup(list = [raw()]) {
  const state = { list };
  const cloud = fakeCloud(state);
  const config = normalizeConfig({ email: 'a@b.c', password: 'pw' });
  const client = createClient({ getCredentials: () => config, fetchImpl: cloud.fetchImpl });
  const gladys = createFakeGladys();
  let clock = 0;
  const service = createService({
    gladys,
    client,
    getConfig: () => config,
    now: () => clock,
  });
  return { state, cloud, gladys, service, tick: (ms) => (clock += ms) };
}

test('temperatures in hundredths of a degree are scaled', () => {
  assert.equal(normalizeTemperature(2150), 21.5);
  assert.equal(normalizeTemperature(24), 24);
  assert.equal(normalizeTemperature('x'), null);
});

test('the client logs in, reads the thermostats and renews an expired session', async () => {
  const { cloud } = setup();
  let first = true;
  const client = createClient({
    getCredentials: () => ({ email: 'a@b.c', password: 'pw' }),
    fetchImpl: async (url, options) => {
      if (url.pathname === '/api/thermostats' && first) {
        first = false;
        return json({}, 401);
      }
      return cloud.fetchImpl(url, options);
    },
  });
  const list = await client.listThermostats();
  assert.equal(list[0].temperature, 21.5);
  assert.equal(list[0].name, 'Bathroom');
  assert.equal(cloud.calls.filter((c) => c.path === '/api/authenticate/user').length, 2);
  assert.ok(String(BASE_URL).startsWith('https://'));
});

test('a refused login is an auth error', async () => {
  const { state, cloud } = setup();
  state.badLogin = true;
  const client = createClient({
    getCredentials: () => ({ email: 'a@b.c', password: 'bad' }),
    fetchImpl: cloud.fetchImpl,
  });
  await assert.rejects(client.testLogin(), { auth: true });
});

test('discovery publishes valid devices, with the serial in the external ids', async () => {
  const { gladys, service } = setup();
  await service.discover();
  const [device] = gladys.fake.discoveredDevices ?? gladys.fake.devices ?? [];
  assert.ok(device, 'a device was published');
  assert.match(device.external_id, /SN1/);
  assert.equal(device.features.length, 3);
});

test('polling publishes the states and respects the refresh interval', async () => {
  const { gladys, service, cloud, tick } = setup();
  assert.equal(await service.poll(), true);
  assert.ok(gladys.fake.states.length >= 3);
  const reads = () => cloud.calls.filter((c) => c.path === '/api/thermostats').length;
  tick(60_000);
  assert.equal(await service.poll(), false, 'not due before 300 s');
  tick(250_000);
  assert.equal(await service.poll(), true);
  assert.equal(reads(), 2);
});

test('the heating trigger fires on a change only, not on the first reading', async () => {
  const { gladys, service, state } = setup();
  await service.refresh();
  assert.equal(gladys.fake.sceneEvents.length, 0);
  state.list = [raw({ Heating: true })];
  await service.refresh();
  assert.equal(gladys.fake.sceneEvents.length, 1);
  assert.equal(gladys.fake.sceneEvents[0].key, HEATING_CHANGED_TRIGGER);
  assert.equal(gladys.fake.sceneEvents[0].data.state, 'on');
  await service.refresh();
  assert.equal(gladys.fake.sceneEvents.length, 1);
});

test('setting the setpoint calls the cloud and checks the range', async () => {
  const { service, cloud, gladys } = setup();
  await service.refresh();
  const id =
    service.thermostats[0] &&
    service.findBySerial('SN1') &&
    gladys.externalIds('thermostat', 'SN1').device;
  await service.setTarget(id, 26);
  const call = cloud.calls.find((c) => c.path === '/api/thermostat');
  assert.equal(call.query.serialnumber, 'SN1');
  assert.deepEqual(JSON.parse(call.body), { RegulationMode: 2, ManualTemperature: 26 });
  await assert.rejects(service.setTarget(id, 90), /between/);
  await assert.rejects(service.setTarget('nope', 20), /Unknown/);
});

test('scene actions set the setpoint and refresh', async () => {
  const { service, gladys } = setup();
  const device = gladys.externalIds('thermostat', 'SN1').device;
  assert.deepEqual(await SCENE_ACTIONS.refresh_thermostats(service), { count: 1 });
  assert.deepEqual(
    await SCENE_ACTIONS.set_target_temperature(service, { fields: { device, temperature: 22 } }),
    { target: 22 },
  );
});

test('the widget content is valid, bound to published features, and refreshes', async () => {
  const { service, gladys } = setup();
  const widget = WIDGETS[FLOOR_STATUS_WIDGET];
  const empty = await widget.get(gladys, { service });
  assert.deepEqual(validateWidgetContent(empty), []);
  await service.discover();
  const content = await widget.get(gladys, { service });
  assert.deepEqual(validateWidgetContent(content), []);
  assert.ok(content.components.some((c) => c.device_feature));
  assert.match((await widget.action(gladys, { actionKey: 'refresh', service })).en, /Updated/);
  await assert.rejects(widget.action(gladys, { actionKey: 'x', service }));
});
