const express      = require('express');
const fs           = require('fs');
const path         = require('path');

const usersPath        = path.join(__dirname, 'data', 'users.json');
const entitlementsPath = path.join(__dirname, 'data', 'entitlements.json');

let users        = require(usersPath);
const entitlements = require(entitlementsPath);

const app  = express();
const PORT = process.env.PORT || 8080;  

// ─── middleware ────────────────────────────────────────────────────────────────
app.use(express.json());    // parses JSON bodies

// ─── READ operations (unchanged) ──────────────────────────────────────────────
app.get('/users',        (_, res) => res.json({ list: users }));
app.get('/entitlements', (_, res) => res.json({ list: entitlements }));
app.get('/',             (_, res) => res.send('Web-service connector PoC is up'));

// ─── ADD entitlement to user ──────────────────────────────────────────────────
/*
 *  POST /users/:username/entitlements
 *  {
 *    "entitlement": "ROLE_USER"
 *  }
 */
app.post('/users/:username/entitlements', (req, res) => {
  const { username }    = req.params;
  const { entitlement } = req.body;

  if (!entitlement) return res.status(400).json({ error: 'entitlement is required' });

  const user = users.find(u => u.username === username);
  if (!user) return res.status(404).json({ error: 'user not found' });

  if (!user.entitlements) user.entitlements = [];
  if (!user.entitlements.includes(entitlement)) {
    user.entitlements.push(entitlement);
    persistUsers();
    return res.sendStatus(200);                   // success
  }
  return res.status(200).json({ message: 'already present' });
});

// ─── REMOVE entitlement from user ─────────────────────────────────────────────
/*
 *  DELETE /users/:username/entitlements
 *  {
 *    "entitlement": "ROLE_USER"
 *  }
 */
app.delete('/users/:username/entitlements', (req, res) => {
  const { username }    = req.params;
  const { entitlement } = req.body;              // body is optional if you prefer a query param

  if (!entitlement) return res.status(400).json({ error: 'entitlement is required' });

  const user = users.find(u => u.username === username);
  if (!user) return res.status(404).json({ error: 'user not found' });

  const index = (user.entitlements || []).indexOf(entitlement);
  if (index === -1) return res.status(200).json({ message: 'not assigned' });

  user.entitlements.splice(index, 1);
  persistUsers();
  return res.sendStatus(200);
});

///// for create operation 
  app.post('/users', (req, res) => {
  const { username, firstname, lastname, email, entitlements = [] } = req.body;
  console.log(req.body);

  // basic validation
  if (!username || !firstname || !lastname || !email) {
    return res.status(400).json({ error: 'missing required fields' });
  }

  // uniqueness check
  if (users.find(u => u.username === username)) {
    return res.status(409).json({ error: 'user already exists' });
  }

  // persist
  users.push({ username, firstname, lastname, email, entitlements });
  persistUsers();                     // same helper you already have
  return res.status(201).json({ message: 'created' });
});

//end of create operation

// ─── helper to write the users file ───────────────────────────────────────────
function persistUsers() {
  fs.writeFileSync(usersPath, JSON.stringify(users, null, 2), 'utf8');
}



// ─── start server ─────────────────────────────────────────────────────────────
app.listen(PORT, () => console.log(`API listening on http://localhost:${PORT}`));