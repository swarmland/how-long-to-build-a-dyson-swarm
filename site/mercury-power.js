import { modeledYearSeconds } from './energy-return.js';
import { mercurySurfaceEscape } from './mercury-escape.js';
import { nominalSolarLuminosity, orbitalEnvironment } from './model.js';

export const projectedSolarAreaSource = 'https://ntrs.nasa.gov/api/citations/19960044619/downloads/19960044619.pdf#page=21';
export const petawatt = 1e15;
export const beamedPowerRange = Object.freeze({ min: 0, max: 1000, value: 0 });

const mercuryIrradiance = orbitalEnvironment().incidentIrradiance;

export function mercuryProcessPower(years, year, receivedPowerPW = beamedPowerRange.value, demandJ = null, swarmReceivedW = 0) {
  if (!Number.isInteger(year) || year < 0 || year >= years.length) {
    throw new RangeError('Select a modeled year between zero and depletion.');
  }
  if (!Number.isFinite(receivedPowerPW) || receivedPowerPW < beamedPowerRange.min || receivedPowerPW > beamedPowerRange.max) {
    throw new RangeError('Unsupported received beamed power in petawatts.');
  }
  if (!Number.isFinite(swarmReceivedW) || swarmReceivedW < 0 || swarmReceivedW > nominalSolarLuminosity) {
    throw new RangeError('Unsupported received swarm power in watts.');
  }
  if (demandJ !== null && (!Number.isFinite(demandJ) || demandJ < 0)) {
    throw new RangeError('Expected nonnegative finite process demand.');
  }

  const priorHarvest = years[Math.max(0, year - 1)].harvested;
  const { radius: priorRadius } = mercurySurfaceEscape(priorHarvest);
  const diskArea = Math.PI * priorRadius ** 2;
  const solarCeilingW = diskArea * mercuryIrradiance;
  const beamedPowerW = receivedPowerPW * petawatt;
  const intervalSeconds = year === 0 ? 0 : modeledYearSeconds;
  const availableJ = (solarCeilingW + beamedPowerW + swarmReceivedW) * intervalSeconds;
  const shortfallJ = demandJ === null ? null : Math.max(0, demandJ - availableJ);
  const supportedFraction = demandJ === null ? null : demandJ === 0 ? 1 : Math.min(1, availableJ / demandJ);
  return {
    priorHarvest, priorRadius, diskArea, irradiance: mercuryIrradiance, solarCeilingW,
    beamedPowerW, swarmReceivedW, intervalSeconds, availableJ, demandJ, shortfallJ, supportedFraction
  };
}
