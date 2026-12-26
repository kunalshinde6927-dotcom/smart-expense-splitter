/**
 * SplitSmart - Storage & State Management
 * Handles local storage persistence, state subscriptions, demo data seeding,
 * and data import/export (CSV, JSON).
 */

const STORAGE_KEY = 'splitsmart_app_state_v1';

// Preset currencies with symbol and code
export const CURRENCIES = {
  INR: { symbol: '₹', name: 'Indian Rupee (INR)', code: 'INR' },
  USD: { symbol: '$', name: 'US Dollar (USD)', code: 'USD' },
  EUR: { symbol: '€', name: 'Euro (EUR)', code: 'EUR' },
  GBP: { symbol: '£', name: 'British Pound (GBP)', code: 'GBP' },
  JPY: { symbol: '¥', name: 'Japanese Yen (JPY)', code: 'JPY' },
  CAD: { symbol: 'CA$', name: 'Canadian Dollar (CAD)', code: 'CAD' },
  AUD: { symbol: 'AU$', name: 'Australian Dollar (AUD)', code: 'AUD' }
};

export const CATEGORIES = [
  { id: 'food', name: 'Food & Dining', icon: '🍽️', color: '#f59e0b' },
  { id: 'transport', name: 'Transport & Fuel', icon: '🚗', color: '#3b82f6' },
  { id: 'stay', name: 'Accommodation', icon: '🏨', color: '#8b5cf6' },
  { id: 'entertainment', name: 'Activities & Fun', icon: '🎉', color: '#ec4899' },
  { id: 'groceries', name: 'Groceries & Supplies', icon: '🛒', color: '#10b981' },
  { id: 'drinks', name: 'Drinks & Nightlife', icon: '🍹', color: '#f43f5e' },
  { id: 'utilities', name: 'Bills & Utilities', icon: '⚡', color: '#eab308' },
  { id: 'other', name: 'General & Misc', icon: '📦', color: '#64748b' }
];

export const AVATAR_OPTIONS = ['😎', '🤠', '👩‍💻', '👨‍🎨', '🏄‍♂️', '🧘‍♀️', '🚀', '🐱', '🦊', '🐼', '🦁', '🌟'];
export const COLOR_OPTIONS = ['#6366f1', '#ec4899', '#10b981', '#f59e0b', '#3b82f6', '#8b5cf6', '#14b8a6', '#f43f5e'];

// Initial Presentation Demo Data (Simple & Clean)
function generateDemoState() {
  const g1Id = 'group_college_project';
  const g2Id = 'group_flat_302';

  // Real team members for the college presentation
  const membersG1 = [
    { id: 'm1_kunal',    name: 'Kunal Shinde',    avatar: '🚀',    color: '#4f46e5' },
    { id: 'm2_swanandi', name: 'Swanandi Shinde',  avatar: '👩‍💻', color: '#0ea5e9' },
    { id: 'm3_prantik',  name: 'Prantik Sable',    avatar: '🧑‍💻', color: '#10b981' },
    { id: 'm4_riya',     name: 'Riya Chaudhari',   avatar: '🌟',    color: '#f59e0b' }
  ];

  // Keep it simple — just 2 expenses on the dashboard
  const expensesG1 = [
    {
      id: 'exp_101',
      title: 'Project Report Printing & Binding',
      amount: 1200,
      currency: 'INR',
      date: '2026-09-20',
      category: 'other',
      payerId: 'm1_kunal',
      splitType: 'equal',
      splits: [
        { memberId: 'm1_kunal',    amount: 300 },
        { memberId: 'm2_swanandi', amount: 300 },
        { memberId: 'm3_prantik',  amount: 300 },
        { memberId: 'm4_riya',     amount: 300 }
      ],
      notes: 'Final year project report — 4 copies'
    },
    {
      id: 'exp_102',
      title: 'Team Dinner After Presentation',
      amount: 2000,
      currency: 'INR',
      date: '2026-09-25',
      category: 'food',
      payerId: 'm2_swanandi',
      splitType: 'equal',
      splits: [
        { memberId: 'm1_kunal',    amount: 500 },
        { memberId: 'm2_swanandi', amount: 500 },
        { memberId: 'm3_prantik',  amount: 500 },
        { memberId: 'm4_riya',     amount: 500 }
      ],
      notes: 'Celebration dinner after viva'
    }
  ];

  const settlementsG1 = [];

  // Group 2 — simple flatmates group
  const membersG2 = [
    { id: 'm_kunal',    name: 'Kunal Shinde',   avatar: '🚀',    color: '#4f46e5' },
    { id: 'm_prantik',  name: 'Prantik Sable',  avatar: '🧑‍💻', color: '#10b981' }
  ];

  const expensesG2 = [
    {
      id: 'exp_g2_1',
      title: 'Internet Bill — October',
      amount: 999,
      currency: 'INR',
      date: '2026-10-01',
      category: 'utilities',
      payerId: 'm_kunal',
      splitType: 'equal',
      splits: [
        { memberId: 'm_kunal',   amount: 499.50 },
        { memberId: 'm_prantik', amount: 499.50 }
      ],
      notes: 'Monthly broadband bill'
    }
  ];

  return {
    version: 3,
    activeGroupId: g1Id,
    settings: {
      currency: 'INR',
      theme: 'light',
      useSimplifiedDebts: true
    },
    groups: [
      {
        id: g1Id,
        name: 'College Final Year Project 🎓',
        description: 'Shared expenses — Team Lead: Kunal Shinde',
        currency: 'INR',
        createdAt: '2026-09-10',
        members: membersG1,
        expenses: expensesG1,
        settlements: settlementsG1
      },
      {
        id: g2Id,
        name: 'PG / Flatmates 🏠',
        description: 'Monthly shared expenses',
        currency: 'INR',
        createdAt: '2026-10-01',
        members: membersG2,
        expenses: expensesG2,
        settlements: []
      }
    ]
  };
}

class StorageManager {
  constructor() {
    this.listeners = [];
    this.state = this.loadState();
  }

  loadState() {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      if (data) {
        const parsed = JSON.parse(data);
        if (parsed && Array.isArray(parsed.groups) && parsed.groups.length > 0) {
          // If old demo data (version < 3 or contains old names), reload fresh state
          const hasOldDemo = parsed.groups.some(g =>
            (g.members || []).some(m =>
              ['Alex Rivera', 'Sarah Chen', 'Rohit Patil', 'Sneha Kulkarni'].includes(m.name) ||
              m.id === 'm1_alex'
            )
          );
          if (hasOldDemo || !parsed.version || parsed.version < 3) {
            const freshDemo = generateDemoState();
            this.saveStateDirect(freshDemo);
            return freshDemo;
          }

          // Migrate settings if needed
          let modified = false;
          if (parsed.settings) {
            if (parsed.settings.currency === 'USD') {
              parsed.settings.currency = 'INR';
              modified = true;
            }
            if (parsed.settings.theme === 'dark' || !parsed.settings.theme) {
              parsed.settings.theme = 'light';
              modified = true;
            }
          }
          parsed.groups.forEach(g => {
            if (g.currency === 'USD') { g.currency = 'INR'; modified = true; }
            if (Array.isArray(g.expenses)) {
              g.expenses.forEach(e => {
                if (e.currency === 'USD') { e.currency = 'INR'; modified = true; }
              });
            }
          });
          if (modified) { this.saveStateDirect(parsed); }
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Failed to load local storage state:', e);
    }
    const demo = generateDemoState();
    this.saveStateDirect(demo);
    return demo;
  }

  saveStateDirect(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.error('Failed to write to local storage:', e);
    }
  }

  save() {
    this.saveStateDirect(this.state);
    this.notify();
  }

  subscribe(callback) {
    this.listeners.push(callback);
    return () => {
      this.listeners = this.listeners.filter(cb => cb !== callback);
    };
  }

  notify() {
    this.listeners.forEach(cb => {
      try {
        cb(this.state);
      } catch (err) {
        console.error('Error in state subscriber:', err);
      }
    });
  }

  // --- Group Selectors & Mutations ---
  getActiveGroup() {
    return this.state.groups.find(g => g.id === this.state.activeGroupId) || this.state.groups[0];
  }

  setActiveGroup(groupId) {
    const grp = this.state.groups.find(g => g.id === groupId);
    if (grp) {
      this.state.activeGroupId = groupId;
      this.save();
    }
  }

  createGroup(name, description = '', currency = 'INR', initialMembers = []) {
    const newGroup = {
      id: `grp_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      name: name.trim(),
      description: description.trim(),
      currency,
      createdAt: new Date().toISOString().split('T')[0],
      members: initialMembers.length > 0 ? initialMembers : [
        { id: `m_${Date.now()}_1`, name: 'You', avatar: '😎', color: '#6366f1' }
      ],
      expenses: [],
      settlements: []
    };
    this.state.groups.push(newGroup);
    this.state.activeGroupId = newGroup.id;
    this.save();
    return newGroup;
  }

  deleteGroup(groupId) {
    if (this.state.groups.length <= 1) {
      throw new Error('Cannot delete the only remaining group.');
    }
    this.state.groups = this.state.groups.filter(g => g.id !== groupId);
    if (this.state.activeGroupId === groupId) {
      this.state.activeGroupId = this.state.groups[0].id;
    }
    this.save();
  }

  updateGroup(groupId, updates) {
    const group = this.state.groups.find(g => g.id === groupId);
    if (group) {
      Object.assign(group, updates);
      this.save();
    }
  }

  // --- Member Operations ---
  addMember(groupId, { name, avatar, color }) {
    const group = this.state.groups.find(g => g.id === groupId);
    if (!group) return null;

    const newMember = {
      id: `mem_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      name: name.trim(),
      avatar: avatar || AVATAR_OPTIONS[Math.floor(Math.random() * AVATAR_OPTIONS.length)],
      color: color || COLOR_OPTIONS[group.members.length % COLOR_OPTIONS.length]
    };
    group.members.push(newMember);
    this.save();
    return newMember;
  }

  removeMember(groupId, memberId) {
    const group = this.state.groups.find(g => g.id === groupId);
    if (!group) return;

    // Check if member is involved in any expense
    const hasExpenses = group.expenses.some(exp => 
      exp.payerId === memberId || 
      (exp.splits && exp.splits.some(s => s.memberId === memberId)) ||
      (exp.paidBy && exp.paidBy.some(p => p.memberId === memberId))
    );

    if (hasExpenses) {
      throw new Error('Cannot remove member with existing expenses. Please reassign or remove expenses first.');
    }

    group.members = group.members.filter(m => m.id !== memberId);
    this.save();
  }

  // --- Expense Operations ---
  addExpense(groupId, expenseData) {
    const group = this.state.groups.find(g => g.id === groupId);
    if (!group) return null;

    const newExpense = {
      id: `exp_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      title: expenseData.title.trim(),
      amount: Number(expenseData.amount),
      currency: expenseData.currency || group.currency || 'INR',
      date: expenseData.date || new Date().toISOString().split('T')[0],
      category: expenseData.category || 'other',
      payerId: expenseData.payerId,
      paidBy: expenseData.paidBy || null,
      splitType: expenseData.splitType || 'equal',
      splits: expenseData.splits || [],
      itemizedDetails: expenseData.itemizedDetails || null,
      notes: (expenseData.notes || '').trim()
    };

    group.expenses.unshift(newExpense);
    this.save();
    return newExpense;
  }

  updateExpense(groupId, expenseId, updates) {
    const group = this.state.groups.find(g => g.id === groupId);
    if (!group) return;

    const idx = group.expenses.findIndex(e => e.id === expenseId);
    if (idx !== -1) {
      group.expenses[idx] = { ...group.expenses[idx], ...updates };
      this.save();
    }
  }

  deleteExpense(groupId, expenseId) {
    const group = this.state.groups.find(g => g.id === groupId);
    if (!group) return;

    group.expenses = group.expenses.filter(e => e.id !== expenseId);
    this.save();
  }

  // --- Settlement Operations ---
  addSettlement(groupId, settlementData) {
    const group = this.state.groups.find(g => g.id === groupId);
    if (!group) return null;

    const newSettlement = {
      id: `stl_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      fromMemberId: settlementData.fromMemberId,
      toMemberId: settlementData.toMemberId,
      amount: Number(settlementData.amount),
      date: settlementData.date || new Date().toISOString().split('T')[0],
      paymentMethod: settlementData.paymentMethod || 'Cash',
      notes: (settlementData.notes || '').trim()
    };

    if (!group.settlements) group.settlements = [];
    group.settlements.unshift(newSettlement);
    this.save();
    return newSettlement;
  }

  deleteSettlement(groupId, settlementId) {
    const group = this.state.groups.find(g => g.id === groupId);
    if (!group || !group.settlements) return;

    group.settlements = group.settlements.filter(s => s.id !== settlementId);
    this.save();
  }

  // --- Settings ---
  updateSettings(settings) {
    this.state.settings = { ...this.state.settings, ...settings };
    this.save();
  }

  resetToDemo() {
    this.state = generateDemoState();
    this.save();
  }

  clearAll() {
    localStorage.removeItem(STORAGE_KEY);
    this.state = {
      version: 1,
      activeGroupId: 'default_grp',
      settings: { currency: 'INR', theme: 'light', useSimplifiedDebts: true },
      groups: [{
        id: 'default_grp',
        name: 'My Expenses',
        description: '',
        currency: 'INR',
        createdAt: new Date().toISOString().split('T')[0],
        members: [{ id: 'm_me', name: 'Me', avatar: '😎', color: '#6366f1' }],
        expenses: [],
        settlements: []
      }]
    };
    this.save();
  }

  // --- Export & Import ---
  exportJSON() {
    const dataStr = JSON.stringify(this.state, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    return URL.createObjectURL(blob);
  }

  importJSON(jsonString) {
    try {
      const parsed = JSON.parse(jsonString);
      if (parsed && Array.isArray(parsed.groups)) {
        this.state = parsed;
        this.save();
        return true;
      }
      throw new Error('Invalid JSON format: missing groups array');
    } catch (e) {
      console.error('Import error:', e);
      throw e;
    }
  }

  exportGroupCSV(groupId) {
    const group = this.state.groups.find(g => g.id === groupId);
    if (!group) return null;

    const memberMap = {};
    group.members.forEach(m => { memberMap[m.id] = m.name; });

    const rows = [
      ['Type', 'Date', 'Title / Description', 'Category', 'Paid By', 'Amount', 'Currency', 'Split Type', 'Member Splits', 'Notes']
    ];

    // Expenses
    group.expenses.forEach(exp => {
      const payer = memberMap[exp.payerId] || 'Multiple';
      const splitDetails = (exp.splits || [])
        .map(s => `${memberMap[s.memberId] || s.memberId}: ${s.amount}`)
        .join('; ');

      rows.push([
        'Expense',
        exp.date,
        `"${(exp.title || '').replace(/"/g, '""')}"`,
        exp.category,
        `"${payer}"`,
        exp.amount,
        exp.currency || group.currency,
        exp.splitType,
        `"${splitDetails}"`,
        `"${(exp.notes || '').replace(/"/g, '""')}"`
      ]);
    });

    // Settlements
    (group.settlements || []).forEach(stl => {
      rows.push([
        'Settlement',
        stl.date,
        'Payment Settlement',
        'Settlement',
        `"${memberMap[stl.fromMemberId] || stl.fromMemberId}"`,
        stl.amount,
        group.currency,
        'Direct Payment',
        `"Paid to ${memberMap[stl.toMemberId] || stl.toMemberId} via ${stl.paymentMethod || 'Cash'}"`,
        `"${(stl.notes || '').replace(/"/g, '""')}"`
      ]);
    });

    const csvContent = rows.map(e => e.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    return URL.createObjectURL(blob);
  }
}

export const storage = new StorageManager();
