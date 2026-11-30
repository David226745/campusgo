// Money, fees and delivery labels — used by Cart, Checkout, Orders, Wallet, admin tickets.

/** Formats a number as money for the UI, e.g. 3.5 → "$3.50". Linked to almost every price display. */
export const money = (n) => `$${Number(n || 0).toFixed(2)}`;

export const MIN_ORDER = 2;
export const FREE_DELIVERY_FROM = 10;
export const DELIVERY_FEE = 0.5;

/** Returns $0.50 delivery, or free from $10. Linked to CartScreen and CheckoutScreen. */
export function deliveryFeeFor(subtotal) {
  return subtotal >= FREE_DELIVERY_FROM ? 0 : DELIVERY_FEE;
}

/** Builds a short unique id (cart lines, new stores…). Linked to PrintingScreen and CatalogContext. */
export function makeId(prefix) {
  return `${prefix}${Date.now().toString().slice(-6)}${Math.floor(Math.random() * 10)}`;
}

/** Labels for orders.payment. Linked to CheckoutScreen and order tickets. */
export const PAYMENT_LABELS = {
  wallet: 'Campus Wallet',
  cash: 'Cash on delivery',
  whish: 'Whish Money',
};

/** Shows "Building D, Room D1.1" or just "Green Field". Linked to tracking and staff tickets. */
export function placeLabel(building, room) {
  return !room || room === building ? building : `${building}, Room ${room}`;
}

/** Service groups for the admin revenue report. Linked to AdminRevenueScreen. */
export const SERVICES = {
  cafeteria: 'Cafeteria',
  printing: 'Printing',
  other: 'Other',
};
