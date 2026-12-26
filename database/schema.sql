-- ============================================================
-- SplitSmart MySQL Database Schema
-- Smart Expense Splitter - Final Year College Project
-- Team: Kunal Shinde, Swanandi Shinde, Prantik Sable, Riya Chaudhari
-- ============================================================

CREATE DATABASE IF NOT EXISTS splitsmart;
USE splitsmart;

-- -------------------------------------------------------
-- USERS Table
-- -------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(100) NOT NULL,
  email       VARCHAR(150) NOT NULL UNIQUE,
  password    VARCHAR(255) NOT NULL,   -- bcrypt hashed
  avatar      VARCHAR(10)  DEFAULT '😎',
  role        VARCHAR(50)  DEFAULT 'Member',
  created_at  DATETIME     DEFAULT CURRENT_TIMESTAMP
);

-- -------------------------------------------------------
-- GROUPS Table
-- -------------------------------------------------------
CREATE TABLE IF NOT EXISTS `groups` (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(150) NOT NULL,
  description VARCHAR(255) DEFAULT '',
  currency    VARCHAR(10)  DEFAULT 'INR',
  created_by  INT,
  created_at  DATETIME     DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
);

-- -------------------------------------------------------
-- GROUP MEMBERS (who is in which group)
-- -------------------------------------------------------
CREATE TABLE IF NOT EXISTS group_members (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  group_id   INT NOT NULL,
  name       VARCHAR(100) NOT NULL,
  avatar     VARCHAR(10)  DEFAULT '😎',
  color      VARCHAR(10)  DEFAULT '#6366f1',
  user_id    INT DEFAULT NULL,  -- linked user account (optional)
  FOREIGN KEY (group_id) REFERENCES `groups`(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id)  REFERENCES users(id)    ON DELETE SET NULL
);

-- -------------------------------------------------------
-- EXPENSES Table
-- -------------------------------------------------------
CREATE TABLE IF NOT EXISTS expenses (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  group_id    INT NOT NULL,
  title       VARCHAR(200) NOT NULL,
  amount      DECIMAL(12,2) NOT NULL,
  currency    VARCHAR(10)   DEFAULT 'INR',
  date        DATE          NOT NULL,
  category    VARCHAR(50)   DEFAULT 'other',
  payer_id    INT NOT NULL,   -- references group_members.id
  split_type  ENUM('equal','exact','percentage','shares','itemized') DEFAULT 'equal',
  notes       TEXT          DEFAULT '',
  created_at  DATETIME      DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (group_id)  REFERENCES `groups`(id)       ON DELETE CASCADE,
  FOREIGN KEY (payer_id)  REFERENCES group_members(id)  ON DELETE CASCADE
);

-- -------------------------------------------------------
-- EXPENSE SPLITS (how each member shares an expense)
-- -------------------------------------------------------
CREATE TABLE IF NOT EXISTS expense_splits (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  expense_id  INT NOT NULL,
  member_id   INT NOT NULL,   -- references group_members.id
  amount      DECIMAL(12,2) NOT NULL,
  FOREIGN KEY (expense_id) REFERENCES expenses(id)      ON DELETE CASCADE,
  FOREIGN KEY (member_id)  REFERENCES group_members(id) ON DELETE CASCADE
);

-- -------------------------------------------------------
-- SETTLEMENTS (payments between members)
-- -------------------------------------------------------
CREATE TABLE IF NOT EXISTS settlements (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  group_id        INT NOT NULL,
  from_member_id  INT NOT NULL,
  to_member_id    INT NOT NULL,
  amount          DECIMAL(12,2) NOT NULL,
  payment_method  VARCHAR(50) DEFAULT 'UPI / GPay / Paytm',
  notes           TEXT        DEFAULT '',
  date            DATE        NOT NULL,
  created_at      DATETIME    DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (group_id)       REFERENCES `groups`(id)       ON DELETE CASCADE,
  FOREIGN KEY (from_member_id) REFERENCES group_members(id)  ON DELETE CASCADE,
  FOREIGN KEY (to_member_id)   REFERENCES group_members(id)  ON DELETE CASCADE
);

-- -------------------------------------------------------
-- SEED DATA: Real project team
-- -------------------------------------------------------
INSERT IGNORE INTO users (name, email, password, avatar, role) VALUES
  ('Kunal Shinde',    'kunal@splitsmart.app',    '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '🚀', 'Project Lead'),
  ('Swanandi Shinde', 'swanandi@splitsmart.app', '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '👩‍💻', 'Team Member'),
  ('Prantik Sable',   'prantik@splitsmart.app',  '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '🧑‍💻', 'Team Member'),
  ('Riya Chaudhari',  'riya@splitsmart.app',      '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', '🌟', 'Team Member');
-- NOTE: All seed passwords are "password123" (bcrypt hashed)

-- Demo group
INSERT IGNORE INTO `groups` (id, name, description, currency, created_by) VALUES
  (1, 'College Final Year Project 🎓', 'Shared expenses — Team Lead: Kunal Shinde', 'INR', 1);

INSERT IGNORE INTO group_members (id, group_id, name, avatar, color, user_id) VALUES
  (1, 1, 'Kunal Shinde',    '🚀',    '#4f46e5', 1),
  (2, 1, 'Swanandi Shinde', '👩‍💻', '#0ea5e9', 2),
  (3, 1, 'Prantik Sable',   '🧑‍💻', '#10b981', 3),
  (4, 1, 'Riya Chaudhari',  '🌟',    '#f59e0b', 4);

INSERT IGNORE INTO expenses (id, group_id, title, amount, currency, date, category, payer_id, split_type, notes) VALUES
  (1, 1, 'Project Report Printing & Binding', 1200.00, 'INR', '2026-09-20', 'other', 1, 'equal', 'Final year project report — 4 copies'),
  (2, 1, 'Team Dinner After Presentation',    2000.00, 'INR', '2026-09-25', 'food',  2, 'equal', 'Celebration dinner after viva');

INSERT IGNORE INTO expense_splits (expense_id, member_id, amount) VALUES
  (1, 1, 300.00), (1, 2, 300.00), (1, 3, 300.00), (1, 4, 300.00),
  (2, 1, 500.00), (2, 2, 500.00), (2, 3, 500.00), (2, 4, 500.00);
