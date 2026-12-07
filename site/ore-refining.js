import { assumptionDefaults, auditAtYear, defaults, simulate } from './model.js';

export const defaultUsableOrePercent = 7.1;
export const usableOreSource = 'https://doi.org/10.1029/2012JE004178';

function splitOre(harvested, usableFraction, deliveryFraction) {
  const refined = harvested * usableFraction;
  const slag = harvested - refined;
  const delivered = refined * deliveryFraction;
  return { harvested, refined, slag, delivered, undelivered: refined - delivered };
}

export function oreRefiningTimeline(settings = {}, usableOrePercent = defaultUsableOrePercent) {
  if (!Number.isFinite(usableOrePercent) || usableOrePercent < 0 || usableOrePercent > 100) {
    throw new RangeError('Usable ore must be between 0% and 100% by mass.');
  }
  const scenario = { ...defaults, ...assumptionDefaults, ...settings };
  const { model: { filmMassPerArea, deliveryFraction } } = auditAtYear(scenario, 0);
  const { years: source, areaTarget } = simulate(scenario);
  const usableFraction = usableOrePercent / 100;
  let completionYear = null;
  let priorHarvest = 0;
  const years = source.map(({ year, harvested }) => {
    const annual = splitOre(harvested - priorHarvest, usableFraction, deliveryFraction);
    priorHarvest = harvested;
    const cumulative = splitOre(harvested, usableFraction, deliveryFraction);
    const area = cumulative.delivered / filmMassPerArea;
    if (completionYear === null && area >= areaTarget) completionYear = year;
    return { year, annual, cumulative, area };
  });

  return { years, areaTarget, depletionYear: years.at(-1).year, completionYear, usableOrePercent };
}
