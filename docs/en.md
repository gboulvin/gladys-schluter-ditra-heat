# Schluter DITRA-HEAT

Control your Schluter DITRA-HEAT-E-WiFi heated floor from Gladys: floor temperature, setpoint and heating state of each thermostat.

## Installation

In Gladys, open **Integrations**, then the external integrations store, search for **Schluter DITRA-HEAT** and click **Install**.

## Configuration

Open the **Configuration** tab and enter the e-mail and password of your DITRA-HEAT-E-WiFi account (the Schluter-DITRA-HEAT app account). Use **Test the connection** to check them. The integration works through the Schluter cloud, so it needs an internet access; it is not limited to some countries.

## Usage

Open **Discovery**: one device per thermostat is offered, with the floor temperature, the setpoint (you can change it) and the heating state. The cloud is read every 5 minutes by default (setting _Refresh interval_).

## Scenes and dashboards

- Trigger **Heating switched**: a thermostat starts or stops heating (variables: state, temperature, target).
- Action **Set the setpoint**: sets the target temperature of a thermostat (5 to 40 °C).
- Action **Refresh the thermostats**: reads the cloud immediately.
- Widget **Heated floor**: temperatures, setpoints and heating state, with a refresh button.

## Help

A question or a problem? Ask on the [Gladys community](https://community.gladysassistant.com) or open an issue on the repository.
