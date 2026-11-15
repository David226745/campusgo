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

## Demo clock

Opening hours and delivery slots use the current time. To demo outside campus hours, set `DEMO_TIME` (e.g. `'09:00'`) and `DEMO_DAY` (e.g. `2` for Tuesday) in `src/config.js`.

## Structure

```
App.js                         Navigation: login stack, user tabs, admin tabs (one stack per tab)
src/data/campus.json           Mock data: 4 stores, 31 products, 6 buildings, 6 delivery slots, print prices, photo addresses, seed accounts
src/theme.js                   Light and dark color palettes, radii, spacing, shadow
src/components/AppHeader.js    Custom header with the back arrow, used by every stack
src/components/UI.js           Buttons, inputs, chips, badges, cards, Photo (web image with fallback)
src/context/ThemeContext.js    Light and dark themes with a saved device preference
src/context/AuthContext.js     Login / sign-up / session, roles, admin account management (AsyncStorage)
src/context/CatalogContext.js  Stores, products, couriers: seeded from the JSON, editable by the admin (AsyncStorage)
src/context/AppContext.js      Cart, wallet, orders, saved locations (AsyncStorage, per user)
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
| Cart / Checkout | Min order $2, delivery $0.50 (free from $10), building + room required, past / too-close slots disabled, wallet refused if balance too low |
| Tracking | Received → Preparing → On the way → Delivered, each step with its time; the timer runs app-wide in `AppContext` (`useEffect` + cleanup) so orders progress even off-screen; cancel only while "Received" (wallet refunded), 1–5 star rating |
| Orders / Profile / Wallet | Filter by store/status, reorder, edit profile, saved locations, simulated top-up, transactions list |
| Admin – Stores | Add / edit / delete stores (name, category, cover photo address, icon, color, prep time, hours, days); the Printing Office can be edited but not deleted |
| Admin – Products | Add / edit / delete products per store (with an optional photo address), in-stock switch |
| Admin – Staff | Accounts: add, edit (role, faculty, phone, password), delete; Couriers: add / remove |
| Admin – Settings | Overview counts, reset catalog to the original data, log out |

See [USER_GUIDE.md](USER_GUIDE.md) for the step-by-step user guide.

## Local database (accounts)

Accounts are stored in a JSON file, `server/db.json`, managed by a small database server (`server/db-server.js`). It uses only Node's built-in modules, so there is nothing to install.

Start it in a second terminal, next to `npx expo start`:

```bash
npm run db
```

- When someone creates an account (sign-up, or the admin's "New account"), it is written to `server/db.json`. Edits and deletions are saved there too.
- The app finds the database automatically at the same address as the Expo dev server, on port 3001. If it can't, set `DB_HOST` in `src/config.js` to the IP address the server prints when it starts.
- The login screen and the admin's Settings tab show whether the database is connected. Tap the status to retry.
- If the database isn't running, the app still works: accounts are kept on the phone and sent to `db.json` the next time the database is reachable.
- The phone and the computer must be on the same Wi-Fi. `npx expo start --tunnel` does not reach the database.
- Passwords are stored as plain text because this is a mock database for a course project; a real app must never do that.

| Request | What it does |
|---|---|
| `GET /users` | List all accounts |
| `POST /users` | Create an account (409 if the email or ID is already used) |
| `PUT /users/:email` | Update an account |
| `DELETE /users/:email` | Delete an account |

## Colors

The app follows a 60 / 30 / 10 rule, defined in `src/theme.js`: warm cream `#FBF7F0` for backgrounds, deep aubergine `#2D1B3D` for headers, feature cards, the navigation bar and text, and electric lime `#C8F53B` for main buttons, the active tab, the tracking dot and badges.
