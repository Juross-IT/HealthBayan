const express = require('express');
const session = require('express-session');
const path = require('path');
const bcrypt = require('bcryptjs');
const { randomUUID } = require('crypto');
const { initDb, get, all, run } = require('./db.js');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({
  secret: 'healthbayan-secret-key-2025',
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false, maxAge: 24 * 60 * 60 * 1000 }
}));

function requireAuth(req, res, next) {
  if (!req.session.user) {
    if (req.xhr || req.headers.accept?.includes('application/json'))
      return res.status(401).json({ error: 'Unauthorized' });
    return res.redirect('/login.html');
  }
  next();
}

function audit(userId, action, targetTable) {
  try {
    run('INSERT INTO auditlogs (audit_id, user_id, action, target_table) VALUES (?, ?, ?, ?)', randomUUID(), userId, action, targetTable);
  } catch (e) { /* ignore */ }
}

// ----- Auth -----
app.post('/api/login', (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password required' });
  }
  const user = get('SELECT u.*, r.role_name FROM users u JOIN roles r ON u.role_id = r.role_id WHERE u.username = ?', username);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  req.session.user = { user_id: user.user_id, name: user.name, username: user.username, role: user.role_name };
  audit(user.user_id, 'LOGIN', 'users');
  res.json({ success: true, user: req.session.user });
});

app.post('/api/logout', (req, res) => {
  if (req.session.user) audit(req.session.user.user_id, 'LOGOUT', 'users');
  req.session.destroy();
  res.json({ success: true });
});

app.get('/api/me', (req, res) => {
  if (!req.session.user) return res.status(401).json({ error: 'Not logged in' });
  res.json(req.session.user);
});

// ----- Patients -----
app.get('/api/patients', requireAuth, (req, res) => {
  const { q, category } = req.query;
  let sql = 'SELECT p.*, u.name as created_by_name FROM patients p LEFT JOIN users u ON p.created_by = u.user_id WHERE 1=1';
  const params = [];
  if (q) { sql += ' AND (p.name LIKE ? OR p.patient_id LIKE ?)'; params.push(`%${q}%`, `%${q}%`); }
  if (category) { sql += ' AND p.category = ?'; params.push(category); }
  sql += ' ORDER BY p.created_at DESC';
  const rows = params.length ? all(sql, ...params) : all(sql);
  res.json(rows);
});

app.get('/api/patients/:id', requireAuth, (req, res) => {
  const row = get('SELECT p.*, u.name as created_by_name FROM patients p LEFT JOIN users u ON p.created_by = u.user_id WHERE p.patient_id = ?', req.params.id);
  if (!row) return res.status(404).json({ error: 'Patient not found' });
  res.json(row);
});

app.post('/api/patients', requireAuth, (req, res) => {
  const { name, dob, gender, category } = req.body || {};
  if (!name || !category) return res.status(400).json({ error: 'Name and category required' });
  const id = randomUUID();
  const userId = req.session.user.user_id;
  try {
    run('INSERT INTO patients (patient_id, name, dob, gender, category, created_by) VALUES (?, ?, ?, ?, ?, ?)', id, name, dob || null, gender || null, category, userId);
    audit(userId, 'ADD_PATIENT', 'patients');
    res.status(201).json({ patient_id: id, name, dob, gender, category });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.put('/api/patients/:id', requireAuth, (req, res) => {
  const { name, dob, gender, category } = req.body || {};
  const id = req.params.id;
  const existing = get('SELECT * FROM patients WHERE patient_id = ?', id);
  if (!existing) return res.status(404).json({ error: 'Patient not found' });
  run('UPDATE patients SET name = ?, dob = ?, gender = ?, category = ? WHERE patient_id = ?', name ?? existing.name, dob ?? existing.dob, gender ?? existing.gender, category ?? existing.category, id);
  audit(req.session.user.user_id, 'UPDATE_PATIENT', 'patients');
  res.json({ success: true });
});

// ----- Visits -----
app.get('/api/visits', requireAuth, (req, res) => {
  const { patient_id } = req.query;
  let sql = 'SELECT v.*, p.name as patient_name, p.category as patient_category FROM visits v JOIN patients p ON v.patient_id = p.patient_id WHERE 1=1';
  const params = [];
  if (patient_id) { sql += ' AND v.patient_id = ?'; params.push(patient_id); }
  sql += ' ORDER BY v.visit_date DESC, v.created_at DESC';
  const rows = params.length ? all(sql, ...params) : all(sql);
  res.json(rows);
});

app.post('/api/visits', requireAuth, (req, res) => {
  const { patient_id, visit_date, summary, weight, height, blood_pressure, notes } = req.body || {};
  if (!patient_id || !visit_date) return res.status(400).json({ error: 'patient_id and visit_date required' });
  const patient = get('SELECT patient_id FROM patients WHERE patient_id = ?', patient_id);
  if (!patient) return res.status(404).json({ error: 'Patient not found' });
  const visit_id = randomUUID();
  const userId = req.session.user.user_id;
  run('INSERT INTO visits (visit_id, patient_id, visit_date, recorded_by, summary, weight, height, blood_pressure, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', visit_id, patient_id, visit_date, userId, summary || null, weight || null, height || null, blood_pressure || null, notes || null);
  audit(userId, 'ADD_VISIT', 'visits');
  res.status(201).json({ visit_id, patient_id, visit_date, summary, weight, height, blood_pressure, notes });
});

// ----- AI questions -----
app.get('/api/ai-questions', requireAuth, (req, res) => {
  const { context } = req.query;
  let sql = 'SELECT * FROM ai_questions WHERE 1=1';
  const params = [];
  if (context) { sql += ' AND (context_tags = ? OR context_tags IS NULL)'; params.push(context); }
  const rows = params.length ? all(sql, ...params) : all(sql);
  res.json(rows);
});

// ----- Dashboard stats -----
app.get('/api/dashboard', requireAuth, (req, res) => {
  const patients = get('SELECT COUNT(*) as total FROM patients');
  const visits = get('SELECT COUNT(*) as total FROM visits');
  const byCategory = all('SELECT category, COUNT(*) as count FROM patients GROUP BY category');
  const recentVisits = all(`
    SELECT v.visit_id, v.visit_date, v.summary, p.name as patient_name, p.category as patient_category
    FROM visits v JOIN patients p ON v.patient_id = p.patient_id
    ORDER BY v.visit_date DESC LIMIT 10
  `);
  res.json({
    totalPatients: patients.total,
    totalVisits: visits.total,
    byCategory: byCategory.reduce((o, r) => { o[r.category || 'uncategorized'] = r.count; return o; }, {}),
    recentVisits
  });
});

app.get('/', (req, res) => res.redirect('/login.html'));
app.get('/dashboard', (req, res) => res.sendFile(path.join(__dirname, 'public', 'dashboard.html')));
app.get('/patients', (req, res) => res.sendFile(path.join(__dirname, 'public', 'patients.html')));

async function start() {
  await initDb();
  app.listen(PORT, () => {
    console.log('HealthBayan+ server running at http://localhost:' + PORT);
  });
}

start().catch(err => { console.error(err); process.exit(1); });
