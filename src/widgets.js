// Dashboard widget: the floor temperature and setpoint of every thermostat
// (live tiles bound to the published features) and a refresh button.

import { WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { FEATURE, externalIds } from './devices/thermostat.js';

export const FLOOR_STATUS_WIDGET = 'floor_status';
const REFRESH_ACTION = 'refresh';

export const WIDGETS = {
  [FLOOR_STATUS_WIDGET]: {
    async get(gladys, { service }) {
      const components = [];
      for (const thermostat of service.thermostats) {
        const ids = externalIds(gladys, thermostat.serial);
        components.push(
          {
            type: 'value',
            label: thermostat.name,
            icon: 'thermometer',
            device_feature: ids.feature(FEATURE.TEMPERATURE),
          },
          {
            type: 'value',
            label: {
              en: `${thermostat.name}: setpoint`,
              fr: `${thermostat.name} : consigne`,
              de: `${thermostat.name}: Solltemperatur`,
              es: `${thermostat.name}: consigna`,
            },
            icon: 'target',
            device_feature: ids.feature(FEATURE.TARGET),
          },
        );
      }
      if (components.length === 0) {
        components.push({
          type: 'text',
          text: {
            en: 'No thermostat yet: create your devices in Gladys.',
            fr: "Aucun thermostat pour l'instant : créez vos appareils dans Gladys.",
            de: 'Noch kein Thermostat: Geräte in Gladys anlegen.',
            es: 'Aún no hay termostatos: cree sus dispositivos en Gladys.',
          },
        });
      } else {
        components.push({
          type: 'status',
          items: service.thermostats.map((thermostat) => ({
            label: thermostat.name,
            value: thermostat.heating
              ? { en: 'Heating', fr: 'Chauffe', de: 'Heizt', es: 'Calentando' }
              : { en: 'Idle', fr: 'Repos', de: 'Ruhe', es: 'Reposo' },
            color: thermostat.heating ? WIDGET_COLORS.WARNING : WIDGET_COLORS.NEUTRAL,
          })),
        });
      }
      components.push({
        type: 'button',
        label: { en: 'Refresh', fr: 'Rafraîchir', de: 'Aktualisieren', es: 'Actualizar' },
        action: { key: REFRESH_ACTION },
      });
      return { ttl_seconds: 300, components };
    },

    async action(gladys, { actionKey, service }) {
      if (actionKey !== REFRESH_ACTION) {
        throw new Error(`Unknown widget action: ${actionKey}`);
      }
      await service.refresh();
      return { en: 'Updated.', fr: 'Mis à jour.', de: 'Aktualisiert.', es: 'Actualizado.' };
    },
  },
};

export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
