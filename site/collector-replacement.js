import { assumptionDefaults, auditAtYear, defaults, simulate } from './model.js';
import { idealPropellant, specificImpulseRange } from './ideal-propellant.js';
import { maxOperatingYears, modeledYearSeconds } from './energy-return.js';
import { shellCountRange, shellShading } from './shell-shading.js';
import { jetEnergyJ, thrusterEfficiencyFraction, thrusterEfficiencyRange, thrusterMassRange } from './stationkeeping-energy.js';
import { swarmTransferDefaults } from './swarm-power-transfer.js';

export const defaultCollectorLossPercent = 0.5;
export const collectorLossSource = 'https://ntrs.nasa.gov/citations/20030068268';
export const collectorRecoverySource = 'https://publications.jrc.ec.europa.eu/repository/handle/JRC100783';
export const collectorRecoveryRange = Object.freeze({ min: 0, max: 100, value: 90.8 });
export const orbitalPlantCapitalSource = 'https://ntrs.nasa.gov/api/citations/20250004020/downloads/ISM%20Portfolio%20Plan%20Baseline%20for%20Public%20Release%20R1c.pdf#page=21';
export const orbitalPlantCapitalRange = Object.freeze({ min: 0, max: 10_000_000_000, value: 150 });
export const transmitterMassSource = 'https://ntrs.nasa.gov/api/citations/19760008509/downloads/19760008509.pdf#page=127';
export const transmitterMassRange = Object.freeze({ min: 0, max: 10, value: 0.76 });

export const collectorBusSource = 'https://ntrs.nasa.gov/api/citations/19880017013/downloads/19880017013.pdf#page=62';
export const collectorBusRange = Object.freeze({ min: 0, max: 100, value: 47.5 });

export const stationkeepingSource = 'https://ntrs.nasa.gov/citations/20110008638';
export const stationkeepingRange = Object.freeze({ min: 0, max: 1000, value: 1 });

export function replacementTimeline(settings = {}, {
  lossPercent = defaultCollectorLossPercent, operatingYears = 0, recoveryPercent = 0, plantCapitalKg = 0,
  transmitterSpecificMass = 0, busPercent = 0, allocationPercent = swarmTransferDefaults.allocationPercent,
  shellCount = shellCountRange.value, stationkeepingDeltaV = 0, stationkeepingIsp = specificImpulseRange.value, thrusterSpecificMass = 0,
  thrusterEfficiencyPercent = thrusterEfficiencyRange.value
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
  if (!Number.isFinite(transmitterSpecificMass) || transmitterSpecificMass < transmitterMassRange.min ||
      transmitterSpecificMass > transmitterMassRange.max) {
    throw new RangeError('Unsupported transmitter specific mass.');
  }
  if (!Number.isFinite(busPercent) || busPercent < collectorBusRange.min || busPercent > collectorBusRange.max) {
    throw new RangeError('Collector support must be between 0% and 100%.');
  }
  if (!Number.isFinite(allocationPercent) || allocationPercent < 0 || allocationPercent > 100) {
    throw new RangeError('Expected the Mercury allocation to be between 0% and 100%.');
  }
  if (!Number.isInteger(shellCount) || shellCount < shellCountRange.min || shellCount > shellCountRange.max) {
    throw new RangeError('Unsupported collector shell count.');
  }
  if (!Number.isInteger(operatingYears) || operatingYears < 0 || operatingYears > maxOperatingYears) {
    throw new RangeError('Enter a whole number of operating years within the supported range.');
  }

  if (!Number.isFinite(stationkeepingDeltaV) || stationkeepingDeltaV < stationkeepingRange.min ||
      stationkeepingDeltaV > stationkeepingRange.max) {
    throw new RangeError('Unsupported annual stationkeeping delta-v.');
  }
  if (!Number.isFinite(thrusterSpecificMass) || thrusterSpecificMass < thrusterMassRange.min ||
      thrusterSpecificMass > thrusterMassRange.max) {
    throw new RangeError('Unsupported thruster specific mass.');
  }
  const terminalEfficiency = thrusterEfficiencyFraction(thrusterEfficiencyPercent);
  const { exhaustSpeed, propellantDryRatio } = idealPropellant(stationkeepingDeltaV, stationkeepingIsp, 1);
  const scenario = { ...defaults, ...assumptionDefaults, ...settings };
  const { model: { filmMassPerArea } } = auditAtYear(scenario, 0);
  const { years: original, areaTarget } = simulate(scenario);
  const depletionYear = original.at(-1).year;
  const lossFraction = lossPercent / 100;
  const recoveryFraction = recoveryPercent / 100;
  const busFraction = busPercent / 100;
  const years = [];
  const addsOperationalCosts = busFraction > 0 || stationkeepingDeltaV > 0;
  const cumulative = { delivered: 0, replacement: 0, plant: 0, transmitter: 0, stationkeeping: 0, thruster: 0, support: 0, expansion: 0 };
  let activeArea = 0;
  let completionYear = null;
  let capitalTargetKg = 0;
  let installedPlantKg = 0;
  let installedTransmitterKg = 0;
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
    const allocatedKW = allocationPercent === 0 ? 0 :
      shellShading(scenario.radius, previousArea, shellCount).interceptedWatts * (allocationPercent / 100) / 1000;
    const transmitterTargetKg = allocatedKW * transmitterSpecificMass;
    const openingTransmitterKg = installedTransmitterKg;
    const afterRecyclingPlantKg = newlyAvailableKg - newPlantKg;
    const newTransmitterKg = Math.min(afterRecyclingPlantKg, Math.max(0, transmitterTargetKg - openingTransmitterKg));
    installedTransmitterKg += newTransmitterKg;
    const unfundedTransmitterKg = Math.max(0, transmitterTargetKg - installedTransmitterKg);
    const openingThrusterKg = cumulative.thruster;
    const openingDryKg = previousArea * filmMassPerArea + cumulative.support + openingThrusterKg;
    const stationkeepingDemandKg = openingDryKg * propellantDryRatio;
    const afterTransmitterKg = afterRecyclingPlantKg - newTransmitterKg;
    const stationkeepingDrawKg = Math.min(afterTransmitterKg, stationkeepingDemandKg);
    const stationkeepingShortfallKg = stationkeepingDemandKg - stationkeepingDrawKg;
    const afterPropellantKg = afterTransmitterKg - stationkeepingDrawKg;
    const thrusterKW = jetEnergyJ(stationkeepingDrawKg, exhaustSpeed) / terminalEfficiency / modeledYearSeconds / 1000;
    const thrusterTargetKg = thrusterKW * thrusterSpecificMass;
    const newThrusterKg = Math.min(afterPropellantKg, Math.max(0, thrusterTargetKg - openingThrusterKg));
    const installedThrusterKg = openingThrusterKg + newThrusterKg;
    const expansionPackageKg = afterPropellantKg - newThrusterKg;
    const supportKg = expansionPackageKg * busFraction;
    const expansionKg = expansionPackageKg - supportKg;
    const installedFilmKg = !addsOperationalCosts
      ? deliveredKg - newPlantKg - newTransmitterKg + recoveredKg
      : replacementKg + recoveredKg + expansionKg;
    activeArea = previousArea - lostArea + installedFilmKg / filmMassPerArea;
    if (!addsOperationalCosts && (lossFraction === 0 || recoveryFraction === 1)) {
      activeArea = Math.max(0, grossArea - (installedPlantKg + installedTransmitterKg) / filmMassPerArea);
    } else if (recoveryFraction > 0 || installedTransmitterKg > 0 || addsOperationalCosts) {
      activeArea = Math.min(grossArea, activeArea);
    }
    if (completionYear === null && activeArea >= areaTarget) completionYear = year;
    cumulative.delivered += deliveredKg;
    cumulative.replacement += replacementKg;
    cumulative.plant += newPlantKg;
    cumulative.transmitter += newTransmitterKg;
    cumulative.stationkeeping += stationkeepingDrawKg;
    cumulative.thruster = installedThrusterKg;
    cumulative.support += supportKg;
    cumulative.expansion += expansionKg;
    years.push({
      year, previousArea, lostArea, deliveredKg, replacementNeedKg, recoveredKg, unrecoveredKg,
      replacementKg, expansionPackageKg, supportKg, expansionKg, unfundedKg, capitalTargetKg, openingPlantKg, newPlantKg, installedPlantKg,
      unfundedPlantKg, allocatedKW, transmitterTargetKg, openingTransmitterKg, newTransmitterKg,
      installedTransmitterKg, unfundedTransmitterKg, openingDryKg, stationkeepingDemandKg, stationkeepingDrawKg,
      stationkeepingShortfallKg, grossArea, activeArea, cumulative: { ...cumulative },
      thruster: { terminalKW: thrusterKW, targetKg: thrusterTargetKg, openingKg: openingThrusterKg,
        reservedKg: newThrusterKg, installedKg: installedThrusterKg, unfundedKg: Math.max(0, thrusterTargetKg - installedThrusterKg) }
    });
  }
  return { years, depletionYear, completionYear, areaTarget, filmMassPerArea, lossFraction, recoveryPercent, plantCapitalKg, transmitterSpecificMass, busPercent, allocationPercent, shellCount,
    stationkeepingDeltaV, stationkeepingIsp, thrusterSpecificMass, terminalEfficiency, stationkeepingExhaustSpeed: exhaustSpeed, stationkeepingPropellantRatio: propellantDryRatio };
}
