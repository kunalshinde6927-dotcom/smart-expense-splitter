/**
 * SplitSmart - Authentication & User Session Manager
 * Handles local user accounts, credentials, demo login, and session persistence.
 */

const USERS_STORAGE_KEY = 'splitsmart_registered_users_v1';
const SESSION_STORAGE_KEY = 'splitsmart_auth_session_v1';

// Seed demo users matching the active SplitSmart group members
const DEFAULT_USERS = [
  {
    id: 'user_kunal',
    name: 'Kunal Shinde',
    email: 'kunal@splitsmart.app',
    password: 'password123',
    avatar: '🚀',
    memberId: 'm1_kunal',
    role: 'Project Lead'
  },
  {
    id: 'user_swanandi',
    name: 'Swanandi Shinde',
    email: 'swanandi@splitsmart.app',
    password: 'password123',
    avatar: '👩‍💻',
    memberId: 'm2_swanandi',
    role: 'Team Member'
  },
  {
    id: 'user_prantik',
    name: 'Prantik Sable',
    email: 'prantik@splitsmart.app',
    password: 'password123',
    avatar: '🧑‍💻',
    memberId: 'm3_prantik',
    role: 'Team Member'
  }
];

class AuthManager {
  constructor() {
    this.users = this.loadUsers();
    this.currentUser = this.loadSession();
  }

  loadUsers() {
    if (typeof localStorage === 'undefined') return [...DEFAULT_USERS];
    try {
      const stored = localStorage.getItem(USERS_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // If stored users have old demo names, flush and use fresh defaults
          const staleNames = ['Alex Rivera', 'Sarah Chen', 'Rahul Sharma', 'Rohit Patil', 'Sneha Kulkarni'];
          const hasOldDemo = parsed.some(u => u.id === 'user_alex' || staleNames.includes(u.name));
          if (!hasOldDemo) {
            return parsed;
          }
        }
      }
    } catch (e) {
      console.warn('Could not read users from localStorage:', e);
    }
    // Save defaults
    try {
      localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(DEFAULT_USERS));
    } catch (e) {}
    return [...DEFAULT_USERS];
  }

  saveUsers() {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(this.users));
    } catch (e) {
      console.error('Failed to save users to localStorage:', e);
    }
  }

  loadSession() {
    try {
      if (typeof localStorage !== 'undefined') {
        const persistent = localStorage.getItem(SESSION_STORAGE_KEY);
        if (persistent) return JSON.parse(persistent);
      }

      if (typeof sessionStorage !== 'undefined') {
        const session = sessionStorage.getItem(SESSION_STORAGE_KEY);
        if (session) return JSON.parse(session);
      }
    } catch (e) {
      console.warn('Could not load session:', e);
    }
    return null;
  }

  saveSession(user, rememberMe = true) {
    this.currentUser = user;
    try {
      const serialized = JSON.stringify(user);
      if (rememberMe) {
        if (typeof localStorage !== 'undefined') localStorage.setItem(SESSION_STORAGE_KEY, serialized);
        if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(SESSION_STORAGE_KEY);
      } else {
        if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(SESSION_STORAGE_KEY, serialized);
        if (typeof localStorage !== 'undefined') localStorage.removeItem(SESSION_STORAGE_KEY);
      }
    } catch (e) {
      console.error('Failed to save session:', e);
    }
  }

  isAuthenticated() {
    return !!this.currentUser;
  }

  getCurrentUser() {
    return this.currentUser;
  }

  login(email, password, rememberMe = true) {
    const trimmedEmail = (email || '').trim().toLowerCase();
    const user = this.users.find(u => u.email.toLowerCase() === trimmedEmail);

    if (!user) {
      // Check if it's a first-time test entry - allow instant friendly fallback or report error
      throw new Error('No account found with this email address.');
    }

    if (user.password !== password) {
      throw new Error('Incorrect password. Please try again.');
    }

    this.saveSession(user, rememberMe);
    return user;
  }

  demoLogin(userKey = 'alex') {
    let user = this.users.find(u => u.email.includes(userKey));
    if (!user) {
      user = this.users[0] || DEFAULT_USERS[0];
    }
    this.saveSession(user, true);
    return user;
  }

  register({ name, email, password, avatar = '😎' }) {
    const trimmedEmail = (email || '').trim().toLowerCase();
    const trimmedName = (name || '').trim();

    if (!trimmedName) throw new Error('Please enter your full name.');
    if (!trimmedEmail) throw new Error('Please enter a valid email address.');
    if (!password || password.length < 4) throw new Error('Password must be at least 4 characters.');

    const exists = this.users.some(u => u.email.toLowerCase() === trimmedEmail);
    if (exists) {
      throw new Error('An account with this email already exists.');
    }

    const newUser = {
      id: `user_${Date.now()}`,
      name: trimmedName,
      email: trimmedEmail,
      password: password,
      avatar: avatar,
      role: 'Member',
      createdAt: new Date().toISOString()
    };

    this.users.push(newUser);
    this.saveUsers();
    this.saveSession(newUser, true);
    return newUser;
  }

  logout() {
    this.currentUser = null;
    try {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } catch (e) {}
  }
}

export const auth = new AuthManager();
