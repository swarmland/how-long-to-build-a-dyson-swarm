import { radiatorCapitalRange } from './radiator-capital.js';
import { rectennaCapitalRange } from './rectenna-capital.js';
import { capitalRecyclingEnergyRange } from './capital-recycling-energy.js';
import { capitalLifetimeRange, capitalRecoveryRange } from './capital-lifetime.js';
import { launcherCapitalRange } from './launcher-capital.js';
import { surfacePlantMassRange } from './surface-power-plant.js';
import { factoryCapitalRange } from './factory-capital.js';
import { propellantProductionRange } from './propellant-production.js';
import { refiningIntensityRange } from './refining-energy.js';
import { beamedPowerRange } from './mercury-power.js';
import { specificImpulseRange } from './ideal-propellant.js';
import { planeChangeAngleRange } from './plane-change.js';
import { shellCountRange } from './shell-shading.js';
import { validPvTemperatureCoefficient } from './photovoltaic-thermal.js';
import { assumptionDefaults, auditAtYear, defaults, scenarioRanges } from './model.js';
import { isSamplingInterval, monteCarloLimits } from './monte-carlo.js';
import { gridPointRange } from './parameter-grid.js';

const schema = 'mercury-swarm-snapshot';
const version = 1;
const fields = Object.keys(scenarioRanges);
const baseline = { ...defaults, ...assumptionDefaults };
const longestYear = auditAtYear({
  ...baseline, doubling: scenarioRanges.doubling.max, seedRate: scenarioRanges.seedRate.min
}, 0).model.depletionYear;

function object(value, label) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(label + ' must be an object.');
  }
  return value;
}

function shape(value, keys, label) {
  const record = object(value, label);
  for (const key of keys) {
    if (!Object.hasOwn(record, key)) throw new TypeError(label + ' is missing ' + key + '.');
  }
  for (const key of Object.keys(record)) {
    if (!keys.includes(key)) throw new TypeError(label + ' has an unknown field ' + key + '.');
  }
  return record;
}

function integer(value, min, max, label) {
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw new RangeError(label + ' must be a whole number between ' + min + ' and ' + max + '.');
  }
  return value;
}

function oreFraction(value) {
  if (!Number.isFinite(value) || value < 0 || value > 100 || Number(value.toFixed(1)) !== value) {
    throw new RangeError('Usable ore fraction must be between 0 and 100 percent in tenths.');
  }
  return value;
}

function flag(value, label) {
  if (typeof value !== 'boolean') throw new TypeError(label + ' must be true or false.');
  return value;
}

function energy(value, label) {
  if (value === null) return null;
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(label + ' must be null or a nonnegative number.');
  }
  return value;
}

function scenario(value, label) {
  const record = shape(value, fields, label);
  return Object.fromEntries(fields.map(key => {
    const { min, max } = scenarioRanges[key];
    return [key, integer(record[key], min, max, label + ' ' + key)];
  }));
}

function bounds(value) {
  const record = object(value, 'Monte Carlo bounds');
  for (const [key, interval] of Object.entries(record)) {
    if (!isSamplingInterval(key, interval)) throw new RangeError('Invalid Monte Carlo bounds for ' + key + '.');
  }
  return Object.fromEntries(fields.filter(key => Object.hasOwn(record, key)).map(key => [key, [...record[key]]]));
}

function axis(value) {
  const { key, min, max } = shape(value, ['key', 'min', 'max'], 'Heatmap axis');
  if (typeof key !== 'string' || !isSamplingInterval(key, [min, max])) {
    throw new RangeError('Heatmap axis needs a known input and an ordered interval within its bounds.');
  }
  return { key, min, max };
}

function canonicalState(value) {
  const raw = object(value, 'Snapshot state');
  const hasPvCoefficient = Object.hasOwn(raw, 'pvCoefficient');
  const hasPlaneAngle = Object.hasOwn(raw, 'planeAngle');
  const hasSpecificImpulse = Object.hasOwn(raw, 'specificImpulse');
  const state = shape(value, [
    'scenarioA', 'scenarioB', 'comparing', 'year', 'scale', 'annualOpen', 'sensitivityOpen', 'monteCarlo', 'grid', 'flow',
    ...(hasPvCoefficient ? ['pvCoefficient'] : []),
    ...(hasPlaneAngle ? ['planeAngle'] : []),
    ...(hasSpecificImpulse ? ['specificImpulse'] : [])
  ], 'Snapshot state');
  if (hasPvCoefficient && !validPvTemperatureCoefficient(state.pvCoefficient)) {
    throw new RangeError('PV temperature coefficient must be between −1 and 0 %/K in hundredths.');
  }
  const a = scenario(state.scenarioA, 'Scenario A');
  const b = scenario(state.scenarioB, 'Scenario B');
  const comparing = flag(state.comparing, 'Comparison');
  if (!comparing && fields.some(key => b[key] !== baseline[key])) {
    throw new RangeError('A modified Scenario B requires comparison.');
  }
  if (state.scale !== 'log' && state.scale !== 'linear') {
    throw new RangeError('Chart scale must be log or linear.');
  }
  const depletionA = auditAtYear(a, 0).model.depletionYear;
  const depletionB = comparing ? auditAtYear(b, 0).model.depletionYear : 0;
  const mc = shape(state.monteCarlo, ['open', 'diagnosticsOpen', 'year', 'spread', 'seed', 'bounds'], 'Monte Carlo settings');
  const grid = shape(state.grid, ['open', 'horizontal', 'vertical', 'points'], 'Heatmap settings');
  const horizontal = axis(grid.horizontal);
  const vertical = axis(grid.vertical);
  if (horizontal.key === vertical.key) throw new RangeError('Heatmap axes must use different inputs.');
  const rawFlow = object(state.flow, 'Flow settings');
  const hasShellCount = Object.hasOwn(rawFlow, 'shellCount');
  const hasOreFraction = Object.hasOwn(rawFlow, 'oreFraction');
  const hasSlagRecovery = Object.hasOwn(rawFlow, 'slagRecovery');
  const hasBeamedPower = Object.hasOwn(rawFlow, 'beamedPowerPW');
  const hasSwarmShare = Object.hasOwn(rawFlow, 'swarmShare');
  const hasSwarmEfficiency = Object.hasOwn(rawFlow, 'swarmEfficiency');
  const hasAssistedLaunch = Object.hasOwn(rawFlow, 'assistedLaunchPercent');
  const hasRefiningIntensity = Object.hasOwn(rawFlow, 'refiningIntensity');
  const hasPropellantProductionIntensity = Object.hasOwn(rawFlow, 'propellantProductionIntensity');
  const hasRadiatorMass = Object.hasOwn(rawFlow, 'radiatorMass');
  const hasRectennaMass = Object.hasOwn(rawFlow, 'rectennaMass');
  const hasCapitalRecyclingIntensity = Object.hasOwn(rawFlow, 'capitalRecyclingIntensity');
  const hasCapitalRecovery = Object.hasOwn(rawFlow, 'capitalRecovery');
  const hasCapitalLifetime = Object.hasOwn(rawFlow, 'capitalLifetime');
  const hasLauncherCapitalMass = Object.hasOwn(rawFlow, 'launcherCapitalMass');
  const hasSurfacePlantMass = Object.hasOwn(rawFlow, 'surfacePlantMass');
  const hasCapitalRatio = Object.hasOwn(rawFlow, 'capitalRatio');
  const flow = shape(state.flow, ['open', 'auditOpen', 'year', 'miningJoulesPerKg', 'deliveryJoulesPerKg',
    ...(hasShellCount ? ['shellCount'] : []),
    ...(hasOreFraction ? ['oreFraction'] : []),
    ...(hasSlagRecovery ? ['slagRecovery'] : []),
    ...(hasBeamedPower ? ['beamedPowerPW'] : []),
    ...(hasSwarmShare ? ['swarmShare'] : []),
    ...(hasSwarmEfficiency ? ['swarmEfficiency'] : []),
    ...(hasAssistedLaunch ? ['assistedLaunchPercent'] : []),
    ...(hasRefiningIntensity ? ['refiningIntensity'] : []),
    ...(hasPropellantProductionIntensity ? ['propellantProductionIntensity'] : []),
    ...(hasCapitalRatio ? ['capitalRatio'] : []),
    ...(hasSurfacePlantMass ? ['surfacePlantMass'] : []),
    ...(hasLauncherCapitalMass ? ['launcherCapitalMass'] : []),
    ...(hasCapitalLifetime ? ['capitalLifetime'] : []),
    ...(hasCapitalRecovery ? ['capitalRecovery'] : []),
    ...(hasCapitalRecyclingIntensity ? ['capitalRecyclingIntensity'] : []),
    ...(hasRectennaMass ? ['rectennaMass'] : []),
    ...(hasRadiatorMass ? ['radiatorMass'] : [])], 'Flow settings');
  if (hasRadiatorMass && (!Number.isFinite(flow.radiatorMass) ||
      flow.radiatorMass < radiatorCapitalRange.min || flow.radiatorMass > radiatorCapitalRange.max ||
      Number(flow.radiatorMass.toFixed(1)) !== flow.radiatorMass)) {
    throw new RangeError('Unsupported radiator specific mass.');
  }
  if (hasRectennaMass && (!Number.isFinite(flow.rectennaMass) ||
      flow.rectennaMass < rectennaCapitalRange.min || flow.rectennaMass > rectennaCapitalRange.max ||
      Number(flow.rectennaMass.toFixed(3)) !== flow.rectennaMass)) {
    throw new RangeError('Unsupported rectenna specific mass.');
  }
  if (hasCapitalRecyclingIntensity && (!Number.isFinite(flow.capitalRecyclingIntensity) ||
      flow.capitalRecyclingIntensity < capitalRecyclingEnergyRange.min || flow.capitalRecyclingIntensity > capitalRecyclingEnergyRange.max ||
      Number(flow.capitalRecyclingIntensity.toFixed(3)) !== flow.capitalRecyclingIntensity)) {
    throw new RangeError('Unsupported capital recycling energy intensity.');
  }
  if (hasLauncherCapitalMass && (flow.launcherCapitalMass % 1000 !== 0)) {
    throw new RangeError('Use launcher capital mass in 1,000 kg increments.');
  }
  if (hasCapitalRatio && (!Number.isFinite(flow.capitalRatio) || flow.capitalRatio < factoryCapitalRange.min ||
      flow.capitalRatio > factoryCapitalRange.max || Number(flow.capitalRatio.toFixed(2)) !== flow.capitalRatio)) {
    throw new RangeError('Factory capital ratio must be a supported hundredth of kg per kg/year.');
  }
  if (hasRefiningIntensity && (!Number.isFinite(flow.refiningIntensity) ||
      flow.refiningIntensity < refiningIntensityRange.min || flow.refiningIntensity > refiningIntensityRange.max ||
      Number(flow.refiningIntensity.toFixed(2)) !== flow.refiningIntensity)) {
    throw new RangeError('Refining intensity must be a supported hundredth of kWh per refined kilogram.');
  }

  return {
    scenarioA: a,
    ...(hasPvCoefficient ? { pvCoefficient: state.pvCoefficient } : {}),
    ...(hasPlaneAngle ? { planeAngle: integer(state.planeAngle, planeChangeAngleRange.min,
      planeChangeAngleRange.max, 'Plane-change angle') } : {}),
    ...(hasSpecificImpulse ? { specificImpulse: integer(state.specificImpulse, specificImpulseRange.min,
      specificImpulseRange.max, 'Specific impulse') } : {}),
    scenarioB: b,
    comparing,
    year: integer(state.year, 0, Math.max(depletionA, depletionB), 'Chart year'),
    scale: state.scale,
    annualOpen: flag(state.annualOpen, 'Annual results disclosure'),
    sensitivityOpen: flag(state.sensitivityOpen, 'Sensitivity disclosure'),
    monteCarlo: {
      open: flag(mc.open, 'Monte Carlo disclosure'),
      diagnosticsOpen: flag(mc.diagnosticsOpen, 'Diagnostics disclosure'),
      year: integer(mc.year, 0, longestYear, 'Monte Carlo year'),
      spread: integer(mc.spread, 0, monteCarloLimits.maxUncertaintyPercent, 'Monte Carlo spread'),
      seed: integer(mc.seed, 0, monteCarloLimits.maxSeed, 'Monte Carlo seed'),
      bounds: bounds(mc.bounds)
    },
    grid: {
      open: flag(grid.open, 'Heatmap disclosure'),
      horizontal,
      vertical,
      points: integer(grid.points, gridPointRange.min, gridPointRange.max, 'Heatmap point count')
    },
    flow: {
      open: flag(flow.open, 'Flow disclosure'),
      auditOpen: flag(flow.auditOpen, 'Audit disclosure'),
      year: integer(flow.year, 0, depletionA, 'Flow year'),
      ...(hasShellCount ? { shellCount: integer(flow.shellCount, shellCountRange.min, shellCountRange.max, 'Collector shell count') } : {}),
      ...(hasOreFraction ? { oreFraction: oreFraction(flow.oreFraction) } : {}),
      ...(hasSlagRecovery ? { slagRecovery: integer(flow.slagRecovery, 0, 100, 'Recoverable slag fraction') } : {}),
      ...(hasBeamedPower ? { beamedPowerPW: integer(flow.beamedPowerPW, beamedPowerRange.min,
        beamedPowerRange.max, 'Received beamed power') } : {}),
      ...(hasSwarmShare ? { swarmShare: integer(flow.swarmShare, 0, 100, 'Swarm power share') } : {}),
      ...(hasSwarmEfficiency ? { swarmEfficiency: integer(flow.swarmEfficiency, 0, 100, 'Swarm transfer efficiency') } : {}),
      ...(hasAssistedLaunch ? { assistedLaunchPercent: integer(flow.assistedLaunchPercent, 0, 100, 'Assisted launch fraction') } : {}),
      ...(hasRefiningIntensity ? { refiningIntensity: flow.refiningIntensity } : {}),
      ...(hasPropellantProductionIntensity ? { propellantProductionIntensity: integer(flow.propellantProductionIntensity,
        propellantProductionRange.min, propellantProductionRange.max, 'Propellant production intensity') } : {}),
      ...(hasCapitalRatio ? { capitalRatio: flow.capitalRatio } : {}),
      ...(hasRadiatorMass ? { radiatorMass: flow.radiatorMass } : {}),
      ...(hasRectennaMass ? { rectennaMass: flow.rectennaMass } : {}),
      ...(hasCapitalRecyclingIntensity ? { capitalRecyclingIntensity: flow.capitalRecyclingIntensity } : {}),
      ...(hasCapitalRecovery ? { capitalRecovery: integer(flow.capitalRecovery,
        capitalRecoveryRange.min, capitalRecoveryRange.max, 'Capital recovery yield') } : {}),
      ...(hasCapitalLifetime ? { capitalLifetime: integer(flow.capitalLifetime,
        capitalLifetimeRange.min, capitalLifetimeRange.max, 'Capital equipment lifetime') } : {}),
      ...(hasLauncherCapitalMass ? { launcherCapitalMass: integer(flow.launcherCapitalMass,
        launcherCapitalRange.min, launcherCapitalRange.max, 'Launcher capital mass') } : {}),
      ...(hasSurfacePlantMass ? { surfacePlantMass: integer(flow.surfacePlantMass,
        surfacePlantMassRange.min, surfacePlantMassRange.max, 'Surface power plant specific mass') } : {}),
      miningJoulesPerKg: energy(flow.miningJoulesPerKg, 'Mining intensity'),
      deliveryJoulesPerKg: energy(flow.deliveryJoulesPerKg, 'Delivery intensity')
    }
  };
}

export function encodeSnapshot(state) {
  return JSON.stringify({ schema, version, state: canonicalState(state) }, null, 2) + '\n';
}

export function decodeSnapshot(text) {
  let parsed;
  try {
    parsed = JSON.parse(text.trim());
  } catch {
    throw new SyntaxError('The file is not valid JSON.');
  }
  const header = object(parsed, 'Snapshot');
  if (header.schema !== schema) throw new TypeError('The file is not a Mercury swarm snapshot.');
  if (header.version !== version) throw new RangeError('This snapshot version is unsupported.');
  const snapshot = shape(header, ['schema', 'version', 'state'], 'Snapshot');
  return canonicalState(snapshot.state);
}
