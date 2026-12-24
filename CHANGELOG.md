# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

### Fixed

- An error of Gladys right after the connection (restart, too many requests) no longer stops the integration.

## [1.1.0] - 2026-12-13

### Added

- Schluter DITRA-HEAT-E-WiFi thermostats through the Schluter cloud: floor temperature, setpoint (settable) and heating state, one device per thermostat.
- Scene trigger `heating_changed`, scene actions `set_target_temperature` and `refresh_thermostats`, dashboard widget `floor_status`, and a "Test the connection" button.
- Manifest, documentation and cover in English, French, German and Spanish.

### Fixed

- Manifest: the e-mail field is of type `string` (the store rejected `text`).

### Removed

- The template demo devices, weather provider and example scene entries.

[Unreleased]: https://github.com/gboulvin/gladys-schluter-ditra-heat/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-schluter-ditra-heat/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-schluter-ditra-heat/releases/tag/v1.1.0
