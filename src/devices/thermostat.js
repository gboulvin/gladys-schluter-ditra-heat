// -----------------------------------------------------------------------------
// Device type: DITRA-HEAT-E-WiFi thermostat (one device per serial number).
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';

export const DEVICE_TYPE = 'thermostat';

// Feature keys, kept in one place so discovery, states and widgets agree.
export const FEATURE = {
  TEMPERATURE: 'temperature',
  TARGET: 'target-temperature',
  HEATING: 'heating',
};

// The platform id is the serial number printed on the thermostat: it never
// changes, unlike the room name the user can edit in the Schluter app.
export function externalIds(gladys, serial) {
  return gladys.externalIds(DEVICE_TYPE, serial);
}

export function buildDevice(gladys, thermostat) {
  const ids = externalIds(gladys, thermostat.serial);
  return {
    name: thermostat.name,
    external_id: ids.device,
    should_poll: true,
    poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
    features: [
      {
        name: 'Floor temperature',
        external_id: ids.feature(FEATURE.TEMPERATURE),
        category: DEVICE_FEATURE_CATEGORIES.TEMPERATURE_SENSOR,
        type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
        unit: DEVICE_FEATURE_UNITS.CELSIUS,
        min: -20,
        max: 100,
        read_only: true,
        has_feedback: false,
        keep_history: true,
      },
      {
        name: 'Setpoint',
        external_id: ids.feature(FEATURE.TARGET),
        category: DEVICE_FEATURE_CATEGORIES.THERMOSTAT,
        type: DEVICE_FEATURE_TYPES.THERMOSTAT.TARGET_TEMPERATURE,
        unit: DEVICE_FEATURE_UNITS.CELSIUS,
        min: thermostat.min,
        max: thermostat.max,
        read_only: false,
        has_feedback: true,
        keep_history: true,
      },
      {
        name: 'Heating',
        external_id: ids.feature(FEATURE.HEATING),
        category: DEVICE_FEATURE_CATEGORIES.SWITCH,
        type: DEVICE_FEATURE_TYPES.SWITCH.BINARY,
        min: 0,
        max: 1,
        read_only: true,
        has_feedback: false,
        keep_history: true,
      },
    ],
  };
}

// States to publish for a thermostat (a missing reading is skipped).
export function buildStates(gladys, thermostat) {
  const ids = externalIds(gladys, thermostat.serial);
  const states = [
    { device_feature_external_id: ids.feature(FEATURE.HEATING), state: thermostat.heating ? 1 : 0 },
  ];
  if (thermostat.temperature !== null) {
    states.push({
      device_feature_external_id: ids.feature(FEATURE.TEMPERATURE),
      state: thermostat.temperature,
    });
  }
  if (thermostat.target !== null) {
    states.push({
      device_feature_external_id: ids.feature(FEATURE.TARGET),
      state: thermostat.target,
    });
  }
  return states;
}
