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

/**
 * Loads routes from package.json declared in `prerender.routes`.
 *
 * Add only real, publicly accessible, indexable routes registered in
 * the app's React Router configuration.
 *
 * Every public route must render a visible H1 inside #main-content.
 */
async function getRoutesAsync() {
    const rawData = await (async () => {
        try {
            const rawData = await readFile(
                path.join(projectRoot, "package.json"),
                "utf8"
            );
            return rawData;
        } catch {
            return null;
        }
    })();
    if (!rawData) {
        throw new Error("Unable to read package.json");
    }

    const packageJson = (() => {
        try {
            return JSON.parse(rawData);
        } catch {
            return null;
        }
    })();
    if (!packageJson) {
        throw new Error("Unable to parse package.json");
    }
    if (
        !packageJson.prerender ||
        !packageJson.prerender.routes ||
        !Array.isArray(packageJson.prerender.routes) ||
        packageJson.prerender.routes.length === 0
    ) {
        throw new Error(
            "package.json must define a non-empty prerender.routes array."
        );
    }
    if (
        !packageJson.prerender.routes.every(
            route => typeof route === "string" && route.length > 0
        )
    ) {
        throw new Error("Every prerender route must be a non-empty string.");
    }
    return packageJson.prerender.routes;
}

const routes = await getRoutesAsync();
const notFoundRoute = "/__prerender-not-found__";

const invalidPathCharacters = /[\\<>:"|?*\u0000-\u001F]/;

const criticalResourceTypes = new Set([
    "document",
    "script",
    "stylesheet",
    "font",
    "image",
    "xhr",
    "fetch",
]);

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

    const routeWithoutTrailingSlash =
        route.length > 1 && route.endsWith("/") ? route.slice(0, -1) : route;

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
            segment.endsWith(" ")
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

async function renderRoute(browser, route, outputPath, options = {}) {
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

        const handleConsoleMessage = message => {
            if (message.type() === "error") {
                pageErrors.push("Console error: " + message.text());
            }
        };

        const handleResponse = response => {
            const request = response.request();

            if (
                response.status() >= 400 &&
                criticalResourceTypes.has(request.resourceType()) &&
                new URL(response.url()).origin === previewOrigin
            ) {
                resourceErrors.push(
                    response.status() +
                        " " +
                        request.resourceType() +
                        " " +
                        new URL(response.url()).pathname
                );
            }
        };

        const handleRequestFailed = request => {
            if (
                criticalResourceTypes.has(request.resourceType()) &&
                new URL(request.url()).origin === previewOrigin
            ) {
                const failure = request.failure();

                if (failure?.errorText !== "net::ERR_ABORTED") {
                    resourceErrors.push(
                        "Failed " +
                            request.resourceType() +
                            " request " +
                            new URL(request.url()).pathname +
                            " (" +
                            (failure?.errorText || "unknown error") +
                            ")"
                    );
                }
            }
        };

        page.on("pageerror", handlePageError);
        page.on("console", handleConsoleMessage);
        page.on("response", handleResponse);
        page.on("requestfailed", handleRequestFailed);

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
                const status = response ? response.status() : "no response";

                throw new Error("Navigation failed with HTTP " + status + ".");
            }

            const finalUrl = new URL(page.url());

            if (finalUrl.search || finalUrl.hash) {
                throw new Error(
                    "The route redirected to a URL with a query string or hash."
                );
            }

            if (finalUrl.origin !== previewOrigin) {
                throw new Error(
                    "The route redirected outside the local preview origin: " +
                        finalUrl.origin +
                        "."
                );
            }

            const finalRoute = normalizeRoute(finalUrl.pathname);

            if (finalRoute !== route) {
                throw new Error("The route redirected to " + finalRoute + ".");
            }

            await page.waitForFunction(
                () => {
                    const root = document.getElementById("root");
                    return Boolean(root && root.children.length > 0);
                },
                { timeout: navigationTimeout }
            );

            await page.waitForSelector("#main-content h1", {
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

            const pageState = await page.evaluate(() => {
                const mainContent = document.querySelector("#main-content");

                return {
                    title: document.title.trim(),
                    heading:
                        mainContent?.querySelector("h1")?.textContent?.trim() ||
                        "",
                    content: mainContent?.textContent?.trim() || "",
                    robots: Array.from(
                        document.querySelectorAll('meta[name="robots"]')
                    )
                        .map(
                            meta =>
                                meta.getAttribute("content")?.toLowerCase() ||
                                ""
                        )
                        .join(", "),
                };
            });

            if (!pageState.heading || !pageState.content) {
                throw new Error(
                    "The route rendered without its expected page content."
                );
            }

            if (!pageState.title) {
                throw new Error("The route has an empty document title.");
            }

            if (
                options.requireNoindex &&
                !/\bnoindex\b/i.test(pageState.robots)
            ) {
                throw new Error(
                    'The 404 page must have a robots meta tag containing "noindex".'
                );
            }

            if (options.requireNoindex) {
                await page.evaluate(() => {
                    const robotsTags = Array.from(
                        document.querySelectorAll('meta[name="robots"]')
                    );

                    for (const robotsTag of robotsTags.slice(0, -1)) {
                        robotsTag.remove();
                    }
                });
            }

            if (pageErrors.length > 0) {
                throw new Error(
                    "Browser errors:\n" + [...new Set(pageErrors)].join("\n")
                );
            }

            if (resourceErrors.length > 0) {
                throw new Error(
                    "Local page resources failed:\n" +
                        [...new Set(resourceErrors)].join("\n")
                );
            }

            const html = await page.content();

            if (
                !html.includes('id="root"') ||
                !html.includes('id="main-content"')
            ) {
                throw new Error(
                    "The captured document is missing the application markup."
                );
            }

            console.log("Rendered " + route + ".");

            return {
                route,
                outputPath,
                html,
            };
        } finally {
            page.off("pageerror", handlePageError);
            page.off("console", handleConsoleMessage);
            page.off("response", handleResponse);
            page.off("requestfailed", handleRequestFailed);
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

async function main() {
    const indexPath = path.join(outputDir, "index.html");
    const originalIndexHtml = await readFile(indexPath, "utf8");

    if (!originalIndexHtml.includes('id="root"')) {
        throw new Error("Expected the Vite HTML entry point at " + indexPath);
    }

    const normalizedRoutes = routes.map(normalizeRoute);
    const normalizedNotFoundRoute = normalizeRoute(notFoundRoute);

    if (!normalizedRoutes.includes("/")) {
        throw new Error(
            'The prerender route list must include the homepage "/".'
        );
    }

    if (new Set(normalizedRoutes).size !== normalizedRoutes.length) {
        throw new Error("The prerender route list contains duplicate paths.");
    }

    if (normalizedRoutes.includes(normalizedNotFoundRoute)) {
        throw new Error(
            "The internal 404 rendering path must not be in the public route list."
        );
    }

    if (
        normalizedRoutes.some(
            route =>
                route.split("/").filter(Boolean)[0]?.toLowerCase() ===
                "404.html"
        )
    ) {
        throw new Error(
            'Routes starting with "/404.html" are reserved for the generated 404 page.'
        );
    }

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

        const renderedPages = [];

        for (const route of normalizedRoutes) {
            renderedPages.push(
                await renderRoute(browser, route, getOutputPath(route))
            );
        }

        renderedPages.push(
            await renderRoute(
                browser,
                normalizedNotFoundRoute,
                path.join(outputDir, "404.html"),
                { requireNoindex: true }
            )
        );

        // Do not modify build output until every page has rendered successfully.
        // Write the homepage last so it remains the SPA fallback during capture.
        for (const renderedPage of renderedPages) {
            if (renderedPage.route !== "/") {
                await writeHtml(renderedPage.outputPath, renderedPage.html);
                console.log(
                    "Saved " +
                        path.relative(projectRoot, renderedPage.outputPath)
                );
            }
        }

        const homepage = renderedPages.find(page => page.route === "/");

        if (!homepage) {
            throw new Error("The homepage was not prerendered.");
        }

        await writeHtml(indexPath, homepage.html);
        console.log("Saved build/index.html");

        console.log(
            "Prerender completed: " +
                normalizedRoutes.length +
                " public route(s) and one 404 page."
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

try {
    await main();
} catch (error) {
    console.error(error);
    process.exitCode = 1;
}
