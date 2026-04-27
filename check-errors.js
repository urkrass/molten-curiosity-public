import { chromium } from 'playwright';

(async () => {
    const browser = await chromium.launch();
    const page = await browser.newPage();

    page.on('console', msg => {
        console.log(`BROWSER CONSOLE: ${msg.text()}`);
    });
    page.on('pageerror', exception => {
        console.log(`PAGE EXCEPTION: ${exception}`);
    });

    try {
        await page.goto('http://localhost:5173', { waitUntil: 'networkidle', timeout: 10000 });
        // Wait a bit to let it render
        await page.waitForTimeout(5000);
        console.log("Navigation complete.");

        const debugText = await page.evaluate(() => {
            const els = document.querySelectorAll('div');
            for (let el of els) {
                if (el.textContent.includes('Bones Found')) return el.textContent;
            }
            return 'Debug text not found.';
        });
        console.log("DOM BONE STATUS VERIFICATION: ", debugText);
    } catch (error) {
        console.log(`Navigation failed: ${error}`);
    }

    await browser.close();
})();
