const express = require('express');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const usersPath = path.join(__dirname, 'data', 'users.json');
const entitlementsPath = path.join(__dirname, 'data', 'entitlements.json');

let users = require(usersPath);
const entitlements = require(entitlementsPath);

const app = express();
const PORT = process.env.PORT || 8080;

// ─── middleware ────────────────────────────────────────────────────────────────
app.use(express.json());

const ADMIN_USER = process.env.ADMIN_USER;
const ADMIN_PASS = process.env.ADMIN_PASS;

// basic auth middleware
function basicAuth(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Basic ')) {
    res.setHeader('WWW-Authenticate', 'Basic realm="Protected Area"');
    return res.status(401).json({ error: 'Authentication required' });
  }

  const base64Credentials = authHeader.split(' ')[1];
  const credentials = Buffer.from(base64Credentials, 'base64').toString('utf8');
  const [username, password] = credentials.split(':');

  if (username !== ADMIN_USER || password !== ADMIN_PASS) {
    res.setHeader('WWW-Authenticate', 'Basic realm="Protected Area"');
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  next();
}

// health route / root route can stay public
app.get('/', (_, res) => res.send('Web-service connector PoC is up'));

// protect everything below this line
app.use(basicAuth);

// ─── READ operations ───────────────────────────────────────────────────────────
app.get('/users', (_, res) => res.json({ list: users }));
app.get('/entitlements', (_, res) => res.json({ list: entitlements }));

// ─── ADD entitlement to user ──────────────────────────────────────────────────
app.post('/users/:username/entitlements', (req, res) => {
  const { username } = req.params;
  const { entitlement } = req.body;

  if (!entitlement) {
    return res.status(400).json({ error: 'entitlement is required' });
  }

  const user = users.find(u => u.username === username);
  if (!user) {
    return res.status(404).json({ error: 'user not found' });
  }

  if (!user.entitlements) user.entitlements = [];

  if (!user.entitlements.includes(entitlement)) {
    user.entitlements.push(entitlement);
    persistUsers();
    return res.sendStatus(200);
  }

  return res.status(200).json({ message: 'already present' });
});

// ─── REMOVE entitlement from user ─────────────────────────────────────────────
app.delete('/users/:username/entitlements', (req, res) => {
  const { username } = req.params;
  const { entitlement } = req.body;

  if (!entitlement) {
    return res.status(400).json({ error: 'entitlement is required' });
  }

  const user = users.find(u => u.username === username);
  if (!user) {
    return res.status(404).json({ error: 'user not found' });
  }

  const index = (user.entitlements || []).indexOf(entitlement);
  if (index === -1) {
    return res.status(200).json({ message: 'not assigned' });
  }

  user.entitlements.splice(index, 1);
  persistUsers();
  return res.sendStatus(200);
});

// ─── CREATE user ───────────────────────────────────────────────────────────────
app.post('/users', (req, res) => {
  const { username, firstname, lastname, email, entitlements = [] } = req.body;

  if (!username || !firstname || !lastname || !email) {
    return res.status(400).json({ error: 'missing required fields' });
  }

  if (users.find(u => u.username === username)) {
    return res.status(409).json({ error: 'user already exists' });
  }

  users.push({ username, firstname, lastname, email, entitlements });
  persistUsers();
  return res.status(201).json({ message: 'created' });
});

// ─── helper to write the users file ───────────────────────────────────────────
function persistUsers() {
  fs.writeFileSync(usersPath, JSON.stringify(users, null, 2), 'utf8');
}

// ─── start server ─────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`API listening on http://localhost:${PORT}`);
});