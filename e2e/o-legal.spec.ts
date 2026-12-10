import { test, expect } from '@playwright/test';

// Privacy, cookie, terms, rights and contact pages are public and reachable from every page and from sign-up.
test('O — informativa privacy e diritti dei canti raggiungibili senza account', async ({ page }) => {
  await page.goto('./');
  const legal = page.getByRole('navigation', { name: 'Informazioni legali' });
  await legal.getByRole('link', { name: 'Privacy', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Informativa sulla privacy' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'I tuoi diritti' })).toBeVisible();
  await expect(page.getByText(/Il titolare del trattamento è/)).toBeVisible();

  await page.getByRole('navigation', { name: 'Informazioni legali' }).getByRole('link', { name: 'Diritti dei canti', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Diritti dei canti e degli spartiti' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Segnalare un problema' })).toBeVisible();

  const legal2 = () => page.getByRole('navigation', { name: 'Informazioni legali' });
  await legal2().getByRole('link', { name: 'Cookie', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Cookie policy' })).toBeVisible();
  await legal2().getByRole('link', { name: "Termini d'uso", exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: "Termini d'uso" })).toBeVisible();
  await legal2().getByRole('link', { name: 'Contatti', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Contatti e supporto' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'corti.ambro@gmail.com' })).toBeVisible();

  await page.goto('./registrati');
  await expect(page.getByRole('link', { name: "termini d'uso", exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'informativa privacy' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Informativa sulla privacy' })).toBeVisible();
});
