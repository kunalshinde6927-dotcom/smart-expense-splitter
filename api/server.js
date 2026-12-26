/**
 * SplitSmart - Express REST API Server with MySQL
 * Backend: Node.js + Express + MySQL2
 * Team: Kunal Shinde, Swanandi Shinde, Prantik Sable, Riya Chaudhari
 * Runs on: http://localhost:3001
 */

import express from 'express';
import mysql from 'mysql2/promise';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load .env manually (no external dotenv needed for simple case)
try {
  const envFile = readFileSync(path.join(__dirname, '../.env'), 'utf8');
  envFile.split('\n').forEach(line => {
    const [key, ...vals] = line.split('=');
    if (key && key.trim() && !key.startsWith('#')) {
      process.env[key.trim()] = vals.join('=').trim();
    }
  });
} catch (_) {}

const app = express();
const PORT = process.env.API_PORT || 3001;

// ── Middleware ────────────────────────────────────────────
app.use(cors({ origin: '*' }));
app.use(express.json());

// ── MySQL Connection Pool ─────────────────────────────────
const pool = mysql.createPool({
  host:     process.env.DB_HOST     || 'localhost',
  user:     process.env.DB_USER     || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME     || 'splitsmart',
  port:     parseInt(process.env.DB_PORT || '3306'),
  waitForConnections: true,
  connectionLimit:    10,
  queueLimit:         0
});

// Helper: run a query
async function query(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}

// ── Health Check ──────────────────────────────────────────
app.get('/api/health', async (req, res) => {
  try {
    await query('SELECT 1');
    res.json({ status: 'ok', database: 'MySQL connected ✅', timestamp: new Date() });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// ═══════════════════════════════════════════════════════════
// AUTH ROUTES
// ═══════════════════════════════════════════════════════════

// POST /api/auth/login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email and password required' });

    const [user] = await query('SELECT * FROM users WHERE email = ?', [email.toLowerCase().trim()]);
    if (!user) return res.status(401).json({ error: 'No account found with this email.' });

    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(401).json({ error: 'Incorrect password.' });

    const { password: _, ...safeUser } = user;
    res.json({ success: true, user: safeUser });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/auth/register
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password, avatar = '😎' } = req.body;
    if (!name || !email || !password) return res.status(400).json({ error: 'Name, email and password required.' });
    if (password.length < 4) return res.status(400).json({ error: 'Password must be at least 4 characters.' });

    const existing = await query('SELECT id FROM users WHERE email = ?', [email.toLowerCase().trim()]);
    if (existing.length > 0) return res.status(409).json({ error: 'An account with this email already exists.' });

    const hashed = await bcrypt.hash(password, 10);
    const result = await query(
      'INSERT INTO users (name, email, password, avatar) VALUES (?, ?, ?, ?)',
      [name.trim(), email.toLowerCase().trim(), hashed, avatar]
    );
    const [newUser] = await query('SELECT id, name, email, avatar, role, created_at FROM users WHERE id = ?', [result.insertId]);
    res.status(201).json({ success: true, user: newUser });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/auth/users — get all users (for demo dropdown)
app.get('/api/auth/users', async (req, res) => {
  try {
    const users = await query('SELECT id, name, email, avatar, role FROM users');
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ═══════════════════════════════════════════════════════════
// GROUPS ROUTES
// ═══════════════════════════════════════════════════════════

// GET /api/groups — list all groups
app.get('/api/groups', async (req, res) => {
  try {
    const groups = await query('SELECT * FROM `groups` ORDER BY created_at DESC');
    // Attach members to each group
    for (const g of groups) {
      g.members = await query('SELECT * FROM group_members WHERE group_id = ?', [g.id]);
    }
    res.json(groups);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/groups/:id — get single group with members, expenses, settlements
app.get('/api/groups/:id', async (req, res) => {
  try {
    const [group] = await query('SELECT * FROM `groups` WHERE id = ?', [req.params.id]);
    if (!group) return res.status(404).json({ error: 'Group not found' });

    group.members     = await query('SELECT * FROM group_members WHERE group_id = ?', [group.id]);
    group.expenses    = await getGroupExpenses(group.id);
    group.settlements = await query('SELECT * FROM settlements WHERE group_id = ? ORDER BY date DESC', [group.id]);

    res.json(group);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/groups — create group
app.post('/api/groups', async (req, res) => {
  try {
    const { name, description = '', currency = 'INR', created_by = null } = req.body;
    if (!name) return res.status(400).json({ error: 'Group name is required.' });

    const result = await query(
      'INSERT INTO `groups` (name, description, currency, created_by) VALUES (?, ?, ?, ?)',
      [name, description, currency, created_by]
    );
    const [group] = await query('SELECT * FROM `groups` WHERE id = ?', [result.insertId]);
    res.status(201).json(group);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/groups/:id — update group
app.put('/api/groups/:id', async (req, res) => {
  try {
    const { name, description, currency } = req.body;
    await query('UPDATE `groups` SET name=?, description=?, currency=? WHERE id=?',
      [name, description, currency, req.params.id]);
    const [group] = await query('SELECT * FROM `groups` WHERE id = ?', [req.params.id]);
    res.json(group);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/groups/:id
app.delete('/api/groups/:id', async (req, res) => {
  try {
    await query('DELETE FROM `groups` WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ═══════════════════════════════════════════════════════════
// GROUP MEMBERS ROUTES
// ═══════════════════════════════════════════════════════════

// POST /api/groups/:groupId/members
app.post('/api/groups/:groupId/members', async (req, res) => {
  try {
    const { name, avatar = '😎', color = '#6366f1', user_id = null } = req.body;
    if (!name) return res.status(400).json({ error: 'Member name is required.' });

    const result = await query(
      'INSERT INTO group_members (group_id, name, avatar, color, user_id) VALUES (?, ?, ?, ?, ?)',
      [req.params.groupId, name, avatar, color, user_id]
    );
    const [member] = await query('SELECT * FROM group_members WHERE id = ?', [result.insertId]);
    res.status(201).json(member);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/members/:id
app.delete('/api/members/:id', async (req, res) => {
  try {
    await query('DELETE FROM group_members WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ═══════════════════════════════════════════════════════════
// EXPENSES ROUTES
// ═══════════════════════════════════════════════════════════

// Helper: fetch expenses with their splits
async function getGroupExpenses(groupId) {
  const expenses = await query(
    'SELECT * FROM expenses WHERE group_id = ? ORDER BY date DESC',
    [groupId]
  );
  for (const exp of expenses) {
    exp.splits = await query(
      'SELECT es.*, gm.name as member_name FROM expense_splits es JOIN group_members gm ON es.member_id = gm.id WHERE es.expense_id = ?',
      [exp.id]
    );
  }
  return expenses;
}

// GET /api/groups/:groupId/expenses
app.get('/api/groups/:groupId/expenses', async (req, res) => {
  try {
    const expenses = await getGroupExpenses(req.params.groupId);
    res.json(expenses);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/groups/:groupId/expenses — add expense
app.post('/api/groups/:groupId/expenses', async (req, res) => {
  try {
    const { title, amount, currency = 'INR', date, category = 'other',
            payer_id, split_type = 'equal', notes = '', splits = [] } = req.body;

    if (!title || !amount || !date || !payer_id) {
      return res.status(400).json({ error: 'title, amount, date, and payer_id are required.' });
    }

    const result = await query(
      'INSERT INTO expenses (group_id, title, amount, currency, date, category, payer_id, split_type, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [req.params.groupId, title, amount, currency, date, category, payer_id, split_type, notes]
    );
    const expenseId = result.insertId;

    // Insert splits
    for (const s of splits) {
      await query('INSERT INTO expense_splits (expense_id, member_id, amount) VALUES (?, ?, ?)',
        [expenseId, s.member_id, s.amount]);
    }

    const [expense] = await query('SELECT * FROM expenses WHERE id = ?', [expenseId]);
    expense.splits = await query('SELECT * FROM expense_splits WHERE expense_id = ?', [expenseId]);
    res.status(201).json(expense);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/expenses/:id
app.delete('/api/expenses/:id', async (req, res) => {
  try {
    await query('DELETE FROM expenses WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ═══════════════════════════════════════════════════════════
// SETTLEMENTS ROUTES
// ═══════════════════════════════════════════════════════════

// GET /api/groups/:groupId/settlements
app.get('/api/groups/:groupId/settlements', async (req, res) => {
  try {
    const rows = await query('SELECT * FROM settlements WHERE group_id = ? ORDER BY date DESC', [req.params.groupId]);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/groups/:groupId/settlements — record a payment
app.post('/api/groups/:groupId/settlements', async (req, res) => {
  try {
    const { from_member_id, to_member_id, amount, payment_method = 'UPI / GPay / Paytm', notes = '', date } = req.body;
    if (!from_member_id || !to_member_id || !amount || !date) {
      return res.status(400).json({ error: 'from_member_id, to_member_id, amount, and date are required.' });
    }

    const result = await query(
      'INSERT INTO settlements (group_id, from_member_id, to_member_id, amount, payment_method, notes, date) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [req.params.groupId, from_member_id, to_member_id, amount, payment_method, notes, date]
    );
    const [settlement] = await query('SELECT * FROM settlements WHERE id = ?', [result.insertId]);
    res.status(201).json(settlement);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/settlements/:id
app.delete('/api/settlements/:id', async (req, res) => {
  try {
    await query('DELETE FROM settlements WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ═══════════════════════════════════════════════════════════
// SUMMARY / BALANCES (computed on server)
// ═══════════════════════════════════════════════════════════

// GET /api/groups/:groupId/balances — net balance per member
app.get('/api/groups/:groupId/balances', async (req, res) => {
  try {
    const members   = await query('SELECT * FROM group_members WHERE group_id = ?', [req.params.groupId]);
    const expenses  = await getGroupExpenses(req.params.groupId);
    const settlements = await query('SELECT * FROM settlements WHERE group_id = ?', [req.params.groupId]);

    // net[memberId] = paid - owed
    const net = {};
    members.forEach(m => { net[m.id] = 0; });

    expenses.forEach(exp => {
      // Payer gets credit
      if (net[exp.payer_id] !== undefined) net[exp.payer_id] += parseFloat(exp.amount);
      // Each split member owes
      exp.splits.forEach(s => {
        if (net[s.member_id] !== undefined) net[s.member_id] -= parseFloat(s.amount);
      });
    });

    settlements.forEach(s => {
      if (net[s.from_member_id] !== undefined) net[s.from_member_id] -= parseFloat(s.amount);
      if (net[s.to_member_id]   !== undefined) net[s.to_member_id]   += parseFloat(s.amount);
    });

    const result = members.map(m => ({
      member_id:   m.id,
      member_name: m.name,
      avatar:      m.avatar,
      net_balance: parseFloat((net[m.id] || 0).toFixed(2))
    }));

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Start Server ──────────────────────────────────────────
app.listen(PORT, () => {
  console.log('\n======================================================');
  console.log('🚀 SplitSmart API Server Running!');
  console.log(`   API Base URL : http://localhost:${PORT}/api`);
  console.log(`   Health Check : http://localhost:${PORT}/api/health`);
  console.log(`   Database     : MySQL (${process.env.DB_NAME || 'splitsmart'})`);
  console.log('\n   Endpoints:');
  console.log('   POST   /api/auth/login        — Login user');
  console.log('   POST   /api/auth/register     — Register new user');
  console.log('   GET    /api/groups             — List all groups');
  console.log('   POST   /api/groups             — Create group');
  console.log('   GET    /api/groups/:id         — Get group details');
  console.log('   POST   /api/groups/:id/expenses    — Add expense');
  console.log('   POST   /api/groups/:id/settlements — Record payment');
  console.log('   GET    /api/groups/:id/balances    — Get net balances');
  console.log('======================================================\n');
});

export default app;
