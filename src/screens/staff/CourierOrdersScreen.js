import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { needsAction, useOrderBoard } from '../../context/OrderBoardContext';
import OrderBoard from '../../components/OrderBoard';
import { placeLabel } from '../../utils/helpers';

// Courier board: Available → Accept, My deliveries → Pickup/Deliver, Done for finished runs
export default function CourierOrdersScreen() {
  const { user } = useAuth();
  const { courierAction } = useOrderBoard();
  // Orders assigned to the signed-in courier
  const mine = (o) => o.courierId === user.id;

  const tabs = [
    { key: 'available', label: 'Available', icon: 'notifications', filter: (o) => needsAction(o, 'courier'), empty: 'No orders waiting', emptyIcon: 'bicycle-outline' },
    { key: 'mine', label: 'My deliveries', icon: 'bicycle', filter: (o) => mine(o) && (o.status === 'Assigned' || o.status === 'On the way'), empty: 'No active delivery' },
    { key: 'done', label: 'Done', icon: 'checkmark-done', filter: (o) => mine(o) && o.status === 'Delivered', empty: 'No deliveries yet' },
  ];

  // Ticket note + Accept / Picked up / Delivered actions via courierAction
  const ticketProps = (order) => {
    if (needsAction(order, 'courier')) {
      return { note: `Pick up at ${order.storeName}`, actions: [{ title: 'Accept order', icon: 'hand-left', run: () => courierAction(order.id, 'accept') }] };
    }
    if (order.status === 'Assigned') {
      return { note: `Go to ${order.storeName} to pick it up`, actions: [{ title: 'Picked up', icon: 'bag-check', run: () => courierAction(order.id, 'pickup') }] };
    }
    if (order.status === 'On the way') {
      return {
        note: `Deliver to ${placeLabel(order.building, order.room)}${order.payment === 'cash' ? ' · collect the cash' : ''}`,
        actions: [{ title: 'Delivered', icon: 'checkmark-done', run: () => courierAction(order.id, 'deliver') }],
      };
    }
    return {};
  };

  return <OrderBoard tabs={tabs} ticketProps={ticketProps} />;
}
