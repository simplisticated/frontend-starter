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
    CI/CD service), also create a `.env.production` file in the root folder and
    specify the environment variables that should be used in the production
    environment.
-   Type in terminal: `npm install`
-   To run locally, use: `npm run start:dev`
-   Before going to production, fill required information in the following
    files:
    -   [sitemap.xml](./public/sitemap.xml): add URLs for all pages;
    -   [robots.txt](./public/robots.txt): change only when it's really needed;
    -   [index.html](./index.html): `html lang`, `description`, `og:url`,
        `og:title`, `og:description`, `og:image`, `og:site_name`.
-   To build for production: `npm run build`, and then you can run the
    production version locally by using `npm run start`
-   You're all set!

## Environment Variables

### `REACT_APP_ENVIRONMENT`

Possible values:

-   `production` — official production build
-   `internal` — for internal team testing
-   `local` — for running the app locally

This variable affects the settings and behavior of the app, including internal
configuration and interaction with external services. Depending on the project's
context, the set of values can be easily extended.

### `REACT_APP_IFRAME_ALLOWED`

Defines whether other websites are allowed to display this website in `iframe`.

Possible values: `true`, `false`.

When the variable is set to `false` and other website is trying to load this
website in `iframe`, the content will be replaced with the
[IFramePlaceholder](./src/app/IFramePlaceholder.tsx) component.

### New Variables

The `REACT_APP_` prefix is retained for compatibility with existing environment
files and is explicitly allowed in the Vite configuration. Use `REACT_APP_`
prefix for all new variables.
