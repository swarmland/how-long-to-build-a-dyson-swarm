import { modeledYearSeconds } from './energy-return.js';
import { joulesPerKilowattHour } from './refining-energy.js';
import { shellCountRange, shellShading } from './shell-shading.js';
import { swarmTransferDefaults } from './swarm-power-transfer.js';

export const collectorEnergySource = 'https://iris.polito.it/retrieve/handle/11583/2677880/158231/2016_SolarCells_Latunussa%20et%20al.pdf#page=8';
export const collectorEnergyRange = Object.freeze({ min: 0, max: 25, value: 0.125 });

export function collectorRecyclingEnergy(row, radius, {
  shellCount = shellCountRange.value, allocationPercent = swarmTransferDefaults.allocationPercent,
  intensityKWhPerKg = collectorEnergyRange.value
} = {}) {
  if (!Number.isInteger(row.year) || row.year < 0 || !Number.isFinite(row.recoveredKg) || row.recoveredKg < 0) {
    throw new RangeError('Expected a modeled year and finite nonnegative recovered film mass.');
  }
  if (!Number.isFinite(intensityKWhPerKg) || intensityKWhPerKg < collectorEnergyRange.min ||
      intensityKWhPerKg > collectorEnergyRange.max) {
    throw new RangeError('Unsupported collector recycling energy intensity.');
  }
  if (!Number.isFinite(allocationPercent) || allocationPercent < 0 || allocationPercent > 100) {
    throw new RangeError('Expected the Mercury allocation to be between 0% and 100%.');
  }

  const intervalSeconds = row.year === 0 ? 0 : modeledYearSeconds;
  const { interceptedWatts } = shellShading(radius, row.previousArea, shellCount);
  const interceptedJ = interceptedWatts * intervalSeconds;
  const mercuryJ = interceptedJ * (allocationPercent / 100);
  const localJ = interceptedJ - mercuryJ;
  const intensityJPerKg = intensityKWhPerKg * joulesPerKilowattHour;
  const demandJ = row.recoveredKg * intensityJPerKg;
  if (!Number.isFinite(demandJ)) throw new RangeError('Collector recycling demand exceeds the supported numerical range.');
  const drawJ = Math.min(localJ, demandJ);
  return {
    intensityKWhPerKg, intensityJPerKg, intervalSeconds, interceptedWatts, interceptedJ, mercuryJ, localJ,
    demandJ, drawJ, remainingJ: localJ - drawJ, shortfallJ: demandJ - drawJ, allocationPercent, shellCount
  };
}
