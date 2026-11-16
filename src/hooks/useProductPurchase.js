import { useState } from 'react';
import { qtyInCart, stockOf, useCatalog } from '../context/CatalogContext';
import { useApp } from '../context/AppContext';
import { useDialog } from '../context/DialogContext';
import { isStoreOpen } from '../utils/time';

// Everything needed to buy one product: option choices, price, quantity limited by the
// stock, and adding to the cart. Shared by the product page and the quick-view window,
// so both follow exactly the same rules (stock, closed store, one store per cart).
export default function useProductPurchase(product, store) {
  const showDialog = useDialog();
  const catalog = useCatalog();
  const { addToCart, cart } = useApp();
  const options = product?.options || [];

  // selections: { [optionName]: [choiceLabel, ...] } — single-choice groups default to the first choice
  const [selected, setSelected] = useState(() => Object.fromEntries(options.map((o) => [o.name, o.multiple ? [] : [o.choices[0].label]])));
  const [qty, setQty] = useState(1);

  const toggle = (opt, label) =>
    setSelected((s) => {
      if (!opt.multiple) return { ...s, [opt.name]: [label] };
      const cur = s[opt.name] || [];
      return { ...s, [opt.name]: cur.includes(label) ? cur.filter((l) => l !== label) : [...cur, label] };
    });

  const picked = (o) => selected[o.name] || [];
  const extras = options.reduce((sum, o) => sum + o.choices.filter((c) => picked(o).includes(c.label)).reduce((a, c) => a + c.price, 0), 0);
  const unitPrice = (product?.price || 0) + extras;
  const details = options
    .map((o) => picked(o).join(', '))
    .filter(Boolean)
    .join(' · ');

  // Available quantity (set by the admin), minus what is already in the cart
  const open = isStoreOpen(store);
  const stock = stockOf(product);
  const inCart = product && store && cart.storeId === store.id ? qtyInCart(cart, product.id) : 0;
  const remaining = Math.max(0, stock - inCart);
  const chosen = Math.min(qty, remaining); // never more than what is left
  const canAdd = !!product && !!store && remaining > 0 && open;
  const buttonLabel = stock === 0 ? 'Out of stock' : remaining === 0 ? 'All in your cart' : !open ? 'Store closed' : 'Add to cart';

  // Adds the current choice to the cart. onAdded(count) runs after a successful add.
  const add = (onAdded, replace = false) => {
    if (!canAdd) return;
    const item = {
      key: `${product.id}|${details}`,
      productId: product.id,
      name: product.name,
      emoji: product.emoji,
      image: product.image,
      details,
      unitPrice,
      qty: chosen,
    };
    const res = addToCart(store.id, item, { replace });
    if (res === 'other_store') {
      const other = catalog.getStore(cart.storeId);
      showDialog(
        'Start a new cart?',
        `Your cart already contains items from ${other?.name || 'another store'}. A cart can only contain products from one store. Empty it and add this item?`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Empty cart', style: 'destructive', onPress: () => add(onAdded, true) },
        ]
      );
      return;
    }
    setQty(1);
    onAdded?.(chosen);
  };

  return { selected, toggle, qty, setQty, unitPrice, details, open, stock, inCart, remaining, chosen, canAdd, buttonLabel, add };
}
