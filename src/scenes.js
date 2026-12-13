// Scene actions, keyed like the manifest `scene_actions`. The trigger
// (`heating_changed`) is fired by src/devices/index.js.

import { createLogger } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  async set_target_temperature(service, { fields }) {
    logger.info(`Scene action set_target_temperature <- ${fields.device}`);
    const thermostat = await service.setTarget(fields.device, fields.temperature);
    return { target: thermostat.target };
  },

  async refresh_thermostats(service) {
    const thermostats = await service.refresh();
    return { count: thermostats.length };
  },
};
