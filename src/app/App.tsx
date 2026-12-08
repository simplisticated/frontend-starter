import { HelmetProvider } from "react-helmet-async";
import { ENV } from "../configuration/env";
import { IFramePlaceholder } from "./IFramePlaceholder";
import { Content } from "./Content";
import { ErrorBoundary } from "./ErrorBoundary";

export function App() {
    const isIFrame = (() => {
        try {
            return window.self !== window.top;
        } catch {
            return true;
        }
    })();
    const shouldUseIFramePlaceholder = isIFrame && !ENV.IFRAME_ALLOWED;
    const content = shouldUseIFramePlaceholder ? <IFramePlaceholder /> : <Content />;

    return (
        <HelmetProvider>
            <ErrorBoundary content={content} />
        </HelmetProvider>
    );
}
