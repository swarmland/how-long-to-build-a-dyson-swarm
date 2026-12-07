const maxBins = 12;

export function completionHistogram(outcomes) {
  const finite = outcomes.filter(year => year !== null);
  const unreachableCount = outcomes.length - finite.length;
  if (finite.length === 0) return { bins: [], unreachableCount };

  const first = Math.min(...finite);
  const last = Math.max(...finite);
  const width = Math.ceil((last - first + 1) / maxBins);
  const bins = Array.from({ length: Math.ceil((last - first + 1) / width) }, (_, index) => {
    const startYear = first + index * width;
    return { startYear, endYear: Math.min(startYear + width - 1, last), count: 0 };
  });
  for (const year of finite) bins[Math.floor((year - first) / width)].count++;
  return { bins, unreachableCount };
}

function averageRanks(values) {
  const sorted = values.map((value, index) => ({ value: value ?? Infinity, index }));
  sorted.sort((a, b) => a.value === b.value ? 0 : a.value < b.value ? -1 : 1);
  const ranks = new Float64Array(values.length);
  let index = 0;
  while (index < sorted.length) {
    let end = index + 1;
    while (end < sorted.length && sorted[end].value === sorted[index].value) end++;
    const average = (index + end - 1) / 2;
    for (let member = index; member < end; member++) ranks[sorted[member].index] = average;
    index = end;
  }
  return ranks;
}

export function spearmanCorrelation(x, y) {
  if (x.length !== y.length) throw new RangeError('Spearman series must have equal lengths');
  const xRanks = averageRanks(x);
  const yRanks = averageRanks(y);
  const mean = (x.length - 1) / 2;
  let covariance = 0;
  let varianceX = 0;
  let varianceY = 0;
  for (let index = 0; index < x.length; index++) {
    const dx = xRanks[index] - mean;
    const dy = yRanks[index] - mean;
    covariance += dx * dy;
    varianceX += dx * dx;
    varianceY += dy * dy;
  }
  return varianceX && varianceY ? covariance / Math.sqrt(varianceX * varianceY) : null;
}

export function rankCompletionDrivers(inputs, outcomes, keys) {
  const drivers = keys.map(key => ({
    key,
    rho: spearmanCorrelation(inputs.map(input => input[key]), outcomes)
  }));
  // Stable ties stay in the controls' order; an undefined coefficient follows any finite one.
  const strength = driver => driver.rho === null ? -1 : Math.abs(driver.rho);
  return drivers.sort((a, b) => strength(b) - strength(a));
}
