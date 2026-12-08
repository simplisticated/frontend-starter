import { Helmet } from "react-helmet-async";
import { BrowserRouter, Switch, Route } from "react-router-dom";
import { AppEnvironment } from "../configuration/app-environment";
import { APP_CONFIGURATION } from "../configuration/configuration";
import { ENV } from "../configuration/env";
import { MainLayout } from "../layouts/main/MainLayout";
import { MainPage } from "../pages/main/MainPage";
import { NotFoundPage } from "../pages/not-found/NotFoundPage";

export function Content() {
    return (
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
}
