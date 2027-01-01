# Illustrated Energy Flow Card

<a href="https://github.com/ADNPolymerase/ha-illustrated-energy-flow-card/blob/main/README.fr.md"><img src="https://raw.githubusercontent.com/ADNPolymerase/ha-illustrated-energy-flow-card/main/docs/lang-fr.svg" alt="Lire en français" height="60"></a>

[![hacs_badge](https://img.shields.io/badge/HACS-Custom-orange.svg)](https://hacs.xyz/docs/faq/custom_repositories)
[![GitHub Release](https://img.shields.io/github/v/release/ADNPolymerase/ha-illustrated-energy-flow-card?include_prereleases&sort=semver)](https://github.com/ADNPolymerase/ha-illustrated-energy-flow-card/releases)
[![HACS Action](https://github.com/ADNPolymerase/ha-illustrated-energy-flow-card/actions/workflows/hacs.yml/badge.svg)](https://github.com/ADNPolymerase/ha-illustrated-energy-flow-card/actions/workflows/hacs.yml)
[![Tests](https://github.com/ADNPolymerase/ha-illustrated-energy-flow-card/actions/workflows/test.yml/badge.svg)](https://github.com/ADNPolymerase/ha-illustrated-energy-flow-card/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/ADNPolymerase/ha-illustrated-energy-flow-card/blob/main/LICENSE)
[![Buy Me A Coffee](https://img.shields.io/badge/Buy%20Me%20A%20Coffee-support-yellow.svg?logo=buy-me-a-coffee)](https://buymeacoffee.com/adnpolymerase)

<a href="https://buymeacoffee.com/adnpolymerase" target="_blank"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-orange.png" alt="Buy Me A Coffee" height="60"></a>
<a href="https://adnpolymerase.github.io/HA/" target="_blank"><img src="https://raw.githubusercontent.com/ADNPolymerase/HA/main/assets/site-button.svg" alt="My other projects" height="60"></a>

An energy flow card whose nodes are **drawn, animated devices** instead of icons in circles, and which shows the solar side **panel by panel**.

> **Beta (0.x).** The layout and the drawings will still change. Feedback is welcome in the issues.

![Illustrated Energy Flow Card](https://raw.githubusercontent.com/ADNPolymerase/ha-illustrated-energy-flow-card/main/docs/screenshot.png)

## Features

- **Solar panel by panel**: each panel has its own flow to its string, at its own speed, with its watts written on it. A shaded panel slows down on its own and darkens. Panel, string or total view.
- **Two-way grid**: one signed sensor, or an import and an export sensor. The flow changes direction and colour.
- **Home battery**: charge and discharge, with its level on the drawn battery's screen.
- **Named consumers**: any of the 72 drawings of [HA Appliance Card](https://github.com/ADNPolymerase/ha-appliance-card) (washing machine, 3D printer, fridge, router, UPS...) when it is installed, otherwise an EV charger, a heat pump, a water heater or a smart plug. A consumer can feed others (a UPS feeding the router and a mini PC).
- **Microinverters or optimisers**: a small box under each panel, and no central inverter with microinverters.
- **Battery on the inverter** (hybrid inverters, a PowerStream on its station) or on the home.
- **A second battery**, a portable station for instance: charged from the mains, giving back to the home or into the inverter through its own microinverter.
- **An inverter with its own battery** (an EcoFlow STREAM for instance): it can draw from the mains too, and feed devices from its own sockets.
- **Utility pylon** in front of the meter, optional.
- **The home is computed** when you have no consumption sensor (solar + grid + battery).
- The flow speed follows the power; branches without power fade out.
- Drawings from [HA Appliance Card](https://github.com/ADNPolymerase/ha-appliance-card), plus a new house, a wall string inverter and the panels.
- 6 languages (EN, FR, DE, ES, IT, NL), compact visual editor (choose how many strings and consumers, and the place of each consumer), light and dark themes.

## Installation

HACS > three dots > **Custom repositories** > add `https://github.com/ADNPolymerase/ha-illustrated-energy-flow-card` as **Dashboard**, install, then reload the browser.

Manual: copy `illustrated-energy-flow-card.js` from the [latest release](https://github.com/ADNPolymerase/ha-illustrated-energy-flow-card/releases) into `config/www/` and add `/local/illustrated-energy-flow-card.js` as a JavaScript module resource.

## Configuration

```yaml
type: custom:illustrated-energy-flow-card
grid:
  power_entity: sensor.grid_power        # + import, - export
solar:
  strings:
    - name: South
      panels:                            # one power sensor per panel
        - sensor.panel_1_power
        - sensor.panel_2_power
        - entity: sensor.panel_3_power
          name: Garage roof
    - name: West
      power_entity: sensor.mppt_2_power  # a string without per-panel sensors
battery:
  power_entity: sensor.battery_power     # + discharge, - charge
  soc_entity: sensor.battery_level
consumers:
  - entity: sensor.ev_charger_power
    type: ev_charger
  - entity: sensor.heat_pump_power
    type: heat_pump
  - entity: sensor.ups_power
    type: ups
    children:                            # fed by the UPS
      - entity: sensor.router_power
        type: network
        appliance:                       # HA Appliance Card options
          network_layout: router
```

![Microinverters and a UPS feeding two devices](https://raw.githubusercontent.com/ADNPolymerase/ha-illustrated-energy-flow-card/main/docs/screenshot-chain.png)

| Option | Default | Description |
|---|---|---|
| `grid.power_entity` | | Grid power, signed: positive imports, negative exports |
| `grid.import_entity` / `grid.export_entity` | | Instead: two positive sensors |
| `grid.invert` | `false` | Invert the sign |
| `grid.meter` | `box` | `box`, `linky` or `dome` |
| `grid.pylon` | `false` | Draw a utility pylon in front of the meter |
| `solar.strings` | | List of strings: `name`, `panels` (entity ids or `{entity, name}`), `power_entity`, `count` (how many panels to draw when the string only has its power, 3 otherwise) |
| `solar.power_entity` | sum of strings | Total solar power, shown under the inverter, or above the house with microinverters |
| `solar.view` | `panel` | `panel`, `string` or `total` |
| `solar.microinverters` | `false` | `true`: one microinverter under each panel, no central inverter. `string`: one under each string, for the dual and quad ones (APsystems DS3, Hoymiles HM-800) |
| `solar.optimizers` | `false` | One optimiser under each panel |
| `inverter.show` | `true` | Draw the inverter between the panels and the home |
| `inverter.power_entity` | solar total | Inverter output |
| `inverter.name` | | Its name |
| `inverter.two_way` | `false` | It also draws from the mains (to charge its battery): positive gives to the home, negative draws from it. Without it, a negative power reads as 0 |
| `inverter.invert` | `false` | Invert the sign |
| `battery.power_entity` | | Battery power, signed: positive discharges, negative charges |
| `battery.invert` | `false` | Invert the sign |
| `battery.soc_entity` | | State of charge (%) |
| `battery.reserve` | | Reserve shown on the battery's gauge (%) |
| `battery.reserve_entity` | | The reserve read from a sensor or a number entity (%), instead of the fixed value |
| `battery.coupling` | `home` | `home`, or `inverter` for a battery on the inverter's DC side |
| `battery.drawing` | `wall` | `wall`, or `station` for a portable station |
| `battery2` | | A second battery, see [below](#a-second-battery) |
| `home.power_entity` | computed | Home consumption |
| `home.show_power` | `true` | `false` hides the figure under the house, when nothing measures it |
| `consumers` | | List: `entity`, `name`, `type`, `appliance`, `children` |
| `consumers[].type` | `generic` | Any HA Appliance Card type (`washer`, `printer_3d`, `filament_dryer`, `fridge`, `network`, `ups`, `lamp`, `christmas_tree`, `canister_vacuum`, `instant_water_heater`, `camera`...), or `ev_charger`, `heat_pump`, `water_heater`, `generic` without it. `printer` is drawn by HA Printer Card. A `lamp` is lit from 1 W (its colour: `appliance.light_color`), a `christmas_tree` from 2 W. An `instant_water_heater` (tankless, HA Appliance Card 5.52.0 or later) heats above 200 W (`appliance.power_on_threshold`) and has three drawings, `appliance.instant_heater_layout`: `display` (default), `dial`, `small`. A `camera` is on from 0.5 W; give its `camera.*` entity as `appliance.state_entity` to show motion and recording |
| `consumers[].appliance` | | Extra options for the card that draws it: HA Appliance Card (`state_entity` for a drawing that follows an on/off state...), or HA Printer Card for a `printer` (`entity` for its status sensor, `printer_type`, `state_map`, `printing_watts`). Without a status sensor, a printer is ready while its plug draws power and printing above 50 W |
| `consumers[].fed_by` | `home` | `inverter` for a device on the inverter's own socket, `battery2` for one on the second battery's output. It stands beside what feeds it, and is not counted with the home's |
| `consumers[].children` | | Consumers fed by this one (one level) |
| `consumers_hide_below` | | Hide the consumers drawing this power or less (W), and the unavailable ones. A consumer that stops stays two minutes, one feeding another at work stays. Empty: all shown |
| `consumers_layout` | `auto` | `column`, `columns` (two staggered columns, much less tall), `compact` (smaller drawings, closer together), or `wrap` (two columns, then the rest in rows under the grid and the house, where the card is empty, all fed by one line that branches out: about half as tall with many consumers). `auto` takes two columns past three consumers, one column when a consumer feeds others |
| `panel_peak` | `450` | Peak power of one panel (W), for the glow and the flow speed |
| `rated_power` | `6000` | Power of the fastest flow (W) |
| `style` | `drawn` | `drawn`, or `light`: each consumer drawn at half size, its name and power beside it, the consumers much closer together. One column up to eight consumers |
| `max_scale` | `1` | How far the card may grow past its own size, from `0.5` to `1.3` |
| `flow_style` | `arrows` | `arrows` or `dashes` |
| `animate` | `true` | Animate the flows |
| `dim_inactive` | `true` | Fade the branches without power |
| `clickable` | `true` | Open more-info on click |
| `decimals` | `0` | Decimals below a kilowatt |
| `language` | `auto` | `auto`, `en`, `fr`, `de`, `es`, `it`, `nl` |
| `title` | | Card title |

Every `name` is optional; `grid`, `battery` and `home` also take one.

## A second battery

For a balcony system such as an EcoFlow STREAM (panels, inverter and battery in one box) with a portable station behind it: the station charges from a wall socket, and gives back into the STREAM's AC socket through a microinverter.

![An inverter with its battery and a portable station](https://raw.githubusercontent.com/ADNPolymerase/ha-illustrated-energy-flow-card/main/docs/screenshot-battery2.png)

```yaml
type: custom:illustrated-energy-flow-card
solar:
  strings:
    - name: Panel 1
      panels: [sensor.stream_pv_1]
    - name: Panel 2
      panels: [sensor.stream_pv_2]
inverter:
  name: STREAM
  power_entity: sensor.stream_grid_connection_power  # + to the home, - from the mains
  two_way: true
battery:
  coupling: inverter
  power_entity: sensor.stream_battery_power
  invert: true                                       # the STREAM reports + while charging
  soc_entity: sensor.stream_battery_level
battery2:
  name: Power station
  drawing: station
  soc_entity: sensor.station_level
  charge_entity: sensor.station_ac_in_power          # from the mains
  discharge_entity: sensor.station_to_inverter_power
  coupling: inverter
  through:                                           # its microinverter
    name: Microinverter
    power_entity: sensor.microinverter_output_power
consumers:
  - entity: sensor.router_power
    type: network
    fed_by: inverter                                 # on the STREAM's socket
  - entity: sensor.station_ac_out_power
    name: Heater
    type: space_heater
    fed_by: battery2                                 # on the station's output
```

| Option | Default | Description |
|---|---|---|
| `battery2.name`, `soc_entity`, `reserve`, `reserve_entity`, `drawing` | | As for `battery` |
| `battery2.charge_entity` / `discharge_entity` | | One positive sensor for each way. The figure under the station is then what its battery takes or gives: mains power passing straight to its outputs is not a charge |
| `battery2.power_entity`, `invert` | | Instead: one signed sensor, positive discharges |
| `battery2.coupling` | `home` | Where it discharges: `home`, or `inverter` for the inverter's AC socket |
| `battery2.through` | | Draws the microinverter it discharges through: `name`, `power_entity` (its output, the discharge otherwise) |

With a grid meter, the computed home leaves out what charges the second battery.

## Sensors per panel

Microinverters (Enphase, Hoymiles, APsystems...) and optimisers (Tigo, SolarEdge...) usually expose one power sensor per panel. Without them, give each string its `power_entity` (one MPPT input of the inverter): its panels are still drawn, without a value of their own.

## License

MIT. The drawings are original SVG illustrations.
