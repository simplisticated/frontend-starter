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
-   To build for production: `npm run build`, and then you can run the
    production version locally by using `npm run start`
-   You're all set!

## Deployment

For [Cloudflare Pages](https://pages.cloudflare.com), use the following
settings:

-   Build command: `npm run build`
-   Build output directory: `build`
-   Add environment variable `NPM_FLAGS` with the value `--force` in addition to
    [the regular set of variables](#environment-variables). It helps prevent
    build errors caused by strict dependency checks or outdated packages.

## Environment Variables

### `REACT_APP_ENVIRONMENT`

Possible values:

-   `production` — official production build
-   `internal` — for internal team testing
-   `local` — for running the app locally

This variable affects the settings and behavior of the app, including internal
configuration and interaction with external services. Depending on the project's
context, the set of values can be easily extended.

The `REACT_APP_` prefix is retained for compatibility with existing environment
files and is explicitly allowed in the Vite configuration.

### Source Maps

Production source maps are disabled in `vite.config.ts`. There is no need to set
`GENERATE_SOURCEMAP`.
