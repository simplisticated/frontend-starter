import { HelmetProvider } from "react-helmet-async";
import { ENV } from "../configuration/env";
import { IFramePlaceholder } from "./IFramePlaceholder";
import { Content } from "./Content";
import { ErrorBoundary } from "./ErrorBoundary";
import { isIFrame } from "../tools/is-iframe";

export function App() {
    const shouldUseIFramePlaceholder = isIFrame() && !ENV.IFRAME_ALLOWED;
    const content = shouldUseIFramePlaceholder ? (
        <IFramePlaceholder />
    ) : (
        <Content />
    );

    return (
        <HelmetProvider>
            <ErrorBoundary content={content} />
        </HelmetProvider>
    );
}
