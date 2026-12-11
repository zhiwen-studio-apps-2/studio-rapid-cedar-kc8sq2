import { COLUMNS, DEFAULT_COLUMNS } from './columns.js';
import { MAX_SYMBOLS, SYMBOL_PATTERN } from './config.js';

const KEY = 'here.watchlist.v1';
const DEFAULT_SYMBOLS = ['AAPL', 'MSFT', 'NVDA', 'AMZN', 'GOOGL', 'TSLA'];

/** @param {unknown} s @returns {string|null} */
export function normaliseSymbol(s) {
    if (typeof s !== 'string') return null;
    const v = s.trim().toUpperCase();
    return SYMBOL_PATTERN.test(v) ? v : null;
}

/** @returns {import('./types.js').Prefs} */
function defaults() {
    return { symbols: DEFAULT_SYMBOLS.slice(), columns: DEFAULT_COLUMNS.slice(), sort: { key: null, dir: 'asc' } };
}

/** Loads and validates persisted preferences (storage is untrusted). @returns {import('./types.js').Prefs} */
export function loadPrefs() {
    const base = defaults();
    try {
        const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
        if (!raw || typeof raw !== 'object') return base;
        if (Array.isArray(raw.symbols)) {
            const seen = new Set();
            for (const s of raw.symbols) {
                const n = normaliseSymbol(s);
                if (n) seen.add(n);
                if (seen.size >= MAX_SYMBOLS) break;
            }
            base.symbols = [...seen];
        }
        if (Array.isArray(raw.columns)) {
            const valid = new Set(COLUMNS.map((c) => c.key));
            base.columns = raw.columns.filter((k) => typeof k === 'string' && valid.has(k));
        }
        const sk = raw.sort && raw.sort.key;
        if (sk === 'symbol' || COLUMNS.some((c) => c.key === sk)) {
            base.sort = { key: sk, dir: raw.sort.dir === 'desc' ? 'desc' : 'asc' };
        }
    } catch {
        /* fall back to defaults */
    }
    return base;
}

/** @param {import('./types.js').Prefs} prefs */
export function savePrefs(prefs) {
    try {
        localStorage.setItem(KEY, JSON.stringify(prefs));
    } catch {
        /* storage unavailable; preferences last for this session only */
    }
}
