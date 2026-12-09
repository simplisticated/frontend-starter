# Frontend Starter

This project is a starter for a traditional client-side React app with
TypeScript and build-time page pre-rendering.

It was designed with a strong focus on security when working with open-source
software:

-   All dependency versions are strictly pinned and are not updated unless
    absolutely necessary.
-   The `.npmrc` file includes settings that disable the execution of scripts
    during package installation and prevent the installation of recently
    released versions that have not yet been sufficiently vetted by the
    community. Additionally, package installation is restricted to NPM, blocking
    all other sources.

The project was originally built with Create React App and later migrated to
Vite. As a result, it may contain some implementation choices that are
unconventional for modern build tools.

## How to Get Started

-   Clone the repository.
-   Create .env file in the root folder and input
    [environment variables](#environment-variables) that you want to use
    locally.
-   If you plan to build the project for production locally (not on a remote
    CI/CD service), also create a .env.production file in the root folder and
    specify the environment variables that should be used in the production
    environment.
-   Type in terminal: npm install.
-   Install the Chrome version used by the pinned Puppeteer version:
    `npm run prerender:install-browser`. This is a one-time setup per
    development environment. The browser is not downloaded automatically because
    .npmrc disables package installation scripts.
-   To run locally, use `npm run start:dev`.
-   Before going to production, fill required information in the following
    files:
    -   [sitemap.xml](./public/sitemap.xml): add URLs for all public pages;
    -   [robots.txt](./public/robots.txt): change only when it's really needed
        and replace the example domain in the Sitemap directive;
    -   [index.html](./index.html): set the correct html lang, description,
        og:url, og:title, og:description, og:image, and og:site_name;
    -   [package.json](./package.json): make sure that all public routes are
        declared in `prerender.routes`.
-   Run `npm run build` to type-check, build the Vite application, and prerender
    the configured routes.
-   The production files are written to build/. Deploy the entire directory,
    preserving its nested folders and their index.html files.
-   To test the production output locally, use `npm run start`.
-   You're all set!

## Static Prerendering

The production build uses Puppeteer to open the built application in headless
Chrome and save the rendered HTML for each route listed in
[scripts/prerender.mjs](./scripts/prerender.mjs).

To prerender another page:

1. Register the route in the React Router configuration.
2. Add its pathname to the routes array in scripts/prerender.mjs.
3. Make sure the page renders a visible h1 inside #main-content and has a
   non-empty document title. Set page-specific title and metadata with
   react-helmet-async.
4. Add the public URL to public/sitemap.xml separately.

The script starts and stops Vite's production preview server itself. You do not
need to run a server manually. It fails the build if a route cannot be opened,
redirects to another path, does not render the expected h1, has an empty title,
contains browser JavaScript errors, or has failed local critical resources. Each
route is rendered in a fresh browser context. Generated files are written only
after all pages have rendered successfully.

The script also generates build/404.html from the application's NotFoundPage.
That page must render an h1 and include a robots meta tag containing noindex.
The generated 404 page is not part of the public route list and must not be
added to the sitemap.

Only real, registered, indexable pages should be added to the public route list.
Do not add the catch-all 404 route.

The `npm run start` command serves the generated files as static assets. Do not
add the -s / --single option: it rewrites every URL to the root index.html and
hides route-specific prerendered files during local testing.

When deploying to Cloudflare Workers Static Assets, preserve the generated
directory structure. Set assets.html_handling to auto-trailing-slash and
assets.not_found_handling to 404-page. The former serves folder index files at
canonical trailing-slash URLs; the latter returns build/404.html with an actual
HTTP 404 status for unknown paths. Avoid a Worker-wide SPA rewrite that always
returns the root index.html, because that bypasses route-specific prerendered
pages and turns missing pages into soft 404s.

Use `npm run build:spa` only when you intentionally need a regular SPA build
without the prerendering step. To serve that build with the usual SPA history
fallback, run `npm run start:spa` instead of `npm run start`.

When hydrating a prerendered page, the first client render must match the
generated HTML. Do not read GET parameters or `localStorage` in a state
initializer, including a lazy `useState` initializer: prerendering runs without
request query parameters and in a fresh browser context. Initialize state with a
deterministic value, then read browser-specific values in useEffect and update
the state after hydration. The UI may briefly show the default state before the
saved value is applied.

## Environment Variables

### `REACT_APP_ENVIRONMENT`

Possible values:

-   production — official production build
-   internal — for internal team testing
-   local — for local development

This variable affects the settings and behavior of the app, including internal
configuration and interaction with external services. Depending on the project's
context, the set of values can be easily extended.

### `REACT_APP_IFRAME_ALLOWED`

Defines whether other websites are allowed to display this website in `iframe`.

Possible values: `true`, `false`.

When the variable is set to `false` and another website is trying to load this
website in iframe, the content will be replaced with the
[IFramePlaceholder](./src/app/IFramePlaceholder.tsx) component.

### New Variables

The `REACT_APP_` prefix is retained for compatibility with existing environment
files and is explicitly allowed in the Vite configuration. Use this prefix for
all new variables.
