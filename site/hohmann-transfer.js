import { orbitalEnvironment } from './model.js';

export const nominalSolarMassParameter = 1.3271244e20;
export const hohmannEquationSource = 'https://spsweb.fltops.jpl.nasa.gov/portaldataops/mpg/MPG_Docs/MPG%20Book/Release/Chapter7-OrbitalMechanics.pdf#page=41';

const departureRadius = orbitalEnvironment().orbitalRadiusMeters;

export function hohmannTransfer(radius) {
  const { orbitalRadiusMeters: arrivalRadius } = orbitalEnvironment(radius);
  const semimajorAxis = (departureRadius + arrivalRadius) / 2;
  const circularDeparture = Math.sqrt(nominalSolarMassParameter / departureRadius);
  const circularArrival = Math.sqrt(nominalSolarMassParameter / arrivalRadius);
  const transferDeparture = circularDeparture * Math.sqrt(2 - departureRadius / semimajorAxis);
  const transferArrival = circularArrival * Math.sqrt(2 - arrivalRadius / semimajorAxis);
  const departureDeltaV = transferDeparture - circularDeparture;
  const arrivalDeltaV = circularArrival - transferArrival;
  const totalDeltaV = Math.abs(departureDeltaV) + Math.abs(arrivalDeltaV);
  const departureEnergyChange = departureDeltaV * (transferDeparture + circularDeparture) / 2;
  const arrivalEnergyChange = arrivalDeltaV * (circularArrival + transferArrival) / 2;
  const specificEnergyChange = nominalSolarMassParameter * (arrivalRadius - departureRadius) /
    (2 * departureRadius * arrivalRadius);
  return {
    departureRadius, arrivalRadius, semimajorAxis,
    circularDeparture, circularArrival, transferDeparture, transferArrival,
    departureDeltaV, arrivalDeltaV, totalDeltaV,
    departureEnergyChange, arrivalEnergyChange, specificEnergyChange
  };
}
