# how-long-to-build-a-dyson-swarm
How long to build a Dyson swarm?: An open browser simulator for dismantling Mercury into a Dyson swarm, with every assumption a slider.

## Download the simulator

[Download the verified release ZIP](https://raw.githubusercontent.com/swarmland/how-long-to-build-a-dyson-swarm/c2d7e4a03e7617ab1d19a2fc99e76bbf98e2bee8/preview/mercury-swarm.zip), extract it, and open `offline.html` in your browser. The archive includes the model notes, the MIT license, and the payload checksums. It was built and tested from [source revision e664f6d](https://github.com/swarmland/how-long-to-build-a-dyson-swarm/commit/e664f6d0957ca7a08cdaccdc7d166e0a3f41801d).

## Run locally

Use Node 20 or newer. Run `npm ci`, `npm run build` and `python3 -m http.server 8000 --directory dist`. Open http://localhost:8000. The built site uses only local files. After adjusting the sliders, copy the address to share the scenario. For example, `/?doubling=20&efficiency=30&thickness=200` selects a 20-year doubling time, 30% delivery and 200 μm film. Missing or invalid settings use their respective defaults.

## Model

The [model notes](docs/model.md) give the harvest equation, units, sourced physical constants, hypothetical engineering defaults and a published mass-budget check.

## Reproduce the checks

Run `npm test` for numerical outputs and conservation assertions. With Python 3.10 or newer, run `python3 scripts/check-annual-mass.py` to compare every annual harvest value across the 50 supported doubling times with an independent 60-digit recurrence. After building, run `npx playwright install chromium` and `npm run check:browser` to verify the default and each slider against the built site. The browser test also accepts CHROME_BIN for a locally installed Chromium executable.

## Release candidate

From a clean checkout, run `npm ci`, `npm run build`, and `python3 scripts/package-release.py`. CI verifies that two builds of the archive match, checks every extracted payload hash and opens the extracted site under a nested path in Chromium. The commit-specific artifact contains the ZIP. The [release guide](docs/release.md) describes local use and the proposed public-release milestone.
