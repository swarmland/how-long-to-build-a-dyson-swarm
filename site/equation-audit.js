import { hohmannEquationSource, hohmannTransfer, nominalSolarMassParameter } from './hohmann-transfer.js';
import { assumptionDefaults, auditAtYear, defaults, mercuryMass, nominalSolarLuminosity, solarLuminositySource } from './model.js';

export const equationLabels = {
  growth: 'Factory growth rate',
  potential: 'Uncapped harvest',
  limit: 'Usable Mercury limit',
  harvested: 'Cumulative harvest',
  delivered: 'Delivered mass',
  film: 'Film mass per area',
  area: 'Collector area',
  target: 'Target sphere area',
  irradiance: 'Incident solar irradiance',
  transferAxis: 'Transfer semimajor axis',
  departureDeltaV: 'Departure tangential change',
  arrivalDeltaV: 'Arrival tangential change',
  transferDeltaV: 'Total transfer delta-v',
  specificTransferEnergy: 'Signed specific orbital energy change',
  deliveredTransferEnergy: 'Orbital energy change for cumulative delivered film',
  coverage: 'Target coverage'
};

export function equationAudit(settings, year) {
  const scenario = { ...defaults, ...assumptionDefaults, ...settings };
  const { model, sample, potential, coverageFraction } = auditAtYear(scenario, year);
  const { doubling, growth, initialRate, massLimit, usableMass, deliveryFraction,
    density, thickness, filmMassPerArea, orbitalRadiusMeters, areaTarget, incidentIrradiance } = model;
  const transfer = hohmannTransfer(scenario.radius);
  const { departureRadius, arrivalRadius, semimajorAxis, circularDeparture, transferDeparture,
    circularArrival, transferArrival, departureDeltaV, arrivalDeltaV, totalDeltaV, specificEnergyChange } = transfer;
  const equations = {
    growth: [`ln(2) ÷ ${doubling} yr`, `${growth} yr⁻¹`],
    potential: [`(${initialRate} kg/yr × expm1(${growth} yr⁻¹ × ${year} yr)) ÷ ${growth} yr⁻¹`, `${potential} kg`],
    limit: [`${mercuryMass} kg × ${usableMass}%`, `${massLimit} kg`],
    harvested: [`min(${potential} kg, ${massLimit} kg)`, `${sample.harvested} kg`],
    delivered: [`${sample.harvested} kg × ${deliveryFraction}`, `${sample.launched} kg`],
    film: [`${density} kg/m³ × ${thickness} μm × 1e−6 m/μm`, `${filmMassPerArea} kg/m²`],
    area: [`${sample.launched} kg ÷ ${filmMassPerArea} kg/m²`, `${sample.area} m²`],
    target: [`4 × π × (${orbitalRadiusMeters} m)²`, `${areaTarget} m²`],
    irradiance: [`${nominalSolarLuminosity} W ÷ ${areaTarget} m²`, `${incidentIrradiance} W/m²`],
    transferAxis: [`(${departureRadius} m + ${arrivalRadius} m) ÷ 2`, `${semimajorAxis} m`],
    departureDeltaV: [`${transferDeparture} m/s − ${circularDeparture} m/s`, `${departureDeltaV} m/s`],
    arrivalDeltaV: [`${circularArrival} m/s − ${transferArrival} m/s`, `${arrivalDeltaV} m/s`],
    transferDeltaV: [`|${departureDeltaV} m/s| + |${arrivalDeltaV} m/s|`, `${totalDeltaV} m/s`],
    specificTransferEnergy: [
      `${nominalSolarMassParameter} m³/s² × (${arrivalRadius} m − ${departureRadius} m) ÷ (2 × ${departureRadius} m × ${arrivalRadius} m)`,
      `${specificEnergyChange} J/kg`
    ],
    deliveredTransferEnergy: [`${sample.launched} kg × ${specificEnergyChange} J/kg`, `${sample.launched * specificEnergyChange} J`],
    coverage: [`(${sample.area} m² ÷ ${areaTarget} m²) in percent`, `${coverageFraction * 100}%`]
  };
  const cap = potential >= massLimit ? 'Harvest is at the usable Mercury limit.' :
    'Harvest is below the usable Mercury limit.';
  return { scenario, year, equations, cap };
}

export function auditMarkdown({ scenario, year, equations, cap }) {
  const { doubling, efficiency, thickness, seedRate, usableMass, density, radius } = scenario;
  const settings = [
    ['Factory doubling time', doubling, 'years'],
    ['Launch efficiency', efficiency, '%'],
    ['Collector thickness', thickness, 'μm'],
    ['Initial harvest rate', seedRate, 'million kg/year'],
    ['Usable Mercury', usableMass, '%'],
    ['Collector density', density, 'kg/m³'],
    ['Collector orbital radius', radius, 'thousand km']
  ];
  return [
    '# Mercury swarm equation audit',
    '',
    `Scenario A, elapsed year ${year}.`,
    '',
    '## Assumptions',
    '',
    '| Input | Value | Unit |',
    '| --- | ---: | --- |',
    ...settings.map(row => '| ' + row.join(' | ') + ' |'),
    '',
    '## Substituted equations',
    '',
    cap,
    '',
    ...Object.entries(equationLabels).map(([key, label]) => `- **${label}** — ${equations[key].join(' = ')}`),
    '',
    '`expm1(x)` means `exp(x) − 1`.',
    '',
    '## Model and sources',
    '',
    'Harvest grows exponentially until the usable material limit. Delivered mass becomes collector film. The target area is a sphere at the selected radius. The model uses an ideal shell and illustrative engineering assumptions. The Hohmann calculation starts in a circular heliocentric orbit at Mercury’s semimajor axis.',
    '',
    '- [NASA Mercury Fact Sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/mercuryfact.html) for Mercury’s mass and default orbital radius.',
    `- [IAU 2015 Resolution B3](${solarLuminositySource}) for nominal solar luminosity and the nominal solar mass parameter.`,
    `- [JPL Hohmann transfer equations](${hohmannEquationSource}) for the ideal circular-to-circular transfer and vis-viva relation.`,
    '- [Royal Society of Chemistry aluminium reference](https://periodic-table.rsc.org/element/13/Aluminium) for the default film density.',
    '- [Model equations and assumptions](https://github.com/swarmland/how-long-to-build-a-dyson-swarm/blob/main/docs/model.md).',
    ''
  ].join('\n');
}
