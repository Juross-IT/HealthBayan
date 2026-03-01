const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const { initDb, run, exec, get, all } = require('../db.js');

async function main() {
  await initDb();

  exec(`
    CREATE TABLE IF NOT EXISTS roles (
      role_id TEXT PRIMARY KEY,
      role_name TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS users (
      user_id TEXT PRIMARY KEY,
      role_id TEXT NOT NULL,
      name TEXT NOT NULL,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS patients (
      patient_id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      dob TEXT,
      gender TEXT,
      category TEXT CHECK(category IN ('child', 'maternal', 'elderly')),
      created_by TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS visits (
      visit_id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL,
      visit_date TEXT NOT NULL,
      recorded_by TEXT,
      summary TEXT,
      weight REAL,
      height REAL,
      blood_pressure TEXT,
      notes TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS ai_questions (
      question_id TEXT PRIMARY KEY,
      question_text TEXT NOT NULL,
      context_tags TEXT,
      default_score REAL
    );
    CREATE TABLE IF NOT EXISTS ai_answers (
      answer_id TEXT PRIMARY KEY,
      visit_id TEXT NOT NULL,
      question_id TEXT NOT NULL,
      answer_text TEXT,
      score REAL
    );
    CREATE TABLE IF NOT EXISTS recommendations (
      recommendation_id TEXT PRIMARY KEY,
      visit_id TEXT NOT NULL,
      type TEXT,
      text TEXT,
      severity TEXT
    );
    CREATE TABLE IF NOT EXISTS documents (
      doc_id TEXT PRIMARY KEY,
      file_path TEXT NOT NULL,
      uploaded_by TEXT NOT NULL,
      patient_id TEXT NOT NULL,
      upload_date TEXT,
      visit_id TEXT
    );
    CREATE TABLE IF NOT EXISTS auditlogs (
      audit_id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      action TEXT NOT NULL,
      target_table TEXT,
      timestamp TEXT DEFAULT (datetime('now'))
    );
  `);

  run("INSERT OR IGNORE INTO roles (role_id, role_name) VALUES (?, ?)", 'role_admin', 'Admin');
  run("INSERT OR IGNORE INTO roles (role_id, role_name) VALUES (?, ?)", 'role_bhw', 'BHW');
  run("INSERT OR IGNORE INTO roles (role_id, role_name) VALUES (?, ?)", 'role_lgu', 'LGU');

  const passwordHash = bcrypt.hashSync('healthbayan123', 10);
  run("INSERT OR IGNORE INTO users (user_id, role_id, name, username, password_hash) VALUES (?, ?, ?, ?, ?)", 'user_admin_001', 'role_admin', 'Administrator', 'admin', passwordHash);
  run("INSERT OR IGNORE INTO users (user_id, role_id, name, username, password_hash) VALUES (?, ?, ?, ?, ?)", 'user_bhw_001', 'role_bhw', 'Juan Dela Cruz (BHW)', 'bhw', passwordHash);

  run("INSERT OR IGNORE INTO ai_questions (question_id, question_text, context_tags, default_score) VALUES (?, ?, ?, ?)", 'q1', 'Has the child been eating well this week?', 'child', 1);
  run("INSERT OR IGNORE INTO ai_questions (question_id, question_text, context_tags, default_score) VALUES (?, ?, ?, ?)", 'q2', 'Any fever or cough in the last 7 days?', 'child', 1);
  run("INSERT OR IGNORE INTO ai_questions (question_id, question_text, context_tags, default_score) VALUES (?, ?, ?, ?)", 'q3', 'Current blood pressure reading?', 'elderly', 1);
  run("INSERT OR IGNORE INTO ai_questions (question_id, question_text, context_tags, default_score) VALUES (?, ?, ?, ?)", 'q4', 'How many weeks pregnant? Any discomfort?', 'maternal', 1);

  console.log('Database initialized at', path.join(__dirname, '..', 'data', 'healthbayan.db'));
  console.log('Default login: admin / healthbayan123  or  bhw / healthbayan123');
}

main().catch(err => { console.error(err); process.exit(1); });
