# CampusGo – Antonine Campus Delivery (design 2)

React Native (Expo) app for ordering from the on-campus services (Cafeteria, Coffee Corner, Bookstore & Stationery, Printing Office) and getting the order delivered to a building and room during a class break.

This is the second design of the app: same features as the first project, with a new look (orange and teal, rounded shadowed cards, photos) built mainly from the course chapters 13–18.

## Course concepts used

| Chapter | Where it is used |
|---|---|
| 15 – Components, props, state | Small child components that receive props (`ProductCard`, `MenuRow`, `Stat`, `InfoTile`, `SegmentButton`…), `useState` in every form and filter |
| 16 – Style | `StyleSheet.create` everywhere, arrays of styles for variants (`[styles.chip, selected && styles.chipSelected]`), inline styles only for values known at render time (theme colors, progress width) |
| 17 – Dimensions and Flexbox | `flex: 1` tiles that share a row, `flexDirection: 'row'`, `justifyContent: 'space-between'`, `alignItems`, `flexWrap` grids with `width: '48%'`, `gap` / `rowGap`, percentage width for the free-delivery bar |
| 18 – Core components | `View`, nested `Text`, `Image` (bundled logo with `require`, web photos with `uri`), `ImageBackground` (home hero, store cover), `resizeMode`, horizontal `ScrollView`, `FlatList`, `SafeAreaView` from `react-native-safe-area-context`, `StatusBar`, `Button`, `TouchableOpacity`, `TouchableHighlight`, `ActivityIndicator`, `Switch` |

Added beyond the chapters: web photos for stores and products (with an emoji fallback if a photo cannot load), a free-delivery progress bar in the cart, and one custom header with a back arrow on every screen that has a previous screen (`src/components/AppHeader.js`).

## Run

```bash
npm install
npx expo start
```

Scan the QR code with **Expo Go** on your phone, or press `a` for an Android emulator.

Demo accounts:
- Student: `demo@ua.edu.lb` / `campus123` (or create a new account)
- Admin: `admin@ua.edu.lb` / `admin1234` (opens the admin panel)
- Store teams: `cafeteria@ua.edu.lb` / `cafe1234` (Cafeteria + Coffee Corner), `bookstore@ua.edu.lb` / `books1234`, `printing@ua.edu.lb` / `print1234`
- Courier: `courier@ua.edu.lb` / `courier1234`

## Opening hours and open modes

Each store has an **open mode** (admin → Stores → Edit → Schedule):

| Open mode | Meaning |
|---|---|
| Opening hours (`auto`, default) | Open on its open days, between its opening and closing time, in **campus time (Asia/Beirut)**, whatever the phone's time zone |
| Always open (`always_open`) | Takes orders at any hour (for testing and demos) |
| Always closed (`always_closed`) | Takes no orders |

One rule decides: `isStoreOpen(store, now)` in `src/utils/time.js` for the screens, and the same rule in SQL (`public.is_store_open`) on the server, which refuses an order for a closed store (the stock and the wallet are left untouched).

To try ordering outside campus hours, set a store to *Always open* for a while (Admin → Stores → Edit), then back to *Opening hours*.

## Structure

```
App.js                         Navigation: login stack, user tabs, admin tabs (one stack per tab)
src/theme.js                   Light and dark color palettes, radii, spacing, shadow
src/components/AppHeader.js    Custom header with the back arrow, used by every stack
src/components/UI.js           Buttons, inputs, chips, badges, cards, Photo (web image with fallback)
src/context/ThemeContext.js    Light and dark themes (the choice is saved with the account)
src/lib/supabase.js            Supabase client (URL and key come from .env)
src/context/AuthContext.js     Login / sign-up / session with Supabase Auth, roles, admin account management
src/context/CatalogContext.js  Stores, products, buildings, slots, couriers, faculties, printing prices from Supabase; admin edits; live updates
src/context/AppContext.js      Cart, orders, wallet and saved locations from Supabase (with live updates)
supabase/seed.sql              Original catalog and demo accounts (also run by the admin's "Reset catalog")
tests/backend.test.mjs         Automated test of the whole backend (npm run test:backend)
tests/storeHours.test.mjs      Unit tests: opening rule and revenue dates (npm test)
src/components/QuickViewModal.js  Quick view of a product (bottom sheet on phones)
src/hooks/useProductPurchase.js   Options, price, stock limit and add-to-cart (product page + quick view)
src/screens/admin/AdminRevenueScreen.js  Admin revenue report (daily / monthly)
src/screens/admin/             Admin panel screens
src/utils/time.js           Opening hours, slot availability
src/utils/helpers.js        Money format, delivery fee rules, dialogs
src/components/             Reusable UI (buttons, inputs, chips, badges…)
src/screens/                All screens
```

## Screens & business rules

| Screen | Rules |
|---|---|
| Login / Sign-up | Email must end with `@ua.edu.lb`, ID = 8 digits, phone = 8 digits, password ≥ 8 chars with a number |
| Home | Open/Closed badge from opening hours, search, category filter, next slot + wallet banner |
| Store menu / Product | Grouped by category, options + quantity, out-of-stock can't be added, cart = one store only |
| Printing | B&W $0.05/page, color $0.25/page, staple +$0.10, spiral +$1.50 (per copy); max 200 printed pages per order |
| Cart / Checkout | Min order $2, delivery $0.50 (free from $10), building + room required (room chosen from the list, e.g. D1.1), past / too-close slots disabled, wallet refused if balance too low |
| Tracking | Order placed → Order confirmed → Ready – waiting for courier → Courier assigned → On the way → Delivered, each step with its time, updated live as the store and the courier act; the courier's name and phone appear once assigned; cancel only until the store confirms (wallet refunded), 1–5 star rating |
| Store team (Orders tab) | New orders ring a sound. **Approve** → the button becomes **Mark as ready** → couriers are notified. **Reject** refunds the student and puts the stock back. The Cafeteria team also receives the Coffee Corner's orders |
| Courier (Deliveries tab) | Ready orders ring a sound. **Accept order** (first courier wins) → go to the store → **Picked up** → **Delivered** at the building and room |
| Admin – Orders | Every order live, with a sound for each new order: counts per stage, filter per store team, the courier who took each order; the admin can approve / mark ready on behalf of a store |
| Orders / Profile / Wallet | Filter by store/status, reorder, edit profile, saved locations, simulated top-up, transactions list |
| Admin – Stores | Add / edit / delete stores (name, category, cover photo address, icon, color, prep time, hours, days); the Printing Office can be edited but not deleted |
| Admin – Products | Add / edit / delete products per store (with an optional photo address), in-stock switch |
| Admin – Staff | Accounts: add, edit (type: student, staff, store team, courier, admin; faculty, phone, password), delete; Couriers: courier accounts and what each is delivering |
| Admin – Settings | Overview counts, reset catalog to the original data, log out |

See [USER_GUIDE.md](USER_GUIDE.md) for the step-by-step user guide.

## Backend (Supabase)

The app's data lives in a Supabase project named **CampusGo** (PostgreSQL database + authentication). Nothing has to be started on the computer: the app talks to Supabase over the internet, so it also works with `npx expo start --tunnel`.

The connection settings are in `.env` (`EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`). The publishable key is meant to be in the app; the data is protected by the security rules below. Restart `npx expo start` after changing `.env`.

### Tables

| Table | Content |
|---|---|
| `profiles` | One row per account: name, email, 8-digit ID, faculty, phone, role (student / staff / admin), wallet balance. Linked to the Supabase Auth user, which holds the (hashed) password. |
| `stores`, `products` | The catalog. `products.stock` is the available quantity. Deleting a store deletes its products. |
| `buildings`, `delivery_slots`, `couriers`, `settings` | Delivery locations, class-break slots, delivery staff, printing prices |
| `orders` | Orders with their items, totals, delivery place and time, status and the time of each status, store team, customer contact, and the courier who accepted it |
| `staff_assignments` | Which accounts are a store team (`kind = 'store'`, `team`) or a courier (`kind = 'courier'`). `stores.team` groups stores under one team (Coffee Corner → `cafeteria`) |
| `wallet_transactions` | Top-ups, payments and refunds |
| `saved_locations` | Each user's saved classrooms (building + room, e.g. D / D1.1, or GF / Green Field) |
| `whish_accounts`, `whish_transactions` | Dummy Whish Money account of a student (phone, name, demo balance) and its history. Read-only for the student: the balance only changes through the server functions. |

### Security rules (Row Level Security)

- Anyone can read the catalog; only admins can change stores, products and couriers. The Printing Office cannot be deleted.
- Students see only their own profile, orders, wallet history and saved locations. Admins see all accounts.
- On their own profile, a student can only change name, faculty and phone. Role, wallet balance, email and ID are protected.
- Orders and the wallet can't be written directly at all: they change only through the server functions, so prices, stock and balances can't be tampered with from the app.

### Server functions

Called from the app with `supabase.rpc(...)`. Each one runs as a single transaction.

| Function | What it does |
|---|---|
| `register_user` | Sign-up: checks the `@ua.edu.lb` email, 8-digit ID, phone and password, refuses duplicates, creates the account with a $20 welcome credit. No confirmation email is sent. |
| `place_order` | Checks and locks the stock (two students can't buy the same last item), checks the minimum order and the wallet, takes the stock, charges the wallet, saves the order as "Received" for its store team |
| `cancel_order` | Only while "Received": puts the stock back and refunds the wallet |
| `store_update_order` | Store team (or admin): `approve` (Received → Confirmed), `ready` (Confirmed → Ready), `reject` (Received → Cancelled, stock back, refund) |
| `courier_update_order` | Courier: `accept` a Ready order (locked, so only one courier gets it), `pickup` (→ On the way), `deliver` (→ Delivered) |
| `rate_order` | 1–5 stars and a comment, once, after delivery |
| `top_up` | Simulated wallet top-up of $5, $10, $20 or $50 |
| `link_whish`, `unlink_whish`, `whish_add_demo_funds`, `whish_top_up_wallet` | Dummy Whish Money: link an account (starts with $100), remove it, add $50 of demo money, move money from Whish to the wallet. `place_order` accepts `whish` as a payment method; cancelled and rejected Whish orders are refunded to Whish. |
| `admin_create_user`, `admin_update_user`, `admin_delete_user` | Admin account management (an admin can't delete themselves or remove their own admin role) |
| `reset_catalog` | Admin: restores the original catalog from `supabase/seed.sql` |
| `admin_revenue_day`, `admin_revenue_month` | Admin only: revenue of a campus day / month, per service (Cafeteria, Printing, Other), computed in SQL. Only **Delivered** orders count; revenue = what the student paid (items + delivery fee) |
| `is_store_open`, `campus_day` | The opening rule and the campus date (Asia/Beirut), used by the order check and the revenue report |

The SQL of each change is recorded in the Supabase dashboard under **Database → Migrations**. The order dispatch workflow is in `supabase/migrations/20261116_order_dispatch.sql`, the revenue report and open modes in `supabase/migrations/20261117_revenue_and_open_mode.sql`, the store-reject refund fix in `supabase/migrations/20261118_fix_store_reject_refund.sql`, the storage of files to print in `supabase/migrations/20261119_print_files.sql`, the room list in `supabase/migrations/20261120_rooms.sql`, the dummy Whish Money accounts and the Green Field in `supabase/migrations/20261121_whish_and_green_field.sql`, and the real campus buildings (A Admission, B Nursing, C and D Engineering, G Business, H Sports Science; E and F removed; Green Field id `GF`) in `supabase/migrations/20261122_campus_buildings.sql`, Building K (Main building) in `supabase/migrations/20261123_building_k.sql` (run each once in **SQL Editor**; all are already applied to the shared database).

**Revenue, not profit:** products have no cost price, so the report shows revenue only. To add profit later: a `cost_price` column on `products`, and `place_order` saving each item's cost in the order (so past profit does not change when a cost changes).

**Other location** (`supabase/migrations/20261127_other_location.sql`): for a place that is not in the list. The student writes a description (required, checked by the server) and can add a photo taken with the camera or picked from the gallery (`expo-image-picker`). The photo goes to the private bucket `location-photos` (the student's own folder); store teams, couriers and admins can open it from the order ticket ("View photo of the place"), other students cannot. Orders keep `location_note` and `location_photo`; `place_order` takes them as two optional parameters.

**Campus map:** `src/components/CampusMap.js` shows `assets/campus-map.webp` with a tap area over each building (positions in % of the image, so it works at any screen size). Tapping a building selects it, at checkout and when saving a location.

**Rooms:** every building has the same rooms (1.1, 1.4–1.7, 2.1, 2.4–2.7, 3.1, 3.4–3.7), stored in the `settings` table under the key `rooms`. A room is written with its building letter (D1.1). The app shows them as a picker (`src/components/RoomPicker.js`), and the server (`is_valid_room`) refuses an order or a saved location whose room does not belong to its building.

**Files to print (Supabase Storage):** when a printing job is added to the cart, the chosen file is uploaded to the private bucket `print-files`, in a folder named after the student's account id. The cart line and the order keep its path (`filePath`). A student can only upload into their own folder and open or delete their own files; the Printing Office team and admins can open every file (with a private link that works for 10 minutes, from the **Open file to print** button on the order ticket). Wrong file types and files over 25 MB are refused by the server. A printing job removed from the cart deletes its file (`src/lib/printFiles.js`).

Store teams see only their stores' orders; couriers see only ready orders that nobody took yet, plus their own deliveries. Notification sounds (`assets/sounds/new-order.wav`, played with `expo-audio`) ring while the app is open.

**Notifications** (`src/lib/notify.js`, `expo-notifications`): the phone shows a notification when the status of the student's order changes, when a store team gets a new order or a courier gets a ready order, and when the admin receives a password request. These are local notifications, shown **only while the app is open and on screen**: nothing is shown when the app is in the background, closed, or the phone is locked or off. On the web, the browser's notifications are used while the tab is visible (after the user allows them).

**Courier delivery area** (`supabase/migrations/20261126_courier_zones_and_reset_result.sql`): a courier chooses the buildings they deliver to (Profile tab → My delivery area, saved in `staff_assignments.delivery_zones`; empty = every building). They only see, get notified for, and can accept the ready orders going to their buildings: the database rule that lets couriers read orders and `courier_update_order` both use `in_my_delivery_area()` (`supabase/migrations/20261130_courier_area_orders.sql`). Their own deliveries stay visible whatever the building.

**Forgot password** (`supabase/migrations/20261124_password_reset.sql`): the account is identified by its e-mail + student/staff ID + phone. Students set a new password right away; store teams and couriers send a request that an admin approves or rejects (Admin → Settings → Password resets, with a badge on the Settings tab). The phone that sent the request remembers it, and the Login and Sign-up pages show the admin's answer (waiting / approved / rejected, checked every 15 s with `password_request_result`). Every reset is logged in `password_resets` (admins only), including the new password in plain text, as asked for the demo; never do that with real users.

### JSON dummy data + Supabase

The demo catalog (stores, products, buildings, delivery slots, rooms, faculties, printing prices) is in **`src/data/campus.json`**, the project's mock data file. The app shows it as soon as it starts, then replaces it with the live data from Supabase (stock, stores and products added by the admin). If Supabase cannot be reached, the catalog from the JSON file stays on screen.

New data always goes to Supabase: accounts, carts, orders, wallets, Whish accounts, saved locations, and stores or products created by the admin.

```bash
npm run data:export
```
saves the current Supabase catalog into `src/data/campus.json`.

```bash
npm run data:upload
```
sends `src/data/campus.json` to Supabase (signs in as the demo admin, server function `admin_import_catalog`): stores and products that are missing are added (existing ones, with their live stock, are kept); buildings, delivery slots and settings are updated from the file.

### Everything else is in Supabase

Accounts, cart, orders, wallet, saved locations and the dark-mode choice are stored in **Supabase** (source of truth) and mirrored on the phone with **AsyncStorage** (`src/lib/localCache.js`), so they reappear quickly after a restart. The sign-in session is also kept in AsyncStorage (`persistSession: true` in `src/lib/supabase.js`). Passwords are never stored on the phone — only Supabase Auth holds them. Logging out clears that account's local mirror. The catalog still uses `campus.json` as a startup fallback, then live Supabase data.

**Live updates:** when stock, stores, couriers or an order change, Supabase tells every open app right away (Realtime), and the catalog is also reloaded every 30 seconds.

### Working as a team

Everyone who runs this project uses the **same** Supabase database, because the connection settings are in `.env`, which is part of the repository. An account or order created on one phone is visible on the others.

1. Your teammate clones the repository, runs `npm install`, then `npx expo start`.
2. To see the tables in the Supabase dashboard, invite them: Supabase dashboard → Organization **CampusGo** → **Team** → **Invite member**.
3. To check data: dashboard → **Table Editor** (e.g. `profiles` for accounts, `orders` for orders). Accounts are also listed under **Authentication → Users**.

### Tests

`tests/backend.test.mjs` checks more than 100 scenarios against the real database, through the same API the app uses: sign-up rules, sign-in, catalog, cart, ordering (stock, wallet, minimum order, two students buying the last item at the same time), cancelling and refunds, tracking, rating, wallet, saved locations, password change, live updates, admin actions, store open modes (refused when closed, at any hour when always open), the revenue report (matches the delivered orders, admin only), and every security rule (what a student, a teammate and a signed-out visitor can and cannot do). It creates its own test accounts and deletes them at the end.

```bash
npm run test:backend
```

Unit tests of the opening rule (Beirut time, open modes, delivery slots) and of the revenue dates, without the database:

```bash
npm test
```

## Colors

The app uses the Antonine University theme, defined in `src/theme.js`: white backgrounds and the university blue `#0F5CA8` for headers, buttons, the active tab and badges, with a dark mode in deeper blues. The university logo (`assets/ua/`) is used on the welcome and login screens, the app icon and the splash screen.
