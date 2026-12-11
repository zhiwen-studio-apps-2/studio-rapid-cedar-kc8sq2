/**
 * Shared type definitions (JSDoc). No runtime code.
 *
 * @typedef {Object} Quote
 * @property {string} symbol
 * @property {string|null} name
 * @property {number} price
 * @property {number|null} change        Absolute change vs previous close
 * @property {number|null} changePct     Percent change (1.5 means +1.5%)
 * @property {number|null} open
 * @property {number|null} high
 * @property {number|null} low
 * @property {number|null} prevClose
 * @property {number|null} volume
 *
 * @typedef {'up'|'down'|'flat'|null} Tone
 *
 * @typedef {Object} CellView
 * @property {string} text
 * @property {Tone} tone
 *
 * @typedef {Object} ColumnDef
 * @property {string} key
 * @property {string} label
 * @property {boolean} numeric
 * @property {(q: Quote) => (number|string|null)} sortValue
 * @property {(q: Quote) => CellView} cell
 *
 * @typedef {Object} SortState
 * @property {string|null} key   'symbol' or a column key; null = manual order
 * @property {'asc'|'desc'} dir
 *
 * @typedef {Object} Prefs
 * @property {string[]} symbols
 * @property {string[]} columns
 * @property {SortState} sort
 */
export {};
