import { collectorLossSource, defaultCollectorLossPercent, replacementTimeline } from './collector-replacement.js';
import { maxOperatingYears } from './energy-return.js';

export function collectorReplacementPanel(panel, getSettings) {
  const rate = panel.querySelector('#collector-loss');
  const rateValue = panel.querySelector('#collector-loss-value');
  const horizon = panel.querySelector('#replacement-operating-years');
  const inspect = panel.querySelector('#replacement-inspect-year');
  const status = panel.querySelector('#replacement-status');
  const results = panel.querySelector('#replacement-results');
  const values = Object.fromEntries([...panel.querySelectorAll('[data-replacement-value]')]
    .map(output => [output.dataset.replacementValue, output]));
  panel.querySelector('#collector-loss-source').href = collectorLossSource;
  rate.value = defaultCollectorLossPercent;
  horizon.max = maxOperatingYears;

  let timeline;
  let fingerprint;
  let selectedYear;

  function showYear() {
    const row = timeline.years[selectedYear];
    const coverage = row.activeArea / timeline.areaTarget * 100;
    const grossCoverage = row.grossArea / timeline.areaTarget * 100;
    values.coverage.textContent = coverage + '% effective coverage · ' + grossCoverage + '% gross coverage';
    values.film.textContent = timeline.filmMassPerArea + ' kg/m²';
    values.loss.textContent = row.previousArea + ' m² × ' + rate.value + '% = ' + row.lostArea + ' m²';
    values.need.textContent = row.lostArea + ' m² × ' + timeline.filmMassPerArea +
      ' kg/m² = ' + row.replacementNeedKg + ' kg';
    values.replacement.textContent = 'min(' + row.replacementNeedKg + ' kg, ' +
      row.deliveredKg + ' kg) = ' + row.replacementKg + ' kg';
    values.expansion.textContent = row.deliveredKg + ' kg − ' + row.replacementKg + ' kg = ' + row.expansionKg + ' kg';
    values.active.textContent = row.previousArea + ' m² − ' + row.lostArea + ' m² + (' +
      row.deliveredKg + ' kg ÷ ' + timeline.filmMassPerArea + ' kg/m²) = ' + row.activeArea + ' m²';
  }

  function render() {
    if (!panel.open) return;
    rateValue.textContent = rate.value + '% per year';
    const options = { lossPercent: rate.valueAsNumber, operatingYears: horizon.valueAsNumber };
    const settings = getSettings();
    const next = JSON.stringify([settings, options]);
    if (next === fingerprint) return;
    fingerprint = next;
    try {
      timeline = replacementTimeline(settings, options);
      const end = timeline.years.at(-1).year;
      selectedYear = Math.min(selectedYear ?? timeline.depletionYear, end);
      inspect.value = selectedYear;
      inspect.max = end;
      status.textContent = 'Mercury depletion in year ' + timeline.depletionYear + '. ' +
        (timeline.completionYear === null ? 'Effective coverage stays below the target in this run.' :
          'Effective coverage first reaches the target in year ' + timeline.completionYear + '.');
      results.hidden = false;
      showYear();
    } catch (error) {
      timeline = undefined;
      results.hidden = true;
      status.textContent = error.message;
    }
  }

  for (const control of [horizon, rate]) control.addEventListener('input', render);
  inspect.addEventListener('input', () => {
    if (!timeline || !inspect.validity.valid) return;
    selectedYear = inspect.valueAsNumber;
    showYear();
  });
  panel.addEventListener('toggle', render);
  rateValue.textContent = rate.value + '% per year';
  return { render };
}
