/**
 * SplitSmart - UI Controller & Renderer
 * Connects storage, algorithms, and DOM with high efficiency.
 */

import { storage, CURRENCIES, CATEGORIES, AVATAR_OPTIONS } from './storage.js';
import { 
  computeNetBalances, 
  simplifyDebts, 
  computeBilateralDebts, 
  splitEqual, 
  splitByPercentage, 
  splitByShares, 
  calculateItemizedBill,
  round2 
} from './algorithms.js';
import { renderCategoryDonut, renderBalanceBars } from './charts.js';

class UIController {
  constructor() {
    this.activeTab = 'dashboard';
    this.currentSplitMode = 'equal';
    this.itemizedState = {
      items: [{ name: 'Item 1', price: '', consumers: [] }],
      tax: 0,
      tip: 0,
      discount: 0
    };
    this.selectedAvatar = AVATAR_OPTIONS[0];
  }

  init() {
    this.bindGlobalEvents();
    this.renderAll();

    // Subscribe to storage changes
    storage.subscribe(() => {
      this.renderAll();
    });
  }

  // =========================================================================
  // Core Render Method
  // =========================================================================
  renderAll() {
    const group = storage.getActiveGroup();
    const settings = storage.state.settings;
    const currencyCode = group?.currency || settings.currency || 'INR';
    const currencyObj = CURRENCIES[currencyCode] || CURRENCIES.INR;
    const currencySymbol = currencyObj.symbol;

    this.renderTheme(settings.theme);
    this.renderCurrencyLabel(currencyCode);
    this.renderGroupSelector(storage.state.groups, group.id);

    // Compute net balances
    const netBalances = computeNetBalances(group.members, group.expenses, group.settlements || []);
    const memberMap = {};
    group.members.forEach(m => { memberMap[m.id] = m; });

    // Compute simplified and bilateral debts
    const simplifiedTransactions = simplifyDebts(netBalances, memberMap);
    const bilateralTransactions = computeBilateralDebts(group.members, group.expenses, group.settlements || [], memberMap);

    const useSimplified = settings.useSimplifiedDebts !== false;
    const activeTransactions = useSimplified ? simplifiedTransactions : bilateralTransactions;

    // Badges in navigation
    document.getElementById('navExpenseCount').textContent = group.expenses.length;
    document.getElementById('navSettleCount').textContent = activeTransactions.length;
    document.getElementById('navMemberCount').textContent = group.members.length;

    // Render Dashboard Metrics & Hero Banner
    this.renderMetrics(group, activeTransactions, simplifiedTransactions, bilateralTransactions, currencySymbol);

    // Render Lists
    this.renderSettlements(activeTransactions, currencySymbol, useSimplified, memberMap);
    this.renderRecentExpenses(group.expenses.slice(0, 6), currencySymbol, memberMap);
    this.renderAllExpensesList(group.expenses, currencySymbol, memberMap);
    this.renderSettlementHistory(group.settlements || [], currencySymbol, memberMap);
    this.renderMembersList(group.members, group.expenses, netBalances, currencySymbol);

    // Render Charts
    const donutEl = document.getElementById('dashboardCategoryChart');
    const barsEl = document.getElementById('dashboardBalanceBars');
    const analyticsDonutEl = document.getElementById('analyticsDonutChart');
    const analyticsBarsEl = document.getElementById('analyticsBalanceBars');

    renderCategoryDonut(group.expenses, currencySymbol, donutEl);
    renderBalanceBars(group.members, group.expenses, netBalances, currencySymbol, barsEl);

    if (this.activeTab === 'analytics') {
      renderCategoryDonut(group.expenses, currencySymbol, analyticsDonutEl);
      renderBalanceBars(group.members, group.expenses, netBalances, currencySymbol, analyticsBarsEl);
    }
  }

  // =========================================================================
  // Theme & Currency
  // =========================================================================
  renderTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    const icon = document.getElementById('themeIcon');
    if (icon) {
      icon.textContent = theme === 'dark' ? '🌙' : '☀️';
    }
  }

  renderCurrencyLabel(currCode) {
    const el = document.getElementById('currentCurrencyLabel');
    const obj = CURRENCIES[currCode] || CURRENCIES.INR;
    if (el) {
      el.textContent = `${obj.symbol} ${obj.code}`;
    }
    const exactTab = document.querySelector('.split-tab-btn[data-split="exact"]');
    if (exactTab) {
      exactTab.textContent = `Exact (${obj.symbol})`;
    }
  }

  renderGroupSelector(groups, activeId) {
    const sel = document.getElementById('groupSelect');
    if (!sel) return;

    sel.innerHTML = groups.map(g => `
      <option value="${g.id}" ${g.id === activeId ? 'selected' : ''}>
        ${g.name} (${g.members.length} members)
      </option>
    `).join('');
  }

  // =========================================================================
  // Metrics & Hero Banner
  // =========================================================================
  renderMetrics(group, activeTransactions, simplified, bilateral, currencySymbol) {
    let totalSpend = 0;
    const memberPaidMap = {};

    group.expenses.forEach(e => {
      const amt = Number(e.amount) || 0;
      totalSpend += amt;
      const pId = e.payerId || (e.paidBy && e.paidBy[0]?.memberId);
      if (pId) {
        memberPaidMap[pId] = (memberPaidMap[pId] || 0) + amt;
      }
    });

    const membersCount = group.members.length;
    const avgSpend = membersCount > 0 ? totalSpend / membersCount : 0;

    // Top spender
    let topSpenderId = null;
    let maxPaid = 0;
    Object.entries(memberPaidMap).forEach(([id, amt]) => {
      if (amt > maxPaid) {
        maxPaid = amt;
        topSpenderId = id;
      }
    });
    const topSpenderObj = group.members.find(m => m.id === topSpenderId);

    // DOM updates
    document.getElementById('metricTotalSpend').textContent = `${currencySymbol}${round2(totalSpend).toLocaleString()}`;
    document.getElementById('metricAvgSpend').textContent = `Avg ${currencySymbol}${round2(avgSpend).toLocaleString()} / person`;
    document.getElementById('metricOptimalCount').textContent = activeTransactions.length;
    document.getElementById('metricMembersCount').textContent = membersCount;

    if (topSpenderObj) {
      document.getElementById('metricTopSpender').textContent = `${topSpenderObj.avatar} ${topSpenderObj.name.split(' ')[0]}`;
      document.getElementById('metricTopSpenderAmt').textContent = `${currencySymbol}${round2(maxPaid).toLocaleString()} paid`;
    } else {
      document.getElementById('metricTopSpender').textContent = 'None';
      document.getElementById('metricTopSpenderAmt').textContent = `${currencySymbol}0.00 paid`;
    }

    // Transfers saved calculation
    const saved = Math.max(0, bilateral.length - simplified.length);
    const heroSavedCount = document.getElementById('heroSavedCount');
    const metricDebtSavedText = document.getElementById('metricDebtSavedText');

    if (heroSavedCount) heroSavedCount.textContent = saved;
    if (metricDebtSavedText) metricDebtSavedText.textContent = `Saved ${saved} transactions`;

    // Toggle debt simplification checkbox
    const toggle = document.getElementById('toggleSimplifiedDebts');
    const toggleLabel = document.getElementById('simplifiedToggleLabel');
    const isSimplified = storage.state.settings.useSimplifiedDebts !== false;
    if (toggle) toggle.checked = isSimplified;
    if (toggleLabel) toggleLabel.textContent = isSimplified ? 'Simplified (ON)' : 'Standard Debts (OFF)';
  }

  // =========================================================================
  // Settlement Flows Rendering
  // =========================================================================
  renderSettlements(transactions, currencySymbol, isSimplified, memberMap) {
    const listEl = document.getElementById('dashboardSettlementList');
    const fullListEl = document.getElementById('fullSettlementList');
    const titleEl = document.getElementById('settlementSectionTitle');
    const badgeEl = document.getElementById('settlementBadgeCount');

    if (titleEl) {
      titleEl.textContent = isSimplified ? 'Optimal Settlement Payments (Min-Cash Flow)' : 'Standard Bilateral Cross-Debts';
    }
    if (badgeEl) {
      badgeEl.textContent = `${transactions.length} pending`;
    }

    if (transactions.length === 0) {
      const emptyHtml = `
        <div class="empty-settle-state">
          <span class="celebration-emoji">🎉</span>
          <h3 style="font-size: 1.1rem; margin-bottom: 0.3rem;">All Balances Settled Up!</h3>
          <p style="font-size: 0.85rem;">Nobody owes anything in this group right now.</p>
        </div>
      `;
      if (listEl) listEl.innerHTML = emptyHtml;
      if (fullListEl) fullListEl.innerHTML = emptyHtml;
      return;
    }

    const html = transactions.map(t => {
      const fromMember = memberMap[t.fromId] || { name: t.fromName, avatar: '👤', color: '#6366f1' };
      const toMember = memberMap[t.toId] || { name: t.toName, avatar: '👤', color: '#10b981' };

      return `
        <div class="settlement-card">
          <div class="settlement-parties">
            <!-- Debtor (Payer) -->
            <div class="party-node">
              <span class="party-avatar" style="border-color: ${fromMember.color}">${fromMember.avatar}</span>
              <div>
                <div class="party-name">${fromMember.name}</div>
                <div class="party-role">Owes</div>
              </div>
            </div>

            <!-- Arrow Indicator -->
            <div class="settle-arrow-indicator">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <line x1="5" y1="12" x2="19" y2="12"></line>
                <polyline points="12 5 19 12 12 19"></polyline>
              </svg>
            </div>

            <!-- Creditor (Receiver) -->
            <div class="party-node">
              <span class="party-avatar" style="border-color: ${toMember.color}">${toMember.avatar}</span>
              <div>
                <div class="party-name">${toMember.name}</div>
                <div class="party-role">Gets Back</div>
              </div>
            </div>
          </div>

          <div class="settlement-actions">
            <span class="settle-amount-badge">${currencySymbol}${t.amount.toLocaleString()}</span>
            <button 
              type="button" 
              class="btn btn-success btn-sm btn-action-settle" 
              data-from="${t.fromId}" 
              data-to="${t.toId}" 
              data-amount="${t.amount}"
            >
              ✓ Settle
            </button>
          </div>
        </div>
      `;
    }).join('');

    if (listEl) listEl.innerHTML = html;
    if (fullListEl) fullListEl.innerHTML = html;
  }

  // =========================================================================
  // Expenses List Rendering
  // =========================================================================
  renderRecentExpenses(expenses, currencySymbol, memberMap) {
    const container = document.getElementById('dashboardExpenseList');
    if (!container) return;

    if (expenses.length === 0) {
      container.innerHTML = `
        <div style="text-align: center; padding: 2rem; color: var(--text-muted);">
          No expenses recorded yet. Click "+ Add Expense" to start!
        </div>
      `;
      return;
    }

    container.innerHTML = expenses.map(exp => this.createExpenseCardHTML(exp, currencySymbol, memberMap)).join('');
  }

  renderAllExpensesList(expenses, currencySymbol, memberMap) {
    const container = document.getElementById('allExpensesList');
    if (!container) return;

    // Apply search and filter
    const searchVal = (document.getElementById('expenseSearchInput')?.value || '').toLowerCase();
    const catVal = document.getElementById('expenseCategoryFilter')?.value || 'all';
    const payerVal = document.getElementById('expensePayerFilter')?.value || 'all';
    const sortVal = document.getElementById('expenseSortFilter')?.value || 'date-desc';

    let filtered = expenses.filter(exp => {
      const matchSearch = !searchVal || 
        exp.title.toLowerCase().includes(searchVal) || 
        (exp.notes && exp.notes.toLowerCase().includes(searchVal));
      const matchCat = catVal === 'all' || exp.category === catVal;
      const matchPayer = payerVal === 'all' || exp.payerId === payerVal;
      return matchSearch && matchCat && matchPayer;
    });

    // Sorting
    filtered.sort((a, b) => {
      if (sortVal === 'date-desc') return new Date(b.date) - new Date(a.date);
      if (sortVal === 'date-asc') return new Date(a.date) - new Date(b.date);
      if (sortVal === 'amount-desc') return Number(b.amount) - Number(a.amount);
      if (sortVal === 'amount-asc') return Number(a.amount) - Number(b.amount);
      return 0;
    });

    if (filtered.length === 0) {
      container.innerHTML = `
        <div style="text-align: center; padding: 3rem; color: var(--text-muted);">
          No matching expenses found for the selected filter criteria.
        </div>
      `;
      return;
    }

    container.innerHTML = filtered.map(exp => this.createExpenseCardHTML(exp, currencySymbol, memberMap, true)).join('');
  }

  createExpenseCardHTML(exp, currencySymbol, memberMap, showDelete = false) {
    const catObj = CATEGORIES.find(c => c.id === exp.category) || { name: 'Other', icon: '📦', color: '#64748b' };
    const payerObj = memberMap[exp.payerId] || { name: 'Multiple', avatar: '👥' };
    const splitCount = exp.splits ? exp.splits.length : 0;

    return `
      <div class="expense-card" data-id="${exp.id}">
        <div class="expense-meta-left">
          <div class="category-badge-icon" style="color: ${catObj.color}; border-color: ${catObj.color}33;">
            ${catObj.icon}
          </div>
          <div class="expense-details">
            <div class="expense-title">${exp.title}</div>
            <div class="expense-subinfo">
              <span>${exp.date}</span>
              <span>•</span>
              <span class="split-type-pill">${exp.splitType} (${splitCount} people)</span>
              ${exp.notes ? `<span>• <em>${exp.notes}</em></span>` : ''}
            </div>
          </div>
        </div>

        <div class="expense-meta-right">
          <div class="expense-amount-box">
            <div class="expense-grand-total">${currencySymbol}${Number(exp.amount).toLocaleString()}</div>
            <div class="expense-payer-info">Paid by <strong>${payerObj.name}</strong></div>
          </div>
          ${showDelete ? `
            <button type="button" class="btn btn-danger btn-sm btn-delete-expense" data-id="${exp.id}" title="Delete Expense">
              🗑️
            </button>
          ` : ''}
        </div>
      </div>
    `;
  }

  renderSettlementHistory(settlements, currencySymbol, memberMap) {
    const container = document.getElementById('settlementHistoryList');
    if (!container) return;

    if (settlements.length === 0) {
      container.innerHTML = `
        <div style="text-align: center; padding: 2rem; color: var(--text-muted); font-size: 0.9rem;">
          No direct settlements recorded yet. Use "Settle Up" to record payments made.
        </div>
      `;
      return;
    }

    container.innerHTML = settlements.map(s => {
      const fromObj = memberMap[s.fromMemberId] || { name: 'Unknown', avatar: '👤' };
      const toObj = memberMap[s.toMemberId] || { name: 'Unknown', avatar: '👤' };

      return `
        <div class="expense-card" data-id="${s.id}">
          <div class="expense-meta-left">
            <div class="category-badge-icon" style="color: var(--success); border-color: var(--success-border);">
              🤝
            </div>
            <div class="expense-details">
              <div class="expense-title">
                ${fromObj.avatar} <strong>${fromObj.name}</strong> paid ${toObj.avatar} <strong>${toObj.name}</strong>
              </div>
              <div class="expense-subinfo">
                <span>${s.date}</span>
                <span>•</span>
                <span class="split-type-pill" style="color: var(--success);">${s.paymentMethod || 'Cash'}</span>
                ${s.notes ? `<span>• ${s.notes}</span>` : ''}
              </div>
            </div>
          </div>

          <div class="expense-meta-right">
            <div class="expense-amount-box">
              <div class="expense-grand-total" style="color: var(--success);">${currencySymbol}${Number(s.amount).toLocaleString()}</div>
              <div class="expense-payer-info">Settled</div>
            </div>
            <button type="button" class="btn btn-danger btn-sm btn-undo-settlement" data-id="${s.id}" title="Undo Settlement">
              ✕
            </button>
          </div>
        </div>
      `;
    }).join('');
  }

  renderMembersList(members, expenses, netBalances, currencySymbol) {
    const container = document.getElementById('membersListContainer');
    if (!container) return;

    container.innerHTML = members.map(m => {
      let paid = 0;
      let share = 0;
      expenses.forEach(e => {
        if (e.payerId === m.id) paid += Number(e.amount) || 0;
        if (e.splits) {
          const s = e.splits.find(sp => sp.memberId === m.id);
          if (s) share += Number(s.amount) || 0;
        }
      });

      const net = netBalances[m.id] || 0;
      const isCreditor = net > 0.009;
      const isDebtor = net < -0.009;
      const statusClass = isCreditor ? 'credit' : isDebtor ? 'debt' : 'settled';
      const badgeText = isCreditor ? `+${currencySymbol}${net.toLocaleString()}` : isDebtor ? `-${currencySymbol}${Math.abs(net).toLocaleString()}` : 'Settled';

      return `
        <div class="settlement-card">
          <div class="party-node">
            <span class="party-avatar" style="border-color: ${m.color}">${m.avatar}</span>
            <div>
              <div class="party-name">${m.name}</div>
              <div class="party-role">Paid: ${currencySymbol}${round2(paid).toLocaleString()} • Share: ${currencySymbol}${round2(share).toLocaleString()}</div>
            </div>
          </div>

          <div style="display: flex; align-items: center; gap: 0.75rem;">
            <span class="member-net-badge ${statusClass}">${badgeText}</span>
            ${members.length > 2 ? `
              <button type="button" class="btn btn-secondary btn-sm btn-remove-member" data-id="${m.id}" title="Remove Member">
                🗑️
              </button>
            ` : ''}
          </div>
        </div>
      `;
    }).join('');
  }

  // =========================================================================
  // Dynamic Split Interface Builders
  // =========================================================================
  renderSplitInputs(splitMode) {
    this.currentSplitMode = splitMode;
    const group = storage.getActiveGroup();
    const container = document.getElementById('dynamicSplitRowsContainer');
    const totalAmount = parseFloat(document.getElementById('expenseAmount')?.value) || 0;
    if (!container) return;

    if (splitMode === 'equal') {
      const currObj = CURRENCIES[group?.currency || storage.state.settings.currency] || CURRENCIES.INR;
      const currencySymbol = currObj.symbol;
      container.innerHTML = `
        <div style="font-size: 0.85rem; color: var(--text-secondary); margin-bottom: 0.5rem;">
          Select members sharing this bill equally:
        </div>
        <div class="split-rows-list">
          ${group.members.map(m => `
            <div class="split-member-row">
              <label class="split-member-name" style="cursor: pointer;">
                <input type="checkbox" class="equal-member-cb" data-id="${m.id}" checked>
                <span>${m.avatar} ${m.name}</span>
              </label>
              <span class="equal-share-preview" id="share_preview_${m.id}" style="font-weight: 600; color: var(--text-muted); font-size: 0.9rem;">
                ${currencySymbol}0.00
              </span>
            </div>
          `).join('')}
        </div>
      `;
      this.updateEqualSharePreviews();
    } else if (splitMode === 'exact') {
      const currObj = CURRENCIES[group?.currency || storage.state.settings.currency] || CURRENCIES.INR;
      const currencySymbol = currObj.symbol;
      container.innerHTML = `
        <div style="font-size: 0.85rem; color: var(--text-secondary); margin-bottom: 0.5rem;">
          Specify exact amount each person consumed (${currencySymbol}):
        </div>
        <div class="split-rows-list">
          ${group.members.map(m => `
            <div class="split-member-row">
              <span class="split-member-name">${m.avatar} ${m.name}</span>
              <input type="number" step="0.01" min="0" class="split-input-field exact-split-input" data-id="${m.id}" placeholder="0.00">
            </div>
          `).join('')}
        </div>
        <div id="splitValidationStatus" class="split-validation-status invalid">
          <span>Total Entered: ${currencySymbol}0.00</span>
          <span>Target: ${currencySymbol}${totalAmount.toFixed(2)}</span>
        </div>
      `;
      this.bindExactInputListeners();
    } else if (splitMode === 'percent') {
      container.innerHTML = `
        <div style="font-size: 0.85rem; color: var(--text-secondary); margin-bottom: 0.5rem;">
          Specify percentage (%) share for each member:
        </div>
        <div class="split-rows-list">
          ${group.members.map(m => `
            <div class="split-member-row">
              <span class="split-member-name">${m.avatar} ${m.name}</span>
              <div style="display: flex; align-items: center; gap: 0.35rem;">
                <input type="number" step="0.1" min="0" max="100" class="split-input-field percent-split-input" data-id="${m.id}" placeholder="0">
                <span>%</span>
              </div>
            </div>
          `).join('')}
        </div>
        <div id="splitValidationStatus" class="split-validation-status invalid">
          <span>Total: 0%</span>
          <span>Target: 100%</span>
        </div>
      `;
      this.bindPercentInputListeners();
    } else if (splitMode === 'shares') {
      container.innerHTML = `
        <div style="font-size: 0.85rem; color: var(--text-secondary); margin-bottom: 0.5rem;">
          Specify weight/share ratios (e.g. 2 for couples, 1 for singles):
        </div>
        <div class="split-rows-list">
          ${group.members.map(m => `
            <div class="split-member-row">
              <span class="split-member-name">${m.avatar} ${m.name}</span>
              <div style="display: flex; align-items: center; gap: 0.35rem;">
                <input type="number" step="1" min="0" value="1" class="split-input-field shares-split-input" data-id="${m.id}">
                <span>share(s)</span>
              </div>
            </div>
          `).join('')}
        </div>
      `;
    } else if (splitMode === 'itemized') {
      this.renderItemizedForm(container, group.members);
    }
  }

  updateEqualSharePreviews() {
    const totalAmount = parseFloat(document.getElementById('expenseAmount')?.value) || 0;
    const checked = Array.from(document.querySelectorAll('.equal-member-cb:checked')).map(cb => cb.dataset.id);
    const splits = splitEqual(totalAmount, checked);
    const splitMap = {};
    splits.forEach(s => { splitMap[s.memberId] = s.amount; });
    const group = storage.getActiveGroup();
    const currObj = CURRENCIES[group?.currency || storage.state.settings.currency] || CURRENCIES.INR;
    const currencySymbol = currObj.symbol;

    document.querySelectorAll('.equal-member-cb').forEach(cb => {
      const id = cb.dataset.id;
      const preview = document.getElementById(`share_preview_${id}`);
      if (preview) {
        if (cb.checked && splitMap[id] !== undefined) {
          preview.textContent = `${currencySymbol}${splitMap[id].toFixed(2)}`;
          preview.style.color = 'var(--text-primary)';
        } else {
          preview.textContent = 'Excluded';
          preview.style.color = 'var(--text-muted)';
        }
      }
    });
  }

  bindExactInputListeners() {
    const inputs = document.querySelectorAll('.exact-split-input');
    const status = document.getElementById('splitValidationStatus');
    const group = storage.getActiveGroup();
    const currObj = CURRENCIES[group?.currency || storage.state.settings.currency] || CURRENCIES.INR;
    const currencySymbol = currObj.symbol;

    const update = () => {
      const target = parseFloat(document.getElementById('expenseAmount')?.value) || 0;
      let sum = 0;
      inputs.forEach(inp => { sum += parseFloat(inp.value) || 0; });
      sum = round2(sum);

      const diff = round2(target - sum);
      if (Math.abs(diff) < 0.01) {
        status.className = 'split-validation-status valid';
        status.innerHTML = `<span>✓ Perfectly balanced: ${currencySymbol}${sum.toFixed(2)}</span><span>Target: ${currencySymbol}${target.toFixed(2)}</span>`;
      } else {
        status.className = 'split-validation-status invalid';
        status.innerHTML = `<span>Entered: ${currencySymbol}${sum.toFixed(2)} (${diff > 0 ? `${currencySymbol}${diff.toFixed(2)} left` : `${currencySymbol}${Math.abs(diff).toFixed(2)} over`})</span><span>Target: ${currencySymbol}${target.toFixed(2)}</span>`;
      }
    };
    inputs.forEach(i => i.addEventListener('input', update));
  }

  bindPercentInputListeners() {
    const inputs = document.querySelectorAll('.percent-split-input');
    const status = document.getElementById('splitValidationStatus');
    const update = () => {
      let sum = 0;
      inputs.forEach(inp => { sum += parseFloat(inp.value) || 0; });
      sum = round2(sum);
      const diff = round2(100 - sum);

      if (Math.abs(diff) < 0.01) {
        status.className = 'split-validation-status valid';
        status.innerHTML = `<span>✓ Sums to 100%</span><span>Perfect</span>`;
      } else {
        status.className = 'split-validation-status invalid';
        status.innerHTML = `<span>Total: ${sum}% (${diff > 0 ? `${diff}% remaining` : `${Math.abs(diff)}% over`})</span><span>Target: 100%</span>`;
      }
    };
    inputs.forEach(i => i.addEventListener('input', update));
  }

  renderItemizedForm(container, members) {
    container.innerHTML = `
      <div style="font-size: 0.85rem; color: var(--text-secondary); margin-bottom: 0.75rem;">
        Add receipt items and tag who ate or shared each item:
      </div>
      <div id="itemizedItemsList" class="itemized-items-list">
        ${this.itemizedState.items.map((item, idx) => `
          <div class="receipt-item-row" data-idx="${idx}">
            <input type="text" class="form-input item-name-input" placeholder="Item Name (e.g. Pasta)" value="${item.name}">
            <input type="number" step="0.01" class="form-input item-price-input" placeholder="Price" value="${item.price}">
            <div class="consumer-checkboxes">
              ${members.map(m => {
                const isSelected = item.consumers.includes(m.id);
                return `
                  <span class="consumer-chip ${isSelected ? 'selected' : ''}" data-mid="${m.id}" data-itemidx="${idx}">
                    ${m.avatar} ${m.name.split(' ')[0]}
                  </span>
                `;
              }).join('')}
            </div>
            <button type="button" class="btn btn-danger btn-sm btn-remove-item" data-idx="${idx}">✕</button>
          </div>
        `).join('')}
      </div>

      <button type="button" class="btn btn-secondary btn-sm" id="btnAddReceiptItem" style="margin-bottom: 1rem;">
        + Add Another Item
      </button>

      <div class="form-row">
        <div class="form-group">
          <label class="form-label" style="font-size: 0.78rem;">Tax (${(CURRENCIES[storage.getActiveGroup()?.currency || storage.state.settings.currency] || CURRENCIES.INR).symbol})</label>
          <input type="number" step="0.01" id="itemizedTax" class="form-input" value="${this.itemizedState.tax}">
        </div>
        <div class="form-group">
          <label class="form-label" style="font-size: 0.78rem;">Tip (${(CURRENCIES[storage.getActiveGroup()?.currency || storage.state.settings.currency] || CURRENCIES.INR).symbol})</label>
          <input type="number" step="0.01" id="itemizedTip" class="form-input" value="${this.itemizedState.tip}">
        </div>
      </div>
    `;

    this.bindItemizedEvents(members);
  }

  bindItemizedEvents(members) {
    const list = document.getElementById('itemizedItemsList');
    if (!list) return;

    // Consumer chips toggle
    list.querySelectorAll('.consumer-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        const itemIdx = parseInt(chip.dataset.itemidx, 10);
        const mId = chip.dataset.mid;
        const consumers = this.itemizedState.items[itemIdx].consumers;
        const exists = consumers.indexOf(mId);
        if (exists !== -1) {
          consumers.splice(exists, 1);
          chip.classList.remove('selected');
        } else {
          consumers.push(mId);
          chip.classList.add('selected');
        }
      });
    });

    // Inputs update state
    list.querySelectorAll('.item-name-input').forEach((inp, idx) => {
      inp.addEventListener('input', (e) => {
        this.itemizedState.items[idx].name = e.target.value;
      });
    });

    list.querySelectorAll('.item-price-input').forEach((inp, idx) => {
      inp.addEventListener('input', (e) => {
        this.itemizedState.items[idx].price = parseFloat(e.target.value) || 0;
        this.syncItemizedGrandTotal();
      });
    });

    // Remove item
    list.querySelectorAll('.btn-remove-item').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const idx = parseInt(btn.dataset.idx, 10);
        if (this.itemizedState.items.length > 1) {
          this.itemizedState.items.splice(idx, 1);
          this.renderItemizedForm(document.getElementById('dynamicSplitRowsContainer'), members);
          this.syncItemizedGrandTotal();
        }
      });
    });

    // Add item button
    const btnAdd = document.getElementById('btnAddReceiptItem');
    if (btnAdd) {
      btnAdd.addEventListener('click', () => {
        this.itemizedState.items.push({ name: `Item ${this.itemizedState.items.length + 1}`, price: '', consumers: [] });
        this.renderItemizedForm(document.getElementById('dynamicSplitRowsContainer'), members);
      });
    }

    // Tax and Tip
    const taxInp = document.getElementById('itemizedTax');
    const tipInp = document.getElementById('itemizedTip');
    if (taxInp) {
      taxInp.addEventListener('input', (e) => {
        this.itemizedState.tax = parseFloat(e.target.value) || 0;
        this.syncItemizedGrandTotal();
      });
    }
    if (tipInp) {
      tipInp.addEventListener('input', (e) => {
        this.itemizedState.tip = parseFloat(e.target.value) || 0;
        this.syncItemizedGrandTotal();
      });
    }
  }

  syncItemizedGrandTotal() {
    const rawSubtotal = this.itemizedState.items.reduce((acc, it) => acc + (parseFloat(it.price) || 0), 0);
    const grandTotal = round2(rawSubtotal + this.itemizedState.tax + this.itemizedState.tip);
    const amtInp = document.getElementById('expenseAmount');
    if (amtInp) {
      amtInp.value = grandTotal > 0 ? grandTotal : '';
    }
  }

  // =========================================================================
  // Global Event Bindings
  // =========================================================================
  bindGlobalEvents() {
    // Navigation Tabs
    document.querySelectorAll('.nav-item-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.tab;
        this.switchTab(tab);
      });
    });

    // View All Expenses Link on Dashboard
    document.getElementById('btnViewAllExpenses')?.addEventListener('click', () => {
      this.switchTab('expenses');
    });

    // Group Switcher Dropdown
    document.getElementById('groupSelect')?.addEventListener('change', (e) => {
      storage.setActiveGroup(e.target.value);
    });

    // Theme Toggle
    document.getElementById('btnThemeToggle')?.addEventListener('click', () => {
      const cur = storage.state.settings.theme;
      const next = cur === 'dark' ? 'light' : 'dark';
      storage.updateSettings({ theme: next });
    });

    // Currency Picker
    document.getElementById('btnCurrencyPicker')?.addEventListener('click', () => {
      const keys = Object.keys(CURRENCIES);
      const currentIdx = keys.indexOf(storage.state.settings.currency);
      const nextKey = keys[(currentIdx + 1) % keys.length];
      storage.updateSettings({ currency: nextKey });
      const activeGrp = storage.getActiveGroup();
      if (activeGrp) {
        activeGrp.currency = nextKey;
        storage.save();
      }
      this.showToast(`Switched currency to ${CURRENCIES[nextKey].name}`, 'info');
    });

    // Debt Simplification Toggle Slider
    document.getElementById('toggleSimplifiedDebts')?.addEventListener('change', (e) => {
      storage.updateSettings({ useSimplifiedDebts: e.target.checked });
      this.showToast(e.target.checked ? '⚡ Min-Cash Flow Simplification Enabled' : 'Showing Unsimplified Cross-Debts', 'info');
    });

    // Reset Demo Data
    document.getElementById('btnResetDemo')?.addEventListener('click', () => {
      if (confirm('Reset to standard rich demo groups (Goa Trip & Flatmates)? Any unsaved custom data will be replaced.')) {
        storage.resetToDemo();
        this.showToast('Reset to demo data successfully!', 'success');
      }
    });

    // Export CSV
    document.getElementById('btnExportCSV')?.addEventListener('click', () => {
      const grp = storage.getActiveGroup();
      const url = storage.exportGroupCSV(grp.id);
      if (url) {
        const a = document.createElement('a');
        a.href = url;
        a.download = `${grp.name.replace(/\s+/g, '_')}_expenses.csv`;
        a.click();
        this.showToast('CSV Export generated!', 'success');
      }
    });

    // Mobile Menu Toggle
    document.getElementById('btnMobileMenuToggle')?.addEventListener('click', () => {
      document.getElementById('appSidebar')?.classList.toggle('open');
    });

    // Modals Wiring
    this.bindModalEvents();
    this.bindExpenseFormEvents();
    this.bindSettleFormEvents();
    this.bindNewGroupFormEvents();
    this.bindAddMemberFormEvents();
    this.bindReceiptParserEvents();
  }

  switchTab(tabId) {
    this.activeTab = tabId;
    document.querySelectorAll('.nav-item-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabId);
    });

    document.querySelectorAll('.tab-view').forEach(view => {
      view.style.display = view.id === `view-${tabId}` ? 'block' : 'none';
    });

    const titles = {
      dashboard: { title: 'Dashboard', sub: 'Real-time balances and smart debt simplification' },
      expenses: { title: 'Expenses List', sub: 'Comprehensive history with filters and split details' },
      settlements: { title: 'Settle Up & Debts', sub: 'Pay off balances and track cash settlements' },
      analytics: { title: 'Spending Analytics', sub: 'Visual breakdown by category and member' },
      members: { title: 'Group Members', sub: 'Manage members, avatars, and spending status' }
    };

    const info = titles[tabId] || titles.dashboard;
    document.getElementById('pageHeading').textContent = info.title;
    document.getElementById('pageSubHeading').textContent = info.sub;

    // Close mobile drawer if open
    document.getElementById('appSidebar')?.classList.remove('open');

    this.renderAll();
  }

  // =========================================================================
  // Modals Controller
  // =========================================================================
  bindModalEvents() {
    const setupModal = (modalId, openBtnId, closeBtnId, cancelBtnId) => {
      const modal = document.getElementById(modalId);
      const openBtn = document.getElementById(openBtnId);
      const closeBtn = document.getElementById(closeBtnId);
      const cancelBtn = document.getElementById(cancelBtnId);

      if (openBtn) openBtn.addEventListener('click', () => this.openModal(modal));
      if (closeBtn) closeBtn.addEventListener('click', () => this.closeModal(modal));
      if (cancelBtn) cancelBtn.addEventListener('click', () => this.closeModal(modal));

      modal?.addEventListener('click', (e) => {
        if (e.target === modal) this.closeModal(modal);
      });
    };

    setupModal('modalAddExpense', 'btnOpenAddExpenseModal', 'btnCloseExpenseModal', 'btnCancelExpenseModal');
    setupModal('modalSettleUp', 'btnQuickSettleUp', 'btnCloseSettleModal', 'btnCancelSettleModal');
    setupModal('modalNewGroup', 'btnOpenNewGroupModal', 'btnCloseNewGroupModal', 'btnCancelNewGroupModal');
    setupModal('modalAddMember', 'btnOpenAddMemberModal', 'btnCloseAddMemberModal', 'btnCancelAddMemberModal');
    setupModal('modalReceiptParser', 'btnQuickReceiptParser', 'btnCloseReceiptModal', 'btnCancelReceiptModal');
    setupModal('modalTechStack', 'btnOpenTechStackModal', 'btnCloseTechStackModal', 'btnCancelTechStackModal');

    document.getElementById('btnSidebarTechStack')?.addEventListener('click', () => {
      this.openModal(document.getElementById('modalTechStack'));
    });

    // Direct settle button in settlements view
    document.getElementById('btnDirectSettle')?.addEventListener('click', () => {
      this.openModal(document.getElementById('modalSettleUp'));
    });

    // Global escape key
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-overlay.active').forEach(m => this.closeModal(m));
      }
    });

    // Delegate Click for Settle Now buttons in settlement cards
    document.addEventListener('click', (e) => {
      const settleBtn = e.target.closest('.btn-action-settle');
      if (settleBtn) {
        const fromId = settleBtn.dataset.from;
        const toId = settleBtn.dataset.to;
        const amount = settleBtn.dataset.amount;
        this.openSettleModalWithPrefill(fromId, toId, amount);
      }

      // Delegate Delete Expense
      const delExpBtn = e.target.closest('.btn-delete-expense');
      if (delExpBtn) {
        const id = delExpBtn.dataset.id;
        if (confirm('Delete this expense? Balances will recalculate immediately.')) {
          storage.deleteExpense(storage.state.activeGroupId, id);
          this.showToast('Expense removed', 'info');
        }
      }

      // Delegate Undo Settlement
      const undoSettleBtn = e.target.closest('.btn-undo-settlement');
      if (undoSettleBtn) {
        const id = undoSettleBtn.dataset.id;
        if (confirm('Undo this settlement payment?')) {
          storage.deleteSettlement(storage.state.activeGroupId, id);
          this.showToast('Settlement reverted', 'info');
        }
      }

      // Delegate Remove Member
      const removeMemberBtn = e.target.closest('.btn-remove-member');
      if (removeMemberBtn) {
        const id = removeMemberBtn.dataset.id;
        try {
          storage.removeMember(storage.state.activeGroupId, id);
          this.showToast('Member removed', 'info');
        } catch (err) {
          alert(err.message);
        }
      }
    });
  }

  openModal(modal) {
    if (!modal) return;
    modal.classList.add('active');
    const firstInput = modal.querySelector('input, select, textarea');
    if (firstInput) setTimeout(() => firstInput.focus(), 50);

    // Pre-populate selectors if this is the Add Expense Modal
    if (modal.id === 'modalAddExpense') {
      this.populateExpenseFormDefaults();
    }
    // Pre-populate selectors if this is Settle Modal
    if (modal.id === 'modalSettleUp') {
      this.populateSettleModalDefaults();
    }
  }

  closeModal(modal) {
    if (!modal) return;
    modal.classList.remove('active');
  }

  // =========================================================================
  // Forms Controllers
  // =========================================================================
  populateExpenseFormDefaults() {
    const group = storage.getActiveGroup();
    const catSelect = document.getElementById('expenseCategory');
    const payerSelect = document.getElementById('expensePayer');
    const dateInput = document.getElementById('expenseDate');

    if (dateInput && !dateInput.value) {
      dateInput.value = new Date().toISOString().split('T')[0];
    }

    if (catSelect) {
      catSelect.innerHTML = CATEGORIES.map(c => `
        <option value="${c.id}">${c.icon} ${c.name}</option>
      `).join('');
    }

    if (payerSelect) {
      payerSelect.innerHTML = group.members.map(m => `
        <option value="${m.id}">${m.avatar} ${m.name}</option>
      `).join('');
    }

    // Reset split inputs to equal
    this.renderSplitInputs(this.currentSplitMode || 'equal');
  }

  bindExpenseFormEvents() {
    // Split tabs clicks
    document.querySelectorAll('.split-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.split-tab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.renderSplitInputs(btn.dataset.split);
      });
    });

    // Expense Amount input sync
    document.getElementById('expenseAmount')?.addEventListener('input', () => {
      if (this.currentSplitMode === 'equal') {
        this.updateEqualSharePreviews();
      }
    });

    // Form submit
    document.getElementById('formAddExpense')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const group = storage.getActiveGroup();
      const title = document.getElementById('expenseTitle').value;
      const amount = parseFloat(document.getElementById('expenseAmount').value) || 0;
      const date = document.getElementById('expenseDate').value;
      const category = document.getElementById('expenseCategory').value;
      const payerId = document.getElementById('expensePayer').value;
      const notes = document.getElementById('expenseNotes').value;

      if (amount <= 0) {
        alert('Please enter an amount greater than 0.');
        return;
      }

      // Compute splits based on mode
      let splits = [];
      let itemizedDetails = null;

      if (this.currentSplitMode === 'equal') {
        const checked = Array.from(document.querySelectorAll('.equal-member-cb:checked')).map(cb => cb.dataset.id);
        if (!checked.length) {
          alert('Please select at least one person sharing this expense.');
          return;
        }
        splits = splitEqual(amount, checked);
      } else if (this.currentSplitMode === 'exact') {
        let sum = 0;
        document.querySelectorAll('.exact-split-input').forEach(inp => {
          const val = parseFloat(inp.value) || 0;
          sum += val;
          splits.push({ memberId: inp.dataset.id, amount: val });
        });
        if (Math.abs(round2(sum) - round2(amount)) > 0.01) {
          const currSym = (CURRENCIES[group.currency || storage.state.settings.currency] || CURRENCIES.INR).symbol;
          alert(`Exact splits total (${currSym}${sum.toFixed(2)}) must match the expense amount (${currSym}${amount.toFixed(2)}).`);
          return;
        }
      } else if (this.currentSplitMode === 'percent') {
        const pcts = {};
        let sumPct = 0;
        document.querySelectorAll('.percent-split-input').forEach(inp => {
          const p = parseFloat(inp.value) || 0;
          pcts[inp.dataset.id] = p;
          sumPct += p;
        });
        if (Math.abs(round2(sumPct) - 100) > 0.1) {
          alert(`Percentages must add up to 100% (currently ${sumPct}%).`);
          return;
        }
        splits = splitByPercentage(amount, pcts);
      } else if (this.currentSplitMode === 'shares') {
        const shares = {};
        document.querySelectorAll('.shares-split-input').forEach(inp => {
          shares[inp.dataset.id] = parseInt(inp.value, 10) || 0;
        });
        splits = splitByShares(amount, shares);
      } else if (this.currentSplitMode === 'itemized') {
        const validItems = this.itemizedState.items.filter(it => parseFloat(it.price) > 0);
        if (!validItems.length) {
          alert('Please enter at least one item with a valid price in the receipt.');
          return;
        }
        const calc = calculateItemizedBill(
          validItems, 
          this.itemizedState.tax, 
          this.itemizedState.tip, 
          this.itemizedState.discount
        );
        splits = calc.splits;
        itemizedDetails = {
          items: validItems,
          tax: this.itemizedState.tax,
          tip: this.itemizedState.tip,
          discount: this.itemizedState.discount
        };
      }

      storage.addExpense(group.id, {
        title,
        amount,
        date,
        category,
        payerId,
        splitType: this.currentSplitMode,
        splits,
        itemizedDetails,
        notes
      });

      this.closeModal(document.getElementById('modalAddExpense'));
      this.showToast(`Added expense: "${title}"`, 'success');
      document.getElementById('formAddExpense').reset();
    });
  }

  populateSettleModalDefaults() {
    const group = storage.getActiveGroup();
    const payerSelect = document.getElementById('settlePayer');
    const recSelect = document.getElementById('settleReceiver');
    const dateInput = document.getElementById('settleDate');

    if (dateInput) dateInput.value = new Date().toISOString().split('T')[0];

    const opts = group.members.map(m => `
      <option value="${m.id}">${m.avatar} ${m.name}</option>
    `).join('');

    if (payerSelect) payerSelect.innerHTML = opts;
    if (recSelect) {
      recSelect.innerHTML = opts;
      if (group.members.length > 1) recSelect.selectedIndex = 1;
    }
  }

  openSettleModalWithPrefill(fromId, toId, amount) {
    const modal = document.getElementById('modalSettleUp');
    this.openModal(modal);

    const payerSelect = document.getElementById('settlePayer');
    const recSelect = document.getElementById('settleReceiver');
    const amtInput = document.getElementById('settleAmount');

    if (payerSelect) payerSelect.value = fromId;
    if (recSelect) recSelect.value = toId;
    if (amtInput) amtInput.value = amount;
  }

  bindSettleFormEvents() {
    document.getElementById('formSettleUp')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const group = storage.getActiveGroup();
      const fromMemberId = document.getElementById('settlePayer').value;
      const toMemberId = document.getElementById('settleReceiver').value;
      const amount = parseFloat(document.getElementById('settleAmount').value) || 0;
      const paymentMethod = document.getElementById('settleMethod').value;
      const date = document.getElementById('settleDate').value;
      const notes = document.getElementById('settleNotes').value;

      if (fromMemberId === toMemberId) {
        alert('Debtor and Creditor cannot be the same person.');
        return;
      }
      if (amount <= 0) {
        alert('Please enter a valid payment amount.');
        return;
      }

      storage.addSettlement(group.id, {
        fromMemberId,
        toMemberId,
        amount,
        paymentMethod,
        date,
        notes
      });

      this.closeModal(document.getElementById('modalSettleUp'));
      this.showToast('Recorded settlement payment!', 'success');
      document.getElementById('formSettleUp').reset();
    });
  }

  bindNewGroupFormEvents() {
    document.getElementById('formNewGroup')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('groupNameInput').value;
      const desc = document.getElementById('groupDescInput').value;
      const currency = document.getElementById('groupCurrencySelect').value;
      const membersRaw = document.getElementById('groupInitialMembers').value;

      let initialMembers = [];
      if (membersRaw.trim()) {
        initialMembers = membersRaw.split(',').map((n, idx) => ({
          id: `m_${Date.now()}_${idx}`,
          name: n.trim(),
          avatar: AVATAR_OPTIONS[idx % AVATAR_OPTIONS.length],
          color: '#6366f1'
        })).filter(m => m.name.length > 0);
      }

      storage.createGroup(name, desc, currency, initialMembers);
      this.closeModal(document.getElementById('modalNewGroup'));
      this.showToast(`Created new group: "${name}"`, 'success');
      document.getElementById('formNewGroup').reset();
    });
  }

  bindAddMemberFormEvents() {
    const avatarContainer = document.getElementById('avatarPickerContainer');
    if (avatarContainer) {
      avatarContainer.innerHTML = AVATAR_OPTIONS.map((av, i) => `
        <button type="button" class="btn btn-secondary btn-icon-only avatar-option-btn ${i === 0 ? 'selected' : ''}" data-av="${av}" style="font-size: 1.25rem;">
          ${av}
        </button>
      `).join('');

      avatarContainer.querySelectorAll('.avatar-option-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          avatarContainer.querySelectorAll('.avatar-option-btn').forEach(b => b.style.borderColor = 'var(--border-subtle)');
          btn.style.borderColor = 'var(--primary)';
          this.selectedAvatar = btn.dataset.av;
        });
      });
    }

    document.getElementById('formAddMember')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const group = storage.getActiveGroup();
      const name = document.getElementById('memberNameInput').value;
      if (!name.trim()) return;

      storage.addMember(group.id, {
        name,
        avatar: this.selectedAvatar || '👤'
      });

      this.closeModal(document.getElementById('modalAddMember'));
      this.showToast(`Added member ${name}`, 'success');
      document.getElementById('formAddMember').reset();
    });
  }

  // =========================================================================
  // Quick Receipt Text Parser
  // =========================================================================
  bindReceiptParserEvents() {
    document.getElementById('btnPasteSampleReceipt')?.addEventListener('click', () => {
      const sample = `Paneer Tikka  320
Butter Chicken & Garlic Naan  520
Veg Dum Biryani  380
Cold Brews & Beverages  240
Gulab Jamun with Ice Cream  160
GST  81
Staff Tip  100`;
      document.getElementById('receiptTextInput').value = sample;
    });

    document.getElementById('btnApplyParsedReceipt')?.addEventListener('click', () => {
      const text = document.getElementById('receiptTextInput')?.value || '';
      if (!text.trim()) {
        alert('Please paste some receipt lines first.');
        return;
      }

      const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);
      const items = [];
      let tax = 0;
      let tip = 0;

      lines.forEach(line => {
        // Match line with price at the end, e.g. "Item Name 15.50" or "Item Name: $15.50"
        const match = line.match(/(.*?)(?:[\$€£₹¥:]|\s)+([\d,]+(?:\.\d{1,2})?)$/);
        if (match) {
          const rawName = match[1].trim();
          const price = parseFloat(match[2].replace(/,/g, '')) || 0;

          if (/tax/i.test(rawName)) {
            tax += price;
          } else if (/tip|gratuity/i.test(rawName)) {
            tip += price;
          } else {
            items.push({
              name: rawName,
              price: price,
              consumers: []
            });
          }
        }
      });

      if (items.length === 0) {
        alert('Could not find item prices in the text. Make sure lines end with a number like "Steak 25.00"');
        return;
      }

      // Close receipt modal and open add expense modal with itemized split preloaded
      this.closeModal(document.getElementById('modalReceiptParser'));
      this.openModal(document.getElementById('modalAddExpense'));

      // Switch to Itemized tab
      document.querySelectorAll('.split-tab-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.split === 'itemized');
      });

      this.itemizedState = {
        items,
        tax: round2(tax),
        tip: round2(tip),
        discount: 0
      };

      this.renderSplitInputs('itemized');
      this.syncItemizedGrandTotal();
      document.getElementById('expenseTitle').value = 'Itemized Receipt Split';
      this.showToast(`Parsed ${items.length} items from receipt!`, 'success');
    });
  }

  // =========================================================================
  // Toast Helper
  // =========================================================================
  showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `<span>${type === 'success' ? '✓' : 'ℹ'}</span><span>${message}</span>`;
    container.appendChild(toast);

    setTimeout(() => toast.classList.add('active'), 10);
    setTimeout(() => {
      toast.classList.remove('active');
      setTimeout(() => toast.remove(), 300);
    }, 3200);
  }
}

export const ui = new UIController();
