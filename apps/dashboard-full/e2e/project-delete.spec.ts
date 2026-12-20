import { expect, test } from '@playwright/test';

// A project is deleted from inside it (change `add-delete-project-inside`): the **Delete** button at the end of the header's actions of its page, the same confirmation as the list's, the Projects list
// afterwards. Written for the owner to run with the rest of the suite (the embedded build over a real `veritmo serve`, in Spanish).
test('borrar un proyecto desde dentro: botón Borrar, confirmación y vuelta a la lista', async ({ page, request }) => {
  const created = await request.post('/api/projects', { data: { id: 'e2e-borrar' } });
  expect(created.status()).toBe(201);

  await page.goto('/projects/e2e-borrar/editor');
  await expect(page.getByTestId('page-title')).toHaveText('e2e-borrar');

  // Cancel: nothing is deleted and the page stays.
  await page.getByTestId('project-delete').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('¿Seguro que quieres borrar «e2e-borrar»?');
  await dialog.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page).toHaveURL(/\/projects\/e2e-borrar\/editor$/);
  expect((await request.get('/api/projects/e2e-borrar/config')).status()).toBe(200);

  // Confirm: the project is gone and the page is the list, with a note.
  await page.getByTestId('project-delete').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Borrar proyecto' }).click();
  await expect(page).toHaveURL(/\/projects$/);
  await expect(page.getByText('El proyecto «e2e-borrar» se ha borrado.')).toBeVisible();
  await expect(page.getByText('e2e-borrar', { exact: true })).toHaveCount(0);
  expect((await request.get('/api/projects/e2e-borrar/config')).status()).toBe(404);
});
