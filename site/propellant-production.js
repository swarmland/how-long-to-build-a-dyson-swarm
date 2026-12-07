import { joulesPerKilowattHour } from './refining-energy.js';

export const propellantProductionSource = 'https://www.energy.gov/cmei/fuels/technical-targets-proton-exchange-membrane-electrolysis';
export const propellantProductionRange = Object.freeze({ min: 0, max: 200, value: 55 });

export function propellantProductionDemand(propellantMass, intensityKWhPerKg = propellantProductionRange.value, baseDemandJ = null) {
  if (!Number.isFinite(propellantMass) || propellantMass < 0) {
    throw new RangeError('Expected nonnegative finite consumed propellant mass.');
  }
  if (!Number.isFinite(intensityKWhPerKg) ||
      intensityKWhPerKg < propellantProductionRange.min || intensityKWhPerKg > propellantProductionRange.max) {
    throw new RangeError('Unsupported propellant production intensity.');
  }
  if (baseDemandJ !== null && (!Number.isFinite(baseDemandJ) || baseDemandJ < 0)) {
    throw new RangeError('Expected nonnegative finite process demand.');
  }

  const intensityJPerKg = intensityKWhPerKg * joulesPerKilowattHour;
  const productionJ = propellantMass * intensityJPerKg;
  const totalDemandJ = baseDemandJ === null ? null : baseDemandJ + productionJ;
  if (!Number.isFinite(productionJ) || (totalDemandJ !== null && !Number.isFinite(totalDemandJ))) {
    throw new RangeError('Propellant production demand exceeds numerical range.');
  }
  return { propellantMass, intensityKWhPerKg, intensityJPerKg, productionJ, totalDemandJ };
}
