import assert from 'node:assert/strict';
import { auditAtYear, defaults } from '../site/model.js';

export async function checkEquationAudit(page, address) {
  await page.goto(address);
  await page.reload();
  const flows = page.locator('#process-flows');
  await flows.getByText('Yearly mass and energy flows', { exact: true }).click();
  const audit = flows.locator('#equation-audit');
  await audit.getByText('Model equation audit', { exact: true }).click();
  const reportYear = audit.locator('#equation-year');
  const scrubber = flows.getByRole('slider', { name: 'Flow year' });
  const exact = flows.getByRole('spinbutton', { name: 'Exact flow year' });
  const cap = audit.locator('#equation-cap');
  const result = key => audit.locator('[data-equation-result="' + key + '"]');
  const numeric = async key => parseFloat(await result(key).textContent());
  const close = (actual, expected) => assert.ok(Math.abs(actual - expected) <= Math.abs(expected) * 1e-12);
  const checkYear = async (settings, year) => {
    const { model, sample, potential, coverageFraction } = auditAtYear({ ...defaults, ...settings }, year);
    assert.equal(await reportYear.textContent(), String(year));
    for (const [key, expected] of Object.entries({
      growth: model.growth, potential, limit: model.massLimit, harvested: sample.harvested,
      delivered: sample.launched, film: model.filmMassPerArea, area: sample.area,
      target: model.areaTarget, coverage: coverageFraction * 100
    })) close(await numeric(key), expected);
    assert.match(await result('area').textContent(), / m²$/);
    assert.match(await result('film').textContent(), / kg\/m²$/);
  };

  await audit.getByText('444', { exact: true }).waitFor({ state: 'visible' });
  await checkYear({}, 444);
  assert.match(await cap.textContent(), /at the usable Mercury limit/);
  assert.match(await result('potential').locator('..').textContent(), /expm1\(.*444 yr/);
  assert.match(await result('harvested').locator('..').textContent(), /min\(/);

  await scrubber.press('Home');
  await checkYear({}, 0);
  assert.match(await cap.textContent(), /below the usable Mercury limit/);
  await exact.fill('350');
  await page.getByText('Physical assumptions', { exact: true }).click();
  await page.locator('#usableMass').fill('50');
  await page.locator('#radius').fill('50000');
  await page.locator('#thickness').fill('200');
  await checkYear({ usableMass: 50, radius: 50000, thickness: 200 }, 350);
  assert.match(await result('limit').locator('..').textContent(), /× 50%/);
  assert.match(await result('target').locator('..').textContent(), /50000000000 m/);
  assert.match(await result('film').locator('..').textContent(), /200 μm/);
  await page.locator('#efficiency').fill('0');
  const zeroDelivery = { usableMass: 50, radius: 50000, thickness: 200, efficiency: 0 };
  await checkYear(zeroDelivery, 350);
  assert.equal(await result('coverage').textContent(), '0%');
  await scrubber.press('End');
  const { model } = auditAtYear({ ...defaults, ...zeroDelivery }, 0);
  await checkYear(zeroDelivery, model.depletionYear);
  assert.match(await cap.textContent(), /at the usable Mercury limit/);
}
