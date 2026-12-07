import { joulesPerKilowattHour } from './refining-energy.js';

export const capitalRecyclingEnergySource = 'https://publications.jrc.ec.europa.eu/repository/bitstream/JRC134682/JRC134682_01.pdf#page=82';
export const capitalRecyclingEnergyRange = Object.freeze({ min: 0, max: 25, value: 1.202 });

export function capitalRecyclingDemand(recoveredMass, intensityKWhPerKg = capitalRecyclingEnergyRange.value, baseDemandJ = null) {
  if (!Number.isFinite(recoveredMass) || recoveredMass < 0) {
    throw new RangeError('Expected a nonnegative finite recovered equipment mass.');
  }
  if (!Number.isFinite(intensityKWhPerKg) ||
      intensityKWhPerKg < capitalRecyclingEnergyRange.min || intensityKWhPerKg > capitalRecyclingEnergyRange.max) {
    throw new RangeError('Unsupported capital recycling energy intensity.');
  }
  if (baseDemandJ !== null && (!Number.isFinite(baseDemandJ) || baseDemandJ < 0)) {
    throw new RangeError('Expected a nonnegative finite process demand.');
  }

  const intensityJPerKg = intensityKWhPerKg * joulesPerKilowattHour;
  const recyclingJ = recoveredMass * intensityJPerKg;
  const totalDemandJ = baseDemandJ === null ? null : baseDemandJ + recyclingJ;
  if (!Number.isFinite(recyclingJ) || (totalDemandJ !== null && !Number.isFinite(totalDemandJ))) {
    throw new RangeError('Recycling energy demand exceeds the supported numerical range.');
  }
  return { recoveredMass, intensityKWhPerKg, intensityJPerKg, recyclingJ, baseDemandJ, totalDemandJ };
}
