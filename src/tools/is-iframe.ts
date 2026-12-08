export function isIFrame() {
    try {
        return window.self !== window.top;
    } catch {
        return true;
    }
}
