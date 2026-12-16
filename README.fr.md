# Illustrated Energy Flow Card

<a href="https://github.com/ADNPolymerase/ha-illustrated-energy-flow-card/blob/main/README.md"><img src="https://raw.githubusercontent.com/ADNPolymerase/ha-illustrated-energy-flow-card/main/docs/lang-en.svg" alt="Read in English" height="60"></a>

[![hacs_badge](https://img.shields.io/badge/HACS-Custom-orange.svg)](https://hacs.xyz/docs/faq/custom_repositories)
[![GitHub Release](https://img.shields.io/github/v/release/ADNPolymerase/ha-illustrated-energy-flow-card?include_prereleases&sort=semver)](https://github.com/ADNPolymerase/ha-illustrated-energy-flow-card/releases)
[![HACS Action](https://github.com/ADNPolymerase/ha-illustrated-energy-flow-card/actions/workflows/hacs.yml/badge.svg)](https://github.com/ADNPolymerase/ha-illustrated-energy-flow-card/actions/workflows/hacs.yml)
[![Tests](https://github.com/ADNPolymerase/ha-illustrated-energy-flow-card/actions/workflows/test.yml/badge.svg)](https://github.com/ADNPolymerase/ha-illustrated-energy-flow-card/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/ADNPolymerase/ha-illustrated-energy-flow-card/blob/main/LICENSE)
[![Buy Me A Coffee](https://img.shields.io/badge/Buy%20Me%20A%20Coffee-support-yellow.svg?logo=buy-me-a-coffee)](https://buymeacoffee.com/adnpolymerase)

<a href="https://buymeacoffee.com/adnpolymerase" target="_blank"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-orange.png" alt="Buy Me A Coffee" height="60"></a>
<a href="https://adnpolymerase.github.io/HA/" target="_blank"><img src="https://raw.githubusercontent.com/ADNPolymerase/HA/main/assets/site-button.svg" alt="Lien vers mon github.io pour mes autres projets" height="60"></a>

Une carte de flux d'énergie dont les éléments sont des **appareils dessinés et animés** plutôt que des icônes dans des ronds, et qui montre le solaire **panneau par panneau**.

> **Bêta (0.x).** La mise en page et les dessins vont encore évoluer. Vos retours sont les bienvenus dans les issues.

![Illustrated Energy Flow Card](https://raw.githubusercontent.com/ADNPolymerase/ha-illustrated-energy-flow-card/main/docs/screenshot.fr.png)

## Fonctionnalités

- **Le solaire panneau par panneau** : chaque panneau a son propre flux vers sa string, à sa propre vitesse, avec ses watts écrits dessus. Un panneau à l'ombre ralentit seul et s'assombrit. Vue par panneau, par string ou en total.
- **Le réseau dans les deux sens** : un capteur signé, ou un capteur d'import et un d'export. Le flux change de sens et de couleur.
- **La batterie** : charge et décharge, avec son niveau sur l'écran de la batterie dessinée.
- **Des consommateurs nommés** : n'importe lequel des 72 dessins de [HA Appliance Card](https://github.com/ADNPolymerase/ha-appliance-card) (lave-linge, imprimante 3D, frigo, box, onduleur...) quand elle est installée, sinon une borne de recharge, une pompe à chaleur, un ballon d'eau chaude ou une prise connectée. Un consommateur peut en alimenter d'autres (un onduleur qui alimente la box et un mini PC).
- **Micro-onduleurs ou optimiseurs** : un petit boîtier sous chaque panneau, et plus d'onduleur central avec des micro-onduleurs.
- **Batterie sur l'onduleur** (onduleurs hybrides, une PowerStream sur sa station) ou sur la maison.
- **Une deuxième batterie**, une station portable par exemple : chargée sur le secteur, elle se décharge vers la maison ou dans l'onduleur, à travers son propre micro-onduleur.
- **Un onduleur qui a sa propre batterie** (un EcoFlow STREAM par exemple) : il peut aussi prendre sur le secteur, et alimenter des appareils sur ses propres prises.
- **Pylône électrique** devant le compteur, en option.
- **La maison est calculée** si vous n'avez pas de capteur de consommation (solaire + réseau + batterie).
- La vitesse des flux suit la puissance ; les branches sans puissance s'estompent.
- Dessins repris de [HA Appliance Card](https://github.com/ADNPolymerase/ha-appliance-card), plus une maison, un onduleur mural et les panneaux.
- 6 langues (EN, FR, DE, ES, IT, NL), éditeur visuel compact (on choisit le nombre de strings et de consommateurs, et la place de chaque consommateur), thèmes clair et sombre.

## Installation

HACS > trois points > **Dépôts personnalisés** > ajouter `https://github.com/ADNPolymerase/ha-illustrated-energy-flow-card` en catégorie **Tableau de bord**, installer, puis recharger le navigateur.

Manuelle : copier `illustrated-energy-flow-card.js` depuis la [dernière release](https://github.com/ADNPolymerase/ha-illustrated-energy-flow-card/releases) dans `config/www/` et ajouter `/local/illustrated-energy-flow-card.js` comme ressource module JavaScript.

## Configuration

```yaml
type: custom:illustrated-energy-flow-card
grid:
  power_entity: sensor.grid_power        # + import, - export
solar:
  strings:
    - name: Sud
      panels:                            # un capteur de puissance par panneau
        - sensor.panel_1_power
        - sensor.panel_2_power
        - entity: sensor.panel_3_power
          name: Toit du garage
    - name: Ouest
      power_entity: sensor.mppt_2_power  # une string sans capteur par panneau
battery:
  power_entity: sensor.battery_power     # + décharge, - charge
  soc_entity: sensor.battery_level
consumers:
  - entity: sensor.ev_charger_power
    type: ev_charger
  - entity: sensor.heat_pump_power
    type: heat_pump
  - entity: sensor.ups_power
    type: ups
    children:                            # alimentés par l'onduleur
      - entity: sensor.router_power
        type: network
        appliance:                       # options de HA Appliance Card
          network_layout: router
```

![Micro-onduleurs et un onduleur qui alimente deux appareils](https://raw.githubusercontent.com/ADNPolymerase/ha-illustrated-energy-flow-card/main/docs/screenshot-chain.fr.png)

| Option | Défaut | Description |
|---|---|---|
| `grid.power_entity` | | Puissance réseau signée : positive en import, négative en export |
| `grid.import_entity` / `grid.export_entity` | | À la place : deux capteurs positifs |
| `grid.invert` | `false` | Inverser le signe |
| `grid.meter` | `box` | `box`, `linky` ou `dome` |
| `grid.pylon` | `false` | Dessiner un pylône électrique devant le compteur |
| `solar.strings` | | Liste des strings : `name`, `panels` (entités ou `{entity, name}`), `power_entity` |
| `solar.strings[].count` | `3` | Nombre de panneaux dessinés quand la string n'a que sa `power_entity` |
| `solar.power_entity` | somme des strings | Puissance solaire totale, affichée sous l'onduleur, ou au-dessus de la maison avec des micro-onduleurs |
| `solar.view` | `panel` | `panel`, `string` ou `total` |
| `solar.microinverters` | `false` | `true` : un micro-onduleur sous chaque panneau, pas d'onduleur central. `string` : un sous chaque string, pour les doubles et quadruples (APsystems DS3, Hoymiles HM-800) |
| `solar.optimizers` | `false` | Un optimiseur sous chaque panneau |
| `inverter.show` | `true` | Dessiner l'onduleur entre les panneaux et la maison |
| `inverter.power_entity` | total solaire | Sortie de l'onduleur |
| `inverter.name` | | Son nom |
| `inverter.two_way` | `false` | Il prend aussi sur le secteur (pour charger sa batterie) : positif vers la maison, négatif depuis elle. Sans cette option, une puissance négative vaut 0 |
| `inverter.invert` | `false` | Inverser le signe |
| `battery.power_entity` | | Puissance batterie signée : positive en décharge, négative en charge |
| `battery.invert` | `false` | Inverser le signe |
| `battery.soc_entity` | | Niveau de charge (%) |
| `battery.reserve` | | Réserve affichée sur la jauge de la batterie (%) |
| `battery.reserve_entity` | | La réserve lue sur un capteur ou une entité number (%), à la place de la valeur fixe |
| `battery.coupling` | `home` | `home`, ou `inverter` pour une batterie côté continu de l'onduleur |
| `battery.drawing` | `wall` | `wall`, ou `station` pour une station portable |
| `battery2` | | Une deuxième batterie, voir [plus bas](#une-deuxième-batterie) |
| `home.power_entity` | calculée | Consommation de la maison |
| `home.show_power` | `true` | `false` masque la valeur sous la maison, quand rien ne la mesure |
| `consumers` | | Liste : `entity`, `name`, `type`, `appliance`, `children` |
| `consumers[].type` | `generic` | Tout type de HA Appliance Card (`washer`, `printer_3d`, `filament_dryer`, `fridge`, `network`, `ups`, `lamp`, `christmas_tree`, `canister_vacuum`, `camera`...), ou `ev_charger`, `heat_pump`, `water_heater`, `generic` sans elle. `printer` est dessiné par HA Printer Card. Une `lamp` est allumée dès 1 W (sa couleur : `appliance.light_color`), un `christmas_tree` dès 2 W. Une `camera` est allumée dès 0,5 W ; son entité `camera.*` en `appliance.state_entity` affiche le mouvement et l'enregistrement |
| `consumers[].appliance` | | Options supplémentaires de la carte qui le dessine : HA Appliance Card (`state_entity` pour un dessin qui suit un état marche/arrêt...), ou HA Printer Card pour une `printer` (`entity` pour son capteur d'état, `printer_type`, `state_map`, `printing_watts`). Sans capteur d'état, une imprimante est prête tant que sa prise consomme, et imprime au-delà de 50 W |
| `consumers[].fed_by` | `home` | `inverter` pour un appareil sur la prise de l'onduleur, `battery2` pour un appareil sur la sortie de la deuxième batterie. Il se place à côté de ce qui l'alimente, et ne compte pas avec ceux de la maison |
| `consumers[].children` | | Consommateurs alimentés par celui-ci (un niveau) |
| `consumers_hide_below` | | Masque les consommateurs qui tirent cette puissance ou moins (W), et ceux indisponibles. Un consommateur qui s'arrête reste deux minutes, celui qui en alimente un autre en marche reste. Vide : tous affichés |
| `consumers_layout` | `auto` | `column`, `columns` (deux colonnes décalées, bien moins haute), `compact` (dessins plus petits et plus serrés), ou `wrap` (deux colonnes, puis la suite en rangées sous le réseau et la maison, là où la carte est vide, le tout alimenté par une seule ligne qui se ramifie : environ deux fois moins haute avec beaucoup de consommateurs). `auto` passe en deux colonnes au-delà de trois consommateurs, une colonne quand un consommateur en alimente d'autres |
| `panel_peak` | `450` | Puissance crête d'un panneau (W), pour la lueur et la vitesse du flux |
| `rated_power` | `6000` | Puissance du flux le plus rapide (W) |
| `style` | `drawn` | `drawn` (dessiné), ou `light` (allégé) : chaque consommateur dessiné à mi-taille, son nom et sa puissance à côté, les consommateurs bien plus serrés. Une colonne jusqu'à huit consommateurs |
| `max_scale` | `1` | Jusqu'où la carte peut grandir au-delà de sa taille, de `0.5` à `1.3` |
| `flow_style` | `arrows` | `arrows` ou `dashes` |
| `animate` | `true` | Animer les flux |
| `dim_inactive` | `true` | Estomper les branches sans puissance |
| `clickable` | `true` | Ouvrir la fiche au clic |
| `decimals` | `0` | Décimales sous le kilowatt |
| `language` | `auto` | `auto`, `en`, `fr`, `de`, `es`, `it`, `nl` |
| `title` | | Titre de la carte |

Chaque `name` est facultatif ; `grid`, `battery` et `home` en acceptent un aussi.

## Une deuxième batterie

Pour un kit comme l'EcoFlow STREAM (panneaux, onduleur et batterie dans un seul boîtier) avec une station portable derrière lui : la station se charge sur une prise murale, et se décharge dans la prise du STREAM à travers un micro-onduleur.

![Un onduleur avec sa batterie et une station portable](https://raw.githubusercontent.com/ADNPolymerase/ha-illustrated-energy-flow-card/main/docs/screenshot-battery2.fr.png)

```yaml
type: custom:illustrated-energy-flow-card
solar:
  strings:
    - name: Panneau 1
      panels: [sensor.stream_pv_1]
    - name: Panneau 2
      panels: [sensor.stream_pv_2]
inverter:
  name: STREAM
  power_entity: sensor.stream_grid_connection_power  # + vers la maison, - depuis le secteur
  two_way: true
battery:
  coupling: inverter
  power_entity: sensor.stream_battery_power
  invert: true                                       # le STREAM donne + en charge
  soc_entity: sensor.stream_battery_level
battery2:
  name: Station
  drawing: station
  soc_entity: sensor.station_level
  charge_entity: sensor.station_ac_in_power          # depuis le secteur
  discharge_entity: sensor.station_to_inverter_power
  coupling: inverter
  through:                                           # son micro-onduleur
    name: Micro-onduleur
    power_entity: sensor.microinverter_output_power
consumers:
  - entity: sensor.router_power
    type: network
    fed_by: inverter                                 # sur la prise du STREAM
  - entity: sensor.station_ac_out_power
    name: Chauffage
    type: space_heater
    fed_by: battery2                                 # sur la sortie de la station
```

| Option | Défaut | Description |
|---|---|---|
| `battery2.name`, `soc_entity`, `reserve`, `reserve_entity`, `drawing` | | Comme pour `battery` |
| `battery2.charge_entity` / `discharge_entity` | | Un capteur positif par sens. La valeur sous la station est alors ce que sa batterie prend ou donne : du secteur qui passe directement vers ses sorties n'est pas une charge |
| `battery2.power_entity`, `invert` | | À la place : un seul capteur signé, positif en décharge |
| `battery2.coupling` | `home` | Où elle se décharge : `home`, ou `inverter` pour la prise de l'onduleur |
| `battery2.through` | | Dessine le micro-onduleur qu'elle traverse : `name`, `power_entity` (sa sortie, la décharge à défaut) |

Avec un compteur réseau, la maison calculée ne compte pas ce qui charge la deuxième batterie.

## Capteurs par panneau

Les micro-onduleurs (Enphase, Hoymiles, APsystems...) et les optimiseurs (Tigo, SolarEdge...) exposent en général un capteur de puissance par panneau. Sans eux, donnez à chaque string sa `power_entity` (une entrée MPPT de l'onduleur) : ses panneaux restent dessinés, sans valeur propre.

## Licence

MIT. Les dessins sont des illustrations SVG originales.
