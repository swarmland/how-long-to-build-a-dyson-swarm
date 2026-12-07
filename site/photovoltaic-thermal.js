import { orbitalEnvironment } from './model.js';

export const nasaThermalBalanceSource = 'https://www.nasa.gov/wp-content/uploads/2026/05/7-soa-thermal-2026-final.pdf#page=4';
export const pvwattsTemperatureSource = 'https://www.nrel.gov/docs/fy14osti/62641.pdf#page=12';
export const stefanBoltzmannSource = 'https://physics.nist.gov/cuu/pdf/wallet_2022.pdf#page=1';
export const photovoltaicThermalDefaults = Object.freeze({
  heatAbsorptance: 0.70,
  emissivity: 0.85,
  radiatingFaces: 2,
  stefanBoltzmann: 5.670374419e-8,
  referenceTemperatureK: 298.15,
  coefficientPercentPerK: -0.40
});

export function validPvTemperatureCoefficient(value) {
  return Number.isFinite(value) && value >= -1 && value <= 0 && Number(value.toFixed(2)) === value;
}

export function photovoltaicThermal(radius, coefficientPercentPerK = photovoltaicThermalDefaults.coefficientPercentPerK) {
  if (!Number.isFinite(coefficientPercentPerK)) {
    throw new RangeError('Unsupported PV temperature coefficient');
  }
  const { incidentIrradiance } = orbitalEnvironment(radius);
  const { heatAbsorptance, emissivity, radiatingFaces, stefanBoltzmann, referenceTemperatureK } =
    photovoltaicThermalDefaults;
  const absorbedHeatFlux = heatAbsorptance * incidentIrradiance;
  const equilibriumTemperatureK = (absorbedHeatFlux / (radiatingFaces * emissivity * stefanBoltzmann)) ** 0.25;
  const powerMultiplier = Math.max(0, 1 + (coefficientPercentPerK / 100) *
    (equilibriumTemperatureK - referenceTemperatureK));
  return { incidentIrradiance, absorbedHeatFlux, equilibriumTemperatureK, powerMultiplier };
}
