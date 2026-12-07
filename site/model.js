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

function sphereArea(radius) {
  return 4 * Math.PI * (radius * 1e6) ** 2;
}
export const targetArea = sphereArea(assumptionDefaults.radius);
export const defaults = { doubling: 10, efficiency: 60, thickness: 100 };

export function simulate({
  doubling, efficiency, thickness,
  seedRate = assumptionDefaults.seedRate,
  usableMass = assumptionDefaults.usableMass,
  density = assumptionDefaults.density,
  radius = assumptionDefaults.radius
} = defaults) {
  if (!Number.isInteger(doubling) || doubling < 1 || doubling > 50 ||
      !Number.isFinite(efficiency) || efficiency < 0 || efficiency > 100 ||
      !Number.isFinite(thickness) || thickness < 1 || thickness > 5000) {
    throw new RangeError('Scenario outside supported slider ranges');
  }
  const assumptions = { seedRate, usableMass, density, radius };
  for (const [name, { min, max }] of Object.entries(physicalAssumptions)) {
    const value = assumptions[name];
    if (!Number.isSafeInteger(value) || value < min || value > max) {
      throw new RangeError(`Unsupported ${name} setting`);
    }
  }
  const massLimit = mercuryMass * (usableMass / 100);
  const initialRate = seedRate * 1e6;
  const areaTarget = sphereArea(radius);
  const growth = Math.LN2 / doubling;
  const depletionYear = Math.ceil(Math.log1p(massLimit * growth / initialRate) / growth);
  const years = [];
  let completionYear = null;
  for (let year = 0; year <= depletionYear; year++) {
    const harvested = Math.min(massLimit, initialRate * Math.expm1(growth * year) / growth);
    const launched = harvested * (efficiency / 100);
    const area = launched / (density * thickness * 1e-6);
    years.push({ year, harvested, launched, area });
    if (completionYear === null && area >= areaTarget) completionYear = year;
  }
  const maxThicknessMicrons = Math.floor((years.at(-1).launched / areaTarget) / density * 1e6);
  return { years, completionYear, maxThicknessMicrons, areaTarget };
}
