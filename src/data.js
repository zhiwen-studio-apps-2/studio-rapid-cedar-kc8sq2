import { MARKET_DATA } from './config.js';

/** @param {unknown} v @returns {number|null} */
function numOrNull(v) {
    return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

/**
 * Row/shape filtering: drops rows without a symbol or a finite price, de-duplicates by symbol (keeps last).
 * @param {unknown} rows
 * @returns {import('./types.js').Quote[]}
 */
export function sanitizeQuotes(rows) {
    if (!Array.isArray(rows)) return [];
    /** @type {Map<string, import('./types.js').Quote>} */
    const bySymbol = new Map();
    for (const r of rows) {
        if (!r || typeof r !== 'object') continue;
        const rawSym = typeof r.symbol === 'string' ? r.symbol : r.ticker;
        if (typeof rawSym !== 'string' || rawSym.trim() === '') continue;
        const symbol = rawSym.trim().toUpperCase();
        const price = numOrNull(r.price !== undefined ? r.price : r.last);
        if (price === null) continue;
        const prevClose = numOrNull(r.previousClose !== undefined ? r.previousClose : r.prevClose);
        let change = numOrNull(r.change);
        if (change === null && prevClose !== null) change = price - prevClose;
        let changePct = numOrNull(r.changePercent !== undefined ? r.changePercent : r.changePct);
        if (changePct === null && change !== null && prevClose) changePct = (change / prevClose) * 100;
        bySymbol.set(symbol, {
            symbol,
            name: typeof r.name === 'string' && r.name.trim() !== '' ? r.name.trim() : null,
            price,
            change,
            changePct,
            open: numOrNull(r.open),
            high: numOrNull(r.high),
            low: numOrNull(r.low),
            prevClose,
            volume: numOrNull(r.volume),
        });
    }
    return [...bySymbol.values()];
}

/** @param {string} message @param {string} code */
function codedError(message, code) {
    const e = new Error(message);
    /** @type {any} */ (e).code = code;
    return e;
}

/**
 * @param {any} connectors
 * @returns {Promise<{id: string, name: string}>}
 */
async function resolveConnector(connectors) {
    const list = await connectors.list();
    const rest = Array.isArray(list) ? list.filter((c) => c && c.kind === 'rest') : [];
    if (MARKET_DATA.connectorId) {
        const hit = rest.find((c) => c.connectorId === MARKET_DATA.connectorId);
        if (!hit) throw codedError('Market data connector is not available', 'ERROR_STUDIO_CONNECTOR_NOT_ASSIGNED');
        return { id: hit.connectorId, name: hit.name };
    }
    if (rest.length === 1) return { id: rest[0].connectorId, name: rest[0].name };
    throw codedError('Market data connector is not configured', 'APP_CONNECTOR_NOT_CONFIGURED');
}

/**
 * @param {any} connectors
 * @param {string[]} symbols
 * @returns {Promise<import('./types.js').Quote[]>}
 */
export async function fetchQuotes(connectors, symbols) {
    const connector = await resolveConnector(connectors);
    const response = await connectors.fetch(connector.id, MARKET_DATA.quotesPath, {
        query: { [MARKET_DATA.symbolsParam]: symbols.join(',') },
    });
    if (!response.ok) {
        throw codedError('Market data request failed (HTTP ' + response.status + ')', 'APP_HTTP_ERROR');
    }
    const json = await response.json();
    const rows = Array.isArray(json) ? json : json && Array.isArray(json.quotes) ? json.quotes : json && Array.isArray(json.data) ? json.data : null;
    if (!rows) throw codedError('Unexpected market data response', 'APP_BAD_SHAPE');
    return sanitizeQuotes(rows);
}
