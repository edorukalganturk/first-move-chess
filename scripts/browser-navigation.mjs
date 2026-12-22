export async function enterTrainer(page) {
  const start = page.getByRole('button', { name: 'Start learning', exact: true });
  const navigation = page.getByRole('navigation', { name: 'Main navigation' });
  await start.or(navigation).first().waitFor({ state: 'visible' });
  if (await start.isVisible()) await start.click();
  await navigation.waitFor({ state: 'visible' });
}

export async function openAtlas(page) {
  if (await page.getByRole('dialog', { name: 'Your opening atlas', exact: true }).isVisible())
    return page;
  await enterTrainer(page);
  const browse = page.locator('.court-atlas-browse');
  const legacyBack = page.locator('.training-page > .back-link');
  if (!(await browse.isVisible()) && !(await legacyBack.isVisible())) {
    await page
      .getByRole('navigation', { name: 'Main navigation' })
      .getByRole('button', { name: 'Learn', exact: true })
      .click();
  }
  if (await browse.isVisible()) await browse.click();
  else await legacyBack.click();
  return page;
}
