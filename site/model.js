// Physical constants and unit conversions are documented in docs/model.md.
export const mercuryMass = 3.3010e23;
export const physicalAssumptions = {
  seedRate: { value: 1000, min: 100, max: 10000 },
  usableMass: { value: 100, min: 1, max: 100 },
  density: { value: 2700, min: 500, max: 20000 },
  radius: { value: 57909, min: 10000, max: 200000 }
};
export const assumptionDefaults = Object.fromEntries(
  Object.entries(physicalAssumptions).map(([name, { value }]) => [name, value])
);

export const nominalSolarLuminosity = 3.828e26;
export const solarLuminositySource = 'https://www.iau.org/static/resolutions/IAU2015_English.pdf#page=7';

export function orbitalEnvironment(radius = assumptionDefaults.radius) {
  const { min, max } = physicalAssumptions.radius;
  if (!Number.isSafeInteger(radius) || radius < min || radius > max) {
    throw new RangeError('Unsupported radius setting');
  }
  const orbitalRadiusMeters = radius * 1e6;
  const areaTarget = 4 * Math.PI * orbitalRadiusMeters ** 2;
  const incidentIrradiance = nominalSolarLuminosity / areaTarget;
  return { orbitalRadiusMeters, areaTarget, incidentIrradiance };
}

export const targetArea = orbitalEnvironment().areaTarget;
export const defaults = { doubling: 10, efficiency: 60, thickness: 100 };
export const scenarioRanges = {
  doubling: { min: 1, max: 50 },
  efficiency: { min: 0, max: 100 },
  thickness: { min: 1, max: 5000 },
  ...physicalAssumptions
};

export function collectorFilmMassPerArea(density, thickness) {
  return density * thickness * 1e-6;
}

function prepareScenario({
  doubling, efficiency, thickness,
  seedRate = assumptionDefaults.seedRate,
  usableMass = assumptionDefaults.usableMass,
  density = assumptionDefaults.density,
  radius = assumptionDefaults.radius
} = defaults) {
  const { doubling: doublingRange, efficiency: efficiencyRange, thickness: thicknessRange } = scenarioRanges;
  if (!Number.isInteger(doubling) || doubling < doublingRange.min || doubling > doublingRange.max ||
      !Number.isFinite(efficiency) || efficiency < efficiencyRange.min || efficiency > efficiencyRange.max ||
      !Number.isFinite(thickness) || thickness < thicknessRange.min || thickness > thicknessRange.max) {
    throw new RangeError('Scenario outside supported slider ranges');
  }
  const assumptions = { seedRate, usableMass, density };
  for (const [name, value] of Object.entries(assumptions)) {
    const { min, max } = physicalAssumptions[name];
    if (!Number.isSafeInteger(value) || value < min || value > max) {
      throw new RangeError(`Unsupported ${name} setting`);
    }
  }
  const massLimit = mercuryMass * (usableMass / 100);
  const initialRate = seedRate * 1e6;
  const orbit = orbitalEnvironment(radius);
  const growth = Math.LN2 / doubling;
  const depletionYear = Math.ceil(Math.log1p(massLimit * growth / initialRate) / growth);
  const deliveryFraction = efficiency / 100;
  const filmMassPerArea = collectorFilmMassPerArea(density, thickness);
  return {
    doubling, density, thickness, usableMass, massLimit, initialRate, ...orbit,
    growth, depletionYear, deliveryFraction, filmMassPerArea
  };
}

function harvestPotential(year, { initialRate, growth }) {
  return initialRate * Math.expm1(growth * year) / growth;
}

function annualSample(year, { massLimit, deliveryFraction, filmMassPerArea }, potential) {
  const harvested = Math.min(massLimit, potential);
  const launched = harvested * deliveryFraction;
  const area = launched / filmMassPerArea;
  return { year, harvested, launched, area };
}

export function simulate(settings) {
  const model = prepareScenario(settings);
  const { depletionYear, areaTarget, density } = model;
  const years = [];
  let completionYear = null;
  for (let year = 0; year <= depletionYear; year++) {
    const sample = annualSample(year, model, harvestPotential(year, model));
    years.push(sample);
    if (completionYear === null && sample.area >= areaTarget) completionYear = year;
  }
  const maxThicknessMicrons = Math.floor((years.at(-1).launched / areaTarget) / density * 1e6);
  return { years, completionYear, maxThicknessMicrons, areaTarget };
}

export function auditAtYear(settings, year) {
  const model = prepareScenario(settings);
  if (!Number.isInteger(year) || year < 0 || year > model.depletionYear) {
    throw new RangeError('Select a year between zero and depletion.');
  }
  const potential = harvestPotential(year, model);
  const sample = annualSample(year, model, potential);
  return { model, sample, potential, coverageFraction: sample.area / model.areaTarget };
}
