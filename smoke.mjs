import { chromium } from "playwright";
const browser = await chromium.launch({
  executablePath:
    process.env.BROWSER_PATH ||
    "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
  headless: true,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 960 },
  });
  page.on("pageerror", (err) => console.log(err.message));
  page.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 200));
  });
  await page.goto("http://127.0.0.1:3000");
  await page.waitForTimeout(3000);
  console.log((await page.locator("body").innerText()).slice(0, 500));
  await page.screenshot({ path: "/tmp/pilot.png" });
  await page.setViewportSize({ width: 390, height: 850 });
  await page.screenshot({ path: "/tmp/pilotM.png" });
  page.setDefaultTimeout(5000);
  await page.locator(".open").first().click();
  await page.getByText("Prepare application").click();
  for (const name of ["PDF", "DOCX"]) {
    const event = page.waitForEvent("download", { timeout: 12000 });
    await page.getByRole("button", { name, exact: true }).click();
    console.log((await event).suggestedFilename());
  }
  await page.getByText("Queue for review").click();
  await page.getByLabel("Close", { exact: true }).click();
  await page.getByLabel("Toggle navigation").click();
  await page.getByText("Discover jobs", { exact: true }).first().click();
  await page.getByText("Refresh Austrian feeds").click();
  console.log(await page.getByRole("status").innerText({ timeout: 18000 }));
} finally {
  await browser.close();
}
