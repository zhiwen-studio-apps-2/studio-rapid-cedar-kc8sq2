/** UI-layer formatters. All inputs are raw numbers; all outputs are display strings. */

const DASH = '\u2014';

/** @param {unknown} v @returns {v is number} */
export function isNum(v) {
    return typeof v === 'number' && isFinite(v);
}

/** @param {unknown} v @returns {string} */
export function fmtPrice(v) {
    if (!isNum(v)) return DASH;
    const digits = Math.abs(v) < 1 ? 4 : 2;
    return v.toLocaleString(undefined, { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** @param {unknown} v @returns {string} */
export function fmtSigned(v) {
    if (!isNum(v)) return DASH;
    const digits = Math.abs(v) < 1 ? 4 : 2;
    const s = Math.abs(v).toLocaleString(undefined, { minimumFractionDigits: digits, maximumFractionDigits: digits });
    return (v > 0 ? '+' : v < 0 ? '-' : '') + s;
}

/** @param {unknown} v @returns {string} */
export function fmtPct(v) {
    if (!isNum(v)) return DASH;
    const s = Math.abs(v).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return (v > 0 ? '+' : v < 0 ? '-' : '') + s + '%';
}

/** @param {unknown} v @returns {string} */
export function fmtVolume(v) {
    if (!isNum(v)) return DASH;
    return v.toLocaleString(undefined, { notation: 'compact', maximumFractionDigits: 1 });
}

/** @param {unknown} v @returns {string} */
export function fmtText(v) {
    return typeof v === 'string' && v.length > 0 ? v : DASH;
}

/** @param {unknown} v @returns {import('./types.js').Tone} */
export function toneOf(v) {
    if (!isNum(v)) return null;
    return v > 0 ? 'up' : v < 0 ? 'down' : 'flat';
}

/** @param {number} ts epoch ms @returns {string} */
export function fmtTime(ts) {
    if (!isNum(ts)) return DASH;
    return new Date(ts).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}
