function getString(key: string): string | null {
    return import.meta.env[key] ?? null;
}

function getStringOrThrowError(key: string): string | null {
    const value = import.meta.env[key];
    if (value === undefined) {
        throwNotFoundError(key);
    }
    return value;
}

function getNumber(key: string): number | null {
    const stringValue = getString(key)?.trim();
    if (!stringValue) return null;
    const parsedNumber = Number(stringValue);
    return Number.isNaN(parsedNumber) ? null : parsedNumber;
}

function getBoolean(key: string): boolean | null {
    const stringValue = getString(key)?.trim().toLowerCase();
    if (!stringValue) return null;
    const TRUE = String(true).toLowerCase();
    const FALSE = String(false).toLowerCase();
    const isBoolean = [TRUE, FALSE].includes(stringValue);
    return isBoolean ? stringValue === TRUE : null;
}

function getStringList(key: string, divider: string = ","): string[] | null {
    const stringValue = getString(key)?.trim();
    if (!stringValue) return null;
    return stringValue.split(divider);
}

function getNumberList(key: string, divider: string = ","): number[] | null {
    const stringValue = getString(key)?.trim();
    if (!stringValue) return null;
    const stringList = stringValue.split(divider);
    return stringList
        .map(value => {
            const parsedNumber = Number(value);
            return Number.isNaN(parsedNumber) ? null : parsedNumber;
        })
        .filter(value => value !== null);
}

function getTypedValue<ExpectedType>(
    key: string,
    verifyType?: (value: any) => value is ExpectedType
): ExpectedType | null {
    const value = import.meta.env[key];

    if (!verifyType) {
        return value as ExpectedType;
    }

    if (verifyType(value)) {
        return value;
    }

    return null;
}

function getTypedValueOrThrowError<ExpectedType>(
    key: string,
    verifyType?: (value: any) => value is ExpectedType
): ExpectedType {
    const value = import.meta.env[key];

    if (value === undefined) {
        throwNotFoundError(key);
    }

    if (!verifyType) {
        return value as ExpectedType;
    }

    if (verifyType(value)) {
        return value;
    }

    throw new Error(`Unexpected type of ${key}`);
}

function throwNotFoundError(key: string) {
    throw new Error(`${key} not found in environment variables`);
}

export const ENV_READER = {
    getString,
    getStringOrThrowError,
    getNumber,
    getBoolean,
    getStringList,
    getNumberList,
    getTypedValue,
    getTypedValueOrThrowError,
};
