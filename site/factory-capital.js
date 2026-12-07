import { assumptionDefaults, auditAtYear, defaults } from './model.js';
import { defaultUsableOrePercent, oreRefiningTimeline } from './ore-refining.js';

export const factoryCapitalSource = 'https://ntrs.nasa.gov/citations/20205008294';
export const factoryCapitalRange = Object.freeze({ min: 0, max: 100, value: 0.84 });

function afterCapital({ harvested, refined, slag }, capital, deliveryFraction) {
  const availableRefined = Math.max(0, refined - capital);
  const delivered = availableRefined * deliveryFraction;
  return { harvested, refined, slag, capital, delivered, undelivered: availableRefined - delivered };
}

export function factoryCapitalTimeline(settings = {}, usableOrePercent = defaultUsableOrePercent,
  capitalRatio = factoryCapitalRange.value) {
  if (!Number.isFinite(capitalRatio) || capitalRatio < factoryCapitalRange.min || capitalRatio > factoryCapitalRange.max) {
    throw new RangeError('Unsupported factory capital ratio.');
  }

  const scenario = { ...defaults, ...assumptionDefaults, ...settings };
  const refining = oreRefiningTimeline(scenario, usableOrePercent);
  const { model: { initialRate, deliveryFraction, filmMassPerArea } } = auditAtYear(scenario, 0);
  const seedCapital = capitalRatio * initialRate * (usableOrePercent / 100);
  let invested = 0;
  let completionYear = null;
  const years = refining.years.map(row => {
    const requiredCapital = capitalRatio * row.annual.refined;
    const installedAtStart = seedCapital + invested;
    const newCapital = Math.min(row.annual.refined, Math.max(0, requiredCapital - installedAtStart));
    invested += newCapital;
    const installedCapital = seedCapital + invested;
    const unmetCapital = Math.max(0, requiredCapital - installedCapital);
    const annual = afterCapital(row.annual, newCapital, deliveryFraction);
    const cumulative = afterCapital(row.cumulative, invested, deliveryFraction);
    const area = cumulative.delivered / filmMassPerArea;
    if (completionYear === null && area >= refining.areaTarget) completionYear = row.year;
    return { year: row.year, annual, cumulative, requiredCapital, installedAtStart, installedCapital, unmetCapital, area };
  });
  return { ...refining, years, completionYear, seedCapital, capitalRatio, filmMassPerArea, deliveryFraction };
}
