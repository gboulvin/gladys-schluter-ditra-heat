// -----------------------------------------------------------------------------
// Thermostat service: keeps the last cloud reading, publishes it to Gladys and
// fires the scene trigger. One cloud call serves every thermostat of the
// account, whatever the number of polled devices.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { FEATURE, buildDevice, buildStates, externalIds } from './thermostat.js';

const logger = createLogger({ name: 'thermostats' });

// Key of the manifest `scene_triggers` entry.
export const HEATING_CHANGED_TRIGGER = 'heating_changed';

// Gladys' poll ticks drift by a few milliseconds: a read due within the next
// 30 s runs now, so a 300 s interval does not slip to 360 s.
const POLL_TOLERANCE_MS = 30_000;

export function createService({ gladys, client, getConfig, now = Date.now }) {
  let thermostats = [];
  let lastRead = null;
  let reading = null;

  async function read() {
    const fresh = await client.listThermostats();
    const before = new Map(thermostats.map((t) => [t.serial, t]));
    thermostats = fresh;
    lastRead = now();
    await gladys.setConnectionStatus(true);
    await gladys.publishStates(fresh.flatMap((thermostat) => buildStates(gladys, thermostat)));
    for (const thermostat of fresh) {
      const previous = before.get(thermostat.serial);
      // First reading of a thermostat: nothing to compare with, no event.
      if (previous && previous.heating !== thermostat.heating) {
        await fireHeatingChanged(thermostat);
      }
    }
    return fresh;
  }

  async function fireHeatingChanged(thermostat) {
    try {
      // Never fired from a command we received (no loop through a scene).
      await gladys.publishSceneEvent(HEATING_CHANGED_TRIGGER, {
        device: externalIds(gladys, thermostat.serial).device,
        state: thermostat.heating ? 'on' : 'off',
        temperature: thermostat.temperature ?? 0,
        target: thermostat.target ?? 0,
      });
    } catch (err) {
      logger.error('Scene event publication failed', err);
    }
  }

  const service = {
    get thermostats() {
      return thermostats;
    },

    /** Read the cloud now (concurrent calls share one request). */
    refresh() {
      reading ??= read()
        .catch(async (err) => {
          await gladys
            .setConnectionStatus(false, {
              en: 'Cannot reach the Schluter cloud, check the account.',
              fr: 'Le cloud Schluter est inaccessible, vérifiez le compte.',
              de: 'Schluter-Cloud nicht erreichbar, bitte das Konto prüfen.',
              es: 'No se puede acceder a la nube de Schluter, compruebe la cuenta.',
            })
            .catch(() => {});
          throw err;
        })
        .finally(() => {
          reading = null;
        });
      return reading;
    },

    /** Poll tick: read at the interval the user chose. Resolves false when skipped. */
    async poll() {
      const interval = getConfig().poll_frequency * 1000;
      if (lastRead !== null && now() - lastRead < interval - POLL_TOLERANCE_MS) {
        return false;
      }
      await service.refresh();
      return true;
    },

    async discover() {
      const fresh = await service.refresh();
      await gladys.publishDiscoveredDevices(fresh.map((t) => buildDevice(gladys, t)));
    },

    findBySerial(serial) {
      return thermostats.find((t) => t.serial === serial);
    },

    findByExternalId(externalId) {
      return thermostats.find((t) => externalIds(gladys, t.serial).device === externalId);
    },

    /** Set the setpoint of a device (by external id), within its range. */
    async setTarget(externalId, value) {
      if (thermostats.length === 0) {
        await service.refresh();
      }
      const thermostat = service.findByExternalId(externalId);
      if (!thermostat) {
        throw new Error(`Unknown thermostat ${externalId}`);
      }
      const target = Number(value);
      if (!Number.isFinite(target) || target < thermostat.min || target > thermostat.max) {
        throw new Error(`Setpoint must be between ${thermostat.min} and ${thermostat.max} °C`);
      }
      await client.setTargetTemperature(thermostat.serial, target);
      thermostat.target = target;
      const targetId = externalIds(gladys, thermostat.serial).feature(FEATURE.TARGET);
      await gladys.publishStates(
        buildStates(gladys, thermostat).filter((s) => s.device_feature_external_id === targetId),
      );
      return thermostat;
    },
  };
  return service;
}
