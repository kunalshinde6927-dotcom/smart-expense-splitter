/**
 * SplitSmart - Charting Engine
 * Pure SVG responsive charts (Donut chart & Balance bars)
 * Lightweight, accessible, zero external libraries.
 */

import { CATEGORIES } from './storage.js';
import { round2 } from './algorithms.js';

/**
 * Generates an SVG Donut Chart representing category spending breakdown
 */
export function renderCategoryDonut(expenses, currencySymbol, containerEl) {
  if (!containerEl) return;

  // Aggregate spending by category
  const catTotals = {};
  let totalSpend = 0;

  expenses.forEach(exp => {
    const amt = Number(exp.amount) || 0;
    const cat = exp.category || 'other';
    catTotals[cat] = (catTotals[cat] || 0) + amt;
    totalSpend += amt;
  });

  if (totalSpend <= 0) {
    containerEl.innerHTML = `
      <div class="chart-empty-state">
        <span class="empty-icon">📊</span>
        <p>No expenses recorded yet to visualize.</p>
      </div>
    `;
    return;
  }

  // Map to category array with colors and labels
  const data = Object.entries(catTotals)
    .map(([catId, amount]) => {
      const catObj = CATEGORIES.find(c => c.id === catId) || { name: 'Other', color: '#64748b', icon: '📦' };
      const pct = (amount / totalSpend) * 100;
      return {
        id: catId,
        name: catObj.name,
        color: catObj.color,
        icon: catObj.icon,
        amount: round2(amount),
        percentage: round2(pct)
      };
    })
    .sort((a, b) => b.amount - a.amount);

  // SVG parameters
  const size = 260;
  const strokeWidth = 32;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;

  let cumulativeOffset = 0;
  let pathsSvg = '';

  data.forEach(item => {
    const strokeDasharray = `${(item.percentage / 100) * circumference} ${circumference}`;
    const strokeDashoffset = -cumulativeOffset;
    cumulativeOffset += (item.percentage / 100) * circumference;

    pathsSvg += `
      <circle 
        cx="${center}" 
        cy="${center}" 
        r="${radius}" 
        fill="transparent" 
        stroke="${item.color}" 
        stroke-width="${strokeWidth}" 
        stroke-dasharray="${strokeDasharray}" 
        stroke-dashoffset="${strokeDashoffset}"
        class="donut-segment"
        data-cat="${item.id}"
        tabindex="0"
        aria-label="${item.name}: ${currencySymbol}${item.amount.toLocaleString()} (${item.percentage}%)"
      >
        <title>${item.name}: ${currencySymbol}${item.amount.toLocaleString()} (${item.percentage}%)</title>
      </circle>
    `;
  });

  const svgHtml = `
    <div class="donut-chart-wrapper">
      <div class="donut-svg-container">
        <svg viewBox="0 0 ${size} ${size}" class="donut-svg" role="img" aria-label="Expense Category Breakdown">
          <circle cx="${center}" cy="${center}" r="${radius}" fill="transparent" stroke="var(--border-subtle)" stroke-width="${strokeWidth}" />
          ${pathsSvg}
        </svg>
        <div class="donut-center-info">
          <span class="donut-label">Total Spent</span>
          <span class="donut-value">${currencySymbol}${round2(totalSpend).toLocaleString()}</span>
        </div>
      </div>
      <div class="chart-legend">
        ${data.map(item => `
          <div class="legend-item" data-cat="${item.id}">
            <span class="legend-dot" style="background-color: ${item.color}"></span>
            <span class="legend-icon">${item.icon}</span>
            <span class="legend-name">${item.name}</span>
            <span class="legend-amount">${currencySymbol}${item.amount.toLocaleString()}</span>
            <span class="legend-pct">${item.percentage}%</span>
          </div>
        `).join('')}
      </div>
    </div>
  `;

  containerEl.innerHTML = svgHtml;
}

/**
 * Generates horizontal balance bars showing who paid vs consumed vs net balance
 */
export function renderBalanceBars(members, expenses, netBalances, currencySymbol, containerEl) {
  if (!containerEl) return;

  const memberStats = members.map(m => {
    // Total paid by member
    let totalPaid = 0;
    expenses.forEach(exp => {
      if (exp.payerId === m.id) {
        totalPaid += Number(exp.amount) || 0;
      } else if (exp.paidBy) {
        const p = exp.paidBy.find(pb => pb.memberId === m.id);
        if (p) totalPaid += Number(p.amount) || 0;
      }
    });

    // Total consumed / share
    let totalConsumed = 0;
    expenses.forEach(exp => {
      if (exp.splits) {
        const s = exp.splits.find(sp => sp.memberId === m.id);
        if (s) totalConsumed += Number(s.amount) || 0;
      }
    });

    const net = netBalances[m.id] || 0;

    return {
      member: m,
      paid: round2(totalPaid),
      consumed: round2(totalConsumed),
      net: round2(net)
    };
  });

  const maxVal = Math.max(...memberStats.map(s => Math.max(s.paid, s.consumed)), 1);

  const html = `
    <div class="balance-bars-list">
      ${memberStats.map(stat => {
        const paidPct = Math.min(100, Math.round((stat.paid / maxVal) * 100));
        const consumedPct = Math.min(100, Math.round((stat.consumed / maxVal) * 100));
        const isCreditor = stat.net > 0.009;
        const isDebtor = stat.net < -0.009;
        const statusClass = isCreditor ? 'credit' : isDebtor ? 'debt' : 'settled';
        const netText = isCreditor 
          ? `+${currencySymbol}${stat.net.toLocaleString()} (gets back)`
          : isDebtor 
          ? `-${currencySymbol}${Math.abs(stat.net).toLocaleString()} (owes)`
          : 'Settled Up 🎉';

        return `
          <div class="member-bar-card">
            <div class="member-bar-header">
              <div class="member-info-chip">
                <span class="member-avatar" style="border-color: ${stat.member.color}">${stat.member.avatar}</span>
                <span class="member-name">${stat.member.name}</span>
              </div>
              <div class="member-net-badge ${statusClass}">
                ${netText}
              </div>
            </div>

            <div class="bar-comparisons">
              <div class="bar-row">
                <div class="bar-meta">
                  <span class="bar-label">Paid</span>
                  <span class="bar-val">${currencySymbol}${stat.paid.toLocaleString()}</span>
                </div>
                <div class="bar-track">
                  <div class="bar-fill paid" style="width: ${paidPct}%"></div>
                </div>
              </div>

              <div class="bar-row">
                <div class="bar-meta">
                  <span class="bar-label">Share</span>
                  <span class="bar-val">${currencySymbol}${stat.consumed.toLocaleString()}</span>
                </div>
                <div class="bar-track">
                  <div class="bar-fill share" style="width: ${consumedPct}%"></div>
                </div>
              </div>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;

  containerEl.innerHTML = html;
}
