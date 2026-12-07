import { shellShading } from './shell-shading.js';

export const swarmTransferSource = 'https://ntrs.nasa.gov/citations/20230018600';
export const swarmTransferDefaults = Object.freeze({ allocationPercent: 0, efficiencyPercent: 100 });

export function swarmPowerTransfer(years, year, radius, shellCount, {
  allocationPercent = swarmTransferDefaults.allocationPercent,
  efficiencyPercent = swarmTransferDefaults.efficiencyPercent
} = {}) {
  if (!Number.isInteger(year) || year < 0 || year >= years.length) {
    throw new RangeError('Select a modeled year between zero and depletion.');
  }
  for (const value of [allocationPercent, efficiencyPercent]) {
    if (!Number.isFinite(value) || value < 0 || value > 100) {
      throw new RangeError('Expected transfer percentages between 0 and 100.');
    }
  }

  const startArea = years[Math.max(0, year - 1)].area;
  const { interceptedWatts } = shellShading(radius, startArea, shellCount);
  const allocatedWatts = interceptedWatts * (allocationPercent / 100);
  const receivedWatts = allocatedWatts * (efficiencyPercent / 100);
  return {
    startArea, interceptedWatts, allocatedWatts, receivedWatts,
    lossWatts: allocatedWatts - receivedWatts,
    unallocatedWatts: interceptedWatts - allocatedWatts
  };
}
