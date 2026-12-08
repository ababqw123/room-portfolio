import { expect, test } from "@playwright/test";

test.use({ launchOptions: { args: ["--disable-webgl", "--disable-webgl2", "--disable-3d-apis"] } });

test("without WebGL the portfolio is a readable document", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "안재영", level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "회사 프로젝트", level: 2 })).toBeVisible();
  await expect(page.getByRole("link", { name: "GitHub" }).first()).toHaveAttribute("href", "https://github.com/ababqw123");
});
