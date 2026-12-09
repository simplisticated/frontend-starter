import puppeteer from "puppeteer";
import { preview } from "vite";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    ".."
);
const outputDir = path.join(projectRoot, "build");

const previewHost = "127.0.0.1";
const previewPort = 4173;
const navigationTimeout = 30_000;
const networkIdleTimeout = 15_000;

/**
 * Add only real, publicly accessible routes that are registered in the
 * application's React Router configuration.
 *
 * Each route must render a visible H1 element. This prevents accidentally
 * prerendering the application's catch-all 404 page.
 */
const routes = ["/"];

function normalizeRoute(route) {
    if (
        typeof route !== "string" ||
        !route.startsWith("/") ||
        route.startsWith("//") ||
        route.includes("?") ||
        route.includes("#")
    ) {
        throw new Error(
            `Invalid prerender route "${route}". Use an absolute pathname without a query or hash.`
        );
    }

    const url = new URL(route, `http://${previewHost}:${previewPort}`);

    if (url.origin !== `http://${previewHost}:${previewPort}`) {
        throw new Error(`Route must stay on the local preview origin: ${route}`);
    }

    let pathname;

    try {
        pathname = decodeURIComponent(url.pathname);
    } catch {
        throw new Error(`Route contains invalid URL encoding: ${route}`);
    }

    if (pathname.length > 1) {
        pathname = pathname.replace(/\\/+$/, "");
    }

    const segments = pathname.split("/").filter(Boolean);

    if (
        segments.some(
            segment =>
                segment === "." ||
                segment === ".." ||
                /[\\\\<>:"|?*\\0]/.test(segment)
        )
    ) {
        throw new Error(`Route contains an unsafe path segment: ${route}`);
    }

    return pathname || "/";
}

function getOutputPath(route) {
    const segments = route.split("/").filter(Boolean);
    const outputPath = path.resolve(outputDir, ...segments, "index.html");
    const relativePath = path.relative(outputDir, outputPath);

    if (relativePath.startsWith("..") || path.isAbsolute(relativePath)) {
        throw new Error(`Route resolves outside the build directory: ${route}`);
    }

    return outputPath;
}

async function writeHtml(outputPath, html) {
    await mkdir(path.dirname(outputPath), { recursive: true });

    const temporaryPath = `${outputPath}.${process.pid}.tmp`;

    try {
        await writeFile(temporaryPath, html, "utf8");
        await rename(temporaryPath, outputPath);
    } finally {
        await rm(temporaryPath, { force: true });
    }
}

async function main() {
    const indexPath = path.join(outputDir, "index.html");
    const originalIndexHtml = await readFile(indexPath, "utf8");

    if (!originalIndexHtml.includes('id="root"')) {
        throw new Error(`Expected the Vite HTML entry point at ${indexPath}.`);
    }

    const normalizedRoutes = routes.map(normalizeRoute);
    const uniqueRoutes = new Set(normalizedRoutes);

    if (uniqueRoutes.size !== normalizedRoutes.length) {
        throw new Error("The prerender route list contains duplicate paths.");
    }

    let previewServer;
    let browser;

    try {
        previewServer = await preview({
            root: projectRoot,
            preview: {
                host: previewHost,
                port: previewPort,
                strictPort: true,
                open: false,
            },
        });

        try {
            browser = await puppeteer.launch({ headless: true });
        } catch (error) {
            throw new Error(
                'Unable to launch Chrome. Run "npm run prerender:install-browser" first.',
                { cause: error }
            );
        }

        const page = await browser.newPage();
        page.setDefaultNavigationTimeout(navigationTimeout);

        let renderedHomePage;

        for (const route of normalizedRoutes) {
            const url = new URL(route, `http://${previewHost}:${previewPort}`);
            const pageErrors = [];

            const handlePageError = error => pageErrors.push(error.message);
            page.on("pageerror", handlePageError);

            try {
                console.log(`Prerendering ${route}...`);

                const response = await page.goto(url.href, {
                    waitUntil: "domcontentloaded",
                    timeout: navigationTimeout,
                });

                if (!response || !response.ok()) {
                    const status = response ? response.status() : "no response";
                    throw new Error(
                        `Navigation to ${route} failed: HTTP ${status}.`
                    );
                }

                await page.waitForSelector("#root h1", {
                    visible: true,
                    timeout: navigationTimeout,
                });

                await page.waitForNetworkIdle({
                    idleTime: 800,
                    timeout: networkIdleTimeout,
                });

                await page.evaluate(async () => {
                    await document.fonts.ready;
                });

                const pageState = await page.evaluate(() => ({
                    title: document.title.trim(),
                    heading:
                        document.querySelector("#root h1")?.textContent?.trim() ||
                        "",
                    content:
                        document.querySelector("#root")?.textContent?.trim() ||
                        "",
                }));

                if (!pageState.heading || !pageState.content) {
                    throw new Error(
                        `Route ${route} rendered without visible page content.`
                    );
                }

                if (!pageState.title) {
                    throw new Error(`Route ${route} has an empty document title.`);
                }

                if (pageErrors.length > 0) {
                    throw new Error(
                        `JavaScript errors on ${route}:\\n${pageErrors.join("\\n")}`
                    );
                }

                const html = await page.content();
                const outputPath = getOutputPath(route);

                // Keep the original SPA shell at /index.html while rendering
                // all remaining routes. The final homepage snapshot is written
                // last so it cannot be mistaken for another route's fallback.
                if (route === "/") {
                    renderedHomePage = html;
                    console.log("Captured homepage (will write it last).");
                } else {
                    await writeHtml(outputPath, html);
                    console.log(`Saved ${path.relative(projectRoot, outputPath)}`);
                }
            } catch (error) {
                throw new Error(`Prerender failed for route ${route}.`, {
                    cause: error,
                });
            } finally {
                page.off("pageerror", handlePageError);
            }
        }

        if (renderedHomePage) {
            await writeHtml(indexPath, renderedHomePage);
            console.log("Saved build/index.html");
        }

        console.log(`Prerender completed: ${normalizedRoutes.length} route(s).`);
    } finally {
        if (browser) {
            await browser.close();
        }

        if (previewServer) {
            await previewServer.close();
        }
    }
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
