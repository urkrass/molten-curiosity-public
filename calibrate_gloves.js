import { chromium } from 'playwright';

(async () => {
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();

    console.log("Navigating to local site...");
    await page.goto('http://localhost:5173');

    console.log("Waiting for network idle...");
    await page.waitForLoadState('networkidle');

    console.log("Logging in...");
    await page.fill('input[placeholder="Enter your username"]', 'admin');
    await page.fill('input[placeholder="Enter your password"]', 'password');
    await page.click('button:has-text("Sign In")');

    await page.waitForTimeout(1000);

    console.log("Navigating to Experiment Builder...");
    await page.goto('http://localhost:5173/curriculum/builder');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    console.log("Creating new Experiment to access PPE tab...");
    // Just click the PPE & Gear Tab
    await page.locator("text='PPE & Gear'").click();
    await page.waitForTimeout(2000);

    // Equip the goggles via the UI if not already equipped.
    const gogglesButton = await page.locator("button:has-text('Goggles')");
    if (await gogglesButton.isVisible()) {
        console.log("Equipping Safety Goggles...");
        await gogglesButton.click({ force: true });
        await page.waitForTimeout(6000);
    }

    console.log("Taking screenshot...");
    await page.screenshot({ path: 'glove-calibration-snapshot.png' });

    console.log("Screenshot saved to glove-calibration-snapshot.png");
    await browser.close();
})();
