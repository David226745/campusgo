import React, { useEffect, useMemo, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';

import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import { DialogProvider } from './src/context/DialogContext';
import { AuthProvider, roleOf, useAuth } from './src/context/AuthContext';
import { CatalogProvider, useCatalog } from './src/context/CatalogContext';
import { AppProvider, useApp } from './src/context/AppContext';
import { OrderBoardProvider, useOrderBoard } from './src/context/OrderBoardContext';
import WelcomeSplash from './src/components/WelcomeSplash';
import AppSkeleton from './src/components/AppSkeleton';
import AppHeader from './src/components/AppHeader';
import CartButton from './src/components/CartButton';

import LoginScreen from './src/screens/auth/LoginScreen';
import SignUpScreen from './src/screens/auth/SignUpScreen';
import ForgotPasswordScreen from './src/screens/auth/ForgotPasswordScreen';
import HomeScreen from './src/screens/HomeScreen';
import StoreMenuScreen from './src/screens/StoreMenuScreen';
import ProductDetailsScreen from './src/screens/ProductDetailsScreen';
import PrintingScreen from './src/screens/PrintingScreen';
import CartScreen from './src/screens/CartScreen';
import CheckoutScreen from './src/screens/CheckoutScreen';
import OrderTrackingScreen from './src/screens/OrderTrackingScreen';
import OrdersScreen from './src/screens/OrdersScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import WalletScreen from './src/screens/WalletScreen';
import WhishScreen from './src/screens/WhishScreen';
import EditProfileScreen from './src/screens/EditProfileScreen';

import AdminStoresScreen from './src/screens/admin/AdminStoresScreen';
import AdminStoreFormScreen from './src/screens/admin/AdminStoreFormScreen';
import AdminProductsScreen from './src/screens/admin/AdminProductsScreen';
import AdminProductFormScreen from './src/screens/admin/AdminProductFormScreen';
import AdminStaffScreen from './src/screens/admin/AdminStaffScreen';
import AdminUserFormScreen from './src/screens/admin/AdminUserFormScreen';
import AdminSettingsScreen from './src/screens/admin/AdminSettingsScreen';
import AdminPasswordResetsScreen from './src/screens/admin/AdminPasswordResetsScreen';
import { PasswordResetsProvider, usePasswordResets } from './src/context/PasswordResetsContext';
import AdminOrdersScreen from './src/screens/admin/AdminOrdersScreen';
import AdminRevenueScreen from './src/screens/admin/AdminRevenueScreen';
import StoreOrdersScreen from './src/screens/staff/StoreOrdersScreen';
import CourierOrdersScreen from './src/screens/staff/CourierOrdersScreen';
import StaffProfileScreen from './src/screens/staff/StaffProfileScreen';

// Keep the native splash visible until our welcome screen is drawn (must be called in global scope)
SplashScreen.preventAutoHideAsync().catch(() => {});

const MIN_SPLASH_MS = 1800; // show the welcome screen at least this long
const MIN_SKELETON_MS = 900; // after signing in, show the skeleton screen at least this long

const RootStack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();
const HomeStack = createNativeStackNavigator();
const PrintStack = createNativeStackNavigator();
const CartStack = createNativeStackNavigator();
const OrdersStack = createNativeStackNavigator();
const ProfileStack = createNativeStackNavigator();
const AdminStoresStack = createNativeStackNavigator();
const AdminStaffStack = createNativeStackNavigator();
const AdminSettingsStack = createNativeStackNavigator();
const AdminOrdersStack = createNativeStackNavigator();
const AdminRevenueStack = createNativeStackNavigator();
const StaffOrdersStack = createNativeStackNavigator();
const StaffProfileStack = createNativeStackNavigator();

// Shared AppHeader + centered content for every stack screen
function useStackOptions() {
  const { colors } = useTheme();
  return useMemo(
    () => ({
      header: (props) => <AppHeader {...props} />,
      // on tablets and computers the screens stay a comfortable reading width, centered
      contentStyle: { backgroundColor: colors.bg, width: '100%', maxWidth: 760, alignSelf: 'center' },
    }),
    [colors]
  );
}

// Tab bar colors/icons (Ionicons filled when focused)
function useTabOptions(icons) {
  const { colors } = useTheme();
  return ({ route }) => ({
    headerShown: false,
    tabBarActiveTintColor: colors.tabActive,
    tabBarInactiveTintColor: colors.tabInactive,
    tabBarStyle: { backgroundColor: colors.navigationBar, borderTopWidth: 0, boxShadow: `0px -4px 16px ${colors.shadow}` },
    tabBarLabelStyle: { fontWeight: '700', fontSize: 11 },
    tabBarIcon: ({ color, size, focused }) => (
      <Ionicons name={focused ? icons[route.name] : `${icons[route.name]}-outline`} size={size} color={color} />
    ),
  });
}

// ---------------- Student / staff app ----------------

// Student home stack: Home → StoreMenu → ProductDetails
function HomeStackScreen() {
  const options = useStackOptions();
  return (
    <HomeStack.Navigator screenOptions={options}>
      <HomeStack.Screen name="Home" component={HomeScreen} options={{ title: 'CampusGo', headerRight: () => <CartButton /> }} />
      <HomeStack.Screen name="StoreMenu" component={StoreMenuScreen} />
      <HomeStack.Screen name="ProductDetails" component={ProductDetailsScreen} />
    </HomeStack.Navigator>
  );
}

// Student print tab → Printing
function PrintStackScreen() {
  const options = useStackOptions();
  return (
    <PrintStack.Navigator screenOptions={options}>
      <PrintStack.Screen name="Printing" component={PrintingScreen} options={{ title: 'Print' }} />
    </PrintStack.Navigator>
  );
}

// Student cart stack: Cart → Checkout
function CartStackScreen() {
  const options = useStackOptions();
  return (
    <CartStack.Navigator screenOptions={options}>
      <CartStack.Screen name="Cart" component={CartScreen} options={{ title: 'My cart' }} />
      <CartStack.Screen name="Checkout" component={CheckoutScreen} options={{ title: 'Checkout' }} />
    </CartStack.Navigator>
  );
}

// Student orders list → Orders
function OrdersStackScreen() {
  const options = useStackOptions();
  return (
    <OrdersStack.Navigator screenOptions={options}>
      <OrdersStack.Screen name="Orders" component={OrdersScreen} options={{ title: 'My orders' }} />
    </OrdersStack.Navigator>
  );
}

// Student profile stack: Profile → Wallet → Whish → EditProfile
function ProfileStackScreen() {
  const options = useStackOptions();
  return (
    <ProfileStack.Navigator screenOptions={options}>
      <ProfileStack.Screen name="Profile" component={ProfileScreen} options={{ title: 'Profile' }} />
      <ProfileStack.Screen name="Wallet" component={WalletScreen} options={{ title: 'Campus wallet' }} />
      <ProfileStack.Screen name="Whish" component={WhishScreen} options={{ title: 'Whish Money' }} />
      <ProfileStack.Screen name="EditProfile" component={EditProfileScreen} options={{ title: 'Edit profile' }} />
    </ProfileStack.Navigator>
  );
}

const USER_TAB_ICONS = { HomeTab: 'storefront', PrintTab: 'print', CartTab: 'cart', OrdersTab: 'receipt', ProfileTab: 'person' };

// Student tabs: Home, Print, Cart, Orders, Profile
function MainTabs() {
  const { cartCount } = useApp();
  const { colors } = useTheme();
  const tabOptions = useTabOptions(USER_TAB_ICONS);
  return (
    <Tab.Navigator screenOptions={tabOptions}>
      <Tab.Screen name="HomeTab" component={HomeStackScreen} options={{ title: 'Home' }} />
      <Tab.Screen name="PrintTab" component={PrintStackScreen} options={{ title: 'Print' }} />
      <Tab.Screen
        name="CartTab"
        component={CartStackScreen}
        options={{
          title: 'Cart',
          tabBarBadge: cartCount > 0 ? cartCount : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.primary, color: colors.onPrimary },
        }}
      />
      <Tab.Screen name="OrdersTab" component={OrdersStackScreen} options={{ title: 'Orders' }} />
      <Tab.Screen name="ProfileTab" component={ProfileStackScreen} options={{ title: 'Profile' }} />
    </Tab.Navigator>
  );
}

// ---------------- Admin panel ----------------

// Admin stores stack: Stores → form/products/product form
function AdminStoresStackScreen() {
  const options = useStackOptions();
  return (
    <AdminStoresStack.Navigator screenOptions={options}>
      <AdminStoresStack.Screen name="AdminStores" component={AdminStoresScreen} options={{ title: 'Stores' }} />
      <AdminStoresStack.Screen name="AdminStoreForm" component={AdminStoreFormScreen} />
      <AdminStoresStack.Screen name="AdminProducts" component={AdminProductsScreen} />
      <AdminStoresStack.Screen name="AdminProductForm" component={AdminProductFormScreen} />
    </AdminStoresStack.Navigator>
  );
}

// Admin staff stack: Staff → user form
function AdminStaffStackScreen() {
  const options = useStackOptions();
  return (
    <AdminStaffStack.Navigator screenOptions={options}>
      <AdminStaffStack.Screen name="AdminStaff" component={AdminStaffScreen} options={{ title: 'Staff' }} />
      <AdminStaffStack.Screen name="AdminUserForm" component={AdminUserFormScreen} />
    </AdminStaffStack.Navigator>
  );
}

// Admin settings stack: Settings → Password resets
function AdminSettingsStackScreen() {
  const options = useStackOptions();
  return (
    <AdminSettingsStack.Navigator screenOptions={options}>
      <AdminSettingsStack.Screen name="AdminSettings" component={AdminSettingsScreen} options={{ title: 'Admin' }} />
      <AdminSettingsStack.Screen name="AdminPasswordResets" component={AdminPasswordResetsScreen} options={{ title: 'Password resets' }} />
    </AdminSettingsStack.Navigator>
  );
}

// Admin live orders → AdminOrders
function AdminOrdersStackScreen() {
  const options = useStackOptions();
  return (
    <AdminOrdersStack.Navigator screenOptions={options}>
      <AdminOrdersStack.Screen name="AdminOrders" component={AdminOrdersScreen} options={{ title: 'Live orders' }} />
    </AdminOrdersStack.Navigator>
  );
}

// Admin revenue overview → AdminRevenue
function AdminRevenueStackScreen() {
  const options = useStackOptions();
  return (
    <AdminRevenueStack.Navigator screenOptions={options}>
      <AdminRevenueStack.Screen name="AdminRevenue" component={AdminRevenueScreen} options={{ title: 'Revenue' }} />
    </AdminRevenueStack.Navigator>
  );
}

// Badge for waiting orders (admin / store / courier tabs)
function useWaitingBadge() {
  const { waitingCount } = useOrderBoard();
  const { colors } = useTheme();
  return {
    tabBarBadge: waitingCount > 0 ? waitingCount : undefined,
    tabBarBadgeStyle: { backgroundColor: colors.danger, color: '#FFFFFF' },
  };
}

const ADMIN_TAB_ICONS = { OrdersAdminTab: 'receipt', RevenueAdminTab: 'bar-chart', StoresAdminTab: 'storefront', StaffAdminTab: 'people', SettingsAdminTab: 'settings' };

// Admin tabs: Orders, Revenue, Stores, Staff, Settings
function AdminTabs() {
  const tabOptions = useTabOptions(ADMIN_TAB_ICONS);
  const badge = useWaitingBadge();
  const { colors } = useTheme();
  const { pendingCount } = usePasswordResets(); // password requests waiting for the admin
  return (
    <Tab.Navigator screenOptions={tabOptions}>
      <Tab.Screen name="OrdersAdminTab" component={AdminOrdersStackScreen} options={{ title: 'Orders', ...badge }} />
      <Tab.Screen name="RevenueAdminTab" component={AdminRevenueStackScreen} options={{ title: 'Revenue' }} />
      <Tab.Screen name="StoresAdminTab" component={AdminStoresStackScreen} options={{ title: 'Stores' }} />
      <Tab.Screen name="StaffAdminTab" component={AdminStaffStackScreen} options={{ title: 'Staff' }} />
      <Tab.Screen
        name="SettingsAdminTab"
        component={AdminSettingsStackScreen}
        options={{
          title: 'Settings',
          tabBarBadge: pendingCount > 0 ? pendingCount : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.danger, color: '#FFFFFF' },
        }}
      />
    </Tab.Navigator>
  );
}

// ---------------- Store teams and couriers ----------------

// Store/courier orders → StoreOrders or CourierOrders by role
function StaffOrdersStackScreen() {
  const options = useStackOptions();
  const { user } = useAuth();
  const { teams } = useCatalog();
  const courier = roleOf(user) === 'courier';
  const title = courier ? 'Deliveries' : `${teams.find((t) => t.id === user.duty?.team)?.name || 'Store'} orders`;
  return (
    <StaffOrdersStack.Navigator screenOptions={options}>
      <StaffOrdersStack.Screen name="StaffOrders" component={courier ? CourierOrdersScreen : StoreOrdersScreen} options={{ title }} />
    </StaffOrdersStack.Navigator>
  );
}

// Store/courier profile → StaffProfile
function StaffProfileStackScreen() {
  const options = useStackOptions();
  return (
    <StaffProfileStack.Navigator screenOptions={options}>
      <StaffProfileStack.Screen name="StaffProfile" component={StaffProfileScreen} options={{ title: 'Profile' }} />
    </StaffProfileStack.Navigator>
  );
}

const STAFF_TAB_ICONS = { OrdersStaffTab: 'receipt', ProfileStaffTab: 'person' };

// Store/courier tabs: Orders + Profile
function StaffTabs() {
  const tabOptions = useTabOptions(STAFF_TAB_ICONS);
  const badge = useWaitingBadge();
  return (
    <Tab.Navigator screenOptions={tabOptions}>
      <Tab.Screen name="OrdersStaffTab" component={StaffOrdersStackScreen} options={{ title: 'Orders', ...badge }} />
      <Tab.Screen name="ProfileStaffTab" component={StaffProfileStackScreen} options={{ title: 'Profile' }} />
    </Tab.Navigator>
  );
}

// ---------------- Root ----------------

// Root: splash/skeleton, then Login/Admin/Staff/Main by role
function RootNavigator() {
  const { user, loading } = useAuth();
  const { loaded } = useApp();
  const { ready: catalogReady } = useCatalog();
  const options = useStackOptions();
  const [minTimePassed, setMinTimePassed] = useState(false);

  const [skeletonDoneFor, setSkeletonDoneFor] = useState(null); // id of the user whose skeleton was shown long enough

  useEffect(() => {
    const timer = setTimeout(() => setMinTimePassed(true), MIN_SPLASH_MS);
    return () => clearTimeout(timer);
  }, []);

  // Each sign-in starts the skeleton timer again
  useEffect(() => {
    if (!user?.id) return undefined;
    const timer = setTimeout(() => setSkeletonDoneFor(user.id), MIN_SKELETON_MS);
    return () => clearTimeout(timer);
  }, [user?.id]);

  // App start: logo splash
  if (!minTimePassed || loading || !catalogReady) {
    return <WelcomeSplash />;
  }

  const role = roleOf(user);

  // Just signed in: skeleton of the app while the account's data downloads
  if (user && (!loaded || skeletonDoneFor !== user.id)) {
    return role === 'admin' ? (
      <AppSkeleton variant="list" tabs={5} />
    ) : role === 'store' || role === 'courier' ? (
      <AppSkeleton variant="list" tabs={2} />
    ) : (
      <AppSkeleton variant="home" tabs={5} />
    );
  }

  return (
    <RootStack.Navigator screenOptions={options}>
      {!user ? (
        <>
          <RootStack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
          <RootStack.Screen name="SignUp" component={SignUpScreen} options={{ title: 'Create account' }} />
          <RootStack.Screen name="ForgotPassword" component={ForgotPasswordScreen} options={{ title: 'Forgot password' }} />
        </>
      ) : role === 'admin' ? (
        <RootStack.Screen name="Admin" component={AdminTabs} options={{ headerShown: false }} />
      ) : role === 'store' || role === 'courier' ? (
        <RootStack.Screen name="Staff" component={StaffTabs} options={{ headerShown: false }} />
      ) : (
        <>
          <RootStack.Screen name="Main" component={MainTabs} options={{ headerShown: false }} />
          <RootStack.Screen name="OrderTracking" component={OrderTrackingScreen} options={{ title: 'Order tracking' }} />
        </>
      )}
    </RootStack.Navigator>
  );
}

// Theme-aware NavigationContainer wrapping RootNavigator
function ThemedApp() {
  const { colors, dark } = useTheme();
  const base = dark ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: { ...base.colors, primary: colors.primary, background: colors.bg, card: colors.card, text: colors.text, border: colors.border },
  };
  return (
    <NavigationContainer theme={navTheme}>
      <StatusBar style="light" />
      <DialogProvider>
        <RootNavigator />
      </DialogProvider>
    </NavigationContainer>
  );
}

// App entry: providers → ThemedApp (theme, auth, catalog, cart, orders)
export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <CatalogProvider>
            <AppProvider>
              <OrderBoardProvider>
                <PasswordResetsProvider>
                <ThemedApp />
                </PasswordResetsProvider>
              </OrderBoardProvider>
            </AppProvider>
          </CatalogProvider>
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
