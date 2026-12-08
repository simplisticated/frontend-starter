import { HelmetProvider } from "react-helmet-async";
import { ENV } from "../configuration/env";
import { IFramePlaceholder } from "./IFramePlaceholder";
import { Content } from "./Content";

export function App() {
    const isIFrame = (() => {
        try {
            return window.self !== window.top;
        } catch {
            return true;
        }
    })();
    const shouldUseIFramePlaceholder = isIFrame && !ENV.IFRAME_ALLOWED;

    return (
        <HelmetProvider>
            {shouldUseIFramePlaceholder ? <IFramePlaceholder /> : <Content />}
        </HelmetProvider>
    );
}
