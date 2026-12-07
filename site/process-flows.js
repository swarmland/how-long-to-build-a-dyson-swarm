export function flowAtYear(annual, year, { miningJoulesPerKg = null, deliveryJoulesPerKg = null } = {}) {
  if (!Number.isInteger(year) || year < 0 || year >= annual.length) {
    throw new RangeError('Select a year between zero and depletion.');
  }
  for (const intensity of [miningJoulesPerKg, deliveryJoulesPerKg]) {
    if (intensity !== null && (!Number.isFinite(intensity) || intensity < 0)) {
      throw new RangeError('Use a nonnegative energy intensity in joules per kilogram.');
    }
  }

  const mass = annual[year];
  if (miningJoulesPerKg === null || deliveryJoulesPerKg === null) return { mass, energy: null };

  const mining = mass.harvested * miningJoulesPerKg;
  const delivery = mass.delivered * deliveryJoulesPerKg;
  const total = mining + delivery;
  if (!Number.isFinite(total)) throw new RangeError('The estimated energy exceeds the supported numerical range.');
  return { mass, energy: { mining, delivery, total } };
}
