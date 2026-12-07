import { beamedPowerRange, petawatt } from './mercury-power.js';
import { swarmPowerTransfer } from './swarm-power-transfer.js';

export const rectennaCapitalSource = 'https://ntrs.nasa.gov/citations/19940006885';
export const rectennaCapitalRange = Object.freeze({ min: 0, max: 10, value: 1 });

function remainingRefined({ refined, capital, plant, launcher, replacement }) {
  return Math.max(0, refined - capital - plant - launcher - replacement);
}

function afterReceiver(mass, receiver, deliveryFraction) {
  const remaining = Math.max(0, remainingRefined(mass) - receiver);
  const delivered = remaining * deliveryFraction;
  return { ...mass, receiver, delivered, undelivered: remaining - delivered };
}

export function rectennaCapitalTimeline(equipment, orbitalYears, radius, {
  shellCount, allocationPercent, efficiencyPercent, beamedPowerPW = beamedPowerRange.value,
  specificMass = rectennaCapitalRange.value
} = {}) {
  if (!Number.isFinite(specificMass) || specificMass < rectennaCapitalRange.min || specificMass > rectennaCapitalRange.max) {
    throw new RangeError('Unsupported rectenna specific mass.');
  }
  if (!Number.isFinite(beamedPowerPW) || beamedPowerPW < beamedPowerRange.min || beamedPowerPW > beamedPowerRange.max) {
    throw new RangeError('Unsupported received power in petawatts.');
  }
  if (equipment.years.length !== orbitalYears.length) {
    throw new RangeError('Receiver and material timelines must span the same years.');
  }

  const { areaTarget, depletionYear, deliveryFraction, filmMassPerArea } = equipment;
  let installedMass = 0;
  let completionYear = null;
  const years = equipment.years.map(({ year, annual, cumulative }) => {
    const { receivedWatts } = swarmPowerTransfer(orbitalYears, year, radius, shellCount, { allocationPercent, efficiencyPercent });
    const independentWatts = year === 0 ? 0 : beamedPowerPW * petawatt;
    const swarmWatts = year === 0 ? 0 : receivedWatts;
    const receivedKW = (independentWatts + swarmWatts) / 1000;
    const requiredMass = receivedKW * specificMass;
    const installedAtStart = installedMass;
    const newReceiver = Math.min(remainingRefined(annual), Math.max(0, requiredMass - installedAtStart));
    installedMass += newReceiver;
    const unmetMass = Math.max(0, requiredMass - installedMass);
    const annualMass = afterReceiver(annual, newReceiver, deliveryFraction);
    const cumulativeMass = afterReceiver(cumulative, installedMass, deliveryFraction);
    const area = cumulativeMass.delivered / filmMassPerArea;
    if (completionYear === null && area >= areaTarget) completionYear = year;
    return { year, independentWatts, swarmWatts, receivedKW, requiredMass, installedAtStart, installedMass, unmetMass,
      annual: annualMass, cumulative: cumulativeMass, area };
  });
  return { years, specificMass, areaTarget, depletionYear, completionYear, deliveryFraction, filmMassPerArea };
}
