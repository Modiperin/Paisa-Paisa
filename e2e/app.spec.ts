import { list, models } from "../server/src/db";
import { test, expect } from "@playwright/test";
import { app } from "../server/src/app";
import { seed } from "../server/src/modules/personal/service";
import { disposable } from "../server/src/tests/database";
import express from "express";
import { randomUUID } from "node:crypto";
test("desktop and mobile ledgers", async ({ page }) => {
  test.setTimeout(60000);
  page.setDefaultTimeout(5000);
  const stop = await disposable(28165);
  const password = randomUUID();
  Object.assign(process.env, {
    CLIENT_URL: "http://127.0.0.1:5187",
    APP_EMAIL: "modiperin@nitc.ac.in",
    JWT_SECRET: randomUUID(),
    APP_PASSWORD: password,
    NODE_ENV: "test",
    SPLIT_CONTACTS_JSON: JSON.stringify([
      { name: "Friend", email: "friend@example.org" },
      { name: "Friend Two", email: "two@example.org" },
      { name: "Missing Address" },
      { name: "List Only", email: "listed@example.org" },
    ]),
  });
  const server = app()
    .use(express.static("client/dist"))
    .listen(5187, "127.0.0.1");
  try {
    await seed();
    page.on("pageerror", (e) => console.error(e.message));
    await page.goto("/");
    await page.setViewportSize({ width: 375, height: 667 });
    const passwordField = page.locator("input[type=password]");
    await expect(passwordField).toHaveCSS("font-size", "16px");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(375);
    await page.setViewportSize({ width: 1280, height: 720 });
    await passwordField.fill(password);
    await page.getByText("Sign in").click();
    await page.getByText("Create your first account", { exact: false }).click();
    await page.getByText("Add account", { exact: true }).first().click();
    const dialog = page.locator("dialog[open]");
    await dialog.getByLabel("name", { exact: true }).fill("Discard me");
    await dialog.getByRole("heading").click();
    await expect(dialog).toBeVisible();
    await page.mouse.click(5, 5);
    await expect(dialog).toHaveCount(0);
    await page.getByText("Add account", { exact: true }).first().click();
    await expect(dialog.getByLabel("name", { exact: true })).toHaveValue("");
    await dialog.getByLabel("name", { exact: true }).fill("Pocket");
    await dialog.getByLabel("type").selectOption({ label: "Cash" });
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(
      "**/api/personal/accounts",
      async (route) => {
        await gate;
        await route.continue();
      },
      { times: 1 },
    );
    await dialog.getByText("Save").click();
    try {
      await expect(dialog.locator(".write-status")).toBeVisible();
      await expect(dialog.getByText("Saving…")).toBeDisabled();
    } finally {
      release();
    }
    await expect(page.locator(".write-status")).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: /Pocket/ }).first(),
    ).toBeVisible();
    await expect(page.getByText("Current balance").first()).toBeVisible();
    await page.keyboard.press("Control+i");
    await expect(dialog.getByLabel("amount")).toBeFocused();
    await page.keyboard.press("Escape");
    await page.getByText("Dashboard", { exact: true }).first().click();
    await expect(
      page.getByRole("heading", { name: "Recent transactions" }),
    ).toBeVisible();
    const addExpense = page.getByRole("button", {
      name: "+ Expense",
      exact: true,
    });
    await page.keyboard.press("Control+i");
    await expect(dialog.getByLabel("amount")).toBeFocused();
    await expect(dialog.getByLabel("date")).toHaveValue(
      new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(
        new Date(),
      ),
    );
    await expect(
      dialog.getByLabel("account").locator("option:checked"),
    ).toHaveText("Pocket");
    await expect(dialog.getByLabel("notes")).toBeHidden();
    await dialog.getByText("Optional details").click();
    await dialog.getByLabel("notes").fill("Discard this draft");
    await page.keyboard.press("Control+i");
    await expect(dialog.getByLabel("notes")).toHaveValue("Discard this draft");
    await page.mouse.click(5, 5);
    await expect(dialog).toHaveCount(0);
    await addExpense.click();
    await expect(dialog.getByLabel("notes")).toBeHidden();
    await dialog.getByText("Cancel").click();
    await expect(dialog).toHaveCount(0);
    await addExpense.click();
    await dialog.getByLabel("amount").fill("500");
    await page.keyboard.press("Tab");
    await expect(
      dialog.getByRole("combobox", { name: /category/i }),
    ).toBeFocused();
    await dialog
      .getByRole("combobox", { name: /category/i })
      .selectOption({ label: "Groceries" });
    const titleInput = dialog.getByRole("combobox", {
      name: "Title",
      exact: true,
    });
    await expect(titleInput).toBeFocused();
    await titleInput.fill("Dosa");
    await dialog.getByText("Save").click();
    await expect(page.getByText("Dosa").first()).toBeVisible();
    const requests: string[] = [];
    page.on("request", (req) => {
      if (req.url().includes("/api/")) requests.push(req.url());
    });
    await page.keyboard.press("Control+i");
    await titleInput.click();
    const suggestion = dialog.getByRole("option", { name: "Dosa" });
    await expect(suggestion).toBeVisible();
    await titleInput.pressSequentially("OS");
    await titleInput.press("ArrowDown");
    await titleInput.press("Enter");
    await expect(titleInput).toHaveValue("Dosa");
    await dialog.getByText("Cancel").click();
    await addExpense.click();
    await titleInput.fill("new title");
    await expect(suggestion).toBeHidden();
    await titleInput.fill("do");
    await suggestion.click();
    await expect(titleInput).toHaveValue("Dosa");
    await dialog.getByText("Cancel").click();
    expect(requests).toEqual([]);
    const [original] = await list("transactions");
    const month = original.date.slice(0, 7);
    await models.transactions.updateOne(
      { _id: original._id },
      { $set: { date: month + "-19" } },
    );
    await models.transactions.insertMany(
      [
        { title: "Snacks", amount: 12500, date: month + "-10" },
        { title: "Ice cream", amount: 1500, date: month + "-10" },
        { title: "Groceries", amount: 8000, date: month + "-11" },
      ].map((item) => ({ ...original, ...item, _id: randomUUID() })),
    );
    await page.goto("/");
    await page.getByRole("link", { name: "Transactions", exact: true }).click();
    const entries = page.locator(".entry");
    await expect(entries).toHaveCount(4);
    const days = page.locator(".day-block").filter({
      has: page
        .locator(".entry > span:nth-child(2)")
        .filter({ hasText: /Snacks|Groceries/ }),
    });
    await expect(days.first()).toContainText("Groceries");
    await expect(days.last().locator(".day-line .Expense")).toContainText(
      "140.00",
    );
    await page.setViewportSize({ width: 390, height: 844 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
    await page.getByRole("button", { name: "Summary", exact: true }).click();
    await expect(page.locator(".day-line")).toContainText("Groceries (4)");
    await page.getByRole("button", { name: "Daily", exact: true }).click();
    await page.getByRole("button", { name: "Sort", exact: true }).click();
    await page.getByLabel("Sort by").selectOption("Amount");
    await expect(entries).toHaveText([
      /Dosa/,
      /Snacks/,
      /Groceries/,
      /Ice cream/,
    ]);
    await page.getByRole("button", { name: "Filters" }).click();
    await page.getByLabel(/min \(/i).fill("100");
    await expect(entries).toHaveCount(2);
    await page.getByText("Reset all").click();
    await page.getByText("Show 4 results").click();
    await entries.first().click();
    await expect(
      page.getByRole("button", { name: "Duplicate", exact: true }),
    ).toBeVisible();
    await page.locator(".ledger-add > button").click();
    await expect(dialog.getByLabel("amount")).toBeFocused();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "More", exact: true }).click();
    await page.locator(".ledger-panel").getByText("Dashboard").click();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByText("Split Bills").first().click();
    await expect(
      page.getByRole("heading", { name: "Shared expenses" }),
    ).toBeVisible();
    await page.keyboard.press("Control+i");
    await expect(dialog).toHaveCount(0);
    await page.getByText("Create group").first().click();
    await expect(dialog.getByLabel("name")).toHaveCSS("font-size", "16px");
    await dialog.getByLabel("name").fill("Goa");
    await dialog.getByText("Save").click();
    await expect(page.getByRole("heading", { name: "Goa" })).toBeVisible();
    await page.getByRole("button", { name: "Add member" }).click();
    const memberName = dialog.getByLabel("name", { exact: true });
    const memberEmail = dialog.getByLabel("email", { exact: true });
    const choices = dialog.getByRole("group", { name: "Suggested members" });
    await memberName.fill("fRi");
    await expect(choices.getByRole("button")).toHaveCount(2);
    await choices.getByText("two@example.org").click();
    await expect(memberEmail).toHaveValue("two@example.org");
    await memberName.fill("missing");
    await expect(memberEmail).toHaveValue("");
    await choices.getByText("Missing Address").click();
    await expect(memberEmail).toHaveValue("");
    await memberName.fill("friend@");
    await choices.getByText("friend@example.org").click();
    await expect(memberName).toHaveValue("Friend");
    await expect(memberEmail).toHaveValue("friend@example.org");
    await dialog.getByText("Save").click();
    const spending = page.getByRole("table", { name: "Spending by member" });
    await expect(spending.getByRole("row", { name: /Friend/ })).toBeVisible();
    await page.getByRole("button", { name: "Add expense" }).click();
    await dialog.getByLabel("title").fill("Dinner");
    await dialog.getByLabel("amount").fill("1200");
    await dialog.getByText("Save").click();
    await expect(page.getByText(/Friend pays Me/)).toBeVisible();
    await expect(
      spending.getByRole("row", { name: /Friend/ }).getByRole("cell"),
    ).toHaveText(["₹600.00", "₹0.00"]);
    await expect(
      spending.getByRole("row", { name: /You/ }).getByRole("cell"),
    ).toHaveText(["₹600.00", "₹1,200.00"]);
    await expect(page.locator(".metric")).toHaveText([
      "Total group cost₹1,200.00",
      "Total expenditure₹600.00₹1,200.00 upfront − ₹600.00 to receive",
      "You paid upfront₹1,200.00",
      "To receive₹600.00",
    ]);
    await page.getByRole("link", { name: /^balances$/i }).click();
    const rows = page
      .locator("article")
      .filter({ hasText: "Payment requests" })
      .locator(".row");
    await expect(
      rows
        .filter({ has: page.getByText("Friend", { exact: true }) })
        .locator(".metric"),
    ).toHaveText("Total expenditure₹600.00₹0.00 upfront + ₹600.00 to pay");
    await expect(
      rows
        .filter({ has: page.getByText("Me", { exact: true }) })
        .locator(".metric"),
    ).toHaveText(
      "Total expenditure₹600.00₹1,200.00 upfront − ₹600.00 to receive",
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
    await page.setViewportSize({ width: 1600, height: 900 });
    for (const metric of await rows.locator(".metric").all()) {
      const positions = await metric
        .locator("small, span")
        .evaluateAll((elements) =>
          elements.map((el) => el.getBoundingClientRect().top),
        );
      expect(Math.max(...positions) - Math.min(...positions)).toBeLessThan(8);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("link", { name: /^overview$/i }).click();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
    await page.getByRole("button", { name: "Add member" }).click();
    await memberName.fill("friend");
    await expect(choices.getByRole("button")).toHaveCount(1);
    await expect(choices.getByText("two@example.org")).toBeVisible();
    await dialog.getByLabel("name").fill("Karan");
    await dialog.getByLabel("email").fill("karan@example.org");
    await dialog.getByText("Save").click();
    await expect(spending.getByRole("row", { name: /Karan/ })).toBeVisible();
    await page.getByRole("button", { name: "Add expense" }).click();
    await dialog.getByLabel("title").fill("Hotel");
    await dialog.getByLabel("amount").fill("1783.15");
    await expect(dialog.getByLabel(/method/i)).toHaveValue("Exact");
    await expect(dialog.getByLabel("Me share")).toHaveValue("594.39");
    await expect(dialog.getByLabel("Friend share")).toHaveValue("594.38");
    await dialog.getByLabel("Karan share").fill("");
    await dialog.getByLabel("Karan share").fill("600");
    await expect(dialog.getByLabel("amount")).toHaveValue("1788.77");
    await expect(dialog.getByLabel("Friend share")).toHaveValue("594.38");
    await dialog.getByLabel("amount").fill("1783.15");
    await dialog.getByLabel("Multiple payers").check();
    await dialog.getByLabel("Me paid").fill("700");
    await expect(dialog.getByText("Save")).toBeDisabled();
    await dialog.getByRole("button", { name: /Assign .* to Karan/ }).click();
    await expect(dialog.getByLabel("Karan paid")).toHaveValue("1083.15");
    await dialog.getByText("Save").click();
    await expect(dialog).toHaveCount(0);
    await page.setViewportSize({ width: 1280, height: 720 });
    await expect(
      spending.getByRole("row", { name: /Karan/ }).getByRole("cell"),
    ).toHaveText(["₹594.38", "₹1,083.15", "To receive ₹488.77"]);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("link", { name: /^expenses$/i }).click();
    const breakdown = page.getByRole("table", {
      name: "Hotel contributions and shares",
    });
    const toggle = page.locator("summary").filter({ hasText: "You, Karan" });
    await expect(toggle).toBeVisible();
    await expect(breakdown).toBeHidden();
    await toggle.click();
    await expect(breakdown).toBeVisible();
    await expect(
      page.getByRole("table", { name: "Dinner contributions and shares" }),
    ).toBeHidden();
    await expect(breakdown.getByRole("row", { name: /Karan/ })).toContainText(
      "1,083.15",
    );
    await expect(breakdown.getByRole("row", { name: /Friend/ })).toContainText(
      "594.38",
    );
    await expect(page.getByText("You, Karan", { exact: true })).toBeVisible();
    const hotel = page.locator("article").filter({ hasText: "Hotel" });
    await hotel.getByRole("button", { name: "Add to Money Manager" }).click();
    await expect(dialog).toContainText("594.39");
    await expect(dialog.getByRole("combobox")).toHaveCount(2);
    await expect(dialog.getByText("Save")).toBeDisabled();
    await dialog.getByLabel("category").selectOption({ label: "Travel" });
    await dialog.getByLabel("account").selectOption({ label: "Pocket" });
    await dialog.getByText("Save").click();
    await expect(hotel.getByText("Added to Money Manager")).toBeVisible();
    expect(await list("transactions", { title: "Hotel" })).toMatchObject([
      { amount: 59439, type: "Expense" },
    ]);
    await toggle.press("Enter");
    await expect(breakdown).toBeHidden();
    await page
      .locator("article")
      .filter({ hasText: "Hotel" })
      .getByRole("button", { name: "Edit" })
      .click();
    await expect(dialog.getByLabel("Me paid")).toHaveValue("700.00");
    await expect(dialog.getByLabel("Karan paid")).toHaveValue("1083.15");
    await expect(dialog.getByLabel("Karan share")).toHaveValue("594.38");
    await page.mouse.click(5, 5);
    await expect(dialog).toHaveCount(0);
    await page.getByRole("link", { name: /^overview$/i }).click();
    await page.getByRole("link", { name: /^settle up$/i }).click();
    await page.getByRole("button", { name: "Add settlement" }).click();
    await dialog.getByLabel("sender").selectOption({ label: "Me" });
    await dialog.getByLabel("receiver").selectOption({ label: "Friend" });
    await dialog.getByLabel("amount").fill("123.45");
    await dialog.getByLabel("date").fill("2026-12-19");
    await dialog.getByText("Save").click();
    await page.mouse.move(5, 5);
    await page
      .getByRole("button", { name: "Add to Money Manager" })
      .click({ timeout: 10000 });
    await expect(dialog).toContainText("₹123.45");
    await expect(dialog.getByRole("note")).toContainText("expense shares");
    await expect(dialog.getByLabel("date")).toHaveValue("2026-12-19");
    await expect(dialog.getByText("Save")).toBeDisabled();
    await dialog.getByLabel("category").selectOption({ label: "Travel" });
    await dialog.getByLabel("account").selectOption({ label: "Pocket" });
    await dialog.getByLabel("date").fill("2026-12-20");
    await dialog.getByText("Save").click();
    await expect(page.getByText("Added to Money Manager")).toBeVisible();
    expect(
      await list("transactions", { title: "Settlement to Friend" }),
    ).toMatchObject([{ amount: 12345, type: "Expense", date: "2026-12-20" }]);
    await page.getByRole("link", { name: /^overview$/i }).click();
    const download = page.waitForEvent("download");
    await page.getByRole("link", { name: /Download group PDF/ }).click();
    expect((await download).suggestedFilename()).toBe("group-report.pdf");
    await page.getByRole("link", { name: /Email group PDF/ }).click();
    await page.getByLabel(/friend@example.org/).check();
    await page
      .getByRole("button", { name: "Preview group PDF emails (1)" })
      .click();
    await expect(page.getByText("To friend@example.org")).toBeVisible();
    await expect(page.getByText("To karan@example.org")).toHaveCount(0);
    await page.getByRole("button", { name: "Cancel" }).click();
    await page.getByRole("button", { name: /Select all active/ }).click();
    await page
      .getByRole("button", { name: "Preview group PDF emails (2)" })
      .click();
    await expect(page.getByText(/Attachment · Full group PDF/)).toHaveCount(2);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
    await page
      .getByRole("link", { name: "Split Bills", exact: true })
      .first()
      .click();
    await page.getByText("Create group").first().click();
    await dialog.getByLabel("name").fill("Another trip");
    await dialog.getByText("Save").click();
    await page.getByRole("button", { name: "Add member" }).click();
    await memberName.fill("kar");
    await expect(choices).toHaveCount(0);
    await memberName.fill("list");
    await choices.getByText("listed@example.org").click();
    await expect(memberName).toHaveValue("List Only");
    await expect(memberEmail).toHaveValue("listed@example.org");
  } finally {
    server.close();
    await stop();
  }
});
