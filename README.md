# Ilha Verde · Why did this load go dark?

Ilha Verde is an interactive, synthetic solar + battery microgrid demonstrator. It explains three superficially similar outage outcomes: no active electrical route, an inverter power limit, or an exhausted energy budget. It also shows how reserving swappable packs for a separate service affects critical-load autonomy.

**[Live demo](https://millennium42.github.io/ilha-verde/) · [English judge guide](https://millennium42.github.io/ilha-verde/guide.html)**

## Judge walkthrough (60 seconds)

1. Open the demo and leave **Ramal isolado** (isolated feeder) selected. Two 2 kWh packs are reserved for swap, leaving 4 kWh for the island. Refrigeration and communications demand 2 kW together and last **2 h** with zero PV. Reserve one more pack: autonomy drops to **1 h**.
2. Select **Laboratório** (lab). Even though it only needs 0.6 kW, its simulated feeder is open: no Relate path reaches it.
3. Select **Oficina** (workshop). Relate shows the route, but the 4 kW workshop load cannot fit under the 3 kW battery inverter at night.
4. Try **Sem referência de rede**: the model does not assume that an available grid-following PV source can establish an island by itself.

## Run & inspect

```sh
npm start       # http://localhost:8000
npm test        # Node.js 22+, no npm install required
```

The static demo runs entirely in the browser. It vendors the Apache-2.0 Relate WASM 1.5.0 package from npm (see the license in docs/vendor/LICENSE). Relate executes a parameterized graph query so the switching predicate changes the returned source-to-load paths. These paths feed the simulator. The diagram distinguishes electrically available routes from actual supply in the first 15-minute interval, with solar and battery kW reported per selected load. The separate dispatch model uses 15-minute energy accounting and fixed priority, not AC load flow.

The [persistent native store](docs/topology.rl) uses the same synthetic assets and relations as the browser graph. Inspect it in read-only mode:

```sh
python -m pip install relate-db==1.5.0
python tools/store.py verify
```

Expected: 9 assets, 8 links, lab isolated but workshop reachable in the documented preset. Run `python tools/store.py build` to regenerate the store from the same fixture. Requires Node and Python 3.9+ for this optional native check.

## Scope and disclosure

This is a teaching model, not a utility map, a dispatch controller, a protection tool or an operating procedure. No real infrastructure, site data, controls, AC voltage, line thermal limits, transients, losses, protection coordination or stability are modeled. PV is an assumed constant input; autonomy is resolved in 15-minute steps, up to 8 hours. The swap reservation is an explicit assumption in the simulator, not a claim about any protocol.

Tools: Relate WASM and native Relate Python, browser JavaScript, HTML/CSS and SVG. OpenAI ChatGPT assisted substantially with design, code, documentation and tests. The project is separate from the enrollment project and reuses the same upstream vendored Relate runtime, not that application's logic. Review and extend this disclosure if more AI tools are used before submission.
