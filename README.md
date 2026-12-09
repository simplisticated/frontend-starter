# Frontend Starter

Данный проект является стартером для веб-сайтов на React и TypeScript.

Проект создан с фокусом на безопасности взаимодействия с open source:

-   Версии используемых библиотек строго зафиксированы и не обновляются без
    особой необходимости.
-   Файл .npmrc содержит инструкции, запрещающие выполнение скриптов при
    установке пакетов, а также не позволяющие устанавливать слишком новые
    версии, не проверенные сообществом. Помимо этого, блокируется установка
    пакетов из всех источников кроме NPM.

Изначально проект был создан на create-react-app, но позже переведен на Vite,
поэтому в проекте могут находиться решения, нетипичные для современных
сборщиков.

## How to Get Started

-   Clone the repository.
-   Create `.env` file in the root folder and input
    [environment variables](#environment-variables) that you want to use
    locally.
-   If you plan to build the project for production locally (not on a remote
    CI/CD service), also create a `.env.production` file in the root folder
    and specify the environment variables that should be used in the
    production environment.
-   Type in terminal: `npm install`.
-   Install the Chrome version used by the pinned Puppeteer version:
    `npm run prerender:install-browser`. This is a one-time setup per
    development environment. The browser is not downloaded automatically
    because `.npmrc` disables package installation scripts.
-   To run locally, use: `npm run start:dev`.
-   Before going to production, fill required information in the following
    files:
    -   [sitemap.xml](./public/sitemap.xml): add URLs for all public pages;
    -   [robots.txt](./public/robots.txt): change only when it's really needed;
    -   [index.html](./index.html): `html lang`, `description`, `og:url`,
        `og:title`, `og:description`, `og:image`, `og:site_name`.
-   Run `npm run build` to type-check, build the Vite application, and
    prerender the configured routes.
-   The production files are written to `build/`. Deploy the entire directory,
    preserving its nested folders and their `index.html` files.
-   To test the production output locally, use: `npm run start`.
-   You're all set!

## Static Prerendering

The production build uses Puppeteer to open the built application in headless
Chrome and save the rendered HTML for each route listed in
[scripts/prerender.mjs](./scripts/prerender.mjs).

To prerender another page:

1. Register the route in the React Router configuration.
2. Add its pathname to the `routes` array in `scripts/prerender.mjs`.
3. Make sure the page renders a visible `h1` and has a non-empty document
   title. Set page-specific title and metadata with `react-helmet-async`.
4. Add the public URL to `public/sitemap.xml` separately.

The script starts and stops Vite's production preview server itself. You do not
need to run a server manually. It fails the build if a route cannot be opened,
does not render an `h1`, has an empty title, has a failed local script/style/
font resource, or throws a JavaScript error. Each route is rendered in a fresh
browser context, and generated files are written only after all routes render
successfully.

Only real, registered, indexable pages should be added to the route list.
Do not add the catch-all 404 route.

The `npm run start` command serves the generated files as static assets. Do not
add the `-s` / `--single` option: that option rewrites every URL to the root
`index.html`, hiding the route-specific prerendered files during local testing.

When deploying to Cloudflare Workers Static Assets, preserve the generated
directory structure. The `auto-trailing-slash` HTML handling mode (the
default) resolves paths such as `/about` to `/about/index.html`. Avoid a
Worker-wide SPA rewrite that always returns the root `index.html`, because
that would bypass route-specific prerendered pages.

Use `npm run build:spa` only when you intentionally need a regular SPA build
without the prerendering step.

## Environment Variables

### `REACT_APP_ENVIRONMENT`

Possible values:

-   `production` — official production build
-   `internal` — for internal team testing
-   `local` — for running the app locally

This variable affects the settings and behavior of the app, including internal
configuration and interaction with external services. Depending on the
project's context, the set of values can be easily extended.

### `REACT_APP_IFRAME_ALLOWED`

Defines whether other websites are allowed to display this website in
`iframe`.

Possible values: `true`, `false`.

When the variable is set to `false` and other website is trying to load this
website in `iframe`, the content will be replaced with the
[IFramePlaceholder](./src/app/IFramePlaceholder.tsx) component.

### New Variables

The `REACT_APP_` prefix is retained for compatibility with existing
environment files and is explicitly allowed in the Vite configuration. Use
`REACT_APP_` prefix for all new variables.
