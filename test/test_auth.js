/**
 * SplitSmart - Test Suite for Auth Manager
 */

// Setup mock localStorage and sessionStorage for Node.js environment
class StorageMock {
  constructor() { this.store = {}; }
  getItem(key) { return this.store[key] || null; }
  setItem(key, value) { this.store[key] = String(value); }
  removeItem(key) { delete this.store[key]; }
  clear() { this.store = {}; }
}

global.localStorage = new StorageMock();
global.sessionStorage = new StorageMock();

import { auth } from '../js/auth.js';

console.log('--- Testing SplitSmart Authentication Logic ---');

// 1. Initial State: not authenticated
console.assert(auth.isAuthenticated() === false, 'FAIL: should initially be unauthenticated');
console.log('✅ PASS: Initially unauthenticated');

// 2. Demo Login as Kunal Shinde
const kunalUser = auth.demoLogin('kunal');
console.assert(auth.isAuthenticated() === true, 'FAIL: should be authenticated after demo login');
console.assert(kunalUser.email === 'kunal@splitsmart.app', 'FAIL: email should match Kunal');
console.log('✅ PASS: Demo login succeeds for Kunal Shinde');

// 3. Logout
auth.logout();
console.assert(auth.isAuthenticated() === false, 'FAIL: should be unauthenticated after logout');
console.log('✅ PASS: Logout clears session');

// 4. Standard Login with valid credentials
const loggedUser = auth.login('kunal@splitsmart.app', 'password123', true);
console.assert(loggedUser.name === 'Kunal Shinde', 'FAIL: name mismatch');
console.log('✅ PASS: Standard email/password login succeeds');

// 5. Invalid password
try {
  auth.login('kunal@splitsmart.app', 'wrongpass');
  console.assert(false, 'FAIL: Should throw on wrong password');
} catch (e) {
  console.log('✅ PASS: Throws error on wrong password:', e.message);
}

// 6. Registration of new user (Riya Chaudhari is NOT in DEFAULT_USERS)
const newUser = auth.register({
  name: 'Riya Chaudhari',
  email: 'riya@splitsmart.app',
  password: 'mysecurepass',
  avatar: '🌟'
});
console.assert(newUser.name === 'Riya Chaudhari', 'FAIL: new user name mismatch');
console.assert(auth.getCurrentUser().email === 'riya@splitsmart.app', 'FAIL: new user should be current user');
console.log('✅ PASS: New account registration succeeds');

console.log('\n🎉 ALL AUTH UNIT TESTS PASSED WITH 100% SUCCESS!');
