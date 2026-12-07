import { radiatorCapitalSource, radiatorCapitalTimeline } from './radiator-capital.js';
import { rectennaCapitalSource, rectennaCapitalTimeline } from './rectenna-capital.js';
import { capitalRecyclingDemand, capitalRecyclingEnergySource } from './capital-recycling-energy.js';
import { capitalLifetimeSource, capitalLifetimeTimeline, capitalRecoveryRange, capitalRecoverySource } from './capital-lifetime.js';
import { launcherCapitalSource, launcherCapitalTimeline } from './launcher-capital.js';
import { modeledYearSeconds } from './energy-return.js';
import { materialBottlenecks } from './material-bottlenecks.js';
import { surfacePlantSource, surfacePowerPlantTimeline } from './surface-power-plant.js';
import { factoryCapitalTimeline, factoryCapitalSource } from './factory-capital.js';
import { propellantProductionDemand, propellantProductionSource } from './propellant-production.js';
import { joulesPerKilowattHour, refiningEnergyDemand, refiningEnergySource, refiningIntensityRange } from './refining-energy.js';
import { defaultAssistedLaunchPercent, launchWorkSource, mercuryLaunchAssistance } from './mercury-launch-assistance.js';
import { swarmPowerTransfer, swarmTransferDefaults, swarmTransferSource } from './swarm-power-transfer.js';
import { mercuryProcessPower, petawatt, projectedSolarAreaSource } from './mercury-power.js';
import { slagPropellantTimeline } from './slag-propellant.js';
import { usableOreSource } from './ore-refining.js';
import { idealPropellant, rocketEquationSource, specificImpulseRange, standardGravity,
  standardGravitySource } from './ideal-propellant.js';
import { planeChange, planeChangeAngleRange, planeChangeSource } from './plane-change.js';
import { escapeEquationSource, gravitationalConstant, gravitationalConstantSource,
  mercuryRadiusMeters, mercuryRadiusSource, mercurySurfaceEscape } from './mercury-escape.js';
import { opaqueShellSource, shellCountRange, shellShading } from './shell-shading.js';
import { circularReleaseBeta, radiationMomentumSource, radiationPressure, radiationPressureSource,
  speedOfLight, speedOfLightSource } from './radiation-pressure.js';
import { nasaThermalBalanceSource, photovoltaicThermal, photovoltaicThermalDefaults,
  pvwattsTemperatureSource, stefanBoltzmannSource } from './photovoltaic-thermal.js';
import { hohmannEquationSource, hohmannTransfer, nominalSolarMassParameter } from './hohmann-transfer.js';
import { assumptionDefaults, auditAtYear, defaults, mercuryMass, nominalSolarLuminosity, simulate, solarLuminositySource } from './model.js';

export const equationLabels = {
  growth: 'Factory growth rate',
  potential: 'Uncapped harvest',
  limit: 'Usable Mercury limit',
  harvested: 'Cumulative harvest',
  mercuryRemaining: 'Whole-planet Mercury mass remaining',
  mercuryRemnantRadius: 'Mercury remnant mean radius',
  mercuryEscapeEnergy: 'Ideal Mercury surface escape energy',
  mercuryEscapeSpeed: 'Ideal Mercury surface escape speed',
  delivered: 'Delivered mass',
  film: 'Film mass per area',
  area: 'Collector area',
  target: 'Target sphere area',
  irradiance: 'Incident solar irradiance',
  transferAxis: 'Transfer semimajor axis',
  departureDeltaV: 'Departure tangential change',
  arrivalDeltaV: 'Arrival tangential change',
  transferDeltaV: 'Total transfer delta-v',
  planeAngle: 'Orbital plane-change angle in radians',
  planeCircularSpeed: 'Circular speed at plane change',
  planeDeltaV: 'Plane-change delta-v',
  heliocentricDeltaV: 'Total heliocentric delta-v',
  equivalentExhaustSpeed: 'Equivalent exhaust speed',
  propellantWetDry: 'Wet-to-dry mass ratio',
  propellantPerDryKg: 'Ideal propellant per dry kilogram',
  propellantFilm: 'Ideal propellant for cumulative film equivalent',
  slagBudgetAvailable: 'Annual propellant available from slag',
  slagBudgetDelivered: 'Annual constrained film delivery',
  slagBudgetUsed: 'Annual slag propellant consumed',
  slagBudgetPartition: 'Annual mined mass partition with propellant',
  slagCumulativeDelivered: 'Cumulative constrained film delivery',
  slagCumulativePartition: 'Cumulative mined mass partition with propellant',
  radiatorHeat: 'Average process heat-equivalent load',
  radiatorRequired: 'Required radiator mass',
  radiatorReserved: 'Refined mass reserved for radiator equipment',
  radiatorInstalled: 'Installed radiator mass',
  radiatorGap: 'Unfunded radiator mass',
  radiatorPartition: 'Annual mined mass partition including the radiator',
  radiatorCumulative: 'Cumulative mined mass partition including the radiator',
  receiverPower: 'Total prescribed received electrical power',
  receiverRequired: 'Required receiver mass',
  receiverReserved: 'Refined mass reserved for the receiver',
  receiverInstalled: 'Installed receiver mass',
  receiverGap: 'Unfunded receiver mass',
  receiverPartition: 'Annual mined mass partition including the receiver',
  receiverCumulative: 'Cumulative mined mass partition including the receiver',
  equipmentRetired: 'Scheduled equipment retirement',
  equipmentRecovered: 'Retired equipment recovered into replacement',
  equipmentResidue: 'Unrecovered equipment residue',
  equipmentRecoveryCumulative: 'Cumulative retired equipment partition',
  equipmentReplacement: 'Annual virgin equipment replacement',
  equipmentTotalReplacement: 'Total funded equipment replacement',
  equipmentBacklog: 'Unfunded equipment replacement',
  equipmentCommissioned: 'Equipment commissioned this year',
  equipmentActive: 'Active equipment mass',
  equipmentPartition: 'Annual mined mass partition including replacement',
  equipmentCumulative: 'Cumulative mined mass partition including replacement',
  launcherCapitalTarget: 'Activated launcher capital target',
  launcherCapitalReserved: 'Annual refined mass reserved for launcher equipment',
  launcherCapitalInstalled: 'Installed launcher equipment mass',
  launcherCapitalGap: 'Unfunded launcher equipment mass',
  launcherCapitalPartition: 'Annual mined mass partition with all new equipment reserves',
  launcherCapitalCumulative: 'Cumulative mined mass partition with all new equipment reserves',
  surfacePlantPower: 'Annual average process power for surface plant sizing',
  surfacePlantRequired: 'Required surface power plant mass',
  surfacePlantReserved: 'Annual refined mass reserved for surface power',
  surfacePlantInstalled: 'Installed surface power plant mass',
  surfacePlantGap: 'Unfunded surface power plant mass',
  surfacePlantPartition: 'Annual mined mass partition with factory and surface plant reserves',
  surfacePlantCumulative: 'Cumulative mined mass partition with factory and surface plant reserves',
  factoryCapitalRequired: 'Required installed factory capital',
  factoryCapitalInvested: 'Annual new equipment investment',
  factoryCapitalInstalled: 'Installed factory capital after investment',
  factoryCapitalUnfunded: 'Unfunded factory capital requirement',
  factoryCapitalDelivered: 'Annual film delivered after factory investment',
  factoryCapitalPartition: 'Annual mined mass partition with factory investment',
  factoryCapitalCumulative: 'Cumulative mined mass partition with factory investment',
  mercuryProjectedDisk: 'Start-of-year Mercury projected disk',
  mercuryLocalSolar: 'Mercury local solar power ceiling',
  mercuryBeamedPower: 'Independent received beamed power',
  swarmStartArea: 'Installed swarm area at interval start',
  swarmInterceptedPower: 'Start-of-year power intercepted by the swarm',
  swarmAllocatedPower: 'Intercepted power allocated for Mercury',
  swarmReceivedPower: 'Swarm power received at Mercury',
  swarmTransferLosses: 'Swarm power lost in conversion and transfer',
  swarmUnallocatedPower: 'Swarm power outside the transfer allocation',
  mercuryAvailableEnergy: 'Available annual process energy',
  annualRefinedMass: 'Annual refined aluminium-equivalent mass',
  refiningIntensity: 'Refining and smelting intensity in SI',
  refiningEnergy: 'Annual refining and smelting demand',
  propellantProductionIntensity: 'Propellant production intensity in SI',
  propellantProductionEnergy: 'Annual propellant production demand',
  recyclingEnergyIntensity: 'Capital recycling intensity in SI',
  recyclingEnergyMass: 'Recovered output used for the energy estimate',
  recyclingEnergyAnnual: 'Annual capital recycling demand',
  mercuryDemand: 'Combined annual process demand',
  mercuryEnergyShortfall: 'Annual energy shortfall',
  mercuryFlowShare: 'Share of planned flow supported',
  launchStackMass: 'Planned surface-to-orbit handoff mass',
  launchEscapeSpeed: 'Start-of-year Mercury surface escape speed',
  launchDownstreamPropellant: 'Annual downstream heliocentric propellant',
  launchLocalPropellant: 'Annual local rocket propellant',
  launchPropellantSaved: 'Annual local rocket propellant saved',
  launchIdealWork: 'Ideal annual assisted launch work',
  launchAveragePower: 'Average ideal assisted launch power',
  specificTransferEnergy: 'Signed specific orbital energy change',
  deliveredTransferEnergy: 'Orbital energy change for cumulative delivered film',
  absorbedHeat: 'PV absorbed heat flux',
  photovoltaicTemperature: 'PV equilibrium temperature',
  photovoltaicPower: 'PV relative DC power',
  radiationPressure: 'Solar radiation pressure',
  radiationAcceleration: 'Outward radiation acceleration',
  solarGravity: 'Inward solar gravitational acceleration',
  radiationBeta: 'Radiation-pressure ratio β',
  releaseEnergy: 'Specific energy after circular-speed release',
  releaseStatus: 'Circular-speed release classification',
  shellCover: 'Opaque cover per shell',
  interceptedSunlight: 'Direct sunlight intercepted',
  transmittedSunlight: 'Direct sunlight escaping',
  unshadedSunlight: 'Power without shell shadows',
  shadingMultiplier: 'Shell shading multiplier',
  coverage: 'Target coverage'
};

export function equationAudit(settings, year, pvCoefficient = photovoltaicThermalDefaults.coefficientPercentPerK,
  shellCount = shellCountRange.value, planeAngle = planeChangeAngleRange.value, specificImpulse = specificImpulseRange.value,
  slagBudget = slagPropellantTimeline(settings, { planeAngle, specificImpulse }), powerBudget, launchAssistance, capitalBudget, plantBudget) {
  const scenario = { ...defaults, ...assumptionDefaults, ...settings };
  const { model, sample, potential, coverageFraction } = auditAtYear(scenario, year);
  const { doubling, growth, initialRate, massLimit, usableMass, deliveryFraction,
    density, thickness, filmMassPerArea, orbitalRadiusMeters, areaTarget, incidentIrradiance } = model;
  const transfer = hohmannTransfer(scenario.radius);
  const { departureRadius, arrivalRadius, semimajorAxis, circularDeparture, transferDeparture,
    circularArrival, transferArrival, departureDeltaV, arrivalDeltaV, totalDeltaV, specificEnergyChange } = transfer;
  const thermal = photovoltaicThermal(scenario.radius, pvCoefficient);
  const { heatAbsorptance, emissivity, radiatingFaces, stefanBoltzmann, referenceTemperatureK } =
    photovoltaicThermalDefaults;
  const radiation = radiationPressure(scenario.radius, filmMassPerArea);
  const sunlight = shellShading(scenario.radius, sample.area, shellCount);
  const surface = mercurySurfaceEscape(sample.harvested);
  const plane = planeChange(scenario.radius, planeAngle);
  const heliocentricDeltaV = totalDeltaV + plane.deltaV;
  const propellant = idealPropellant(heliocentricDeltaV, specificImpulse, sample.launched);
  const { annual: slagYear, cumulative: slagTotal } = slagBudget.years[year];
  const slagRatio = slagBudget.maneuver.propellantDryRatio;
  const slagRecovery = slagBudget.recoveryPercent;
  const oreFraction = slagBudget.usableOrePercent;
  const modeledYears = powerBudget?.swarm && launchAssistance ? null : simulate(scenario).years;
  const power = powerBudget ?? mercuryProcessPower(modeledYears, year);
  const swarm = powerBudget?.swarm ?? {
    ...swarmPowerTransfer(modeledYears, year, scenario.radius, shellCount), ...swarmTransferDefaults
  };
  const beamPW = power.beamedPowerW / petawatt;
  const launch = launchAssistance ?? {
    ...mercuryLaunchAssistance(modeledYears, year, {
      annualFilmMass: year === 0 ? 0 : (sample.harvested - modeledYears[year - 1].harvested) * deliveryFraction,
      radius: scenario.radius, planeAngle, specificImpulse
    }),
    assistedPercent: defaultAssistedLaunchPercent
  };
  const refining = powerBudget?.refining ?? {
    ...refiningEnergyDemand(slagYear.harvested, oreFraction), usableOrePercent: oreFraction,
    intensityKWhPerKg: refiningIntensityRange.value, annualHarvest: slagYear.harvested
  };
  const production = powerBudget?.production ?? propellantProductionDemand(slagYear.propellant);
  const factory = capitalBudget ?? factoryCapitalTimeline(scenario, oreFraction);
  const stock = factory.years[year];
  let surfacePlant = plantBudget;
  let launcherBudget = plantBudget?.launcherBudget;
  let equipmentBudget = plantBudget?.replacementBudget;
  let receiverBudget = plantBudget?.receiverBudget;
  let radiatorBudget = plantBudget?.radiatorBudget;
  if (!surfacePlant || !launcherBudget || !equipmentBudget || !receiverBudget || !radiatorBudget) {
    const { annual } = materialBottlenecks(scenario);
    const estimate = surfacePowerPlantTimeline(factory, annual, slagBudget, {
      miningJoulesPerKg: powerBudget?.miningIntensity, deliveryJoulesPerKg: powerBudget?.deliveryIntensity,
      refiningIntensity: refining.intensityKWhPerKg, propellantProductionIntensity: production.intensityKWhPerKg
    });
    surfacePlant ??= { row: estimate.years[year], specificMass: estimate.specificMass };
    const launcher = launcherCapitalTimeline(estimate, annual, { assistedPercent: launch.assistedPercent });
    launcherBudget ??= { row: launcher.years[year], capitalMass: launcher.capitalMass };
    const equipment = capitalLifetimeTimeline(launcher, factory.seedCapital, undefined, capitalRecoveryRange.value);
    equipmentBudget ??= { row: equipment.years[year], lifetime: equipment.lifetime, seedMass: equipment.seedMass, recoveryPercent: equipment.recoveryPercent };
    const receiver = rectennaCapitalTimeline(equipment, modeledYears ?? simulate(scenario).years, scenario.radius, {
      shellCount, allocationPercent: swarm.allocationPercent, efficiencyPercent: swarm.efficiencyPercent, beamedPowerPW: beamPW
    });
    receiverBudget ??= { row: receiver.years[year], specificMass: receiver.specificMass };
    const radiator = radiatorCapitalTimeline(receiver, estimate, equipment, { recyclingIntensity: powerBudget?.recycling?.intensityKWhPerKg });
    radiatorBudget ??= { row: radiator.years[year], specificMass: radiator.specificMass };
  }
  const { row: plant, specificMass: plantSpecificMass } = surfacePlant;
  const { row: launcher, capitalMass: launcherMass } = launcherBudget;
  const launcherPartition = ({ harvested, slag, capital, plant, launcher, delivered, undelivered }) => [
    `${slag} kg slag + ${capital} kg factory capital + ${plant} kg surface plant + ${launcher} kg launcher + ${delivered} kg delivered + ${undelivered} kg undelivered`,
    `${harvested} kg`
  ];
  const { row: equipment, lifetime: equipmentLifetime, seedMass, recoveryPercent: equipmentRecoveryPercent } = equipmentBudget;
  const { row: receiver, specificMass: receiverSpecificMass } = receiverBudget;
  const { row: radiator, specificMass: radiatorSpecificMass } = radiatorBudget;
  const radiatorPartition = ({ harvested, slag, capital, plant, launcher, replacement, receiver, radiator, delivered, undelivered }) => [
    `${slag} kg slag + ${capital} kg factory capital + ${plant} kg surface plant + ${launcher} kg launcher + ${replacement} kg virgin replacement + ${receiver} kg receiver + ${radiator} kg radiator + ${delivered} kg delivered + ${undelivered} kg undelivered`,
    `${harvested} kg`
  ];
  const receiverPartition = ({ harvested, slag, capital, plant, launcher, replacement, receiver, delivered, undelivered }) => [
    `${slag} kg slag + ${capital} kg factory capital + ${plant} kg surface plant + ${launcher} kg launcher + ${replacement} kg virgin replacement + ${receiver} kg receiver + ${delivered} kg delivered + ${undelivered} kg undelivered`,
    `${harvested} kg`
  ];
  const recycling = powerBudget?.recycling ?? capitalRecyclingDemand(equipment.recovery.recovered);
  const equipmentPartition = ({ harvested, slag, capital, plant, launcher, replacement, delivered, undelivered }) => [
    `${slag} kg slag + ${capital} kg factory capital + ${plant} kg surface plant + ${launcher} kg launcher + ${replacement} kg virgin replacement + ${delivered} kg delivered + ${undelivered} kg undelivered`,
    `${harvested} kg`
  ];
  const unavailable = ['Requires valid annual process energy', 'Unavailable'];
  const plantPartition = ({ harvested, slag, capital, plant, delivered, undelivered }) => [
    `${slag} kg slag + ${capital} kg factory capital + ${plant} kg surface plant + ${delivered} kg delivered + ${undelivered} kg undelivered`,
    `${harvested} kg`
  ];
  const equations = {
    growth: [`ln(2) ÷ ${doubling} yr`, `${growth} yr⁻¹`],
    potential: [`(${initialRate} kg/yr × expm1(${growth} yr⁻¹ × ${year} yr)) ÷ ${growth} yr⁻¹`, `${potential} kg`],
    limit: [`${mercuryMass} kg × ${usableMass}%`, `${massLimit} kg`],
    harvested: [`min(${potential} kg, ${massLimit} kg)`, `${sample.harvested} kg`],
    mercuryRemaining: [`max(0, ${mercuryMass} kg − ${sample.harvested} kg)`, `${surface.remainingMercury} kg`],
    mercuryRemnantRadius: [
      `${mercuryRadiusMeters} m × (${surface.remainingMercury} kg ÷ ${mercuryMass} kg)¹⁄³`,
      `${surface.radius} m`
    ],
    mercuryEscapeEnergy: [
      surface.radius === 0 ? 'Limit at zero remaining mass' :
        `${gravitationalConstant} m³/(kg s²) × ${surface.remainingMercury} kg ÷ ${surface.radius} m`,
      `${surface.specificEnergy} J/kg`
    ],
    mercuryEscapeSpeed: [`√(2 × ${surface.specificEnergy} J/kg)`, `${surface.speed} m/s`],
    delivered: [`${sample.harvested} kg × ${deliveryFraction}`, `${sample.launched} kg`],
    film: [`${density} kg/m³ × ${thickness} μm × 1e−6 m/μm`, `${filmMassPerArea} kg/m²`],
    area: [`${sample.launched} kg ÷ ${filmMassPerArea} kg/m²`, `${sample.area} m²`],
    target: [`4 × π × (${orbitalRadiusMeters} m)²`, `${areaTarget} m²`],
    irradiance: [`${nominalSolarLuminosity} W ÷ ${areaTarget} m²`, `${incidentIrradiance} W/m²`],
    transferAxis: [`(${departureRadius} m + ${arrivalRadius} m) ÷ 2`, `${semimajorAxis} m`],
    departureDeltaV: [`${transferDeparture} m/s − ${circularDeparture} m/s`, `${departureDeltaV} m/s`],
    arrivalDeltaV: [`${circularArrival} m/s − ${transferArrival} m/s`, `${arrivalDeltaV} m/s`],
    transferDeltaV: [`|${departureDeltaV} m/s| + |${arrivalDeltaV} m/s|`, `${totalDeltaV} m/s`],
    planeAngle: [`${planeAngle}° × π/180 rad/°`, `${plane.angleRadians} rad`],
    planeCircularSpeed: [
      `√(${nominalSolarMassParameter} m³/s² ÷ ${plane.orbitalRadiusMeters} m)`,
      `${plane.circularSpeed} m/s`
    ],
    planeDeltaV: [`2 × ${plane.circularSpeed} m/s × sin(${plane.angleRadians} rad ÷ 2)`, `${plane.deltaV} m/s`],
    heliocentricDeltaV: [`${totalDeltaV} m/s + ${plane.deltaV} m/s`, `${heliocentricDeltaV} m/s`],
    equivalentExhaustSpeed: [`${standardGravity} m/s² × ${specificImpulse} s`, `${propellant.exhaustSpeed} m/s`],
    propellantWetDry: [
      `exp(${heliocentricDeltaV} m/s ÷ ${propellant.exhaustSpeed} m/s)`, String(propellant.wetDryRatio)
    ],
    propellantPerDryKg: [
      `expm1(${heliocentricDeltaV} m/s ÷ ${propellant.exhaustSpeed} m/s)`, `${propellant.propellantDryRatio} kg/kg`
    ],
    propellantFilm: [`${propellant.propellantDryRatio} kg/kg × ${sample.launched} kg`, `${propellant.propellantMass} kg`],
    slagBudgetAvailable: [`${slagYear.slag} kg × ${slagRecovery}%`, `${slagYear.availablePropellant} kg`],
    slagBudgetDelivered: [
      slagRatio === 0 ? `${slagYear.plannedDelivery} kg (zero propellant demand)` :
        `min(${slagYear.plannedDelivery} kg, ${slagYear.availablePropellant} kg ÷ ${slagRatio} kg/kg)`,
      `${slagYear.delivered} kg`
    ],
    slagBudgetUsed: [`${slagYear.delivered} kg × ${slagRatio} kg/kg`, `${slagYear.propellant} kg`],
    slagBudgetPartition: [
      `${slagYear.delivered} kg delivered + ${slagYear.undelivered} kg undelivered + ${slagYear.propellant} kg propellant + ${slagYear.residualSlag} kg residual slag`,
      `${slagYear.harvested} kg`
    ],
    slagCumulativeDelivered: [
      `${slagTotal.refined} kg cumulative refined − ${slagTotal.undelivered} kg cumulative undelivered`,
      `${slagTotal.delivered} kg`
    ],
    slagCumulativePartition: [
      `${slagTotal.delivered} kg delivered + ${slagTotal.undelivered} kg undelivered + ${slagTotal.propellant} kg propellant + ${slagTotal.residualSlag} kg residual slag`,
      `${slagTotal.harvested} kg`
    ],
    mercuryProjectedDisk: [`π × (${power.priorRadius} m)²`, `${power.diskArea} m²`],
    mercuryLocalSolar: [`${power.diskArea} m² × ${power.irradiance} W/m²`, `${power.solarCeilingW} W`],
    mercuryBeamedPower: [`${beamPW} PW × ${petawatt} W/PW`, `${power.beamedPowerW} W`],
    swarmStartArea: [`Cumulative area at year ${Math.max(0, year - 1)}`, `${swarm.startArea} m²`],
    swarmInterceptedPower: [
      `${nominalSolarLuminosity} W × [1 − (1 − min(1, ${swarm.startArea} m² ÷ (${shellCount} × ${areaTarget} m²)))^${shellCount}]`,
      `${swarm.interceptedWatts} W`
    ],
    swarmAllocatedPower: [`${swarm.interceptedWatts} W × ${swarm.allocationPercent}%`, `${swarm.allocatedWatts} W`],
    swarmReceivedPower: [`${swarm.allocatedWatts} W × ${swarm.efficiencyPercent}%`, `${swarm.receivedWatts} W`],
    swarmTransferLosses: [`${swarm.allocatedWatts} W − ${swarm.receivedWatts} W`, `${swarm.lossWatts} W`],
    swarmUnallocatedPower: [`${swarm.interceptedWatts} W − ${swarm.allocatedWatts} W`, `${swarm.unallocatedWatts} W`],
    mercuryAvailableEnergy: [
      `(${power.solarCeilingW} W + ${power.beamedPowerW} W + ${power.swarmReceivedW} W) × ${power.intervalSeconds} s`, `${power.availableJ} J`
    ],
    annualRefinedMass: [`${refining.annualHarvest} kg × ${refining.usableOrePercent}%`, `${refining.refinedMass} kg`],
    refiningIntensity: [
      `${refining.intensityKWhPerKg} kWh/kg × ${joulesPerKilowattHour} J/kWh`, `${refining.intensityJPerKg} J/kg`
    ],
    refiningEnergy: [`${refining.refinedMass} kg × ${refining.intensityJPerKg} J/kg`, `${refining.refiningJ} J`],
    propellantProductionIntensity: [
      `${production.intensityKWhPerKg} kWh/kg × ${joulesPerKilowattHour} J/kWh`, `${production.intensityJPerKg} J/kg`
    ],
    propellantProductionEnergy: [
      `${production.propellantMass} kg allocated propellant × ${production.intensityJPerKg} J/kg`, `${production.productionJ} J`
    ],
    recyclingEnergyIntensity: [
      `${recycling.intensityKWhPerKg} kWh/kg × ${joulesPerKilowattHour} J/kWh`, `${recycling.intensityJPerKg} J/kg`
    ],
    recyclingEnergyMass: [
      `${equipment.retired} kg retired × ${equipmentRecoveryPercent}% recovered`, `${recycling.recoveredMass} kg`
    ],
    recyclingEnergyAnnual: [
      `${recycling.recoveredMass} kg × ${recycling.intensityJPerKg} J/kg`, `${recycling.recyclingJ} J`
    ],
    mercuryDemand: power.demandJ === null ? ['Mining and delivery intensities required', 'Unavailable'] : [
      `${power.annualHarvest} kg × ${power.miningIntensity} J/kg + ${refining.refiningJ} J + ${power.annualDelivery} kg × ${power.deliveryIntensity} J/kg + ${production.productionJ} J + ${recycling.recyclingJ} J`,
      `${power.demandJ} J`
    ],
    mercuryEnergyShortfall: power.shortfallJ === null ? ['Calculated from annual demand', 'Unavailable'] : [
      `max(0, ${power.demandJ} J − ${power.availableJ} J)`, `${power.shortfallJ} J`
    ],
    mercuryFlowShare: power.supportedFraction === null ? ['Calculated from annual demand', 'Unavailable'] : [
      power.demandJ === 0 ? 'No process demand in this interval' : `min(1, ${power.availableJ} J ÷ ${power.demandJ} J)`,
      String(power.supportedFraction)
    ],
    launchStackMass: [
      `${launch.dryMass} kg planned film + ${launch.downstreamPropellant} kg downstream propellant`,
      `${launch.wetStackMass} kg`
    ],
    launchEscapeSpeed: [`Surface escape speed at year ${Math.max(0, year - 1)}`, `${launch.escapeSpeed} m/s`],
    launchDownstreamPropellant: [
      `${launch.dryMass} kg × expm1(${heliocentricDeltaV} m/s ÷ ${propellant.exhaustSpeed} m/s)`,
      `${launch.downstreamPropellant} kg`
    ],
    launchLocalPropellant: [
      `${launch.wetStackMass} kg × (1 − ${launch.assistedPercent}%) × expm1(${launch.escapeSpeed} m/s ÷ ${propellant.exhaustSpeed} m/s)`,
      `${launch.localRocketPropellant} kg`
    ],
    launchPropellantSaved: [
      `${launch.assistedMass} kg × expm1(${launch.escapeSpeed} m/s ÷ ${propellant.exhaustSpeed} m/s)`,
      `${launch.propellantSaved} kg`
    ],
    launchIdealWork: [`½ × ${launch.assistedMass} kg × (${launch.escapeSpeed} m/s)²`, `${launch.idealWorkJ} J`],
    launchAveragePower: [
      launch.seconds === 0 ? 'No elapsed interval' : `${launch.idealWorkJ} J ÷ ${launch.seconds} s`,
      `${launch.averagePowerW} W`
    ],
    radiatorHeat: radiator.thermalKW === null ? unavailable : [
      `${radiator.heatJ} J ÷ (${modeledYearSeconds} s × 1000 W/kW)`, `${radiator.thermalKW} kW`
    ],
    radiatorRequired: radiator.requiredMass === null ? unavailable : [
      `${radiator.thermalKW} kW × ${radiatorSpecificMass} kg/kW`, `${radiator.requiredMass} kg`
    ],
    radiatorReserved: radiator.requiredMass === null ? ['Reserve with unavailable process energy', '0 kg'] : [
      `min(max(0, ${radiator.annual.refined} kg − ${radiator.annual.capital} kg − ${radiator.annual.plant} kg − ${radiator.annual.launcher} kg − ${radiator.annual.replacement} kg − ${radiator.annual.receiver} kg), max(0, ${radiator.requiredMass} kg − ${radiator.installedAtStart} kg))`,
      `${radiator.annual.radiator} kg`
    ],
    radiatorInstalled: [
      `${radiator.installedAtStart} kg + ${radiator.annual.radiator} kg`, `${radiator.installedMass} kg`
    ],
    radiatorGap: radiator.unmetMass === null ? unavailable : [
      `max(0, ${radiator.requiredMass} kg − ${radiator.installedMass} kg)`, `${radiator.unmetMass} kg`
    ],
    radiatorPartition: radiatorPartition(radiator.annual),
    radiatorCumulative: radiatorPartition(radiator.cumulative),
    receiverPower: [
      `(${receiver.independentWatts} W independent + ${receiver.swarmWatts} W from swarm) ÷ 1000 W/kW`, `${receiver.receivedKW} kW`
    ],
    receiverRequired: [
      `${receiver.receivedKW} kW × ${receiverSpecificMass} kg/kW`, `${receiver.requiredMass} kg`
    ],
    receiverReserved: [
      `min(max(0, ${receiver.annual.refined} kg − ${receiver.annual.capital} kg − ${receiver.annual.plant} kg − ${receiver.annual.launcher} kg − ${receiver.annual.replacement} kg), max(0, ${receiver.requiredMass} kg − ${receiver.installedAtStart} kg))`,
      `${receiver.annual.receiver} kg`
    ],
    receiverInstalled: [
      `${receiver.installedAtStart} kg + ${receiver.annual.receiver} kg`, `${receiver.installedMass} kg`
    ],
    receiverGap: [
      `max(0, ${receiver.requiredMass} kg − ${receiver.installedMass} kg)`, `${receiver.unmetMass} kg`
    ],
    receiverPartition: receiverPartition(receiver.annual),
    receiverCumulative: receiverPartition(receiver.cumulative),
    equipmentRetired: [
      equipmentLifetime === 0 ? 'Scheduled retirement disabled' :
        `Mass commissioned at year ${year} − ${equipmentLifetime}; zero before year zero`, `${equipment.retired} kg`
    ],
    equipmentRecovered: [
      `${equipment.retired} kg × ${equipmentRecoveryPercent}%`, `${equipment.recovery.recovered} kg`
    ],
    equipmentResidue: [
      `${equipment.retired} kg − ${equipment.recovery.recovered} kg`, `${equipment.recovery.residue} kg`
    ],
    equipmentRecoveryCumulative: [
      `${equipment.cumulativeRecovery.recovered} kg recovered + ${equipment.cumulativeRecovery.residue} kg residue`,
      `${equipment.cumulativeRecovery.retired} kg`
    ],
    equipmentReplacement: [
      `min(max(0, ${equipment.annual.refined} kg − ${equipment.annual.capital} kg − ${equipment.annual.plant} kg − ${equipment.annual.launcher} kg), ${equipment.openingBacklog} kg + ${equipment.retired} kg − ${equipment.recovery.recovered} kg)`,
      `${equipment.annual.replacement} kg`
    ],
    equipmentTotalReplacement: [
      `${equipment.recovery.recovered} kg recovered + ${equipment.annual.replacement} kg virgin`, `${equipment.installedReplacement} kg`
    ],
    equipmentBacklog: [
      `${equipment.openingBacklog} kg + ${equipment.retired} kg − ${equipment.installedReplacement} kg`, `${equipment.backlog} kg`
    ],
    equipmentCommissioned: [
      `${year === 0 ? seedMass : 0} kg seed + ${equipment.annual.capital} kg factory + ${equipment.annual.plant} kg surface plant + ${equipment.annual.launcher} kg launcher + ${equipment.installedReplacement} kg replacement`,
      `${equipment.commissioned} kg`
    ],
    equipmentActive: [`max(0, ${equipment.nominalMass} kg − ${equipment.backlog} kg)`, `${equipment.activeMass} kg`],
    equipmentPartition: equipmentPartition(equipment.annual),
    equipmentCumulative: equipmentPartition(equipment.cumulative),
    launcherCapitalTarget: [
      launcher.target === 0 ? 'Capital target before activation or with zero capital cost' : `One-time capital target of ${launcherMass} kg`,
      `${launcher.target} kg`
    ],
    launcherCapitalReserved: [
      `min(max(0, ${launcher.annual.refined} kg − ${launcher.annual.capital} kg − ${launcher.annual.plant} kg), max(0, ${launcher.target} kg − ${launcher.installedAtStart} kg))`,
      `${launcher.annual.launcher} kg`
    ],
    launcherCapitalInstalled: [
      `${launcher.installedAtStart} kg + ${launcher.annual.launcher} kg`, `${launcher.installedMass} kg`
    ],
    launcherCapitalGap: [
      `max(0, ${launcher.target} kg − ${launcher.installedMass} kg)`, `${launcher.unmetMass} kg`
    ],
    launcherCapitalPartition: launcherPartition(launcher.annual),
    launcherCapitalCumulative: launcherPartition(launcher.cumulative),
    surfacePlantPower: plant.averageKW === null ? unavailable : [
      `${plant.demandJ} J ÷ (${modeledYearSeconds} s × 1000 W/kW)`, `${plant.averageKW} kW`
    ],
    surfacePlantRequired: plant.requiredMass === null ? unavailable : [
      `${plant.averageKW} kW × ${plantSpecificMass} kg/kW`, `${plant.requiredMass} kg`
    ],
    surfacePlantReserved: plant.requiredMass === null ? ['Reserve with missing process energy', '0 kg'] : [
      `min(${stock.annual.refined} kg − ${plant.annual.capital} kg, max(0, ${plant.requiredMass} kg − ${plant.installedAtStart} kg))`, `${plant.annual.plant} kg`
    ],
    surfacePlantInstalled: [
      `${plant.installedAtStart} kg + ${plant.annual.plant} kg`, `${plant.installedMass} kg`
    ],
    surfacePlantGap: plant.unmetMass === null ? unavailable : [
      `max(0, ${plant.requiredMass} kg − ${plant.installedMass} kg)`, `${plant.unmetMass} kg`
    ],
    surfacePlantPartition: plantPartition(plant.annual),
    surfacePlantCumulative: plantPartition(plant.cumulative),
    factoryCapitalRequired: [
      `${stock.annual.refined} kg/yr × ${factory.capitalRatio} kg/(kg/yr)`, `${stock.requiredCapital} kg`
    ],
    factoryCapitalInvested: [
      `min(${stock.annual.refined} kg, max(0, ${stock.requiredCapital} kg − ${stock.installedAtStart} kg))`,
      `${stock.annual.capital} kg`
    ],
    factoryCapitalInstalled: [
      `${stock.installedAtStart} kg + ${stock.annual.capital} kg`, `${stock.installedCapital} kg`
    ],
    factoryCapitalUnfunded: [
      `max(0, ${stock.requiredCapital} kg − ${stock.installedCapital} kg)`, `${stock.unmetCapital} kg`
    ],
    factoryCapitalDelivered: [
      `(${stock.annual.refined} kg − ${stock.annual.capital} kg) × ${deliveryFraction}`, `${stock.annual.delivered} kg`
    ],
    factoryCapitalPartition: [
      `${stock.annual.slag} kg slag + ${stock.annual.capital} kg capital + ${stock.annual.delivered} kg delivered + ${stock.annual.undelivered} kg undelivered`,
      `${stock.annual.harvested} kg`
    ],
    factoryCapitalCumulative: [
      `${stock.cumulative.slag} kg slag + ${stock.cumulative.capital} kg capital + ${stock.cumulative.delivered} kg delivered + ${stock.cumulative.undelivered} kg undelivered`,
      `${stock.cumulative.harvested} kg`
    ],
    specificTransferEnergy: [
      `${nominalSolarMassParameter} m³/s² × (${arrivalRadius} m − ${departureRadius} m) ÷ (2 × ${departureRadius} m × ${arrivalRadius} m)`,
      `${specificEnergyChange} J/kg`
    ],
    deliveredTransferEnergy: [`${sample.launched} kg × ${specificEnergyChange} J/kg`, `${sample.launched * specificEnergyChange} J`],
    absorbedHeat: [`${heatAbsorptance} × ${incidentIrradiance} W/m²`, `${thermal.absorbedHeatFlux} W/m²`],
    photovoltaicTemperature: [
      `[${thermal.absorbedHeatFlux} W/m² ÷ (${radiatingFaces} × ${emissivity} × ${stefanBoltzmann} W/(m² K⁴))]¹⁄⁴`,
      `${thermal.equilibriumTemperatureK} K`
    ],
    photovoltaicPower: [
      `max(0, 1 + (${pvCoefficient} ÷ 100) K⁻¹ × (${thermal.equilibriumTemperatureK} K − ${referenceTemperatureK} K)) × 100%`,
      `${thermal.powerMultiplier * 100}%`
    ],
    radiationPressure: [`${incidentIrradiance} W/m² ÷ ${speedOfLight} m/s`, `${radiation.pressure} N/m²`],
    radiationAcceleration: [`${radiation.pressure} N/m² ÷ ${filmMassPerArea} kg/m²`, `${radiation.radiationAcceleration} m/s²`],
    solarGravity: [`${nominalSolarMassParameter} m³/s² ÷ (${orbitalRadiusMeters} m)²`, `${radiation.solarGravity} m/s²`],
    radiationBeta: [
      `${radiation.radiationAcceleration} m/s² ÷ ${radiation.solarGravity} m/s²`,
      String(radiation.beta)
    ],
    releaseEnergy: [
      `(${radiation.beta} − ${circularReleaseBeta}) × ${nominalSolarMassParameter} m³/s² ÷ ${orbitalRadiusMeters} m`,
      `${radiation.releaseSpecificEnergy} J/kg`
    ],
    releaseStatus: [`Bound below β = ${circularReleaseBeta}, marginal at equality, unbound above`, radiation.releaseStatus],
    shellCover: [`min(1, ${sample.area} m² ÷ (${shellCount} × ${areaTarget} m²))`, String(sunlight.coverPerShell)],
    interceptedSunlight: [
      `${nominalSolarLuminosity} W × [1 − (1 − ${sunlight.coverPerShell})^${shellCount}]`,
      `${sunlight.interceptedWatts} W`
    ],
    transmittedSunlight: [
      `${nominalSolarLuminosity} W × (1 − ${sunlight.coverPerShell})^${shellCount}`,
      `${sunlight.transmittedWatts} W`
    ],
    unshadedSunlight: [`${sample.area} m² × ${incidentIrradiance} W/m²`, `${sunlight.unshadedWatts} W`],
    shadingMultiplier: [
      sample.area === 0 ? 'Limit at zero collector area' : `${sunlight.interceptedWatts} W ÷ ${sunlight.unshadedWatts} W`,
      String(sunlight.shadingMultiplier)
    ],
    coverage: [`(${sample.area} m² ÷ ${areaTarget} m²) in percent`, `${coverageFraction * 100}%`]
  };
  const cap = potential >= massLimit ? 'Harvest is at the usable Mercury limit.' :
    'Harvest is below the usable Mercury limit.';
  return { scenario, year, equations, cap, pvCoefficient, shellCount, planeAngle, specificImpulse, oreFraction, slagRecovery, beamPW, swarm, launch, refining, production, capitalRatio: factory.capitalRatio, plantSpecificMass, launcherMass, equipmentLifetime, equipmentRecoveryPercent, recycling, receiverSpecificMass, radiatorSpecificMass };
}

export function auditMarkdown({ scenario, year, equations, cap, pvCoefficient, shellCount, planeAngle, specificImpulse, oreFraction, slagRecovery, beamPW, swarm, launch, refining, production, capitalRatio, plantSpecificMass, launcherMass, equipmentLifetime, equipmentRecoveryPercent, recycling, receiverSpecificMass, radiatorSpecificMass }) {
  const { doubling, efficiency, thickness, seedRate, usableMass, density, radius } = scenario;
  const settings = [
    ['Factory doubling time', doubling, 'years'],
    ['Launch efficiency', efficiency, '%'],
    ['Collector thickness', thickness, 'μm'],
    ['Initial harvest rate', seedRate, 'million kg/year'],
    ['Usable Mercury', usableMass, '%'],
    ['Collector density', density, 'kg/m³'],
    ['Collector orbital radius', radius, 'thousand km'],
    ['PV power temperature coefficient', pvCoefficient, '%/K'],
    ['Collector shells', shellCount, 'count'],
    ['Orbital plane-change angle', planeAngle, 'degrees'],
    ['Specific impulse', specificImpulse, 's'],
    ['Usable ore fraction', oreFraction, '%'],
    ['Recoverable slag fraction', slagRecovery, '%'],
    ['Received beamed power', beamPW, 'PW'],
    ['Share of swarm power sent', swarm.allocationPercent, '%'],
    ['End-to-end transfer efficiency', swarm.efficiencyPercent, '%'],
    ['Mass-driver launch fraction', launch.assistedPercent, '%'],
    ['Refining and smelting intensity', refining.intensityKWhPerKg, 'kWh/kg refined'],
    ['Propellant production intensity', production.intensityKWhPerKg, 'kWh/kg propellant'],
    ['Factory capital per annual throughput', capitalRatio, 'kg/(kg/yr)'],
    ['Surface power plant specific mass', plantSpecificMass, 'kg/kW'],
    ['Mass-driver capital mass', launcherMass, 'kg'],
    ['Capital equipment lifetime', equipmentLifetime, 'years'],
    ['Capital equipment recovery yield', equipmentRecoveryPercent, '%'],
    ['Capital recycling energy intensity', recycling.intensityKWhPerKg, 'kWh/kg recovered'],
    ['Rectenna specific mass', receiverSpecificMass, 'kg/kW'],
    ['Radiator specific mass', radiatorSpecificMass, 'kg/kW thermal']
  ];
  return [
    '# Mercury swarm equation audit',
    '',
    `Scenario A, elapsed year ${year}.`,
    '',
    '## Assumptions',
    '',
    '| Input | Value | Unit |',
    '| --- | ---: | --- |',
    ...settings.map(row => '| ' + row.join(' | ') + ' |'),
    '',
    '## Substituted equations',
    '',
    cap,
    '',
    ...Object.entries(equationLabels).map(([key, label]) => `- **${label}** — ${equations[key].join(' = ')}`),
    '',
    '`expm1(x)` means `exp(x) − 1`.',
    '',
    '## Model and sources',
    '',
    'Harvest grows exponentially until the usable material limit. Delivered mass becomes collector film. The target area is a sphere at the selected radius. The model uses an ideal shell and illustrative engineering assumptions. The Hohmann calculation starts in a circular heliocentric orbit at Mercury’s semimajor axis.',
    '',
    `- [NASA Mercury Fact Sheet](${mercuryRadiusSource}) for Mercury’s mass, mean radius and default orbital radius.`,
    `- [CODATA gravitational constant](${gravitationalConstantSource}) and the [Newtonian escape equation](${escapeEquationSource}) for the ideal surface escape estimate.`,
    `- [IAU 2015 Resolution B3](${solarLuminositySource}) for nominal solar luminosity and the nominal solar mass parameter.`,
    `- [NASA space-based solar power study](${swarmTransferSource}) for separating collection, conversion, transmission and delivery.`,
    `- [NASA projected solar input](${projectedSolarAreaSource}) for irradiance times the remnant disk area normal to sunlight.`,
    `- [MESSENGER feedstock proxy](${usableOreSource}) for the illustrative ore fraction. Slag recovery is a hypothetical scenario input.`,
    `- [U.S. DOE hydrogen system-status proxy](${propellantProductionSource}) for the illustrative propellant production energy scale.`,
    `- [NASA radiator mass proxy](${radiatorCapitalSource}) for the illustrative heat-rejection scale.`,
    `- [NASA thin-film receiver mass proxy](${rectennaCapitalSource}) for the illustrative receiver kg/kW.`,
    `- [European Commission JRC secondary aluminium energy inventory](${capitalRecyclingEnergySource}) for the illustrative energy-equivalent intensity.`,
    `- [European Commission JRC scrap yield proposal](${capitalRecoverySource}) for the illustrative sorted aluminium recovery yield.`,
    `- [NASA capital lifetime proxy](${capitalLifetimeSource}) for the illustrative ten-year equipment lifetime.`,
    `- [NASA launcher capital mass proxy](${launcherCapitalSource}) for the conceptual 250-tonne launcher line item in Table 3.`,
    `- [NASA surface plant mass proxy](${surfacePlantSource}) for the 6,000 kg and 40 kW conceptual requirements.`,
    `- [NASA factory capital proxy](${factoryCapitalSource}) for the illustrative equipment mass per annual output.`,
    `- [U.S. DOE terrestrial process-energy proxy](${refiningEnergySource}) for the refining and smelting terms per kilogram of aluminium output.`,
    `- [Kinetic-energy equation](${launchWorkSource}) for the ideal electrical lower bound on assisted Mercury ascent.`,
    `- [NASA Glenn ideal rocket equation](${rocketEquationSource}) and [NIST standard gravity](${standardGravitySource}) for the heliocentric propellant calculation.`,
    'The cumulative delivered film is the dry-mass equivalent. Surface escape, tanks, engines and trajectory losses are outside this ideal estimate.',
    `- [JPL plane-change equation 7-99](${planeChangeSource}) for a single equal-speed circular-orbit maneuver.`,
    `- [JPL Hohmann transfer equations](${hohmannEquationSource}) for the ideal circular-to-circular transfer and vis-viva relation.`,
    `- [NASA spacecraft thermal balance](${nasaThermalBalanceSource}) for the steady-state radiative balance of the two-sided sheet.`,
    `- [PVWatts temperature correction](${pvwattsTemperatureSource}) for the relative DC factor at equal irradiance and a 25 °C reference.`,
    `- [CODATA Stefan–Boltzmann constant](${stefanBoltzmannSource}) for the radiative flux constant.`,
    `- [Burns, Lamy and Soter on radiative forces](${radiationPressureSource}) for β as radiation force divided by gravity.`,
    `- [NASA solar-sail momentum model](${radiationMomentumSource}) for the radiation force on a Sun-facing sheet.`,
    `- [CODATA speed of light](${speedOfLightSource}) for the incident momentum per unit energy.`,
    `- [Huston and Wright on opaque coverage](${opaqueShellSource}) for the complement of direct transmission.`,
    'Shell shading assumes independent angular masks and counts direct stellar interception once across the shells.',
    'The thermal calculation uses illustrative optical properties and a fixed net absorbed heat fraction.',
    '- [Royal Society of Chemistry aluminium reference](https://periodic-table.rsc.org/element/13/Aluminium) for the default film density.',
    '- [Model equations and assumptions](https://github.com/swarmland/how-long-to-build-a-dyson-swarm/blob/main/docs/model.md).',
    ''
  ].join('\n');
}
