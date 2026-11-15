// Demo settings.
export default {
  // Store opening hours and delivery slots depend on the current time.
  // If you present the app outside campus hours (evening / Sunday), set a fake
  // clock here, e.g. DEMO_TIME: '09:00' and DEMO_DAY: 2 (0 = Sunday ... 6 = Saturday).
  // Leave both as null to use the real device time.
  DEMO_TIME: null,
  DEMO_DAY: null,

  // Local database (server/db-server.js, started with "npm run db").
  // The app finds the computer automatically: it uses the same address as the
  // Expo dev server. If that does not work on your network, write the computer's
  // IP address here, e.g. DB_HOST: '192.168.1.20' (the server prints it when it starts).
  DB_HOST: null,
  DB_PORT: 3001,
};
