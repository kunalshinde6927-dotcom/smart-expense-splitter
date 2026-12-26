/**
 * SplitSmart - API Client (Frontend)
 * Connects the browser to the MySQL-backed Express REST API.
 * Falls back to LocalStorage if API is unavailable.
 */

const API_BASE = 'http://localhost:3001/api';

// ── Utility ───────────────────────────────────────────────
async function apiFetch(method, endpoint, body = null) {
  const options = {
    method,
    headers: { 'Content-Type': 'application/json' }
  };
  if (body) options.body = JSON.stringify(body);

  const response = await fetch(`${API_BASE}${endpoint}`, options);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || `API error: ${response.status}`);
  }
  return data;
}

// ── Connection Check ──────────────────────────────────────
export async function checkApiHealth() {
  try {
    const res = await fetch(`${API_BASE}/health`, { method: 'GET' });
    return res.ok;
  } catch {
    return false;
  }
}

// ═══════════════════════════════════════════════════════════
// AUTH
// ═══════════════════════════════════════════════════════════
export async function apiLogin(email, password) {
  return apiFetch('POST', '/auth/login', { email, password });
}

export async function apiRegister(name, email, password, avatar = '😎') {
  return apiFetch('POST', '/auth/register', { name, email, password, avatar });
}

export async function apiGetUsers() {
  return apiFetch('GET', '/auth/users');
}

// ═══════════════════════════════════════════════════════════
// GROUPS
// ═══════════════════════════════════════════════════════════
export async function apiGetGroups() {
  return apiFetch('GET', '/groups');
}

export async function apiGetGroup(groupId) {
  return apiFetch('GET', `/groups/${groupId}`);
}

export async function apiCreateGroup(name, description = '', currency = 'INR', createdBy = null) {
  return apiFetch('POST', '/groups', { name, description, currency, created_by: createdBy });
}

export async function apiUpdateGroup(groupId, name, description, currency) {
  return apiFetch('PUT', `/groups/${groupId}`, { name, description, currency });
}

export async function apiDeleteGroup(groupId) {
  return apiFetch('DELETE', `/groups/${groupId}`);
}

// ═══════════════════════════════════════════════════════════
// MEMBERS
// ═══════════════════════════════════════════════════════════
export async function apiAddMember(groupId, name, avatar = '😎', color = '#6366f1', userId = null) {
  return apiFetch('POST', `/groups/${groupId}/members`, { name, avatar, color, user_id: userId });
}

export async function apiDeleteMember(memberId) {
  return apiFetch('DELETE', `/members/${memberId}`);
}

// ═══════════════════════════════════════════════════════════
// EXPENSES
// ═══════════════════════════════════════════════════════════
export async function apiGetExpenses(groupId) {
  return apiFetch('GET', `/groups/${groupId}/expenses`);
}

export async function apiAddExpense(groupId, { title, amount, currency = 'INR', date, category = 'other',
                                               payer_id, split_type = 'equal', notes = '', splits = [] }) {
  return apiFetch('POST', `/groups/${groupId}/expenses`, {
    title, amount, currency, date, category, payer_id, split_type, notes, splits
  });
}

export async function apiDeleteExpense(expenseId) {
  return apiFetch('DELETE', `/expenses/${expenseId}`);
}

// ═══════════════════════════════════════════════════════════
// SETTLEMENTS
// ═══════════════════════════════════════════════════════════
export async function apiGetSettlements(groupId) {
  return apiFetch('GET', `/groups/${groupId}/settlements`);
}

export async function apiAddSettlement(groupId, { from_member_id, to_member_id, amount,
                                                   payment_method = 'UPI / GPay / Paytm',
                                                   notes = '', date }) {
  return apiFetch('POST', `/groups/${groupId}/settlements`, {
    from_member_id, to_member_id, amount, payment_method, notes, date
  });
}

export async function apiDeleteSettlement(settlementId) {
  return apiFetch('DELETE', `/settlements/${settlementId}`);
}

// ═══════════════════════════════════════════════════════════
// BALANCES
// ═══════════════════════════════════════════════════════════
export async function apiGetBalances(groupId) {
  return apiFetch('GET', `/groups/${groupId}/balances`);
}
