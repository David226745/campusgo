/**
 * CampusGo – small local database.
 *
 * A tiny JSON-file database with a REST API (like json-server, but with no
 * packages to install: it only uses Node's built-in modules).
 *
 *   Data file : server/db.json   (created on first run, edited by this server)
 *   Start     : npm run db       (or: node server/db-server.js)
 *   Address   : http://<this computer's IP>:3001
 *
 * Routes
 *   GET    /health          -> { ok: true }
 *   GET    /users           -> all accounts
 *   POST   /users           -> create an account           (409 if email or ID already used)
 *   PUT    /users/:email    -> update an account
 *   DELETE /users/:email    -> delete an account
 */
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');

const PORT = Number(process.env.DB_PORT) || 3001;
const DB_FILE = path.join(__dirname, 'db.json');
const SEED_FILE = path.join(__dirname, '..', 'src', 'data', 'campus.json');

// ---------- the "database": one JSON file ----------

function readDb() {
  if (!fs.existsSync(DB_FILE)) {
    // First run: start with the demo student and the admin from the mock data
    const seed = JSON.parse(fs.readFileSync(SEED_FILE, 'utf8'));
    writeDb({ users: [seed.demoUser, seed.adminUser] });
  }
  return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
}

function writeDb(db) {
  // write to a temporary file first, then rename: the file is never left half-written
  const tmp = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(db, null, 2)}\n`);
  fs.renameSync(tmp, DB_FILE);
}

// ---------- helpers ----------

function send(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    // allow the web preview (another origin) to call this server
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(body === undefined ? '' : JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 100000) reject(new Error('Body too large'));
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

const sameEmail = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
const log = (text) => console.log(`[${new Date().toLocaleTimeString()}] ${text}`);

// ---------- routes ----------

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const parts = url.pathname.split('/').filter(Boolean); // e.g. ['users', 'demo@ua.edu.lb']

  try {
    if (req.method === 'OPTIONS') return send(res, 204);
    if (req.method === 'GET' && url.pathname === '/health') return send(res, 200, { ok: true });

    if (parts[0] !== 'users') return send(res, 404, { error: 'Not found' });
    const db = readDb();
    const email = parts[1] ? decodeURIComponent(parts[1]) : null;

    // GET /users
    if (req.method === 'GET' && !email) return send(res, 200, db.users);

    // POST /users
    if (req.method === 'POST' && !email) {
      const user = await readBody(req);
      if (!user.email || !user.password || !user.fullName) return send(res, 400, { error: 'fullName, email and password are required.' });
      if (db.users.some((u) => sameEmail(u.email, user.email))) return send(res, 409, { error: 'An account with this email already exists.' });
      if (user.studentId && db.users.some((u) => u.studentId === user.studentId)) return send(res, 409, { error: 'This ID is already registered.' });
      const created = { ...user, email: user.email.toLowerCase(), createdAt: new Date().toISOString() };
      db.users.push(created);
      writeDb(db);
      log(`created  ${created.email} (${db.users.length} accounts)`);
      return send(res, 201, created);
    }

    const index = email ? db.users.findIndex((u) => sameEmail(u.email, email)) : -1;
    if (index < 0) return send(res, 404, { error: 'Account not found.' });

    // PUT /users/:email
    if (req.method === 'PUT') {
      const patch = await readBody(req);
      db.users[index] = { ...db.users[index], ...patch, email: db.users[index].email };
      writeDb(db);
      log(`updated  ${db.users[index].email}`);
      return send(res, 200, db.users[index]);
    }

    // DELETE /users/:email
    if (req.method === 'DELETE') {
      const [removed] = db.users.splice(index, 1);
      writeDb(db);
      log(`deleted  ${removed.email} (${db.users.length} accounts)`);
      return send(res, 200, removed);
    }

    return send(res, 405, { error: 'Method not allowed' });
  } catch (err) {
    return send(res, 400, { error: err.message });
  }
});

server.listen(PORT, '0.0.0.0', () => {
  const count = readDb().users.length;
  console.log(`CampusGo database is running (${count} accounts in server/db.json)`);
  console.log(`  On this computer : http://localhost:${PORT}/users`);
  Object.values(os.networkInterfaces())
    .flat()
    .filter((n) => n && n.family === 'IPv4' && !n.internal)
    .forEach((n) => console.log(`  On your phone    : http://${n.address}:${PORT}/users`));
  console.log('Press Ctrl+C to stop.\n');
});
