import { capitalRecyclingDemand } from './capital-recycling-energy.js';
import { modeledYearSeconds } from './energy-return.js';

export const radiatorCapitalSource = 'https://ntrs.nasa.gov/api/citations/20230014839/downloads/H2%20Liq%20Pres_v1.pdf#page=12';
export const radiatorCapitalRange = Object.freeze({ min: 0, max: 250, value: 3.9 });

function remainingRefined({ refined, capital, plant, launcher, replacement, receiver }) {
  return Math.max(0, refined - capital - plant - launcher - replacement - receiver);
}

function afterRadiator(mass, radiator, deliveryFraction) {
  const remaining = Math.max(0, remainingRefined(mass) - radiator);
  const delivered = remaining * deliveryFraction;
  return { ...mass, radiator, delivered, undelivered: remaining - delivered };
}

export function radiatorCapitalTimeline(receiverBudget, powerPlant, equipment, {
  specificMass = radiatorCapitalRange.value, recyclingIntensity
} = {}) {
  if (!Number.isFinite(specificMass) || specificMass < radiatorCapitalRange.min || specificMass > radiatorCapitalRange.max) {
    throw new RangeError('Unsupported radiator specific mass.');
  }
  if (receiverBudget.years.length !== powerPlant.years.length || receiverBudget.years.length !== equipment.years.length) {
    throw new RangeError('Radiator, power and material timelines must span the same years.');
  }
  const { areaTarget, depletionYear, deliveryFraction, filmMassPerArea } = receiverBudget;
  let installedMass = 0;
  let completionYear = null;
  const years = receiverBudget.years.map(({ year, annual, cumulative }) => {
    const { totalDemandJ: heatJ } = capitalRecyclingDemand(equipment.years[year].recovery.recovered,
      recyclingIntensity, powerPlant.years[year].demandJ);
    const thermalKW = heatJ === null ? null : year === 0 ? 0 : heatJ / (modeledYearSeconds * 1000);
    const requiredMass = thermalKW === null ? null : thermalKW * specificMass;
    const installedAtStart = installedMass;
    const available = remainingRefined(annual);
    const newRadiator = requiredMass === null ? 0 : Math.min(available, Math.max(0, requiredMass - installedAtStart));
    installedMass += newRadiator;
    const unmetMass = requiredMass === null ? null : Math.max(0, requiredMass - installedMass);
    const annualMass = afterRadiator(annual, newRadiator, deliveryFraction);
    const cumulativeMass = afterRadiator(cumulative, installedMass, deliveryFraction);
    const area = cumulativeMass.delivered / filmMassPerArea;
    if (completionYear === null && area >= areaTarget) completionYear = year;
    return { year, heatJ, thermalKW, requiredMass, installedAtStart, installedMass, unmetMass,
      annual: annualMass, cumulative: cumulativeMass, area };
  });
  return { years, specificMass, areaTarget, depletionYear, completionYear };
}
