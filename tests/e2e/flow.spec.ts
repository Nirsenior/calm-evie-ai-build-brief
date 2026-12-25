import { test, expect } from "@playwright/test";

// Central happy-path (brief §9 DoD): sign up → onboard → run a guided session
// in ≤2 taps → record outcomes → summary (text fallback) → approve → progress.
test("full training loop for a new household", async ({ page }) => {
  const email = `e2e+${Date.now()}@test.local`;

  // Sign up
  await page.goto("/login");
  await page.getByRole("button", { name: "הרשמה" }).click();
  await page.getByLabel("השם שלך").fill("ניר");
  await page.getByLabel("אימייל").fill(email);
  await page.getByLabel("סיסמה").fill("secret1");
  await page.getByRole("button", { name: "יצירת חשבון" }).click();

  // Onboarding
  await expect(page.getByText("בואו נכיר את הכלבה")).toBeVisible();
  await page.getByPlaceholder("למשל: איבי").fill("איבי");
  await page.getByRole("button", { name: "המשך" }).click();
  await page.getByRole("button", { name: "המשך" }).click(); // questionnaire → goals
  await page.getByRole("button", { name: "המשך" }).click(); // goals → plan
  await page.getByRole("button", { name: "התחלה" }).click();

  // Today
  await expect(page).toHaveURL(/\/today/);
  await expect(page.getByText("הסשן של היום")).toBeVisible();

  // Start session (tap 1 from today → session)
  await page.getByRole("button", { name: "התחילו את הסשן" }).click();
  await expect(page).toHaveURL(/\/session\/[^/]+$/);

  // Run through each exercise card until the summary route is reached.
  for (let guard = 0; guard < 6; guard++) {
    if (/\/summary$/.test(new URL(page.url()).pathname)) break;

    const start = page.getByRole("button", { name: "בואו נתחיל" });
    await expect(start).toBeVisible();
    await start.click();

    // Advance through the steps (count unknown; wait for next-or-finish each time).
    for (let s = 0; s < 10; s++) {
      const next = page.getByRole("button", { name: "השלב הבא" });
      const finish = page.getByRole("button", { name: "סיימנו את התרגיל" });
      await expect(next.or(finish)).toBeVisible();
      if (await next.isVisible()) await next.click();
      else {
        await finish.click();
        break;
      }
    }

    await page.getByRole("button", { name: "ביצענו והצלחנו" }).click();
    await page.getByRole("button", { name: /שמירה/ }).first().click();

    // Wait until either the next exercise intro renders or we navigate to summary.
    await expect(
      page.getByRole("button", { name: "בואו נתחיל" }).or(page.getByText("ספרו במילים שלכם"))
    ).toBeVisible();
  }

  // Summary: text fallback → factual draft
  await expect(page).toHaveURL(/\/summary$/);
  await page.getByPlaceholder(/נרגעה/).fill("נרגעה אחרי כמה דקות");
  await page.getByRole("button", { name: "שליחת טקסט" }).click();
  await expect(page.getByText("אישור הסיכום")).toBeVisible();
  await page.getByRole("button", { name: "שמירה ואישור" }).click();
  await expect(page.getByText("הסיכום נשמר")).toBeVisible();

  // Progress reflects a completed session
  await page.goto("/progress");
  await expect(page.getByText("סשנים שהושלמו")).toBeVisible();
});

test("SOS urgent sign shows the vet screen before any AI", async ({ page }) => {
  // reuse demo account
  await page.goto("/login");
  await page.getByRole("button", { name: /כניסה לחשבון הדגמה/ }).click();
  await expect(page).toHaveURL(/\/today/);

  await page.goto("/sos");
  await page.getByText("בלי סרטון — רק תיאור").click();
  await page.getByText("קושי בנשימה").click();
  await page.getByRole("button", { name: "המשך" }).click();

  await expect(page.getByText(/פנו לווטרינר בדחיפות/)).toBeVisible();
});
