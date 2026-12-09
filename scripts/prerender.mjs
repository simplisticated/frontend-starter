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
const previewOrigin = "http://" + previewHost + ":" + previewPort;

const navigationTimeout = 30_000;
const contentTimeout = 10_000;
const networkIdleTimeout = 15_000;

const routes = ["/"];

const invalidPathCharacters = /[\\<>:"|?*\u0000-\u001F]/;
const reservedWindowsName = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/i;

/**
 * Add only real, publicly accessible routes that are registered in the
 * application's React Router configuration.
 *
 * Every route must render a visible H1. The catch-all 404 page must not be
 * included in this list.
 */
function normalizeRoute(route) {
    if (
        typeof route !== "string" ||
        !route.startsWith("/") ||
        route.startsWith("//") ||
        route.includes("?") ||
        route.includes("#") ||
        route.includes("\\")
    ) {
        throw new Error(
            'Invalid prerender route "' +
                route +
                '". Use an absolute pathname without a query, hash, or backslash.'
        );
    }

    // A trailing slash does not change the output directory.
    const routeWithoutTrailingSlash =
        route.length > 1 && route.endsWith("/") ? route.slice(0, -1) : route;

    // Repeated slashes would make URL and filesystem path handling ambiguous.
    if (routeWithoutTrailingSlash.includes("//")) {
        throw new Error("Route contains repeated slashes: " + route);
    }

    const rawSegments =
        routeWithoutTrailingSlash === "/"
            ? []
            : routeWithoutTrailingSlash.slice(1).split("/");

    const segments = rawSegments.map(rawSegment => {
        let segment;

        try {
            segment = decodeURIComponent(rawSegment);
        } catch {
            throw new Error("Route contains invalid URL encoding: " + route);
        }

        if (
            !segment ||
            segment === "." ||
            segment === ".." ||
            segment.includes("/") ||
            segment.includes("\\") ||
            invalidPathCharacters.test(segment) ||
            segment.endsWith(".") ||
            segment.endsWith(" ") ||
            reservedWindowsName.test(segment)
        ) {
            throw new Error("Route contains an unsafe path segment: " + route);
        }

        return segment;
    });

    return segments.length > 0 ? "/" + segments.join("/") : "/";
}

function getOutputPath(route) {
    const segments = route.split("/").filter(Boolean);
    const outputPath = path.resolve(outputDir, ...segments, "index.html");
    const relativePath = path.relative(outputDir, outputPath);

    if (
        relativePath === ".." ||
        relativePath.startsWith(".." + path.sep) ||
        path.isAbsolute(relativePath)
    ) {
        throw new Error("Route resolves outside the build directory: " + route);
    }

    return outputPath;
}

async function writeHtml(outputPath, html) {
    await mkdir(path.dirname(outputPath), { recursive: true });

    const temporaryPath = outputPath + "." + process.pid + ".tmp";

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
        throw new Error("Expected the Vite HTML entry point at " + indexPath);
    }

    const normalizedRoutes = routes.map(normalizeRoute);

    if (!normalizedRoutes.includes("/")) {
        throw new Error('The prerender route list must include the homepage "/".');
    }

    if (new Set(normalizedRoutes).size !== normalizedRoutes.length) {
        throw new Error("The prerender route list contains duplicate paths.");
    }

    // Prevent route output collisions on case-insensitive filesystems.
    const outputPathKeys = normalizedRoutes.map(route =>
        getOutputPath(route).toLowerCase()
    );

    if (new Set(outputPathKeys).size !== outputPathKeys.length) {
        throw new Error(
            "Two prerender routes resolve to the same output path (possibly differing only by letter case)."
        );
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

        // Render every route in a clean browser context so cookies,
        // localStorage, and cache from one route cannot affect another.
        const renderedPages = [];

        for (const route of normalizedRoutes) {
            let context;

            try {
                context = await browser.createBrowserContext();

                const page = await context.newPage();
                await page.setViewport({
                    width: 1280,
                    height: 800,
                    deviceScaleFactor: 1,
                });

                page.setDefaultNavigationTimeout(navigationTimeout);
                page.setDefaultTimeout(navigationTimeout);

                const pageErrors = [];
                const resourceErrors = [];

                const handlePageError = error => {
                    pageErrors.push(error.message);
                };

                const handleResponse = response => {
                    const resourceType = response.request().resourceType();

                    if (
                        response.status() >= 400 &&
                        ["document", "script", "stylesheet", "font"].includes(
                            resourceType
                        ) &&
                        new URL(response.url()).origin === previewOrigin
                    ) {
                        resourceErrors.push(
                            response.status() + " " + new URL(response.url()).pathname
                        );
                    }
                };

                page.on("pageerror", handlePageError);
                page.on("response", handleResponse);

                try {
                    console.log("Prerendering " + route + "...");

                    const response = await page.goto(
                        new URL(route, previewOrigin).href,
                        {
                            waitUntil: "domcontentloaded",
                            timeout: navigationTimeout,
                        }
                    );

                    if (!response || !response.ok()) {
                        const status = response
                            ? response.status()
                            : "no response";

                        throw new Error(
                            "Navigation failed with HTTP " + status + "."
                        );
                    }

                    const finalRoute = normalizeRoute(
                        new URL(page.url()).pathname
                    );

                    if (finalRoute !== route) {
                        throw new Error(
                            "The route redirected to " + finalRoute + "."
                        );
                    }

                    // Wait until React has mounted before checking page content.
                    await page.waitForFunction(
                        () => {
                            const root = document.getElementById("root");
                            return Boolean(root && root.children.length > 0);
                        },
                        { timeout: navigationTimeout }
                    );

                    await page.waitForSelector("#root h1", {
                        visible: true,
                        timeout: contentTimeout,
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
                            document
                                .querySelector("#root h1")
                                ?.textContent?.trim() || "",
                        content:
                            document
                                .querySelector("#root")
                                ?.textContent?.trim() || "",
                    }));

                    if (!pageState.heading || !pageState.content) {
                        throw new Error(
                            "The route rendered without visible page content."
                        );
                    }

                    if (!pageState.title) {
                        throw new Error("The route has an empty document title.");
                    }

                    if (pageErrors.length > 0) {
                        throw new Error(
                            "JavaScript errors:\n" + pageErrors.join("\n")
                        );
                    }

                    if (resourceErrors.length > 0) {
                        throw new Error(
                            "Local page resources failed:\n" +
                                resourceErrors.join("\n")
                        );
                    }

                    const html = await page.content();

                    renderedPages.push({
                        route,
                        outputPath: getOutputPath(route),
                        html,
                    });

                    console.log("Rendered " + route + ".");
                } finally {
                    page.off("pageerror", handlePageError);
                    page.off("response", handleResponse);
                }
            } catch (error) {
                throw new Error("Prerender failed for route " + route + ".", {
                    cause: error,
                });
            } finally {
                if (context) {
                    await context.close();
                }
            }
        }

        // Do not modify build output until every route has rendered
        // successfully. Write the homepage last to keep it as the SPA shell
        // while the other routes are being captured.
        for (const renderedPage of renderedPages) {
            if (renderedPage.route !== "/") {
                await writeHtml(renderedPage.outputPath, renderedPage.html);
                console.log(
                    "Saved " + path.relative(projectRoot, renderedPage.outputPath)
                );
            }
        }

        const homepage = renderedPages.find(page => page.route === "/");

        await writeHtml(homepage.outputPath, homepage.html);
        console.log("Saved build/index.html");

        console.log(
            "Prerender completed: " + normalizedRoutes.length + " route(s)."
        );
    } finally {
        try {
            if (browser) {
                await browser.close();
            }
        } finally {
            if (previewServer) {
                await previewServer.close();
            }
        }
    }
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
