# Ilha Verde · Why did this load go dark?

Ilha Verde is an interactive, synthetic solar + battery microgrid demonstrator. It explains three superficially similar outage outcomes: no active electrical route, an inverter power limit, or an exhausted energy budget. It includes classroom exercises on graph reachability, inverter limits and battery autonomy.

**[Live demo](https://millennium42.github.io/ilha-verde/) · [Live English judge demo](https://millennium42.github.io/ilha-verde/jury.html) · [English judge guide](https://millennium42.github.io/ilha-verde/guide.html)**

## Judge walkthrough (60 seconds)

1. **Guia → Caminho** (Path): the simulated laboratory feeder is open, so Relate returns no path from either local source.
2. **Potência** (Power): the workshop is reachable but needs 4 kW; only 1 kW remains in the inverter after the critical loads.
3. **Autonomia** (Autonomy): the critical loads start at **2 h**. Click **Testar com 2 kWh** (test with 2 kWh) to change only battery capacity and see autonomy fall from **2 h to 1 h**.
4. Optional: **Cenários → Falta durante o dia → Ver no mapa → Ver evidência**. Both sources have a route, but in the first 15 minutes solar delivers 1.5 kW and the battery delivers 0 kW to refrigeration.

The interactive map is the main screen. A bottom bar shows one guided decision at a time. The top menu opens scenarios and methodology in native dialogs; the map legend, evidence, and optional load/energy breakdown are also on demand. Transitions take 160–240 ms and explain what changed without blocking input; they are disabled under reduced motion. Design references: [Material Design duration and easing](https://m1.material.io/motion/duration-easing.html), [W3C modal dialog pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/).

## Explore directly on the map

- **Map switch symbols** (or the **Chaves** list): open or close main feeders, directed interties or individual load branches. The bus and utility entry are informational; the utility tie stays open.
- **Solar:** turn PV off/on or set a constant output. This is a simulated setpoint, not an actual dispatch.
- **Battery:** set usable starting energy from 0 to 16 kWh, independently of the inverter power limit.
- **Loads:** switch a device off without breaking its graph route, or open its feeder and inspect the missing route.
- **Time slider:** inspect exact load states, remaining battery energy at the start of the interval, and source attribution in 15-minute steps. All settings affect the entire replay; this is not a time-stamped switching scheduler.

### Restore a load over an alternate path

Choose **Cenários → Resgate por outra rede**. Open **Chaves** and close **Saúde → Comunitária**, then **Comunitária → Setor Técnico**. The lab regains power through both networks while the primary technical feed stays open. The individual lab branch must remain closed. The diagram highlights the shortest available path per source when that source delivers power; the connections are directed routing options, not AC line flow.

## Expanded island

There are 47 nodes and 52 links: the original core plus Vila Norte, Zona Rural, Porto Leste, Bairro Sul and Campus. The district selector, drag-to-pan, zoom and complete overview make the same map navigable on phones and desktops. Try **Aula → 4. Porto: caminho não é potência** to connect all five port loads through Vila Norte while only three receive power in the first interval. The primary feeder remains open.

## Classroom use

Open **Aula** for four resettable activities. Students predict first, try the switch or setting, then inspect the graph evidence and reveal the expected answer. The slides or projector only need the public link; participants can repeat the activity without signing in.

## Run & inspect

```sh
npm start       # http://localhost:8000
npm test        # Node.js 22+, no npm install required
```

The static demo runs entirely in the browser. It vendors the Apache-2.0 Relate WASM 1.5.0 package from npm (see the license in docs/vendor/LICENSE). Relate executes a parameterized graph query so the switching predicate changes the returned source-to-load paths. These paths feed the simulator. The diagram distinguishes electrically available routes from actual supply in the selected 15-minute interval, with solar and battery kW reported per selected load. The separate dispatch model uses 15-minute energy accounting and fixed priority, not AC load flow.

The [persistent native store](docs/topology.rl) uses the same synthetic assets and relations as the browser graph. Inspect it in read-only mode:

```sh
python -m pip install relate-db==1.5.0
python tools/store.py verify
```

Expected: 47 assets, 52 links, lab isolated and workshop reachable in the initial preset, with a verified alternative route through the health and community networks. Run `python tools/store.py build` to regenerate the store from the same fixture. Requires Node and Python 3.9+ for this optional native check.

## Scope and disclosure

This is a teaching model, not a utility map, a dispatch controller, a protection tool or an operating procedure. No real infrastructure, site data, controls, AC voltage, line thermal limits, transients, losses, protection coordination or stability are modeled. PV is an assumed constant input; autonomy is resolved in 15-minute steps, up to 8 hours.

Tools: Relate WASM and native Relate Python, browser JavaScript, HTML/CSS and SVG. OpenAI ChatGPT assisted substantially with design, code, documentation and tests. The project is separate from the enrollment project and reuses the same upstream vendored Relate runtime, not that application's logic. Review and extend this disclosure if more AI tools are used before submission.

A suggested [90-second recording script](VIDEO-SCRIPT.md) is available for the Devpost video.
