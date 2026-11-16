import React from 'react';
import { useOrderBoard } from '../../context/OrderBoardContext';
import { useDialog } from '../../context/DialogContext';
import OrderBoard from '../../components/OrderBoard';

const TABS = [
  { key: 'todo', label: 'To do', icon: 'flame', filter: (o) => o.status === 'Received' || o.status === 'Confirmed', empty: 'No orders to prepare' },
  { key: 'courier', label: 'Courier', icon: 'bicycle', filter: (o) => ['Ready', 'Assigned', 'On the way'].includes(o.status), empty: 'Nothing with couriers' },
  { key: 'done', label: 'Done', icon: 'checkmark-done', filter: (o) => o.status === 'Delivered' || o.status === 'Cancelled', empty: 'No finished orders yet' },
];

// Buttons of a store team (also used by the admin): Approve → Mark as ready, or Reject a new order
export function useStoreTicket() {
  const { storeAction } = useOrderBoard();
  const showDialog = useDialog();

  const confirmReject = (order) =>
    new Promise((resolve) =>
      showDialog(
        'Reject order?',
        order.payment === 'wallet' ? 'The student is refunded and the items go back in stock.' : 'The items go back in stock.',
        [
          { text: 'Keep', style: 'cancel', onPress: () => resolve(null) },
          { text: 'Reject', style: 'destructive', onPress: () => storeAction(order.id, 'reject').then(resolve) },
        ]
      )
    );

  return (order) => {
    switch (order.status) {
      case 'Received':
        return {
          actions: [
            { title: 'Reject', icon: 'close', variant: 'danger', run: () => confirmReject(order) },
            { title: 'Approve', icon: 'checkmark', run: () => storeAction(order.id, 'approve') },
          ],
        };
      case 'Confirmed':
        return { note: 'Approved – preparing', actions: [{ title: 'Mark as ready', icon: 'bag-check', run: () => storeAction(order.id, 'ready') }] };
      case 'Ready':
        return { note: 'Ready – waiting for a courier to accept it' };
      case 'Assigned':
        return { note: 'The courier is coming to pick it up' };
      case 'On the way':
        return { note: 'Picked up – on the way to the student' };
      default:
        return {};
    }
  };
}

export default function StoreOrdersScreen() {
  const ticketProps = useStoreTicket();
  return <OrderBoard tabs={TABS} ticketProps={ticketProps} />;
}
