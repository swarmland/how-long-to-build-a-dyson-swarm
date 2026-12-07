# Simulator equations and assumptions

The default initial rate is q = 10⁹ kg/year. Let D be the doubling time in years and k = ln(2)/D. At elapsed year t the cumulative harvested mass is min(uM, q × expm1(kt)/k), where u is the usable fraction of Mercury. Delivered mass is harvested mass multiplied by the launch efficiency as a fraction. Dividing by film density in kg/m³ and thickness in metres gives collector area in m². The table converts m² to km². The chart shows the percentage of each scenario’s own target with a log(1 + percent) vertical scale by default. Select Linear to compare absolute percentage changes on evenly spaced ticks. The shared URL preserves the scale choice and inspected year. If a scenario runs out of material sooner, the year is clamped to its final sample.

By default 100% of Mercury is available. M = 3.3010 × 10²³ kg and orbital radius r = 5.7909 × 10¹⁰ m use the mass and semimajor axis in the [NASA Mercury Fact Sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/mercuryfact.html). Density is 2,700 kg/m³, from the [Royal Society of Chemistry aluminium reference](https://periodic-table.rsc.org/element/13/Aluminium).

The target 4πr² represents enough projected collector area for an ideal spherical arrangement. The first whole year reaching this area is reported. Sampling ends at depletion, including scenarios where available mass cannot supply that area. The seed rate, ten-year doubling time, 60% delivery and 100 μm film are illustrative scenario choices. The model treats delivered material as usable film and omits orbital packing, structural mass, losses after delivery, energy constraints and the composition of Mercury.

The Physical assumptions controls use millions of kg/year for the initial rate, percent of Mercury for available mass, kg/m³ for collector density, and thousands of km for orbital radius. The shareable address preserves all seven inputs. The single-scenario CSV keeps its original seven columns. The comparison CSV records all seven input settings and the annual series for each scenario.

Open **Edit Scenario B** to choose an independent set of assumptions. Both curves use the same elapsed-year axis and show coverage relative to their own targets. The shared inspector shows each scenario's annual sample. After either scenario depletes, its values stay at the final sample. The URL restores Scenario B alongside Scenario A and the shared year.

## Scenario presets

**Baseline** uses the documented defaults and reaches the target in year 403. **Slower build** uses a 20-year doubling interval, 30% delivery and 200 μm film and reaches it in year 826. These engineering inputs are illustrative. Both presets use the same NASA Mercury data and Royal Society of Chemistry density.

**Published mass-budget check** uses the benchmark below and reaches 99.904% coverage when material runs out. It keeps the illustrative baseline growth assumptions.

## A published mass-budget check

Armstrong and Sandberg estimate a sphere area of 4.21 × 10²² m² at Mercury’s orbit. Allocating half of Mercury’s mass to reflective surfaces gives about 3.92 kg per square metre. Their 0.5 mm figure is an equivalent uniform iron thickness for that material budget. [Armstrong and Sandberg (2013), section 4.1](https://doi.org/10.1016/j.actaastro.2013.04.002)

To compare that budget with this simulator’s aluminium film, divide 3.92 kg/m² by 2,700 kg/m³ and round to the nearest selectable thickness, 1,452 μm. Set delivery to 50% to allocate the same mass fraction to collectors. At depletion the simulator covers 99.904% of its target area. The small difference from full coverage reflects the rounded reference values and the simulator’s adopted planetary constants. This comparison checks geometry and material accounting. The paper models the construction timeline separately using energy feedback.

## Completion-year sensitivity

Open **Completion-year sensitivity** to see the ranked bars and both endpoint values. The sweep changes one input at a time around Scenario A. It tests 20% below and above the current value, rounds the step to the nearest whole control unit with a minimum of one unit, and clips each endpoint to the control's bounds. At a bound, one endpoint may equal the starting value.

For a reachable baseline, inputs with an unreachable endpoint come first. Within each group the largest absolute completion-year change ranks first. For an unreachable baseline, inputs that reach the target at an endpoint come first, ordered by their earliest reachable year. Ties use control order. Unreachable endpoints have no completion year or year difference. If the baseline is unreachable, bars represent absolute completion years for the reachable endpoints.

## Monte Carlo uncertainty

Open **Monte Carlo uncertainty** and set a spread and a random seed. The shareable address preserves both options. The Monte Carlo sweep draws each input independently and uniformly over whole control units around Scenario A. It rounds the chosen percentage spread to the nearest step, uses at least one step for a positive spread, and clips each interval to that control's bounds before sampling. A spread of 0% holds each input at the selected value unless it has a custom interval. Open **Customize sampling bounds** to enter explicit endpoints for any input and apply the changes. Equal endpoints fix that input. Clearing both endpoints restores the spread-derived interval. The shareable address also preserves applied custom ranges. The simulator uses 256 draws by default. Reusing the same seed and inputs reproduces the same samples. The spread is an illustrative input distribution.

For each year, the sweep sorts coverage as a percentage of each sample's own target. A sample keeps its final coverage after its material runs out. P10, P50, and P90 use the smallest ranks covering 10%, 50%, and 90% of the samples. Each curve is calculated year by year across all samples. The year range ends at the last depletion in the sweep.

Completion-year percentiles include every sample. Runs that never reach their target rank after every finite completion year. A percentile in that part of the distribution is unreachable. The fraction that reaches the target is reported separately.

**Download Monte Carlo data (CSV)** saves one row per year with unrounded coverage percentiles. Each row also includes the completion-year percentiles, seed, spread, total and reachable counts, and the effective min/max pair for all seven inputs. A completion percentile beyond the reachable runs is written as `unreachable`.


### Completion histogram and rank correlation

Open **Completion histogram and driver ranking** in the Monte Carlo panel. Separate CSV downloads record the bins and driver coefficients together with the seed and effective sampling intervals. Finite completion years are grouped into up to twelve contiguous, inclusive year intervals. Bins include both the first and last observed finite completion year. Unreachable runs are counted separately.

The driver ranking uses [Spearman's rank-order correlation](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.spearmanr.html) on the points in the same seeded run. Equal values receive their average rank. Unreachable outcomes share a rank after all finite completion years. A positive coefficient means larger settings tend to go with later or unreachable completion. A negative coefficient indicates the reverse. Fixed inputs and identical outcomes yield an unavailable coefficient. Drivers are ordered by absolute coefficient, with ties in control order.

## Two-input sensitivity grid

A parameter grid varies two distinct Scenario A inputs and holds the other five fixed. Each axis includes its chosen bounds and rounds intermediate samples to whole control units. A short range uses fewer points so each tested value appears once. Results are ordered by ascending vertical value, then ascending horizontal value. A target that cannot be met has an unreachable cell.

Open **Two-input completion heatmap** to set the two axes, their bounds and the maximum points per axis. Applying a sweep commits those choices to the shareable address. The heatmap shows elapsed years and labels targets that exceed the mass budget as unreachable. Its CSV contains one record per cell in the same row order, including all seven input values and the completion year or an explicit unreachable result.

## Annual material bottlenecks

Each year after zero accounts for the interval since the preceding sample. Potential harvest follows the same exponential integral without the usable Mercury cap. The cap can reduce harvest in the final interval. Of what is harvested, the selected delivery fraction becomes collector film and the rest is a delivery loss. Potential harvest is the sum of delivered film, delivery loss and harvest curtailed by depletion. These figures describe the simulator's material assumptions. No further years are computed once the material budget runs out.

Coverage milestones report the first whole year at or above 1%, 10%, 50%, and 100% of the target area. A threshold beyond the final coverage is unreachable. Depletion is always reported.

Open **Yearly material bottlenecks** to see the annual mass components and the coverage and depletion milestones for Scenario A. Use the year input to inspect any stacked point, or download the annual masses and all seven Scenario A inputs as CSV.

## Yearly process energy

For the selected year, the mass flow remains the annual breakdown in kilograms. Mining energy equals annual harvested mass times the entered mining intensity in J/kg. Delivery energy equals annual delivered mass times the entered delivery intensity in J/kg. Their sum is the annual process energy in joules. Enter both intensities to calculate energy. Zero is a valid intensity.

These intensities are scenario inputs. The energy calculation measures the process demands implied by those inputs and leaves the original exponential growth and depletion model in place. It includes no power supply, orbital dynamics or energy feedback. Mass and energy use separate units and flow scales.

Open **Yearly mass and energy flows** and move the year slider or enter a year. Each ribbon represents a share of that diagram's total. The labelled values report quantities even when a zero branch has no ribbon. The diagrams share the selected year.

## Mercury remnant and collector shell geometry

For the selected whole year, subtract cumulative harvested mass from Mercury's original mass to obtain the planetary remnant. Subtract it from the usable mass budget to obtain the remaining harvest reserve. A spherical, uniform-density illustration has remnant radius proportional to the cube root of the remaining whole-planet mass fraction. Exhausting a partial reserve leaves a planetary remnant.

The shell coverage is collector area divided by the scenario's sphere area. The ring length represents that fraction up to one circumference, while the numeric coverage keeps values above 100%. The schematic does not resolve collector positions or orbital stability.

The **Yearly mass and energy flows** year control also drives the remnant and shell diagrams. The shell figure labels the chosen orbital radius. The two schematics use independent scales.

## Selected-year equation audit

The equation audit reports the terms used by the simulator's chosen annual sample in SI units. It shows the computed harvest potential before the usable Mercury limit, the applied limit, the resulting harvest, delivered mass and collector area. Film mass per area uses film density and thickness. The audit divides collector area by the same target sphere area used to determine completion.

Open **Yearly mass and energy flows**, choose a year, then open **Model equation audit**. The substitutions follow the shared year and Scenario A settings.

Download the Markdown audit report from this disclosure to preserve the selected year, all seven Scenario A inputs, the substituted equations and the model sources.

## Simulator snapshot format

A version 1 snapshot is a JSON object with schema identifier `mercury-swarm-snapshot`, version `1`, and a `state` object. The state includes both complete scenarios, comparison and chart inspection, Monte Carlo bounds and settings, heatmap axes and resolution, and the flow inspector. The two optional process-energy intensities use `null` when absent. Zero remains a valid input. Snapshot values use the same units as their respective controls. Invalid input and unsupported versions are rejected before any state is returned.

Open **Simulator snapshots** to download a JSON snapshot or load a previously saved file. A snapshot restores the applied scenario and analysis settings, including the selected inspection years. The file is read in the browser, including when running offline.

## Target completion year

Goal-seek holds six Scenario A inputs constant and searches the selected control's whole-unit range. If the requested year is unattainable, it finds the nearest year at which the model reaches the collector target. For equally good outcomes it prefers the value closest to the current setting, then the lower value. If every setting leaves the collector target out of reach, the search reports an unreachable range.

Open **Find a setting for a completion year** to run the search and apply a result to Scenario A. The ordinary chart then displays the resulting scenario.

## Cumulative energy return and payback

Annual investment is the existing modeled mining and delivery energy in joules. Annual useful output is the previous year's installed collector area times the entered useful output in watts per square metre, times 31,536,000 seconds per modeled 365-day year. Production begins the year after a collector is installed. After depletion, the final area continues producing over the selected operating period and modeled investment stays flat.

Net energy is cumulative useful output minus cumulative investment. EROI is cumulative useful output divided by cumulative investment. The ratio is undefined at zero investment. Payback is the first whole year with positive cumulative investment and nonnegative net energy. The energy assumptions describe useful production and mining and delivery costs for the selected scenario.

Open **Yearly mass and energy flows**, enter the two process intensities, and open **Cumulative energy return and payback**. The panel shows separate scales for EROI and net joules. Inspect a year for the cumulative numerical values. The CSV records annual and cumulative quantities, the model units, and the inputs used for Scenario A.

## Collector degradation and replacement

The illustrative default is 0.5% effective collector area lost each year. NASA Glenn measured a short-circuit current decline of 0.2–0.5% per year on the ISS P6 solar arrays. This model uses the upper end of that range as an effective-area proxy for a hypothetical swarm. [NASA Technical Memorandum 2003-212513](https://ntrs.nasa.gov/citations/20030068268)

Annual lost area equals the previous active area times the selected loss fraction. The equivalent replacement need is lost area times the film's kilograms per square metre. Replacement uses the smaller of that need and the annual delivered film. Expansion uses the remaining delivered film. Active area is the surviving area plus the area of all newly installed film. After Mercury depletion, gross installed area stays fixed and active area continues to decline during the selected operating period.

Open **Collector degradation and replacement** to choose an annual loss and years of operation after depletion. The selected-year audit shows both effective and gross coverage, the substituted loss equation, and the film allocations in kilograms.

## Ore fraction and refining slag

The illustrative useful feedstock fraction defaults to 7.1% by mass. Evans et al. summarize an estimated 7.1 wt% elemental aluminium abundance for MESSENGER's sampled Mercury surface in Table 4, drawing on the gamma-ray analysis of Peplowski et al. The model takes that surface composition as a feedstock proxy and assumes complete recovery of the selected fraction during refining. [Evans et al. (2012), Table 4](https://doi.org/10.1029/2012JE004178)

The refined stream equals harvested mass times the usable fraction. The remainder enters the modeled slag stream. Multiplying refined mass by launch efficiency gives delivered film, and the leftover refined mass is the delivery loss. The adjusted area uses the same film mass per area and target area as the base model. The mass cap still applies to raw harvest, and the graph reports the increment in the selected year.

Open **Ore refining and slag** inside **Yearly mass and energy flows** to adjust ore yield and inspect the refining Sankey at the shared year. The values beneath its ribbons show absolute annual mass, including zero-valued streams, and the coverage line shows the accumulated result.

## Orbital radius and solar irradiance

The default radius is Mercury's 57.909 million km semimajor axis. The spherical target area is 4πr² with r in metres. Incident solar irradiance is the nominal luminosity divided by that area, in watts per square metre. The IAU adopted 3.828 × 10²⁶ W as the nominal solar luminosity. Doubling the radius quadruples target area and reduces incident irradiance to one quarter. [NASA Mercury Fact Sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/mercuryfact.html) · [IAU 2015 Resolution B3](https://www.iau.org/static/resolutions/IAU2015_English.pdf#page=7)

Open the Scenario A physical assumptions to see the target shell area and incident solar irradiance change with the existing orbital-radius slider. The equation audit and Markdown export include both substituted calculations.

## Ideal heliocentric transfer energy

The ideal Hohmann transfer starts in a circular orbit at Mercury's semimajor axis and ends in a coplanar circular orbit at the chosen swarm radius. For radii r₁ and r₂, the transfer ellipse has semimajor axis a = (r₁ + r₂) ÷ 2. At either endpoint, circular speed is √(μ/r) and transfer speed is √[μ(2/r − 1/a)]. The two tangential changes convert the departure circle to the ellipse, then the ellipse to the destination circle. Total delta-v is the sum of their absolute magnitudes.

The signed change in specific orbital mechanical energy is μ(r₂ − r₁) ÷ (2r₁r₂), in J/kg. Outward transfers add orbital energy, inward transfers remove it and equal radii give zero change. The illustration starts with material already orbiting the Sun and uses instantaneous burns and two-body motion. [JPL Fundamentals of Orbital Mechanics, §§7.2 and 7.5.2](https://spsweb.fltops.jpl.nasa.gov/portaldataops/mpg/MPG_Docs/MPG%20Book/Release/Chapter7-OrbitalMechanics.pdf#page=41) · [IAU 2015 Resolution B3](https://www.iau.org/static/resolutions/IAU2015_English.pdf#page=7)

The Scenario A orbital-radius readout shows total transfer delta-v and signed specific orbital energy change. In the selected-year audit, multiplying that signed change by cumulative delivered collector mass yields the orbital mechanical energy change in joules for that mass. The Markdown report includes the same substitutions.

## Collector temperature and PV derating

A thin, isothermal sheet faces the Sun and cools to deep space from both faces. Apply the [NASA spacecraft thermal balance](https://www.nasa.gov/wp-content/uploads/2026/05/7-soa-thermal-2026-final.pdf#page=4) to each square metre of sun-facing area in steady state. The net heat flux is a_heat × S, with the same incident irradiance S (W/m²) used in the shell calculation. The emitted heat flux is 2 × ε × σ × T⁴. Equating these gives **T = [a_heat × S ÷ (2 × ε × σ)]¹⁄⁴** in kelvin, with the [CODATA Stefan–Boltzmann constant](https://physics.nist.gov/cuu/pdf/wallet_2022.pdf#page=1), σ ≈ 5.670374419 × 10⁻⁸ W/(m² K⁴).

The effective absorbed heat fraction a_heat = 0.70 and per-face infrared emissivity ε = 0.85 are illustrative inputs. The heat fraction represents absorption after electrical extraction and stays fixed as the temperature coefficient varies. The balance assumes both faces radiate freely to cold space and ignores eclipses, conduction, neighboring collectors, and transient heating.

The relative DC power multiplier at the same irradiance is **max(0, 1 + γ × (T − 298.15 K))**. The linear correction and 25 °C reference follow the [PVWatts Version 5 Manual](https://www.nrel.gov/docs/fy14osti/62641.pdf#page=12). The illustrative default slope of −0.40%/K sits between the manual's standard and premium module examples. Convert percent per kelvin to a fraction per kelvin before applying it. A zero slope gives unity, cooler-than-reference operation can give a multiplier above unity, and the floor keeps the multiplier nonnegative. This simplified response does not predict material survival at high temperature. Temperature and PV output are diagnostic and do not feed back into the film mass timeline or energy ledger.

In `offline.html`, the PV temperature coefficient under Physical assumptions ranges from −1.00 to 0.00 %/K in 0.01 %/K steps. Radius and coefficient changes update the thermal readouts and the equation audit. The coefficient is saved in shared URLs and optional in version 1 JSON snapshots. Existing URLs and snapshots use the default coefficient when it is absent.

## Radiation pressure and circular-speed release

This diagnostic uses an ideal, flat, perfectly absorbing sheet oriented face-on to the Sun. Incident photons carry momentum equal to their energy divided by the speed of light. With irradiance S, the pressure is **P = S/c** in N/m², where [CODATA gives](https://physics.nist.gov/cuu/pdf/wallet_2022.pdf#page=1) c = 299,792,458 m/s. A perfectly reflecting face would transfer twice as much momentum under the same geometry. The [NASA solar-sail study](https://ntrs.nasa.gov/api/citations/20190002468/downloads/20190002468.pdf#page=3) describes this momentum transfer and the lightness ratio. Thermal recoil, drag, other bodies and maneuvers are outside this calculation.

For film areal mass σₘ = ρ × thickness (kg/m²), outward acceleration is P/σₘ. Inward solar acceleration is μ/r². Following the convention in [Burns, Lamy and Soter](https://ntrs.nasa.gov/citations/19790070469), **β = (P/σₘ) / (μ/r²) = L / (4πcμσₘ)**. Both accelerations fall as 1/r², so β is independent of radius at fixed areal mass. Nominal L and μ use the [IAU 2015 Resolution B3](https://www.iau.org/static/resolutions/IAU2015_English.pdf#page=7).

The warning assumes sudden sustained exposure while moving tangentially at the gravity-only circular speed, v²=μ/r. The radial model acts as an effective gravitational parameter (1−β)μ. The specific energy immediately after release is **v²/2 − (1−β)μ/r = (β−0.5)μ/r** in J/kg. The release is bound below β=0.5, marginal at β=0.5 and unbound above it. At β≥1 the net modeled radial force is outward or zero. These classifications apply to that release assumption. This separate calculation leaves the mass and coverage timeline independent of orbit feasibility.

## Direct sunlight and shading across multiple shells

For this illustrative case, divide the year’s cumulative projected collector area A equally across N neighboring, concentric shells. Use the same representative orbital radius r for their area normalization. Each shell covers **f = min(1, A / (N × 4πr²))** of the sky as seen from the Sun. [Huston and Wright](https://iopscience.iop.org/article/10.3847/1538-4357/ac3421/pdf#page=9) describe the relation between the opaque coverage and complementary transmissivity. The geometry here assumes independently placed angular coverage across shells and no additional overlap within each shell until its area is full.

A ray avoids a shell with probability 1−f. Independent placements give total direct transmission (1−f)ᴺ. The direct intercepted power is **L⊙ × [1−(1−f)ᴺ]** in watts. The remaining direct power is **L⊙ × (1−f)ᴺ**. Each ray contributes only once, so the total intercepted power is bounded by the [IAU nominal solar luminosity](https://www.iau.org/static/resolutions/IAU2015_English.pdf#page=7), 3.828 × 10²⁶ W.

The shading multiplier is the intercepted power divided by the unshaded estimate A × S, with S the incident irradiance at r. Its zero-area limit is one. Two half-covered shells intercept 75% of direct sunlight, even though their combined geometric area equals one full shell. The model accepts 1–64 shells and estimates direct light only. The output is separate from the geometric completion timeline and user-entered useful electrical power.

In `offline.html`, the yearly mass and energy panel uses the selected flow year to determine the available area. The shell count is stored in shared URLs and optional in version 1 snapshots. Existing inputs without the count use one shell.

## Mercury surface escape as mining progresses

Use the remaining whole-planet mass M = max(0, M₀ − cumulative harvest) from the remnant model. At constant density the surface radius is **R = R₀ × (M/M₀)¹⁄³**, with the [NASA Mercury Fact Sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/mercuryfact.html) mean radius R₀ = 2,439.7 km and mass M₀ = 3.3010 × 10²³ kg.

For an unpowered projectile starting at the surface of an isolated spherical Mercury, zero total energy at infinity gives a minimum starting specific kinetic energy **GM/R** in J/kg and **escape speed √(2GM/R)** in m/s. The [CODATA gravitational constant](https://physics.nist.gov/cuu/pdf/wall_2022.pdf#page=1) is 6.67430 × 10⁻¹¹ m³/(kg s²). The [Newtonian derivation](https://openstax.org/books/university-physics-volume-1/pages/13-key-equations) uses conservation of kinetic and gravitational potential energy.

At half the initial mass the energy is about 63.0% of the initial value. At complete exhaustion the uniform-density model approaches zero radius, energy and speed, which are displayed as limiting values. At partial usable-reserve exhaustion the whole planet still has mass and surface gravity. This diagnostic omits rotation and trajectory losses. It does not drive the material timeline, the heliocentric transfer calculation or the user-entered energy budget.

## Ideal orbital plane change

Use two circular heliocentric orbits at the same selected radius r. Their directed angular momentum vectors differ by θ, and the single ideal impulse occurs at the intersection of the orbits. Both velocities have magnitude **v = √(μ/r)**, with [IAU B3](https://www.iau.org/static/resolutions/IAU2015_English.pdf#page=7) nominal solar μ. At the node the velocity vectors differ by the same angle, so their difference has magnitude **Δv = 2v sin(θ/2)** in m/s. This is [JPL Fundamentals of Orbital Mechanics, Eq. 7-99](https://spsweb.fltops.jpl.nasa.gov/portaldataops/mpg/MPG_Docs/MPG%20Book/Release/Chapter7-OrbitalMechanics.pdf#page=41), using radians inside the sine.

Zero degrees requires no burn. At 60° the impulse magnitude equals the local circular speed. At 180° the direction of travel reverses in the same geometric plane and the impulse is twice the circular speed. A fixed angle requires less delta-v at larger radius, proportional to 1/√r.

The modeled speed and heliocentric energy are equal before and after the burn. The result is a diagnostic for a chosen orbit pair, separate from the coplanar Hohmann calculation, optimization of combined maneuvers and the material timeline.

Under Physical assumptions, the offline simulator accepts a whole angle in degrees. The angle follows shared URLs and is optional in version 1 snapshots. Without an angle, the estimate uses 0°.

## Ideal propellant for the heliocentric maneuvers

The ideal sequence starts in a Sun-centered circular orbit at Mercury’s semimajor axis. Add the existing two-burn coplanar transfer delta-v and the magnitude of one plane change after arrival. Mercury surface escape describes a different initial condition and is outside this heliocentric budget.

For constant specific impulse Isp in seconds, equivalent exhaust speed is **vₑ = g₀ Isp** in m/s. The [NIST standard acceleration of gravity](https://physics.nist.gov/cgi-bin/cuu/Value?gn=) defines the conversion g₀ = 9.80665 m/s² and represents a unit convention here. [NASA Glenn’s ideal rocket equation](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/ideal-rocket-equation/) gives **wet mass / dry mass = exp(Δv_total / vₑ)**. Wet mass includes the propellant. The propellant mass per kilogram of dry mass is **expm1(Δv_total / vₑ)**. The illustrative 350 s default follows the NASA Glenn example.

The dry-mass basis can be one kilogram or the selected year’s cumulative delivered film treated as a dry-mass equivalent. The latter excludes tanks, engines, staging and losses. This idealized scaling can imply very large mass ratios and does not establish a feasible mission or feed back into the material timeline.

The standalone simulator accepts whole specific-impulse values from 100 to 10,000 s. Share links and version 1 snapshots carry a nondefault value. Existing inputs without the field use 350 s.

## Propellant constrained by the refining budget

This scenario reuses the existing ore fraction, capped Mercury harvest and launch efficiency. After refining, assume a hypothetical fraction η of that year’s discarded slag can become propellant. This is a user-selected recovery assumption with a default of zero. The [ore source](https://doi.org/10.1029/2012JE004178) motivates the illustrative aluminium abundance and does not establish a propellant recovery rate or chemistry.

Let S be the discarded slag and F the refined film that the ordinary delivery model would put in orbit. With existing heliocentric propellant per dry kg q, the budget permits **D = min(F, ηS/q)** for q > 0, and D = F when no propellant is required. This consumes qD from the slag supply. The other mass leaves as residual slag S − qD or undelivered refined material. The four streams sum to capped harvested mass and the annual area uses the same film density and thickness as the refinery.

All settings are fixed within one modeled run, so the allocation scales linearly with harvested mass. Its cumulative result is the same allocation applied to cumulative capped harvest. The model assumes same-year availability without a separate stockpile, external supply, extraction losses, tankage or Mercury ascent. The constrained timeline compares with the existing unbudgeted refined coverage.

In the offline simulator, the Ore refining and slag panel previews the original delivery and the propellant-constrained allocation at the selected flow year. Its recovery and ore settings persist in share links and version 1 snapshots. Older inputs use the ore default and zero recoverable slag.

## Annual Mercury processing power ceiling

The ideal local solar power ceiling is **S_M × πR²**, where S_M is incident irradiance at Mercury’s mean orbital distance and R is the start-of-interval remnant mean radius. The [NASA projected solar input relation](https://ntrs.nasa.gov/api/citations/19960044619/downloads/19960044619.pdf#page=21) uses projected area normal to the sunlight. Here a spherical remnant presents a disk, with all incident power counted as an upper bound. The solar flux uses the existing [IAU nominal luminosity](https://www.iau.org/static/resolutions/IAU2015_English.pdf#page=7), Mercury radius, and inverse-square geometry.

The beamed-power input is average power already received, in petawatts (1 PW = 10¹⁵ W). Add the received watts to the local ceiling and multiply by the model’s 365-day year to obtain maximum joules for the selected interval. Year zero has no elapsed interval.

Demand is the existing mining and delivery estimate for the selected year. Shortfall is **max(0, demand − available)** in joules. The supported share is **min(1, available / demand)**, defined to be one at zero demand and unavailable when either energy intensity is unset. The comparison uses the start-of-year disk as an upper bound and does not model conversion efficiency, how power is transmitted or a new mining trajectory.

The yearly mass and energy panel stores received beamed power in share links and optional version 1 snapshot state. The default is zero, including for existing inputs.

## Swarm power received at Mercury

The model starts each annual interval with the preceding sample’s installed collector area. The existing shell-count and shading diagnostic determines intercepted direct sunlight P, already bounded by the Sun’s nominal luminosity.

A fraction f allocates part of P to send power to Mercury, and an aggregate end-to-end efficiency η determines the received share. The power delivered is **P × f × η**. Unallocated power is P × (1−f). Transfer and conversion losses are P × f × (1−η). These three terms partition P. The [NASA OTPS space-based solar power study](https://ntrs.nasa.gov/citations/20230018600) treats collection, conversion, transmission and delivery as separate stages. The two percentages here are illustrative inputs, with a default zero allocation and a lossless efficiency bound.

The received swarm power is added to the annual Mercury budget alongside the local sunlight ceiling and independent, externally supplied power. This is a scalar energy accounting model. It leaves the launch and construction timeline independent and does not specify a transmission or reception system.

In the offline year panel, the two percentages persist in share links and optional version 1 snapshot state. Missing fields restore zero allocation and the 100% efficiency bound.

## Ideal surface launch assistance

The selected year’s planned delivered film defines a dry-equivalent shipment. Its mass at the handoff to the modeled heliocentric trajectory is the dry-equivalent film plus its previously modeled heliocentric propellant. The local ascent comparison uses the preceding sample’s Mercury escape speed vₑₛ꜀. Surface assistance and the downstream heliocentric maneuvers are separate ideal stages.

For a shipment share f moved by a mass driver, the ideal lower bound on electrical work is **f × m_handoff × vₑₛ꜀²/2**, from the [kinetic-energy relation](https://openstax.org/books/university-physics-volume-1/pages/7-2-kinetic-energy). Average power divides work by the modeled year. This is an energy accounting limit before losses. It does not specify the launch system.

The unassisted share uses the [NASA Glenn ideal rocket equation](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/ideal-rocket-equation/) with the selected specific impulse, giving **(1−f) × m_handoff × expm1(vₑₛ꜀/(g₀ Isp))** kg of local propellant. Compare it with the all-rocket local case to determine propellant saved. The separate heliocentric requirement stays the same for both paths. The calculation leaves the material trajectory and separately specified process demand independent.

The offline flow panel accepts whole percentages for the assisted launch share and saves nondefault values in shares and optional version 1 snapshot state. Older inputs use zero assisted launch.

## Mining, refining and delivery energy per kilogram

Mining applies to kilograms of raw ore harvested. Refining and smelting apply to the fraction of that ore classified as refined aluminium-equivalent mass. Delivery uses kilograms of planned film. The three terms have distinct mass bases.

The illustrative refining default is **22.85 kWh/kg of refined equivalent**, or **82.26 MJ/kg**. It adds 7.27 kWh/kg for alumina refining and 15.58 kWh/kg for aluminium smelting from the [U.S. DOE historical process-energy table](https://www.energy.gov/documents/altheoreticalpdf#page=113), both expressed per kg of primary aluminium output. This is a proxy from terrestrial processing. The model does not assume that the same process or intensity would apply to Mercury ore.

For an annual raw harvest M and usable ore fraction f, refining energy is **M × f × intensity × 3.6 × 10⁶ J/kWh**. The annual power comparison uses mining plus refining plus delivery joules once both independently entered process intensities are present. The refining term can still be inspected without those inputs. Refining demand does not change the mass or area trajectory.

The offline slider ranges from 0 to 100 kWh/kg refined equivalent in steps of 0.01. URLs and version 1 snapshots preserve the chosen value. Earlier links and snapshots use the cited default.

## Energy to produce modeled propellant

The propellant production diagnostic counts the selected year’s actual consumed propellant in the slag-limited refining scenario. With annual consumed mass mₚ and intensity C in kWh/kg, its energy is **mₚ × C × 3.6 × 10⁶ J/kWh**. Zero consumption or zero intensity gives zero production energy.

The default **55 kWh/kg** is a terrestrial energy scale taken from the 2022 system-status hydrogen figure in the [U.S. DOE PEM electrolysis targets](https://www.energy.gov/cmei/fuels/technical-targets-proton-exchange-membrane-electrolysis). It is an illustrative proxy with no assumed Mercury process, product identity or feedstock. The user can vary the intensity independently of the mass recovery assumption.

The output is readable even with missing mining or delivery energy inputs. With a complete demand estimate, it enters the annual power comparison once, in addition to mining, refining and delivery. This energy estimate does not feed back into the slag allocation or the material trajectory.

The offline control accepts whole production intensities from 0 to 200 kWh/kg. Share links and optional version 1 snapshot state retain nondefault settings, while existing inputs use the illustrative 55 kWh/kg value.

## Factory capital reserved from refined output

A hypothetical capital budget uses a ratio κ in **kg of installed equipment per kg/year of refined throughput**. The illustrative value 0.84 comes from a [NASA conceptual lunar water pilot plant](https://ntrs.nasa.gov/citations/20205008294), with 840 kg of ridge equipment and an assumed 1,000 kg/year oxygen output. Its product and scope differ from Mercury film processing. The ratio here is a scale proxy, not a Mercury factory measurement.

Treat seed capital equal to κ times the initial refined annual throughput as already installed outside the modeled Mercury harvest. At each annual point target installed capital is κ times that year’s refined output per year. Reserve **min(annual refined output, max(0, target − installed stock))** from refined output. Add this investment to the stock for the next year, with no retirement. If the target remains above the installed stock, the gap is reported as unfunded.

The remaining refined output is subject to the existing delivery fraction. Slag, new capital, delivered film and undelivered refined material sum to capped raw harvest. A zero ratio reproduces the unbudgeted refining timeline. This is a material budget for the prescribed throughput, and the underlying harvest trajectory does not depend on whether the capital target is funded.

The offline Ore refining and slag panel compares the annual capital allocation and the installed stock against the required mass. The ratio can be changed in 0.01 increments from zero to 100 and persists in share links and optional version 1 snapshot state.

## Surface power plant capital

For a known annual processing demand E, divide E by the modeled year to obtain average watts, then divide by 1000 to obtain average kW. The estimated installed plant mass is **average kW × specific mass (kg/kW)**. Year zero has no elapsed demand, and if a necessary process intensity is missing the required plant mass is unavailable.

The illustrative default is **150 kg/kW**, obtained by dividing the [NASA lunar surface power concept](https://www.nasa.gov/centers-and-facilities/glenn/nasas-fission-surface-power-project-energizes-lunar-exploration/) 6,000 kg mass limit by 40 kW of rated electrical output. This is a mass scale proxy. It does not specify a Mercury plant, technology, availability or fuel.

Pay any new plant requirement from refined output left after factory equipment investment. Carry installed plant stock forward from an initial stock of zero. An unavailable demand adds no plant mass; with a known demand and insufficient remaining refined kilograms, report the unmet requirement. The remaining refined material follows the existing delivery fraction. Slag, new factory equipment, new plant mass, delivered film and undelivered refined material partition annual and cumulative capped harvest. This reserve is separate from the direct-light power ceiling and does not change the prescribed mining trajectory.

The offline year panel exposes the surface power plant specific mass and the resulting average process power, required mass, installed stock and unfunded mass. Its Sankey shows factory equipment and surface power plants drawing from the same refined output, before splitting the remaining material into delivered and undelivered film. The selected-year audit reports the power conversion and annual and cumulative material balances. The chosen specific mass is preserved in share links and snapshots.

## Mass-driver capital

The launcher adds a one-time capital mass in kg. The illustrative default of **250,000 kg** comes from the 250 metric tonnes of launcher equipment listed in [NASA SP-428, Table 3](https://ntrs.nasa.gov/api/citations/19790024054/downloads/19790024054.pdf#page=225). The conceptual lunar equipment is a mass proxy for this Mercury material scenario.

When launch assistance is enabled, the first interval with positive planned dry-film dispatch activates the selected capital target. Starting from zero installed launcher mass, each year pays the lesser of the unfunded target and the refined output remaining after factory and surface power reservations. Installed launcher mass carries forward without retirement. The rest of the refined material is divided by the existing delivery fraction into delivered and undelivered film. The launch-assistance, power-demand and geometric completion calculations remain prescribed scenario inputs.

The offline year panel shows required and installed launcher capital, any shortfall, and the new launcher branch alongside the first two equipment reserves. The live and Markdown audits show all three allocations and the film remainder. A capital mass of zero restores the surface-power-only trajectory. Links and snapshots preserve the chosen launcher capital mass.

## Capital lifetime and replacement

The common capital lifetime starts at **10 years**, using the design lifetime of [NASA's lunar surface power concept](https://www.nasa.gov/news-release/nasa-announces-artemis-concept-awards-for-nuclear-power-on-moon/) as an illustrative planning proxy for factory, power and launcher equipment. A value of zero disables scheduled retirement.

The imported factory seed belongs to the year-zero cohort. New growth equipment and funded replacement enter the cohort for their installation year. The whole cohort retires after the selected number of elapsed years, and its mass adds to any unfunded replacement carried from previous years. Annual replacement reserves the lesser of this requirement and refined material left after the other three equipment uses. Retired mass therefore appears in the equipment stock calculation, while newly replaced mass appears in the material budget. Active mass equals nominal installed mass minus the current unfunded replacement requirement. The no-recovery case assigns no material credit to retired equipment. Harvest and the underlying geometric completion curve are independent of this diagnostic budget.

In the offline year panel, use the lifetime slider to compare this budget with the same equipment and harvest assumptions. The combined Sankey assigns one branch to replacement. The live and Markdown audits show retirement, replacement, active mass and both material balances. Share links and snapshots retain the lifetime, including zero.

## Capital recycling

The selectable recovery fraction uses **90%** as an illustrative sorted aluminium scrap yield, drawn from the [European Commission Joint Research Centre's technical proposal](https://publications.jrc.ec.europa.eu/repository/bitstream/JRC58527/jrc58527.pdf#page=29). This is a terrestrial metal-yield proxy. A value of zero reproduces the no-recovery budget.

Retired equipment splits into recovered material and unrecovered residue. Recovered material is applied first to replacement in the retirement year. It reduces the amount of virgin refined material needed after other equipment reservations. Funded virgin and recovered material together enter the new equipment cohort and can retire again at its selected age. The mined-material partition counts virgin replacement alone, and the retirement partition separately balances recovered and unrecovered mass. Recovery neither adds to harvested mass nor supplies film directly. The material budget assumes recovery in the retirement year.

In the offline year panel, a separate Sankey splits retired equipment into replacement material and unrecovered residue. In the mined-material Sankey, the replacement branch shows only new refined feedstock. The recovery setting is included in share links and snapshots. The equation audit records both balances, the fraction used, and the virgin and recovered shares of installed replacement.

## Recycling energy

The illustrative **1.202 kWh/kg** input is an energy-equivalent proxy for secondary aluminium. The [European Commission Joint Research Centre report, section 4.2.4](https://publications.jrc.ec.europa.eu/repository/bitstream/JRC134682/JRC134682_01.pdf#page=82) uses 3.96 GJ of thermal energy and 0.102 MWh of electricity per metric tonne produced. Dividing by 1,000 kg and converting heat by 3.6 MJ/kWh gives 1.100 and 0.102 kWh/kg, or 4.3272 MJ/kg in total. The proxy counts thermal and electrical energy on the same delivered-energy basis.

The term multiplies the recovered replacement output in a modeled year by the selected intensity and adds it once to annual process energy when the other demand inputs are present. Standalone recycling energy stays known when the combined demand is unavailable. The resulting power comparison uses the existing sunlight and received-power ceiling. The prior capital schedule and surface plant material demand remain inputs to this calculation.

The offline recycling energy Sankey splits combined process energy into recycling and other processing when the annual inputs are available. The same energy enters the Mercury power comparison and the live and exported audit. The slider value persists in share links and snapshots.

## In-orbit collector film recycling

The collector model can recycle a fraction of the mass equivalent of lost effective area. The illustrative recovery setting is **90.8%**, from the [European Commission Joint Research Centre FRELP case](https://publications.jrc.ec.europa.eu/repository/handle/JRC100783), which sorted 908 kg of output from one metric tonne of terrestrial photovoltaic waste. The terrestrial value is a scenario proxy for equivalent collector film. The model assumes recoverable material can be collected and returned to service in the same interval.

Each interval splits lost film into recycled film and unrecovered residue. Recycled film goes back to replacement. From newly delivered film, the smaller of the residual need and the delivered mass goes to virgin replacement. Any remaining delivery supports expansion. Active area reflects the surviving area, newly delivered film and recovered film. Zero recovery gives the previous degraded timeline, and ideal full recovery reproduces the nominal active area, including after Mercury depletion. The scenario's prescribed annual harvest and virgin deliveries supply inputs to this calculation.

The offline collector degradation panel shows both the retired-film and virgin-delivery Sankeys for the selected year. The selected-year audit reports the recovered and unrecovered fractions, virgin replacement and expansion, unfunded replacement and active area. The report can be downloaded as Markdown.

## Orbital collector recycling energy

The orbital recycling intensity starts at **0.125 kWh per recovered kg**, rounded from 113.55 kWh of electrical input for about 908 kg of sorted output in the [FRELP photovoltaic recycling study, Table 3](https://iris.polito.it/retrieve/handle/11583/2677880/158231/2016_SolarCells_Latunussa%20et%20al.pdf#page=8). This terrestrial treatment input is an electricity proxy. Collection, fuel and other energy inputs are outside its scope.

The selected year uses the opening active collector area in the shared shell-shading calculation, multiplied by the modeled year duration. At year zero the duration is zero. The configured Mercury allocation fraction is reserved before recycling can use this ideal intercepted energy. The recycling process draws the lesser of local supply and its demand, and the budget reports unused local energy and any shortfall. This comparison uses the prescribed collector recovery trajectory as an input, including its post-depletion operating years.

The collector panel reports orbital draw and shortage for its selected year. The energy Sankey partitions intercepted energy into the Mercury allocation, recycling and unused local supply. Changing the shell count or Mercury share in the process-flow panel updates this budget. The selected-year replacement audit and Markdown download include the source and quantities in joules.

## Orbital recycling plant mass

The illustrative plant capital is **150 kg**, the midpoint of the 100–200 kg estimate for a rack-mounted plastics recycler and printer in [NASA's In-Space Manufacturing Portfolio Plan](https://ntrs.nasa.gov/api/citations/20250004020/downloads/ISM%20Portfolio%20Plan%20Baseline%20for%20Public%20Release%20R1c.pdf#page=21). It is a hardware mass proxy for the nominal orbital case.

The target activates when the recovery scenario first returns a positive film mass. Newly delivered material pays virgin film replacement first, then any unfunded plant capital, with the rest available for expansion. Installed plant mass carries forward and is outside the active collector area. Recovery rates and virgin delivered mass remain prescribed inputs, including in a year with unfunded plant capital. With ideal full recovery, the active area equals nominal area minus the equivalent area of installed plant mass. A zero capital setting reproduces the earlier material budget.

The offline capital setting accepts a slider input or an exact mass in kilograms. The selected-year virgin film diagram shows replacement, equipment and expansion separately. Both the live and downloaded audit show the activated target, new equipment, total installed stock and unfunded mass.

## Receiver mass for beamed power

The illustrative receiver specific mass is **1 kg/kW**, from the thin-film hardware mass scale in [NASA Contractor Report 193310](https://ntrs.nasa.gov/citations/19940006885). The value is a scenario mass proxy expressed per kilowatt of received electrical power.

For each operating year, the model sums independently received beam power and the received swarm contribution, then divides by 1,000 W/kW. Multiplying by the selected kg/kW gives required installed receiver mass. Annual material first pays the existing equipment and virgin replacement allocations. The receiver uses the lesser of the remaining refined stream and the gap between required and already installed receiver mass. Installed receiver mass persists in this budget. Year zero has no operating power requirement. This material calculation uses the specified power inputs without changing the ideal supply comparison.

The offline receiver control appears with the refining equipment budgets. The combined material Sankey includes a receiver branch, and the live and Markdown audits include the power conversion, installed stock and annual and cumulative material partitions. Share links and snapshots store the receiver specific mass.

## Orbital transmitter mass

The illustrative transmitter specific mass is **0.76 kg per input kW**, rounded from the 6.02 million kg orbital transmission system and 7.9 GW orbital power input in [NASA-CR-134886, Figure 12-33](https://ntrs.nasa.gov/api/citations/19760008509/downloads/19760008509.pdf#page=127). The ratio is a historical mass-budget proxy.

The receiver-bound allocation fraction applies to the opening active collector area's intercepted watts. Dividing by 1,000 gives the input kW used to size the transmitter. Virgin film replacement and the orbital recycling plant take priority in the newly delivered material. The transmitter uses the lesser of the remaining delivery and its unfunded target. Paid equipment carries forward and is excluded from active collector area. The selected allocation and nominal Mercury deliveries are scenario inputs to the material budget.

The offline collector panel reports transmitter input power and capital for the selected year. The virgin-film Sankey separates new transmitter hardware from the recycling plant, replacement and expansion. The selected-year Markdown and live audit use the same balances and source.

## Waste-heat radiator mass

The illustrative radiator mass is **3.9 kg per thermal kW**, the radiator assumption in the [NASA Compass-based lunar analysis](https://ntrs.nasa.gov/api/citations/20230014839/downloads/H2%20Liq%20Pres_v1.pdf#page=12). The model uses the existing total process energy, including capital recycling, as a heat-equivalent load. Dividing annual joules by 31,536,000 seconds and 1,000 W/kW gives average thermal kW. This proxy treats the modeled energy as heat to be rejected and leaves detailed heat flows outside the calculation.

The radiator target is average thermal kW times the selected kg/kW. It uses refined material left after factory, surface power, launcher, virgin replacement and receiver reservations. Installed radiator stock carries forward, and the gap is reported if material is insufficient. Without complete process energy inputs the target is unavailable and no new mass is reserved. This diagnostic uses the prescribed harvest and power results.

The offline material panel shows the heat-equivalent load, required and installed radiator mass and shortfall. The material Sankey and downloadable audit show the radiator branch separately. Share links and snapshots retain the selected specific mass.

## Collector support mass

The illustrative **47.5%** value is the rounded ratio of 7,679 kg of supporting structure plus 2,214 kg of tripods to a 20,842 kg concentrator in [NASA-CR-181617, Table 3.3-1](https://ntrs.nasa.gov/api/citations/19880017013/downloads/19880017013.pdf#page=62). The historical concentrator is a structural mass proxy for the scenario.

The remaining expansion package is the newly delivered material after virgin film replacement, orbital recycling equipment and transmitter capital. Support uses the selected percentage of that package. Only the other share becomes additional collector film. Supports carry forward for replacement use, and the budget does not model their independent retirement. Each annual and cumulative delivery splits into virgin replacement film, recycling equipment, transmitter equipment, support and expansion film. The nominal geometric scenario is independent of this orbital budget.

The offline collector panel shows a support branch in the delivered-material Sankey. Its selected-year audit and Markdown download include the expansion split and annual and cumulative delivery balances. The scenario URL retains an explicit support share, including zero.

## Annual stationkeeping propellant

The **1 m/s per year** illustrative maneuver budget comes from reported annual stationkeeping experience for ACE and WIND at the Sun–Earth L1 point. The observed orbit is a proxy for the selected budget, since this simulation does not calculate orbital disturbances. [NASA flight operations paper](https://ntrs.nasa.gov/citations/20110008638).

The opening dry mass is the previous active area times film areal mass, plus installed structural support. The annual ideal propellant demand is opening dry mass times expm1(annual Δv ÷ (g₀ × selected specific impulse)). New delivery first allocates replacement and orbital equipment. The stationkeeping draw is the smaller of the remaining delivery and ideal demand. The residual mass splits into expansion support and film. The audit carries the propellant draw in its annual and cumulative delivery balances. The budget treats delivered material as available to supply propellant and leaves propulsion production, tankage, and any effect of shortfall on orbital survival outside the calculation.

The offline collector panel exposes annual Δv and uses a dedicated stationkeeping specific impulse. The selected-year Sankey and live and Markdown audits show the draw, ideal demand, and any deficit. The shared scenario URL retains the selected Δv.

## Electricity for stationkeeping

The illustrative electric propulsion operating point is **4,190 s specific impulse** and **0.67 system efficiency** from [NASA/TM-2008-214986, Table 3](https://ntrs.nasa.gov/api/citations/20080010688/downloads/20080010688.pdf#page=15). Specific impulse sets effective exhaust speed through standard gravity. The scenario holds efficiency at the cited value when varying specific impulse, as a sensitivity calculation.

For the propellant mass funded in a modeled year, electrical demand is half that mass times exhaust speed squared, divided by the system efficiency. This integrates the jet-power expression over the interval. [JPL Fundamentals of Electric Propulsion, Equation 2.3-3](https://descanso.jpl.nasa.gov/SciTechBook/series4/Electric_Propulsion_2nd_edition.pdf#page=44).

Stationkeeping can draw the lesser of its electrical demand and intercepted swarm energy still available after the Mercury allocation and the orbital recycling draw. Average input power is the funded draw divided by the number of seconds in the modeled interval. The audit reports this draw, remaining energy and shortfall. The electrical comparison and the separate propellant material allocation can each show their own shortfall.

The offline orbital energy Sankey shows the funded electrical draw separately from propellant mass. The selected-year audit and its Markdown export include the balance against intercepted energy, average draw in watts and the unmet electrical demand. Shared scenario URLs restore the specific impulse independently of transfer propulsion.

## Thruster hardware mass

The illustrative hardware specific mass is **1.86 kg per input kW** and terminal efficiency is **0.71**, from [NASA/TM-2008-215029, Table 1](https://ntrs.nasa.gov/api/citations/20080012739/downloads/20080012739.pdf#page=7). The budget uses annual average terminal power as a sizing proxy. It divides the mass-funded propellant's jet energy by terminal efficiency, the modeled year's seconds and 1,000 W/kW. This terminal rating sizes the thruster hardware. The electrical supply calculation uses the combined upstream and terminal efficiency.

The new reserve pays the positive difference between target and opening installed hardware, up to the newly delivered material left after replacement, recycling plant, transmitter and stationkeeping propellant. The rest goes to support and film. The installed thruster stock carries forward and contributes to the following year's dry mass. If hardware is unfunded, the shortfall is reported separately from the propellant and electrical shortfalls.

The offline thruster slider sets the hardware ratio independently of specific impulse. Its selected-year material Sankey and live and Markdown audits distinguish installed hardware from propellant and show the terminal power calculation and unmet hardware target. Scenario URLs retain the selected value.

## Thruster efficiency and waste heat

The reference terminal efficiency is **71%**, demonstrated by the NEXT prototype at its full-power operating point. [NASA/TM-2008-215029, Table 1](https://ntrs.nasa.gov/api/citations/20080012739/downloads/20080012739.pdf#page=7).

The model holds an effective upstream conversion factor at 0.67 ÷ 0.71, using the reported system and terminal reference efficiencies. Multiplying by the selected terminal efficiency gives the overall fraction of input energy that enters the jet. This preserves the reported 0.67 system efficiency at the default. The terminal hardware power calculation uses the same selected terminal efficiency.

Only funded electricity goes through the loss calculation. The input multiplied by the upstream factor reaches the thruster, and the remainder is upstream heat. The terminal input multiplied by selected efficiency becomes jet energy, and the remainder is thruster heat. Both heat terms divided by the annual interval give the average thermal load. Electricity that the local budget could not fund is reported as a shortfall and produces no modeled heat.

The offline collector panel exposes terminal efficiency as a shared-URL setting. A second Sankey shows the uses of funded stationkeeping electricity at a readable scale, while the selected-year audit and its Markdown export show thermal power and the substituted energy terms.
