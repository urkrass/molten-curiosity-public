/**
 * @typedef {'Equipment' | 'Disposable' | 'Reagent'} ItemCategory
 */

/**
 * @typedef {Object} Location
 * @property {string} id
 * @property {string} name
 * @property {string} type
 */

/**
 * @typedef {Object} Item
 * @property {string} id
 * @property {string} name
 * @property {ItemCategory} category
 * @property {string} unit
 * @property {string[]} [hazardTags]
 * @property {string} [preferredStorage]
 */

/**
 * @typedef {Object} Lot
 * @property {string} id
 * @property {string} itemId
 * @property {number} quantity
 * @property {string} locationId
 * @property {string} [expiryDate]
 * @property {string} receivedDate
 */

/**
 * @typedef {Object} LocationState
 * @property {string} locationId
 * @property {string} locationName
 * @property {number} itemCount
 * @property {number} lotCount
 * @property {number} totalQuantity
 * @property {string[]} hazardGroups
 * @property {string[]} ghsCodes
 * @property {number} lowStockItemCount
 * @property {number} expiringLotCount
 * @property {number} expiredLotCount
 * @property {string | null} nextExpiryAt
 * @property {{ source: string, conflict: string }[]} conflicts
 */
