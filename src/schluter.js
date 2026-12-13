// -----------------------------------------------------------------------------
// Client of the Schluter DITRA-HEAT-E-WiFi cloud (the service behind the
// Schluter-DITRA-HEAT mobile app). Same endpoints as the Home Assistant
// integration: log in with the account e-mail and password, get a session id,
// then read and write the thermostats with it. `fetchImpl` is injectable so
// the tests never touch the network.
// -----------------------------------------------------------------------------

export const BASE_URL = 'https://ditra-heat-e-wifi.schluter.com';
const APPLICATION_ID = 7;
const REQUEST_TIMEOUT_MS = 15_000;
// RegulationMode of a thermostat holding a manual setpoint.
const MODE_MANUAL = 2;

export class SchluterError extends Error {
  constructor(message, { status, auth = false } = {}) {
    super(message);
    this.name = 'SchluterError';
    this.status = status;
    this.auth = auth;
  }
}

// The cloud reports temperatures in °C, some firmwares in hundredths of a
// degree: no floor thermostat goes beyond 100 °C, so a larger value is scaled.
export function normalizeTemperature(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    return null;
  }
  const celsius = Math.abs(number) > 100 ? number / 100 : number;
  return Math.round(celsius * 10) / 10;
}

export function parseThermostat(raw) {
  const serial = String(raw.SerialNumber ?? '');
  return {
    serial,
    name: String(raw.Room || raw.ThermostatName || raw.GroupName || serial),
    temperature: normalizeTemperature(raw.Temperature),
    target: normalizeTemperature(raw.SetPointTemp),
    min: normalizeTemperature(raw.MinTemp) ?? 5,
    max: normalizeTemperature(raw.MaxTemp) ?? 40,
    heating: Boolean(raw.Heating),
    online: raw.Online !== false,
  };
}

export function createClient({ getCredentials, fetchImpl = globalThis.fetch }) {
  let sessionId = null;

  async function request(method, path, { query = {}, body } = {}) {
    const url = new URL(path, BASE_URL);
    for (const [key, value] of Object.entries(query)) {
      url.searchParams.set(key, value);
    }
    let response;
    try {
      response = await fetchImpl(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (err) {
      throw new SchluterError(`Schluter cloud unreachable: ${err.message}`);
    }
    if (!response.ok) {
      const auth = response.status === 401 || response.status === 403;
      throw new SchluterError(`Schluter cloud answered HTTP ${response.status}`, {
        status: response.status,
        auth,
      });
    }
    const text = await response.text();
    return text ? JSON.parse(text) : {};
  }

  async function login() {
    const { email, password } = getCredentials();
    if (!email || !password) {
      throw new SchluterError('E-mail and password are required', { auth: true });
    }
    const data = await request('POST', '/api/authenticate/user', {
      body: { Email: email, Password: password, ApplicationId: APPLICATION_ID },
    });
    if (!data.SessionId) {
      throw new SchluterError('Login refused: check the e-mail and the password', { auth: true });
    }
    sessionId = data.SessionId;
  }

  // Run an authenticated call; an expired session is renewed once.
  async function authenticated(call) {
    if (!sessionId) {
      await login();
    }
    try {
      return await call();
    } catch (err) {
      if (!err.auth) {
        throw err;
      }
      await login();
      return call();
    }
  }

  return {
    /** Check the credentials: resolves the number of thermostats found. */
    async testLogin() {
      sessionId = null;
      return (await this.listThermostats()).length;
    },

    async listThermostats() {
      const data = await authenticated(() =>
        request('GET', '/api/thermostats', { query: { sessionId } }),
      );
      const groups = data.Groups ?? [{ Thermostats: data.Thermostats }];
      return groups
        .flatMap((group) => group.Thermostats ?? [])
        .map(parseThermostat)
        .filter((thermostat) => thermostat.serial);
    },

    async setTargetTemperature(serial, temperature) {
      await authenticated(() =>
        request('POST', '/api/thermostat', {
          query: { sessionId, serialnumber: serial },
          body: { RegulationMode: MODE_MANUAL, ManualTemperature: temperature },
        }),
      );
    },
  };
}
