# Schluter DITRA-HEAT

Pilotez votre plancher chauffant Schluter DITRA-HEAT-E-WiFi depuis Gladys : température du sol, consigne et état de chauffe de chaque thermostat.

## Installation

Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes, cherchez **Schluter DITRA-HEAT** et cliquez sur **Installer**.

## Configuration

Ouvrez l'onglet **Configuration** et saisissez l'e-mail et le mot de passe de votre compte DITRA-HEAT-E-WiFi (celui de l'application Schluter-DITRA-HEAT). **Tester la connexion** permet de les vérifier. L'intégration passe par le cloud Schluter : un accès internet est nécessaire ; elle n'est pas limitée à certains pays.

## Utilisation

Ouvrez **Découverte** : un appareil par thermostat est proposé, avec la température du sol, la consigne (modifiable) et l'état de chauffe. Le cloud est lu toutes les 5 minutes par défaut (réglage _Intervalle de rafraîchissement_).

## Scènes et tableaux de bord

- Déclencheur **Chauffe modifiée** : un thermostat démarre ou arrête la chauffe (variables : état, température, consigne).
- Action **Régler la consigne** : règle la température de consigne d'un thermostat (5 à 40 °C).
- Action **Rafraîchir les thermostats** : lit le cloud immédiatement.
- Widget **Plancher chauffant** : températures, consignes et état de chauffe, avec un bouton de rafraîchissement.

## Aide

Une question ou un problème ? Demandez sur la [communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le dépôt.
