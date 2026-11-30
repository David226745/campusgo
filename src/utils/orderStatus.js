// Order status labels — used by tracking, orders list, and store/courier boards.

/** Full workflow steps after place_order. Linked to OrderTrackingScreen. */
export const ORDER_STEPS = ['Received', 'Confirmed', 'Ready', 'Assigned', 'On the way', 'Delivered'];

const LABELS = {
  Received: 'Order placed',
  Confirmed: 'Order confirmed',
  Ready: 'Ready – waiting for courier',
  Assigned: 'Courier assigned',
  'On the way': 'On the way',
  Delivered: 'Delivered',
  Cancelled: 'Cancelled',
};

const SHORT = { ...LABELS, Received: 'New', Confirmed: 'Preparing', Ready: 'Ready' };
const CUSTOMER_SHORT = { ...LABELS, Received: 'Placed', Confirmed: 'Confirmed', Ready: 'Ready' };

/** Long student-facing status text. Linked to OrderTrackingScreen. */
export const statusLabel = (status) => LABELS[status] || status;

/** Short badge for store/courier/admin boards. Linked to OrderTicket. */
export const statusShort = (status) => SHORT[status] || status;

/** Short badge for the student's Orders list. Linked to OrdersScreen. */
export const customerStatusShort = (status) => CUSTOMER_SHORT[status] || status;

/** True while the order is still in progress. Linked to filters and badges. */
export const isActiveOrder = (status) => status !== 'Delivered' && status !== 'Cancelled';

/** Hint under each timeline step on the tracking screen. Linked to OrderTrackingScreen. */
export function stepHint(step, order) {
  const courier = order.courier || 'Your courier';
  switch (step) {
    case 'Received':
      return 'Waiting for the store to confirm';
    case 'Confirmed':
      return order.storeId === 'printing' ? 'The Printing Office is printing your document' : 'The store is preparing your order';
    case 'Ready':
      return order.storeId === 'printing' ? 'Printed – waiting for a courier' : 'Packed and waiting for a courier';
    case 'Assigned':
      return `${courier} is heading to pick it up`;
    case 'On the way':
      return `${courier} is bringing it to you`;
    default:
      return 'Enjoy!';
  }
}
