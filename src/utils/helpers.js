export const money = (n) => `$${Number(n || 0).toFixed(2)}`;

export const MIN_ORDER = 2;
export const FREE_DELIVERY_FROM = 10;
export const DELIVERY_FEE = 0.5;

export function deliveryFeeFor(subtotal) {
  return subtotal >= FREE_DELIVERY_FROM ? 0 : DELIVERY_FEE;
}

export function makeId(prefix) {
  return `${prefix}${Date.now().toString().slice(-6)}${Math.floor(Math.random() * 10)}`;
}

// Payment methods of an order (orders.payment)
export const PAYMENT_LABELS = {
  wallet: 'Campus Wallet',
  cash: 'Cash on delivery',
  whish: 'Whish Money',
};

// Where an order is delivered: "Building D, Room D1.1", or just "Green Field"
// (a place without rooms uses its own name as the room)
export function placeLabel(building, room) {
  return !room || room === building ? building : `${building}, Room ${room}`;
}

// Service types used by the revenue report (stores.service_type / orders.service_type)
export const SERVICES = {
  cafeteria: 'Cafeteria',
  printing: 'Printing',
  other: 'Other',
};
