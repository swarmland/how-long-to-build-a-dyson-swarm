import { assumptionDefaults, auditAtYear, defaults, simulate } from './model.js';
import { maxOperatingYears } from './energy-return.js';

export const defaultCollectorLossPercent = 0.5;
export const collectorLossSource = 'https://ntrs.nasa.gov/citations/20030068268';

export function replacementTimeline(settings = {}, {
  lossPercent = defaultCollectorLossPercent, operatingYears = 0
} = {}) {
  if (!Number.isFinite(lossPercent) || lossPercent < 0 || lossPercent > 100) {
    throw new RangeError('Collector loss must be between 0% and 100%.');
  }
  if (!Number.isInteger(operatingYears) || operatingYears < 0 || operatingYears > maxOperatingYears) {
    throw new RangeError('Enter a whole number of operating years within the supported range.');
  }

  const scenario = { ...defaults, ...assumptionDefaults, ...settings };
  const { model: { filmMassPerArea } } = auditAtYear(scenario, 0);
  const { years: original, areaTarget } = simulate(scenario);
  const depletionYear = original.at(-1).year;
  const lossFraction = lossPercent / 100;
  const years = [];
  let activeArea = 0;
  let completionYear = null;
  for (let year = 0; year <= depletionYear + operatingYears; year++) {
    const grossArea = original[Math.min(year, depletionYear)].area;
    const previousArea = activeArea;
    const lostArea = previousArea * lossFraction;
    const deliveredKg = year > 0 && year <= depletionYear
      ? original[year].launched - original[year - 1].launched
      : 0;
    const replacementNeedKg = lostArea * filmMassPerArea;
    const replacementKg = Math.min(deliveredKg, replacementNeedKg);
    const expansionKg = deliveredKg - replacementKg;
    activeArea = lossFraction === 0 ? grossArea : previousArea - lostArea + deliveredKg / filmMassPerArea;
    if (completionYear === null && activeArea >= areaTarget) completionYear = year;
    years.push({ year, previousArea, lostArea, deliveredKg, replacementNeedKg, replacementKg, expansionKg, grossArea, activeArea });
  }
  return { years, depletionYear, completionYear, areaTarget, filmMassPerArea, lossFraction };
}
