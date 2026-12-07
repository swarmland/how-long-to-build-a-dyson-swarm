import { specificImpulseRange, standardGravity } from './ideal-propellant.js';

export const electricStationkeepingSource = 'https://ntrs.nasa.gov/api/citations/20080010688/downloads/20080010688.pdf#page=15';
export const jetEnergySource = 'https://descanso.jpl.nasa.gov/SciTechBook/series4/Electric_Propulsion_2nd_edition.pdf#page=44';
export const electricStationkeepingIsp = Object.freeze({ ...specificImpulseRange, value: 4190 });
export const stationkeepingSystemEfficiency = 0.67;

export function stationkeepingEnergy(row, recyclingBudget, specificImpulse = electricStationkeepingIsp.value) {
  const { stationkeepingDrawKg } = row;
  const { remainingJ: availableJ, intervalSeconds } = recyclingBudget;
  if (!Number.isFinite(stationkeepingDrawKg) || stationkeepingDrawKg < 0 ||
      !Number.isFinite(availableJ) || availableJ < 0 || !Number.isFinite(intervalSeconds) || intervalSeconds < 0) {
    throw new RangeError('Expected finite nonnegative orbit propellant, available energy and duration.');
  }
  if (!Number.isFinite(specificImpulse) || specificImpulse < electricStationkeepingIsp.min ||
      specificImpulse > electricStationkeepingIsp.max) {
    throw new RangeError('Unsupported stationkeeping specific impulse.');
  }

  const exhaustSpeed = standardGravity * specificImpulse;
  const demandJ = 0.5 * stationkeepingDrawKg * exhaustSpeed ** 2 / stationkeepingSystemEfficiency;
  if (!Number.isFinite(demandJ)) throw new RangeError('Stationkeeping demand exceeds the supported numerical range.');
  const drawJ = Math.min(availableJ, demandJ);
  return {
    exhaustSpeed, availableJ, demandJ, drawJ, remainingJ: availableJ - drawJ, shortfallJ: demandJ - drawJ,
    averageDrawWatts: intervalSeconds === 0 ? 0 : drawJ / intervalSeconds
  };
}
