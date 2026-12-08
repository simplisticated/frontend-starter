import { BrowserRouter, Switch, Route } from "react-router-dom";
import { Helmet, HelmetProvider } from "react-helmet-async";
import { MainLayout } from "../layouts/main/MainLayout";
import { MainPage } from "../pages/main/MainPage";
import { NotFoundPage } from "../pages/not-found/NotFoundPage";
import { AppEnvironment } from "../configuration/app-environment";
import { APP_CONFIGURATION } from "../configuration/configuration";
import { ENV } from "../configuration/env";
import { ErrorBoundary } from "./ErrorBoundary";
import { IFramePlaceholder } from "./IFramePlaceholder";

function Content() {
    const content = (
        <>
            <BrowserRouter>
                <Switch>
                    <Route exact path={APP_CONFIGURATION.pages.home.url}>
                        <MainLayout content={<MainPage />} />
                    </Route>
                    <Route>
                        <MainLayout content={<NotFoundPage />} />
                    </Route>
                </Switch>
            </BrowserRouter>
            <Helmet>
                {ENV.CURRENT_ENVIRONMENT !== AppEnvironment.production && (
                    <title>{ENV.CURRENT_ENVIRONMENT} environment</title>
                )}
            </Helmet>
        </>
    );
    return <ErrorBoundary content={content} />;
}

export function App() {
    const isIFrame = (() => {
        try {
            return window.self !== window.top;
        } catch {
            return true;
        }
    })();

    return (
        <HelmetProvider>
            {isIFrame && !ENV.IFRAME_ALLOWED ? <IFramePlaceholder /> : <Content />}
        </HelmetProvider>
    );
}
