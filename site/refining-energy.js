import { defaultUsableOrePercent } from './ore-refining.js';

export const refiningEnergySource = 'https://www.energy.gov/documents/altheoreticalpdf#page=113';
export const joulesPerKilowattHour = 3_600_000;
export const refiningIntensityRange = Object.freeze({ min: 0, max: 100, value: 22.85 });

export function refiningEnergyDemand(harvested, usableOrePercent = defaultUsableOrePercent,
  intensityKWhPerKg = refiningIntensityRange.value, baseDemandJ = null) {
  if (!Number.isFinite(harvested) || harvested < 0) throw new RangeError('Expected nonnegative finite harvested mass.');
  if (!Number.isFinite(usableOrePercent) || usableOrePercent < 0 || usableOrePercent > 100) {
    throw new RangeError('Usable ore must be between 0% and 100% by mass.');
  }
  if (!Number.isFinite(intensityKWhPerKg) ||
      intensityKWhPerKg < refiningIntensityRange.min || intensityKWhPerKg > refiningIntensityRange.max) {
    throw new RangeError('Unsupported refining intensity in kWh per kilogram.');
  }
  if (baseDemandJ !== null && (!Number.isFinite(baseDemandJ) || baseDemandJ < 0)) {
    throw new RangeError('Expected nonnegative finite mining and delivery demand.');
  }

  const refinedMass = harvested * (usableOrePercent / 100);
  const intensityJPerKg = intensityKWhPerKg * joulesPerKilowattHour;
  const refiningJ = refinedMass * intensityJPerKg;
  const totalDemandJ = baseDemandJ === null ? null : baseDemandJ + refiningJ;
  if (!Number.isFinite(refiningJ) || (totalDemandJ !== null && !Number.isFinite(totalDemandJ))) {
    throw new RangeError('Refining demand exceeds the supported numerical range.');
  }
  return { refinedMass, intensityJPerKg, refiningJ, totalDemandJ };
}
