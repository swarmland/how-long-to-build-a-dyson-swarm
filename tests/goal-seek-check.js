import assert from 'node:assert/strict';

export async function checkGoalSeek(page, address) {
  await page.goto(address);
  await page.reload();
  const panel = page.locator('#goal-seek');
  await panel.locator('summary').click();
  const input = panel.locator('#goal-seek-input');
  const target = panel.locator('#goal-seek-year');
  const status = panel.locator('#goal-seek-result');
  const apply = panel.locator('#goal-seek-apply');
  const find = panel.getByRole('button', { name: 'Find value' });
  assert.equal(await input.locator('option').count(), 7);

  await target.fill('404');
  await find.click();
  assert.match(await status.textContent(), /Closest attainable year.*10 years.*year 403/);
  assert.equal(await apply.isEnabled(), true);
  await page.locator('#thickness').fill('101');
  assert.equal(await apply.isEnabled(), false);
  assert.match(await status.textContent(), /Scenario A changed/);
  await page.locator('#thickness').fill('100');

  await target.fill('786');
  await find.click();
  assert.match(await status.textContent(), /Exact match.*20 years.*year 786/);
  assert.equal(await page.locator('#doubling').inputValue(), '10');
  await apply.click();
  assert.equal(await page.locator('#doubling').inputValue(), '20');
  assert.equal(await page.locator('#efficiency').inputValue(), '60');
  assert.equal(await page.locator('#thickness').inputValue(), '100');
  assert.equal(await page.locator('#result').textContent(), '786 years');
  assert.match(await status.textContent(), /Applied to Scenario A/);

  await page.locator('#efficiency').fill('0');
  await input.selectOption('thickness');
  await find.click();
  assert.match(await status.textContent(), /No value of this input reaches/);
  assert.equal(await apply.isEnabled(), false);

  await input.selectOption('efficiency');
  await find.click();
  assert.match(await status.textContent(), /Exact match.*year 786/);
  await target.fill('787');
  assert.equal(await apply.isEnabled(), false);
}
