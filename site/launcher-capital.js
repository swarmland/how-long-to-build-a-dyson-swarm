import { defaultAssistedLaunchPercent } from './mercury-launch-assistance.js';

export const launcherCapitalSource = 'https://ntrs.nasa.gov/api/citations/19790024054/downloads/19790024054.pdf#page=225';
export const launcherCapitalRange = Object.freeze({ min: 0, max: 10_000_000, value: 250_000 });

function afterLauncher({ harvested, refined, slag, capital, plant }, launcher, deliveryFraction) {
  const available = Math.max(0, refined - capital - plant - launcher);
  const delivered = available * deliveryFraction;
  return { harvested, refined, slag, capital, plant, launcher, delivered, undelivered: available - delivered };
}

export function launcherCapitalTimeline(powerPlant, annualMass, {
  assistedPercent = defaultAssistedLaunchPercent, capitalMass = launcherCapitalRange.value
} = {}) {
  if (!Number.isInteger(assistedPercent) || assistedPercent < 0 || assistedPercent > 100) {
    throw new RangeError('Unsupported assisted launch percentage.');
  }
  if (!Number.isInteger(capitalMass) || capitalMass < launcherCapitalRange.min || capitalMass > launcherCapitalRange.max) {
    throw new RangeError('Unsupported launcher capital mass.');
  }
  if (powerPlant.years.length !== annualMass.length) {
    throw new RangeError('Launcher and material timelines must span the same years.');
  }

  const { areaTarget, depletionYear, deliveryFraction, filmMassPerArea } = powerPlant;
  let target = 0;
  let installedMass = 0;
  let completionYear = null;
  const years = powerPlant.years.map(({ year, annual, cumulative }) => {
    if (assistedPercent > 0 && annualMass[year].delivered > 0) target = capitalMass;
    const installedAtStart = installedMass;
    const available = Math.max(0, annual.refined - annual.capital - annual.plant);
    const investment = Math.min(available, Math.max(0, target - installedAtStart));
    installedMass += investment;
    const unmetMass = Math.max(0, target - installedMass);
    const annualMasses = afterLauncher(annual, investment, deliveryFraction);
    const cumulativeMasses = afterLauncher(cumulative, installedMass, deliveryFraction);
    const area = cumulativeMasses.delivered / filmMassPerArea;
    if (completionYear === null && area >= areaTarget) completionYear = year;
    return { year, target, installedAtStart, installedMass, unmetMass, annual: annualMasses, cumulative: cumulativeMasses, area };
  });
  return { years, areaTarget, depletionYear, completionYear, capitalMass, assistedPercent, deliveryFraction, filmMassPerArea };
}
