// Storage utility for local data persistence

export const StorageKeys = {
  CART: 'shopsphere_cart',
  WISHLIST: 'shopsphere_wishlist',
  COMPARE: 'shopsphere_compare',
  RECENTLY_VIEWED: 'shopsphere_recently_viewed',
  SAVED_ITEMS: 'shopsphere_saved_items',
  ORDERS: 'shopsphere_orders',
  ADDRESSES: 'shopsphere_addresses',
  PROFILE: 'shopsphere_profile',
  NOTIFICATIONS: 'shopsphere_notifications',
  SEARCH_HISTORY: 'shopsphere_search_history',
  THEME: 'shopsphere_theme',
  LANGUAGE: 'shopsphere_language',
  COUPONS: 'shopsphere_coupons',
  REVIEWS: 'shopsphere_reviews'
};

/**
 * Safely read data from localStorage
 * @param key The key to read from
 * @param fallback Default value if parsing fails or key doesn't exist
 */
export const readStorage = <T>(key: string, fallback: T): T => {
  try {
    const item = window.localStorage.getItem(key);
    return item ? (JSON.parse(item) as T) : fallback;
  } catch (error) {
    console.warn(`Error reading localStorage key "${key}":`, error);
    return fallback;
  }
};

/**
 * Safely write data to localStorage
 * @param key The key to write to
 * @param value The value to store
 */
export const writeStorage = <T>(key: string, value: T): void => {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.warn(`Error setting localStorage key "${key}":`, error);
  }
};
