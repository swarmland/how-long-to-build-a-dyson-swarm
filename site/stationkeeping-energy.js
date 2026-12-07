import { specificImpulseRange, standardGravity } from './ideal-propellant.js';

export const electricStationkeepingSource = 'https://ntrs.nasa.gov/api/citations/20080010688/downloads/20080010688.pdf#page=15';
export const jetEnergySource = 'https://descanso.jpl.nasa.gov/SciTechBook/series4/Electric_Propulsion_2nd_edition.pdf#page=44';
export const electricStationkeepingIsp = Object.freeze({ ...specificImpulseRange, value: 4190 });
export const stationkeepingSystemEfficiency = 0.67;
export const thrusterMassSource = 'https://ntrs.nasa.gov/api/citations/20080012739/downloads/20080012739.pdf#page=7';
export const thrusterMassRange = Object.freeze({ min: 0, max: 10000, value: 1.86 });
export const thrusterEfficiencyRange = Object.freeze({ min: 1, max: 100, value: 71 });
export const thrusterEfficiency = thrusterEfficiencyRange.value / 100;
const upstreamEfficiency = stationkeepingSystemEfficiency / thrusterEfficiency;

export function thrusterEfficiencyFraction(percent) {
  if (!Number.isFinite(percent) || percent < thrusterEfficiencyRange.min || percent > thrusterEfficiencyRange.max) {
    throw new RangeError('Thruster efficiency must be between 1% and 100%.');
  }
  return percent / 100;
}

export function jetEnergyJ(propellantKg, exhaustSpeed) {
  return 0.5 * propellantKg * exhaustSpeed ** 2;
}

export function stationkeepingEnergy(row, recyclingBudget, specificImpulse = electricStationkeepingIsp.value,
  efficiencyPercent = thrusterEfficiencyRange.value) {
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

  const efficiency = thrusterEfficiencyFraction(efficiencyPercent);
  const systemEfficiency = stationkeepingSystemEfficiency * (efficiency / thrusterEfficiency);
  const exhaustSpeed = standardGravity * specificImpulse;
  const demandJ = jetEnergyJ(stationkeepingDrawKg, exhaustSpeed) / systemEfficiency;
  if (!Number.isFinite(demandJ)) throw new RangeError('Stationkeeping demand exceeds the supported numerical range.');
  const drawJ = Math.min(availableJ, demandJ);
  const terminalJ = drawJ * upstreamEfficiency;
  const usefulJetJ = terminalJ * efficiency;
  const thrusterHeatJ = terminalJ - usefulJetJ;
  const processingHeatJ = drawJ - terminalJ;
  const heatJ = thrusterHeatJ + processingHeatJ;
  return {
    exhaustSpeed, upstreamEfficiency, systemEfficiency, efficiency, availableJ, demandJ, drawJ,
    remainingJ: availableJ - drawJ, shortfallJ: demandJ - drawJ,
    terminalJ, usefulJetJ, thrusterHeatJ, processingHeatJ, heatJ,
    averageHeatWatts: intervalSeconds === 0 ? 0 : heatJ / intervalSeconds,
    averageDrawWatts: intervalSeconds === 0 ? 0 : drawJ / intervalSeconds
  };
}
