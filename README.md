# how-long-to-build-a-dyson-swarm
How long to build a Dyson swarm?: An open browser simulator for dismantling Mercury into a Dyson swarm, with every assumption a slider.

## Run locally

Use Node 20 or newer. Run `npm ci`, `npm run build` and `python3 -m http.server 8000 --directory dist`. Open http://localhost:8000. The built site uses only local files. After adjusting the sliders, copy the address to share the scenario. For example, `/?doubling=20&efficiency=30&thickness=200` selects a 20-year doubling time, 30% delivery and 200 μm film. Missing or invalid settings use their respective defaults.

## Model

Let q = 10⁹ kg/year be the initial rate, D the doubling time in years, and k = ln(2)/D. At elapsed year t the cumulative harvested mass is min(M, q × expm1(kt)/k). Delivered mass is harvested mass multiplied by the launch efficiency as a fraction. Dividing by film density in kg/m³ and thickness in metres gives collector area in m². The table converts m² to km². The chart shows the percentage of the target with a log(1 + percent) vertical scale by default. Select Linear to compare absolute percentage changes on evenly spaced ticks. The shared URL preserves the scale choice and inspected year. If a scenario runs out of material sooner, the year is clamped to its final sample.

M = 3.3010 × 10²³ kg and orbital radius r = 5.7909 × 10¹⁰ m use the mass and semimajor axis in the [NASA Mercury Fact Sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/mercuryfact.html). Density is 2,700 kg/m³, from the [Royal Society of Chemistry aluminium reference](https://periodic-table.rsc.org/element/13/Aluminium).

The target 4πr² represents enough projected collector area for an ideal spherical arrangement. The first whole year reaching this area is reported. Sampling ends at depletion, including scenarios where available mass cannot supply that area. The seed rate, ten-year doubling time, 60% delivery and 100 μm film are illustrative scenario choices. The model treats delivered material as usable film and omits orbital packing, structural mass, losses after delivery, energy constraints and the composition of Mercury.

## Reproduce the checks

Run `npm test` for numerical outputs and conservation assertions. After building, run `npx playwright install chromium` and `npm run check:browser` to verify the default and each slider against the built site. The browser test also accepts CHROME_BIN for a locally installed Chromium executable.

### A published mass-budget check

Armstrong and Sandberg estimate a sphere area of 4.21 × 10²² m² at Mercury’s orbit. Allocating half of Mercury’s mass to reflective surfaces gives about 3.92 kg per square metre. Their 0.5 mm figure is an equivalent uniform iron thickness for that material budget. [Armstrong and Sandberg (2013), section 4.1](https://doi.org/10.1016/j.actaastro.2013.04.002)

To compare that budget with this simulator’s aluminium film, divide 3.92 kg/m² by 2,700 kg/m³ and round to the nearest selectable thickness, 1,452 μm. Set delivery to 50% to allocate the same mass fraction to collectors. At depletion the simulator covers 99.904% of its target area. The small difference from full coverage reflects the rounded reference values and the simulator’s adopted planetary constants. This comparison checks geometry and material accounting. The paper models the construction timeline separately using energy feedback.

## Release candidate

From a clean checkout, run `npm ci`, `npm run build`, and `python3 scripts/package-release.py`. CI verifies that two builds of the archive match, checks every extracted payload hash and opens the extracted site under a nested path in Chromium. The commit-specific artifact contains the ZIP. The [release guide](docs/release.md) describes local use and the proposed public-release milestone.
