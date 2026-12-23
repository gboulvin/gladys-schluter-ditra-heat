// SDK wiring: every handler, registered on `gladys` BEFORE connect(). index.js
// creates the client and connects; the tests register the same handlers on the
// SDK's fake Gladys.
import { logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './config.js';
import { createClient } from './schluter.js';
import { createService } from './devices/index.js';
import { SCENE_ACTIONS } from './scenes.js';
import { WIDGETS, refreshWidgets } from './widgets.js';

/** Register every handler on `gladys`; `fetchImpl` is injectable for the tests. */
export function registerHandlers(gladys, { fetchImpl } = {}) {
  let config = normalizeConfig();

  const client = createClient({ getCredentials: () => config, fetchImpl });
  const service = createService({ gladys, client, getConfig: () => config });

  gladys.onScanRequest(async () => {
    logger.info('onScanRequest -> publishing discovered devices');
    await service.discover();
  });

  gladys.onSetValue(async (device, feature, value) => {
    logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
    if (!feature.external_id.endsWith(':target-temperature')) {
      throw new Error(`Feature ${feature.external_id} is read-only`);
    }
    await service.setTarget(device.external_id, value);
  });

  gladys.onPoll(async (device) => {
    if (!(await service.poll())) {
      logger.debug(`onPoll skipped (not due) for ${device.external_id}`);
    }
  });

  gladys.onAction('test_connection', async () => {
    const count = await client.testLogin();
    return {
      en: `Connected to the Schluter cloud: ${count} thermostat(s) found.`,
      fr: `Connecté au cloud Schluter : ${count} thermostat(s) trouvé(s).`,
      de: `Mit der Schluter-Cloud verbunden: ${count} Thermostat(e) gefunden.`,
      es: `Conectado a la nube de Schluter: ${count} termostato(s) encontrado(s).`,
    };
  });

  for (const [key, handler] of Object.entries(SCENE_ACTIONS)) {
    gladys.onSceneAction(key, (fields) => handler(service, { fields }));
  }

  for (const [key, widget] of Object.entries(WIDGETS)) {
    gladys.onWidgetGet(key, (request) => widget.get(gladys, { ...request, service }));
    gladys.onWidgetAction(key, (actionKey, params, { settings }) =>
      widget.action(gladys, { actionKey, params, settings, service }),
    );
  }

  gladys.onConfigUpdated(async (newConfig) => {
    config = normalizeConfig(newConfig);
    try {
      await service.discover();
      refreshWidgets(gladys);
    } catch (err) {
      logger.error('Refresh after a configuration update failed', err);
    }
  });

  // Nobody awaits this listener: an error escaping it would stop the container.
  // When Gladys refuses the read, the SDK still holds the configuration it read
  // just before emitting 'connected'.
  const onConnected = async () => {
    config = normalizeConfig(await gladys.getConfig().catch(() => gladys.config));
    if (!config.email || !config.password) {
      await gladys.setConnectionStatus(false, {
        en: 'Enter your Schluter account e-mail and password.',
        fr: 'Saisissez l’e-mail et le mot de passe de votre compte Schluter.',
        de: 'E-Mail und Passwort Ihres Schluter-Kontos eingeben.',
        es: 'Introduzca el correo y la contraseña de su cuenta Schluter.',
      });
      return;
    }
    try {
      await service.discover();
      refreshWidgets(gladys);
    } catch (err) {
      // Never log the credentials: the message holds none.
      logger.error('Post-connection initialization failed', err.message);
    }
  };
  gladys.on('connected', () =>
    onConnected().catch((err) => logger.error(`Start failed: ${err.message}`)),
  );

  gladys.handleShutdown((signal) => logger.info(`Received ${signal} -> graceful shutdown`));

  return { service };
}
