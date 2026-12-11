/**
 * Market data source configuration.
 *
 * ASSUMPTION: the API catalog does not document a specific quotes endpoint.
 * Set `connectorId` to the id of your licensed market-data REST connector and
 * adjust `quotesPath` / `symbolsParam` to match its documented endpoint.
 * If `connectorId` is empty and the viewer has exactly one REST connector,
 * that connector is used.
 *
 * Expected response: an array (or { quotes: [] } / { data: [] }) of rows with
 * symbol, name, price, change, changePercent, open, high, low, previousClose, volume.
 */
export const MARKET_DATA = {
    connectorId: '',
    quotesPath: '/v1/quotes',
    symbolsParam: 'symbols',
};

export const MAX_SYMBOLS = 50;
export const STALE_AFTER_MS = 120000;
export const SYMBOL_PATTERN = /^[A-Z0-9][A-Z0-9.\-^=]{0,11}$/;
