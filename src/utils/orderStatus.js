// Order workflow (see supabase/migrations/20261116_order_dispatch.sql):
// the store approves and prepares the order, then a courier accepts it and delivers it.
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

// Short labels for badges: what the store / courier sees, and what the student sees
const SHORT = { ...LABELS, Received: 'New', Confirmed: 'Preparing', Ready: 'Ready' };
const CUSTOMER_SHORT = { ...LABELS, Received: 'Placed', Confirmed: 'Confirmed', Ready: 'Ready' };

export const statusLabel = (status) => LABELS[status] || status;
export const statusShort = (status) => SHORT[status] || status;
export const customerStatusShort = (status) => CUSTOMER_SHORT[status] || status;
export const isActiveOrder = (status) => status !== 'Delivered' && status !== 'Cancelled';

// What the student reads under each step of the timeline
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
