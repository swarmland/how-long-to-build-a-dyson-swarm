import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export async function checkEnergyReturn(page, address) {
  await page.goto(address);
  await page.reload();
  await page.locator('#process-flows > summary').click();
  const panel = page.locator('#energy-return');
  await panel.locator('summary').click();
  const status = panel.locator('#energy-payback-status');
  await status.filter({ hasText: /Enter the mining and delivery/ }).waitFor({ state: 'visible' });
  await page.locator('#flow-mining').fill('5');
  await page.locator('#flow-delivery').fill('1');
  await panel.locator('#energy-operating-years').fill('2');
  await panel.locator('#energy-output-density').fill('1');
  await status.filter({ hasText: /First payback in year 2/ }).waitFor({ state: 'visible' });

  for (const name of ['Cumulative EROI by elapsed year', 'Cumulative net energy in joules by elapsed year']) {
    const canvas = panel.getByRole('img', { name });
    await canvas.waitFor({ state: 'visible' });
    assert.equal(await canvas.evaluate(element =>
      element.getContext('2d').getImageData(0, 0, element.width, element.height).data.some(value => value !== 0)), true);
  }

  const year = panel.locator('#energy-inspect-year');
  assert.equal(await year.inputValue(), '2');
  assert.equal(await year.getAttribute('max'), '446');
  await year.fill('0');
  assert.equal(await panel.locator('#energy-year-values').textContent(), 'Invested 0 J · Produced 0 J · Net 0 J · EROI undefined');

  const pending = page.waitForEvent('download');
  await panel.getByRole('button', { name: 'Download energy return CSV' }).click();
  const download = await pending;
  assert.equal(download.suggestedFilename(), 'mercury-swarm-energy-return.csv');
  const lines = (await readFile(await download.path(), 'utf8')).trimEnd().split(/\r?\n/);
  const header = lines[0].split(',');
  const row = index => Object.fromEntries(lines[index + 1].split(',').map((value, i) => [header[i], value]));
  const close = (value, expected) => assert.ok(Math.abs(value - expected) <= Math.abs(expected) * 1e-12);
  assert.equal(lines.length, 448);
  assert.equal(row(0).eroi_ratio, '');
  assert.equal(row(2).first_payback_year, '2');
  close(Number(row(2).output_j), Number(row(2).start_area_m2) * 31536000);
  close(Number(row(2).cumulative_investment_j), 12013477243.183865);
  close(Number(row(2).eroi_ratio), 6040373.59324294);
  assert.equal(row(446).investment_j, '0');
  assert.equal(row(446).depletion_year, '444');
  assert.equal(row(446).modeled_year_seconds, '31536000');
  assert.equal(row(446).operating_years_after_depletion, '2');
  assert.equal(row(446).efficiency_pct, '60');

  await panel.locator('#energy-output-density').fill('0');
  assert.match(await status.textContent(), /No energy payback through year 446/);
  await panel.locator('#energy-output-density').fill('1');
  await page.locator('#efficiency').fill('0');
  assert.match(await status.textContent(), /No energy payback through year 446/);
  await page.locator('#flow-mining').fill('0');
  assert.match(await status.textContent(), /undefined at zero investment/);
}
