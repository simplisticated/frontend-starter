import { isAppEnvironment } from "./app-environment";
import { ENV_READER } from "./env-reader";

export const ENV = {
    CURRENT_ENVIRONMENT: ENV_READER.getTypedValueOrThrowError(
        "REACT_APP_ENVIRONMENT",
        isAppEnvironment
    ),
    IFRAME_ALLOWED: ENV_READER.getBooleanOrThrowError(
        "REACT_APP_IFRAME_ALLOWED"
    ),
};
