import React from 'react';
import { useOrderBoard } from '../../context/OrderBoardContext';
import { useDialog } from '../../context/DialogContext';
import OrderBoard from '../../components/OrderBoard';

const TABS = [
  { key: 'todo', label: 'To do', icon: 'flame', filter: (o) => o.status === 'Received' || o.status === 'Confirmed', empty: 'No orders to prepare' },
  { key: 'courier', label: 'Courier', icon: 'bicycle', filter: (o) => ['Ready', 'Assigned', 'On the way'].includes(o.status), empty: 'Nothing with couriers' },
  { key: 'done', label: 'Done', icon: 'checkmark-done', filter: (o) => o.status === 'Delivered' || o.status === 'Cancelled', empty: 'No finished orders yet' },
];

// Store-team ticket actions: Approve → Ready (or print flow), Reject; also reused by admin
export function useStoreTicket() {
  const { storeAction } = useOrderBoard();
  const showDialog = useDialog();

  // Confirm dialog before reject; cash restocks, card also refunds the student
  const confirmReject = (order) =>
    new Promise((resolve) =>
      showDialog(
        'Reject order?',
        order.payment === 'cash' ? 'The items go back in stock.' : 'The student is refunded and the items go back in stock.',
        [
          { text: 'Keep', style: 'cancel', onPress: () => resolve(null) },
          { text: 'Reject', style: 'destructive', onPress: () => storeAction(order.id, 'reject').then(resolve) },
        ]
      )
    );

  // Per-status note + buttons for OrderBoard tickets (printing office has a special ready label)
  return (order) => {
    const isPrint = order.storeId === 'printing' || order.team === 'printing' || order.items?.some((i) => i.productId === 'print-job');
    switch (order.status) {
      case 'Received':
        return {
          actions: [
            { title: 'Reject', icon: 'close', variant: 'danger', run: () => confirmReject(order) },
            { title: 'Approve', icon: 'checkmark', run: () => storeAction(order.id, 'approve') },
          ],
        };
      case 'Confirmed':
        // Printing Office: staff prints the document physically, then hands it to the courier
        return isPrint
          ? {
              note: 'Approved – print the document, then mark it ready for the courier',
              actions: [{ title: 'Printed – ready for courier', icon: 'print', run: () => storeAction(order.id, 'ready') }],
            }
          : { note: 'Approved – preparing', actions: [{ title: 'Mark as ready', icon: 'bag-check', run: () => storeAction(order.id, 'ready') }] };
      case 'Ready':
        return { note: isPrint ? 'Printed and packed – waiting for a courier to pick it up' : 'Ready – waiting for a courier to accept it' };
      case 'Assigned':
        return { note: 'The courier is coming to pick it up' };
      case 'On the way':
        return { note: 'Picked up – on the way to the student' };
      default:
        return {};
    }
  };
}

// Store orders board: To do / Courier / Done tabs wired to useStoreTicket actions
export default function StoreOrdersScreen() {
  const ticketProps = useStoreTicket();
  return <OrderBoard tabs={TABS} ticketProps={ticketProps} />;
}
