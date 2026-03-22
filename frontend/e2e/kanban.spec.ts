import { expect, test } from "@playwright/test";

test("core kanban flow works", async ({ page }) => {
  await page.goto("/login");

  await page.getByLabel("Username").fill("user");
  await page.getByLabel("Password").fill("password");
  await page.getByRole("button", { name: "Open board" }).click();

  await expect(page.getByRole("heading", { name: "Momentum Board" })).toBeVisible();
  await expect(page.getByLabel(/Column name/i)).toHaveCount(5);

  const backlogName = page.getByTestId("column-name-backlog");
  await backlogName.fill("Research");
  await backlogName.blur();
  await expect(backlogName).toHaveValue("Research");

  await page
    .getByTestId("column-backlog")
    .getByRole("button", { name: "Add task" })
    .click();
  await expect(page.getByRole("dialog", { name: "Add a task to Research" })).toBeVisible();

  await page.getByTestId("modal-card-title").fill("Launch checklist");
  await page
    .getByTestId("modal-card-details")
    .fill("Confirm layout polish, tests, and local startup.");
  await page.getByRole("button", { name: "Create task" }).click();

  const addedCard = page
    .locator("[data-testid^='card-']")
    .filter({ hasText: "Launch checklist" })
    .first();

  await expect(addedCard).toBeVisible();
  await page.getByRole("button", { name: "Edit Launch checklist" }).click();
  await page.getByLabel("Task title").fill("Launch plan");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Launch plan")).toBeVisible();

  await page.evaluate(() => {
    window.__kanbanTestApi?.moveCardToColumn("Launch plan", "planning");
  });

  await expect(page.getByTestId("column-planning")).toContainText("Launch plan");
  await page
    .getByTestId("column-launch")
    .locator("button[aria-label='Delete QA signoff']")
    .click();
  await expect(page.getByTestId("column-launch")).not.toContainText("QA signoff");
});
