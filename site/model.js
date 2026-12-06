// Physical constants and unit conversions are documented in the README.
export const mercuryMass = 3.3010e23;
export const targetArea = 4 * Math.PI * (5.7909e10 ** 2);
const density = 2700;
const initialRate = 1e9; // Hypothetical kg/year at year zero.
export const defaults = { doubling: 10, efficiency: 60, thickness: 100 };

export function simulate({ doubling, efficiency, thickness } = defaults) {
  if (!Number.isInteger(doubling) || doubling < 1 || doubling > 50 ||
      !Number.isFinite(efficiency) || efficiency < 0 || efficiency > 100 ||
      !Number.isFinite(thickness) || thickness < 1 || thickness > 5000) {
    throw new RangeError('Scenario outside supported slider ranges');
  }
  const growth = Math.LN2 / doubling;
  const depletionYear = Math.ceil(Math.log1p(mercuryMass * growth / initialRate) / growth);
  const years = [];
  let completionYear = null;
  for (let year = 0; year <= depletionYear; year++) {
    const harvested = Math.min(mercuryMass, initialRate * Math.expm1(growth * year) / growth);
    const launched = harvested * (efficiency / 100);
    const area = launched / (density * thickness * 1e-6);
    years.push({ year, harvested, launched, area });
    if (completionYear === null && area >= targetArea) completionYear = year;
  }
  const maxThicknessMicrons = Math.floor((years.at(-1).launched / targetArea) / density * 1e6);
  return { years, completionYear, maxThicknessMicrons };
}
