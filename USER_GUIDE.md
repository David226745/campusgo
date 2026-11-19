# CampusGo – User Guide

CampusGo lets students and staff of Université Antonine order from the campus cafeteria, coffee corner, bookstore and printing office, and get the order delivered to their classroom during a class break.

---

## 1. Installing and starting the app

1. Install **Node.js** on your computer and the **Expo Go** app on your phone.
2. Open a terminal in the `campusgo` folder and run:
   ```bash
   npm install
   npx expo start
   ```
3. Scan the QR code:
   - **Android:** with the Expo Go app.
   - **iPhone:** with the Camera app.

   Your phone and computer must be on the same Wi-Fi. If they can't connect, run `npx expo start --tunnel` instead.

---

## 2. Signing in

| Action | How |
|---|---|
| **Sign in** | Enter your university email (must end with `@ua.edu.lb`) and password, then tap **Sign in**. |
| **Student demo account** | `demo@ua.edu.lb` / `campus123` |
| **Admin demo account** | `admin@ua.edu.lb` / `admin1234` (opens the admin panel, see section 11) |
| **Create an account** | Tap **Create an account** and fill in your full name, email, 8-digit student/staff ID, faculty, phone number and password. |

**Forgot your password?** Tap **Forgot password?** under the password field. Enter your university email, your student/staff ID and the phone number of your account, then your new password.
- Students: the new password works right away.
- Store teams and couriers: the request is sent to the admin. The new password works once the admin approves it. The Login and Sign-up pages show a message with the answer: **waiting** (yellow), **approved** (green: sign in with the new password) or **rejected** (red: the old password still works). Tap ✕ to hide it.

Every time the app is opened (or restarted), it asks you to sign in again. While your account loads, a grey outline of the app (a skeleton screen) is shown for a moment.

Rules checked by the form:
- Email must end with `@ua.edu.lb`.
- The ID must be exactly 8 digits.
- The phone number must be 8 digits (optionally starting with `+961`).
- The password must be at least 8 characters and contain a number.

Each error appears under its field.

---

## 3. Stores (Home)

- The photo at the top greets you. Under it, the **yellow tile** shows the next delivery slot and the **green tile** shows your wallet balance. Tap the green tile to open the wallet.
- Each store shows its category, average preparation time and opening hours.
- The **Open / Closed** badge is based on the current time.
- To find a store, use the **search bar** or the **category chips** (Food, Drinks, Stationery, Printing).

---

## 4. Ordering a product

1. Tap a store to see its menu, grouped by category.
2. Tap a product (or its **+** button). A **quick view** opens: photo, price, description, options and quantity.
3. Choose its options (size, extras) and the quantity. The price updates as you choose.
4. Tap **Add to cart**. The button shows **Added ✓** and the cart badge goes up. You can keep adding, or tap **View cart**.
5. Close the quick view with **X**, by tapping outside it, or with **Esc** (web) / the back button (Android). **View full details** opens the full product page.

Notes:
- **Out of stock** products are shown but can't be added.
- Closed stores can be browsed but can't take orders.
- **One store per cart:** if your cart already has items from another store, the app asks whether to empty it first.
- The bag button (top right) and the **Cart** tab show how many items are in your cart.
- Every screen you open from another one has a **back arrow** at the top left.

---

## 5. Printing a document

1. Open the **Print** tab.
2. Tap **Choose a file** and pick the document from your phone or computer: PDF, Word, PowerPoint or an image, up to 25 MB.
   - For a PDF, the number of pages is filled in for you ("12 pages found"). Check it, and change it if needed.
   - When you tap **Add to cart**, the file is sent to the Printing Office (the button shows **Uploading file…**). Only you, the Printing Office team and the admin can open it. The Printing Office opens it from the order with **Open file to print**; you can open yours from the order tracking screen with **View my file**.
   - Removing the printing job from your cart deletes the file.
   - Use the arrows button to pick another file, or **×** to remove it.
3. Enter (or check) the number of pages, and the number of copies.
4. Choose:
   - **Color:** Black & white ($0.05/page) or Color ($0.25/page).
   - **Sides:** single- or double-sided.
   - **Binding:** none, staple (+$0.10 per copy) or spiral (+$1.50 per copy).
5. The **Price** card updates live.
6. Tap **Add to cart**.

Limits: pages and copies must be greater than 0, and an order can have at most **200 printed pages** (pages × copies).

---

## 6. Cart and checkout

**Cart:**
- Change quantities with **− / +**, or tap **Remove**.
- Delivery costs **$0.50**, and is **free from $10**.
- The **minimum order** is **$2**.

**Checkout:**
1. **Delivery location:** tap your building on the **campus map** (or choose it in the list under the map), then tap your room. The selected building is outlined on the map with a check mark.

   | Building | |
   |---|---|
   | A | Admission building |
   | B | Nursing building |
   | C | Engineering building |
   | D | Engineering building |
   | G | Business building |
   | H | Sports Science building |
   | K | Main building |

   Every building has the same rooms, floor by floor:
   - Floor 1: 1.1, 1.4, 1.5, 1.6, 1.7
   - Floor 2: 2.1, 2.4, 2.5, 2.6, 2.7
   - Floor 3: 3.1, 3.4, 3.5, 3.6, 3.7

   The room starts with the building letter: building D, room 1.1 is **D1.1**. If you have saved locations, tap one to fill both.

   You can also choose the **Green Field** (tap the sports field on the map): an outdoor place with no rooms, where the courier meets you on the field.

   **Not in the list?** Choose **Other location**, describe where you are (e.g. "Parking lot near gate 2, next to the blue car"), and add a photo of the place if you want: **Take photo** opens the camera, **From gallery** picks an existing photo. The courier, the store and the admin see your description and can open the photo; you find them again on the order tracking screen.
2. **Delivery time:** choose a class-break slot. A slot is greyed out if it has already passed or if the store doesn't have enough time to prepare the order.
3. **Payment:** choose **Campus Wallet**, **Cash on delivery** or **Whish Money**. Wallet or Whish payment is refused if the balance is too low. If no Whish account is linked yet, tapping **Whish Money** opens the screen to link one. A cancelled or rejected order is refunded where it was paid from (wallet or Whish).
4. Check the summary and tap **Place order**, then confirm.

---

## 7. Tracking an order

The tracking screen opens right after you place an order. You can also open it from the **Orders** tab.

- **Status timeline:** Received → Preparing → On the way → Delivered to Building X, Room Y. The time each step was reached is shown under it. The steps are simulated and change every few seconds.
- The screen also shows the courier's name, the estimated delivery slot, the delivery location and the payment method.
- **Cancel order** is only available while the status is *Received*. Wallet payments are refunded automatically.
- Once delivered, you can **rate** the order from 1 to 5 stars and leave a comment.

---

## 8. Orders history

- Lists all your orders with date, store, total and status.
- Filter by **store** and by **status** (Active, Delivered, Cancelled).
- **Track / Details** opens the tracking screen.
- **Reorder** copies the order's items into your cart. Products that are now out of stock are skipped.

---

## 9. Profile and wallet

**Profile:**
- Shows your name, email, ID, faculty, phone and number of orders.
- **Edit profile:** change your name, faculty, phone number or password. Your email and ID can't be changed.
- **Saved delivery locations:** tap **+ Add**, give the location a name (e.g. "My Lab"), then choose a building and tap a room (e.g. D1.1). Tap the trash icon to delete one.
- **Log out** is at the bottom.

**Campus Wallet:**
- Every new account starts with $20.
- To top up, choose where the money comes from (**Card**, simulated, or **Whish Money**), choose an amount ($5, $10, $20 or $50) and tap **Top up**.
- The transactions list shows top-ups (green), payments (red) and refunds.

**Whish Money (demo account):** Profile → **Whish Money**.
- No real Whish account or money is used: this is a dummy account for the demo.
- To link it: enter a phone number and the name on the account, tap **Send code**, then type the 4-digit code shown in the "simulated SMS" message and tap **Link account**. The account starts with $100.
- **Add $50** adds demo money (up to $1,000). **Top up wallet** moves money from Whish to your Campus Wallet.
- Pay an order with Whish at checkout. The Whish transactions list shows every payment, top-up and refund.
- **Unlink Whish account** removes the demo account and its history (your Campus Wallet is not changed).

---

## 10. Presenting outside campus hours

Opening hours use campus time (Beirut), so in the evening or on Sunday most stores show **Closed** and cannot take orders.

To present at any time:
- order from the **Always Open Test Shop** (it is always open), or
- sign in as admin → **Stores** → **Edit** a store → **Schedule** → **Open mode: Always open**. Set it back to **Opening hours** afterwards.

---

## 11. Appearance

Turn on **Dark mode** under **Appearance** in Profile or Admin Settings. CampusGo remembers the choice on this device. Dark mode uses midnight navy backgrounds, slate cards, warm cream text, and apricot actions.

---

## 12. Admin panel

Sign in with an admin account (demo: `admin@ua.edu.lb` / `admin1234`). Admins get their own tabs instead of the ordering app.

**Stores tab**
- Tap **+** (top right) to add a store. Fill in its name, category, service (Cafeteria, Printing or Other, used by the revenue report), description, icon, color, preparation time, open mode, opening and closing hours (HH:MM) and open days.
- **Open mode:** *Opening hours* (normal), *Always open* (orders at any hour, for testing) or *Always closed*. A store that is not on *Opening hours* shows an extra badge on its card.
- On a store card:
  - **Products** lists the store's products.
  - **Edit** changes the store.
  - **Delete** removes the store and all its products.
- The **Printing Office** can be edited but not deleted, because the Print tab uses it.

**Products** (from a store card)
- Tap **+** to add a product: name, category, price, an emoji, a description, and optionally the web address of a photo. The emoji is shown when there is no photo or the photo cannot load.
- Use the **switch** to mark a product in or out of stock.
- Tap the pencil to edit a product, or the trash icon to delete it.

**Staff tab**
- **Accounts:**
  - Search, or filter by role (Student, Staff, Admin).
  - Tap **+** to create an account.
  - Tap an account to edit its role, faculty, phone or password.
  - Tap the trash icon to delete an account. This also deletes its orders and wallet.
  - You cannot delete your own account or remove your own admin role.
- **Couriers:** add or remove delivery staff. A courier from this list is assigned to each new order.

**Revenue tab**
- **Daily:** pick a day with the ‹ › arrows (today by default) to see the revenue, the number of orders, the delivery fees, the average order, and the split by service (Cafeteria, Printing, Other).
- **Monthly:** pick a month to see the same totals and a day-by-day list. Tap a day to open it in the daily view.
- Only **delivered** orders count. Revenue is what students paid, delivery fees included. Days follow campus time.

**Password resets** (Settings tab → **Password resets**; the Settings tab shows a red number when requests are waiting, and a notification appears)
- **Waiting for approval:** requests from store teams and couriers, with the requested password. Tap **Approve** (the password is changed) or **Reject**.
- **History:** every password reset: who, account type, when, approved / rejected / changed by the student, and the new password.

**Settings tab**
- An overview of how many stores, products, accounts and couriers there are.
- **Reset catalog to original data** puts stores, products and couriers back to the mock data. Accounts are not changed.
- **Log out**.

All changes are saved in the shared Supabase database and appear on every phone right away. For example, a new store appears on their Home screen.
