import { AppEnvironment } from "./app-environment";
import { ENV } from "./env";

function getAppConfiguration(environment: AppEnvironment) {
    return {
        app: {},
        brand: {
            name: "Frontend Starter",
            url: "/",
        },
        pages: {
            home: {
                navbarTitle: "Главная",
                url: "/",
            },
            privacyPolicy: {
                navbarTitle: "Политика конфиденциальности",
                url: "/privacy-policy",
            },
            termsOfService: {
                navbarTitle: "Пользовательское соглашение",
                url: "/terms-of-service",
            },
        },
        contacts: {
            email: "",
            telegram: "",
        },
    };
}

/**
 * Набор гибко изменяемых значений, которые, в отличие от переменных окружения,
 * действуют для всех сборок продукта.
 */
export const APP_CONFIGURATION = getAppConfiguration(ENV.CURRENT_ENVIRONMENT);
