import { expect, test } from "@playwright/test";

// The shelf buttons are the keyboard path to the canvas books (visually hidden until focused), so drive them by keyboard.
const openBook = async (page: import("@playwright/test").Page, title: string) => {
  await page.getByRole("button", { name: `${title} 책 펼치기` }).focus();
  await page.keyboard.press("Enter");
};

test.describe("desktop", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("laptop screen shows profile links and no phone number", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "안재영" })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("link", { name: "GitHub" }).first()).toHaveAttribute("href", "https://github.com/ababqw123");
    await expect(page.getByRole("link", { name: "ababqw123@naver.com" })).toHaveAttribute("href", "mailto:ababqw123@naver.com");
    await expect(page.locator("body")).not.toContainText(/01[016789][\s.-]?\d{3,4}[\s.-]?\d{4}/);
  });

  test("clicking the laptop screen moves in to read it, ESC steps back", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "안재영" })).toBeVisible({ timeout: 30_000 });
    await page.getByRole("heading", { name: "안재영" }).click();
    await expect(page.getByRole("navigation", { name: "노트북" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("navigation", { name: "노트북" })).toBeHidden();
  });

  test("open a book, jump from the TOC, close with ESC", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "안재영" })).toBeVisible({ timeout: 30_000 });
    await openBook(page, "회사 프로젝트");
    await expect(page.getByRole("heading", { name: "회사 프로젝트", level: 2 })).toBeVisible({ timeout: 10_000 });
    await page.getByRole("button", { name: /DCM — 기술지원 이력관리 서비스/ }).click();
    await expect(page.getByRole("heading", { name: "DCM — 기술지원 이력관리 서비스" }).first()).toBeVisible({ timeout: 5_000 });
    await page.keyboard.press("Escape");
    await expect(page.getByRole("navigation", { name: "책 넘기기" })).toBeHidden({ timeout: 5_000 });
  });

  test("clicking the right half of the open book turns forward, the left half turns back", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "안재영" })).toBeVisible({ timeout: 30_000 });
    await openBook(page, "경력");
    const dialog = page.getByRole("dialog", { name: "경력" });
    await expect(dialog.getByRole("heading", { name: "경력", level: 2 })).toBeVisible({ timeout: 10_000 });
    const book = dialog.locator("[class*=book]").first();
    const box = (await book.boundingBox())!;
    await page.mouse.click(box.x + box.width * 0.9, box.y + box.height * 0.95); // blank bottom corner, not a TOC entry
    await expect(dialog.getByRole("heading", { name: "망고카" }).first()).toBeVisible({ timeout: 3_000 });
    await page.mouse.click(box.x + box.width * 0.1, box.y + box.height * 0.95);
    await expect(dialog.getByRole("heading", { name: "경력", level: 2 })).toBeVisible({ timeout: 3_000 });
  });

  test("a second book request during the opening animation is ignored", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "안재영" })).toBeVisible({ timeout: 30_000 });
    await openBook(page, "경력");
    // the other books' tags go away while one is out, so nothing can request a second book mid-animation
    await expect(page.getByRole("button", { name: "About 책 펼치기" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "경력", level: 2 })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole("heading", { name: "About", level: 2 })).toHaveCount(0);
  });
});

test.describe("mobile", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test("reads a book in the 2D overlay and keeps the page across a resize", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "안재영" })).toBeAttached({ timeout: 30_000 });
    await openBook(page, "개인 프로젝트 & 오픈소스");
    const dialog = page.getByRole("dialog", { name: "개인 프로젝트 & 오픈소스" });
    await expect(dialog).toBeVisible({ timeout: 10_000 });
    await dialog.getByRole("button", { name: "다음 →" }).click();
    await expect(dialog.getByRole("heading", { name: "barlog (오늘 한잔)" })).toBeVisible({ timeout: 5_000 });
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(page.getByRole("heading", { name: "barlog (오늘 한잔)" }).first()).toBeVisible({ timeout: 5_000 });
  });
});
