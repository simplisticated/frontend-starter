import puppeteer from "puppeteer";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const baseUrl = "http://localhost:3000";

/**
 * List of routes to prerender. You can add more routes as needed.
 */
const routes = ["/"];

const browser = await puppeteer.launch();

try {
    const page = await browser.newPage();

    for (const route of routes) {
        console.log(`Prerendering ${route}...`);

        await page.goto(new URL(route, baseUrl), {
            waitUntil: "domcontentloaded",
        });

        await page.waitForSelector("#root h1");
        await page.waitForNetworkIdle({ timeout: 5000 }).catch(() => {});

        const html = await page.content();

        const pathname = new URL(route, baseUrl).pathname;
        const relativePath =
            pathname === "/"
                ? "index.html"
                : path.join(pathname.replace(/^\/|\/$/g, ""), "index.html");

        const outputPath = path.join("build", relativePath);

        await mkdir(path.dirname(outputPath), { recursive: true });
        await writeFile(outputPath, html, "utf8");

        console.log(`Saved ${outputPath}`);
    }
} finally {
    await browser.close();
}
