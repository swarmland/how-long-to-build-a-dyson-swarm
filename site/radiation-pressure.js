import { nominalSolarMassParameter } from './hohmann-transfer.js';
import { nominalSolarLuminosity, orbitalEnvironment } from './model.js';

export const radiationPressureSource = 'https://ntrs.nasa.gov/citations/19790070469';
export const radiationMomentumSource = 'https://ntrs.nasa.gov/api/citations/20190002468/downloads/20190002468.pdf#page=3';
export const speedOfLightSource = 'https://physics.nist.gov/cuu/pdf/wallet_2022.pdf#page=1';
export const speedOfLight = 299_792_458;
export const circularReleaseBeta = 0.5;

const absorbingSheetMassScale = nominalSolarLuminosity / (4 * Math.PI * speedOfLight * nominalSolarMassParameter);
export const criticalArealMass = absorbingSheetMassScale / circularReleaseBeta;

export function radiationPressure(radius, filmMassPerArea) {
  if (!Number.isFinite(filmMassPerArea) || filmMassPerArea <= 0) {
    throw new RangeError('Expected positive finite collector film mass per area');
  }
  const { orbitalRadiusMeters, incidentIrradiance } = orbitalEnvironment(radius);
  const pressure = incidentIrradiance / speedOfLight;
  const radiationAcceleration = pressure / filmMassPerArea;
  const solarGravity = nominalSolarMassParameter / orbitalRadiusMeters ** 2;
  // Both accelerations scale as 1/r², so beta is independent of radius.
  const beta = absorbingSheetMassScale / filmMassPerArea;
  const releaseSpecificEnergy = (beta - circularReleaseBeta) * nominalSolarMassParameter / orbitalRadiusMeters;
  const releaseStatus = beta === circularReleaseBeta ? 'marginal' : beta < circularReleaseBeta ? 'bound' : 'unbound';
  return { pressure, radiationAcceleration, solarGravity, beta, releaseSpecificEnergy, releaseStatus };
}
