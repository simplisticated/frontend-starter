export function getFileFromPublicFolder(relativePath: string) {
    const filteredPath = relativePath.replace(/^\/+/, "");
    return `${import.meta.env.BASE_URL}${filteredPath}`;
}
