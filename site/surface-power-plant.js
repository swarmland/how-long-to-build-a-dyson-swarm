import { modeledYearSeconds } from './energy-return.js';
import { flowAtYear } from './process-flows.js';
import { propellantProductionDemand } from './propellant-production.js';
import { refiningEnergyDemand } from './refining-energy.js';

export const surfacePlantSource = 'https://www.nasa.gov/centers-and-facilities/glenn/nasas-fission-surface-power-project-energizes-lunar-exploration/';
export const surfacePlantMassRange = Object.freeze({ min: 0, max: 5000, value: 150 });

function afterPlant({ harvested, refined, slag, capital }, plant, deliveryFraction) {
  const available = Math.max(0, refined - capital - plant);
  const delivered = available * deliveryFraction;
  return { harvested, refined, slag, capital, plant, delivered, undelivered: available - delivered };
}

function annualDemand(annualMass, year, row, usableOrePercent, propellant, miningJoulesPerKg,
  deliveryJoulesPerKg, refiningIntensity, propellantProductionIntensity) {
  try {
    const baseDemand = flowAtYear(annualMass, year, { miningJoulesPerKg, deliveryJoulesPerKg }).energy?.total ?? null;
    const refining = refiningEnergyDemand(row.annual.harvested, usableOrePercent, refiningIntensity, baseDemand);
    return propellantProductionDemand(propellant, propellantProductionIntensity, refining.totalDemandJ).totalDemandJ;
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return null;
  }
}

export function surfacePowerPlantTimeline(factory, annualMass, slag, {
  miningJoulesPerKg = null, deliveryJoulesPerKg = null, refiningIntensity,
  propellantProductionIntensity, specificMass = surfacePlantMassRange.value
} = {}) {
  if (!Number.isFinite(specificMass) || specificMass < surfacePlantMassRange.min || specificMass > surfacePlantMassRange.max) {
    throw new RangeError('Unsupported surface plant mass per kW.');
  }
  if (factory.years.length !== annualMass.length || factory.years.length !== slag.years.length) {
    throw new RangeError('Power and material timelines must span the same years.');
  }

  let installedMass = 0;
  let completionYear = null;
  const years = factory.years.map(row => {
    const year = row.year;
    const demandJ = annualDemand(annualMass, year, row, factory.usableOrePercent, slag.years[year].annual.propellant,
      miningJoulesPerKg, deliveryJoulesPerKg, refiningIntensity, propellantProductionIntensity);
    const averageKW = demandJ === null ? null : year === 0 ? 0 : demandJ / (modeledYearSeconds * 1000);
    const requiredMass = averageKW === null ? null : averageKW * specificMass;
    const installedAtStart = installedMass;
    const available = Math.max(0, row.annual.refined - row.annual.capital);
    const newPlant = requiredMass === null ? 0 : Math.min(available, Math.max(0, requiredMass - installedAtStart));
    installedMass += newPlant;
    const unmetMass = requiredMass === null ? null : Math.max(0, requiredMass - installedMass);
    const annual = afterPlant(row.annual, newPlant, factory.deliveryFraction);
    const cumulative = afterPlant(row.cumulative, installedMass, factory.deliveryFraction);
    const area = cumulative.delivered / factory.filmMassPerArea;
    if (completionYear === null && area >= factory.areaTarget) completionYear = year;
    return { year, demandJ, averageKW, requiredMass, installedAtStart, installedMass, unmetMass, annual, cumulative, area };
  });
  return { years, areaTarget: factory.areaTarget, depletionYear: factory.depletionYear, completionYear, specificMass,
    deliveryFraction: factory.deliveryFraction, filmMassPerArea: factory.filmMassPerArea };
}
