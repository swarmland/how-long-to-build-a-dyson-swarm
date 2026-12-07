import { assumptionDefaults, auditAtYear, defaults, simulate } from './model.js';
import { maxOperatingYears } from './energy-return.js';

export const defaultCollectorLossPercent = 0.5;
export const collectorLossSource = 'https://ntrs.nasa.gov/citations/20030068268';
export const collectorRecoverySource = 'https://publications.jrc.ec.europa.eu/repository/handle/JRC100783';
export const collectorRecoveryRange = Object.freeze({ min: 0, max: 100, value: 90.8 });
export const orbitalPlantCapitalSource = 'https://ntrs.nasa.gov/api/citations/20250004020/downloads/ISM%20Portfolio%20Plan%20Baseline%20for%20Public%20Release%20R1c.pdf#page=21';
export const orbitalPlantCapitalRange = Object.freeze({ min: 0, max: 10_000_000_000, value: 150 });

export function replacementTimeline(settings = {}, {
  lossPercent = defaultCollectorLossPercent, operatingYears = 0, recoveryPercent = 0, plantCapitalKg = 0
} = {}) {
  if (!Number.isFinite(lossPercent) || lossPercent < 0 || lossPercent > 100) {
    throw new RangeError('Collector loss must be between 0% and 100%.');
  }
  if (!Number.isFinite(recoveryPercent) || recoveryPercent < collectorRecoveryRange.min || recoveryPercent > collectorRecoveryRange.max) {
    throw new RangeError('Collector film recovery must be between 0% and 100%.');
  }
  if (!Number.isSafeInteger(plantCapitalKg) || plantCapitalKg < orbitalPlantCapitalRange.min ||
      plantCapitalKg > orbitalPlantCapitalRange.max) {
    throw new RangeError('Unsupported orbital recycling plant mass.');
  }
  if (!Number.isInteger(operatingYears) || operatingYears < 0 || operatingYears > maxOperatingYears) {
    throw new RangeError('Enter a whole number of operating years within the supported range.');
  }

  const scenario = { ...defaults, ...assumptionDefaults, ...settings };
  const { model: { filmMassPerArea } } = auditAtYear(scenario, 0);
  const { years: original, areaTarget } = simulate(scenario);
  const depletionYear = original.at(-1).year;
  const lossFraction = lossPercent / 100;
  const recoveryFraction = recoveryPercent / 100;
  const years = [];
  let activeArea = 0;
  let completionYear = null;
  let capitalTargetKg = 0;
  let installedPlantKg = 0;
  for (let year = 0; year <= depletionYear + operatingYears; year++) {
    const grossArea = original[Math.min(year, depletionYear)].area;
    const previousArea = activeArea;
    const lostArea = previousArea * lossFraction;
    const deliveredKg = year > 0 && year <= depletionYear
      ? original[year].launched - original[year - 1].launched
      : 0;
    const replacementNeedKg = lostArea * filmMassPerArea;
    const recoveredKg = replacementNeedKg * recoveryFraction;
    const unrecoveredKg = replacementNeedKg - recoveredKg;
    const replacementKg = Math.min(deliveredKg, unrecoveredKg);
    const unfundedKg = unrecoveredKg - replacementKg;
    if (recoveredKg > 0) capitalTargetKg = plantCapitalKg;
    const openingPlantKg = installedPlantKg;
    const newlyAvailableKg = deliveredKg - replacementKg;
    const newPlantKg = Math.min(newlyAvailableKg, Math.max(0, capitalTargetKg - openingPlantKg));
    installedPlantKg += newPlantKg;
    const unfundedPlantKg = Math.max(0, capitalTargetKg - installedPlantKg);
    const expansionKg = newlyAvailableKg - newPlantKg;
    activeArea = previousArea - lostArea + (deliveredKg - newPlantKg + recoveredKg) / filmMassPerArea;
    if (lossFraction === 0 || recoveryFraction === 1) {
      activeArea = Math.max(0, grossArea - installedPlantKg / filmMassPerArea);
    } else if (recoveryFraction > 0) {
      activeArea = Math.min(grossArea, activeArea);
    }
    if (completionYear === null && activeArea >= areaTarget) completionYear = year;
    years.push({
      year, previousArea, lostArea, deliveredKg, replacementNeedKg, recoveredKg, unrecoveredKg,
      replacementKg, expansionKg, unfundedKg, capitalTargetKg, openingPlantKg, newPlantKg, installedPlantKg,
      unfundedPlantKg, grossArea, activeArea
    });
  }
  return { years, depletionYear, completionYear, areaTarget, filmMassPerArea, lossFraction, recoveryPercent, plantCapitalKg };
}
