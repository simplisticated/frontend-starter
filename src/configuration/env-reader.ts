function getString(key: string): string | null {
    const value = import.meta.env[key];
    return typeof value === "string" ? value : null;
}

function getStringOrThrowError(key: string): string {
    const value = import.meta.env[key];
    if (typeof value === "undefined") throwNotFoundError(key);
    if (typeof value !== "string") throwUnexpectedTypeError(key);
    return value;
}

function getNumber(key: string): number | null {
    const stringValue = getString(key)?.trim();
    if (!stringValue) return null;
    const parsedNumber = Number(stringValue);
    return Number.isNaN(parsedNumber) ? null : parsedNumber;
}

function getNumberOrThrowError(key: string): number {
    const stringValue = getStringOrThrowError(key).trim();
    const parsedNumber = Number(stringValue);
    if (Number.isNaN(parsedNumber)) throwUnexpectedTypeError(key);
    return parsedNumber;
}

function getBoolean(key: string): boolean | null {
    const stringValue = getString(key)?.trim().toLowerCase();
    if (!stringValue) return null;
    const TRUE = String(true).toLowerCase();
    const FALSE = String(false).toLowerCase();
    const isBoolean = [TRUE, FALSE].includes(stringValue);
    return isBoolean ? stringValue === TRUE : null;
}

function getBooleanOrThrowError(key: string): boolean {
    const stringValue = getStringOrThrowError(key).trim().toLowerCase();
    const TRUE = String(true).toLowerCase();
    const FALSE = String(false).toLowerCase();
    const isBoolean = [TRUE, FALSE].includes(stringValue);
    if (!isBoolean) throwUnexpectedTypeError(key);
    return stringValue === TRUE;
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

    throwUnexpectedTypeError(key);
}

function throwNotFoundError(key: string): never {
    throw new Error(`${key} not found in environment variables`);
}

function throwUnexpectedTypeError(key: string): never {
    throw new Error(`Unexpected type of ${key}`);
}

export const ENV_READER = {
    getString,
    getStringOrThrowError,
    getNumber,
    getNumberOrThrowError,
    getBoolean,
    getBooleanOrThrowError,
    getStringList,
    getNumberList,
    getTypedValue,
    getTypedValueOrThrowError,
};
