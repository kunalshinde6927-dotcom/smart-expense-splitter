/**
 * SplitSmart - Core Algorithms Module
 * High efficiency calculations for Net Balances, Debt Simplification,
 * Bilateral comparisons, and Itemized Receipt distribution.
 */

// Format numbers to fixed 2 decimals to prevent floating point drift
export function round2(num) {
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

/**
 * Computes net balance for all members in the group.
 * Positive (> 0) = Person is owed money (creditor)
 * Negative (< 0) = Person owes money (debtor)
 * Zero (0) = All settled up
 */
export function computeNetBalances(members, expenses, settlements = []) {
  const balances = {};
  
  // Initialize every member with 0 balance
  members.forEach(m => {
    balances[m.id] = 0;
  });

  // 1. Process Expenses
  expenses.forEach(exp => {
    // Credit payers
    if (Array.isArray(exp.paidBy)) {
      exp.paidBy.forEach(p => {
        if (balances[p.memberId] !== undefined) {
          balances[p.memberId] += Number(p.amount) || 0;
        }
      });
    } else if (exp.payerId && balances[exp.payerId] !== undefined) {
      balances[exp.payerId] += Number(exp.amount) || 0;
    }

    // Debit consumers
    if (Array.isArray(exp.splits)) {
      exp.splits.forEach(s => {
        if (balances[s.memberId] !== undefined) {
          balances[s.memberId] -= Number(s.amount) || 0;
        }
      });
    }
  });

  // 2. Process Settlements (direct payments between members)
  settlements.forEach(settle => {
    // fromMember paid toMember -> fromMember is credited (they paid off their debt)
    if (balances[settle.fromMemberId] !== undefined) {
      balances[settle.fromMemberId] += Number(settle.amount) || 0;
    }
    // toMember received money -> toMember is debited (their credit is fulfilled)
    if (balances[settle.toMemberId] !== undefined) {
      balances[settle.toMemberId] -= Number(settle.amount) || 0;
    }
  });

  // Round balances to 2 decimal places to eliminate floating point artifacts
  Object.keys(balances).forEach(id => {
    balances[id] = round2(balances[id]);
  });

  return balances;
}

/**
 * Greedy Min-Cash Flow Algorithm (Debt Simplification)
 * Reduces N-party cycle transactions to at most (N-1) optimal payments.
 */
export function simplifyDebts(netBalances, memberMap) {
  // Separate into debtors (< 0) and creditors (> 0)
  const debtors = [];
  const creditors = [];

  Object.entries(netBalances).forEach(([memberId, balance]) => {
    const val = round2(balance);
    if (val < -0.009) {
      debtors.push({ memberId, amount: Math.abs(val) });
    } else if (val > 0.009) {
      creditors.push({ memberId, amount: val });
    }
  });

  // Sort descending by amount to minimize transaction chain length
  debtors.sort((a, b) => b.amount - a.amount);
  creditors.sort((a, b) => b.amount - a.amount);

  const transactions = [];
  let dIdx = 0;
  let cIdx = 0;

  while (dIdx < debtors.length && cIdx < creditors.length) {
    const debtor = debtors[dIdx];
    const creditor = creditors[cIdx];

    const settleAmount = round2(Math.min(debtor.amount, creditor.amount));

    if (settleAmount > 0.009) {
      transactions.push({
        id: `sim_${debtor.memberId}_${creditor.memberId}_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        fromId: debtor.memberId,
        fromName: memberMap[debtor.memberId]?.name || 'Unknown',
        fromAvatar: memberMap[debtor.memberId]?.avatar || '👤',
        fromColor: memberMap[debtor.memberId]?.color || '#6366f1',
        toId: creditor.memberId,
        toName: memberMap[creditor.memberId]?.name || 'Unknown',
        toAvatar: memberMap[creditor.memberId]?.avatar || '👤',
        toColor: memberMap[creditor.memberId]?.color || '#10b981',
        amount: settleAmount
      });
    }

    debtor.amount = round2(debtor.amount - settleAmount);
    creditor.amount = round2(creditor.amount - settleAmount);

    if (debtor.amount <= 0.009) {
      dIdx++;
    }
    if (creditor.amount <= 0.009) {
      cIdx++;
    }
  }

  return transactions;
}

/**
 * Computes standard bilateral (pairwise) debts without simplification.
 * Used to compare and demonstrate the efficiency gained by debt simplification.
 */
export function computeBilateralDebts(members, expenses, settlements = [], memberMap) {
  const pairMatrix = {};

  // Initialize matrix
  members.forEach(m1 => {
    pairMatrix[m1.id] = {};
    members.forEach(m2 => {
      pairMatrix[m1.id][m2.id] = 0;
    });
  });

  // Accumulate debt from each expense
  expenses.forEach(exp => {
    const payerId = exp.payerId || (exp.paidBy && exp.paidBy[0]?.memberId);
    if (!payerId) return;

    if (Array.isArray(exp.splits)) {
      exp.splits.forEach(s => {
        if (s.memberId !== payerId && pairMatrix[s.memberId] && pairMatrix[s.memberId][payerId] !== undefined) {
          pairMatrix[s.memberId][payerId] += Number(s.amount) || 0;
        }
      });
    }
  });

  // Account for settlements
  settlements.forEach(settle => {
    if (pairMatrix[settle.fromMemberId] && pairMatrix[settle.fromMemberId][settle.toMemberId] !== undefined) {
      pairMatrix[settle.fromMemberId][settle.toMemberId] -= Number(settle.amount) || 0;
    }
  });

  const bilateralTransactions = [];

  // Reconcile pairs (A owes B vs B owes A)
  for (let i = 0; i < members.length; i++) {
    for (let j = i + 1; j < members.length; j++) {
      const idA = members[i].id;
      const idB = members[j].id;
      const aOwesB = pairMatrix[idA][idB] || 0;
      const bOwesA = pairMatrix[idB][idA] || 0;

      const net = round2(aOwesB - bOwesA);

      if (net > 0.009) {
        bilateralTransactions.push({
          fromId: idA,
          fromName: memberMap[idA]?.name || 'Unknown',
          toId: idB,
          toName: memberMap[idB]?.name || 'Unknown',
          amount: net
        });
      } else if (net < -0.009) {
        bilateralTransactions.push({
          fromId: idB,
          fromName: memberMap[idB]?.name || 'Unknown',
          toId: idA,
          toName: memberMap[idA]?.name || 'Unknown',
          amount: Math.abs(net)
        });
      }
    }
  }

  return bilateralTransactions;
}

/**
 * Splits an amount equally among participants, allocating odd cent remainder
 * smoothly so total sum is guaranteed to match the exact expense amount.
 */
export function splitEqual(amount, participantIds) {
  if (!participantIds.length || amount <= 0) return [];
  const count = participantIds.length;
  const baseShare = Math.floor((amount / count) * 100) / 100;
  let remainder = round2(amount - (baseShare * count));
  
  return participantIds.map((id) => {
    let share = baseShare;
    if (remainder > 0.001) {
      share = round2(share + 0.01);
      remainder = round2(remainder - 0.01);
    }
    return {
      memberId: id,
      amount: share
    };
  });
}

/**
 * Computes exact shares from percentages with rounding protection.
 */
export function splitByPercentage(amount, percentages) {
  const splits = [];
  let totalDistributed = 0;
  const entries = Object.entries(percentages);

  entries.forEach(([memberId, pct], idx) => {
    if (idx === entries.length - 1) {
      const lastAmount = round2(amount - totalDistributed);
      splits.push({ memberId, amount: Math.max(0, lastAmount) });
    } else {
      const share = round2((amount * Number(pct)) / 100);
      splits.push({ memberId, amount: share });
      totalDistributed = round2(totalDistributed + share);
    }
  });

  return splits;
}

/**
 * Computes split by shares / weight ratios (e.g. 2 shares vs 1 share).
 */
export function splitByShares(amount, shares) {
  const totalShares = Object.values(shares).reduce((acc, s) => acc + (Number(s) || 0), 0);
  if (totalShares <= 0) return [];

  const splits = [];
  let totalDistributed = 0;
  const entries = Object.entries(shares);

  entries.forEach(([memberId, shareVal], idx) => {
    if (idx === entries.length - 1) {
      const lastAmount = round2(amount - totalDistributed);
      splits.push({ memberId, amount: Math.max(0, lastAmount) });
    } else {
      const shareAmount = round2((amount * Number(shareVal)) / totalShares);
      splits.push({ memberId, amount: shareAmount });
      totalDistributed = round2(totalDistributed + shareAmount);
    }
  });

  return splits;
}

/**
 * Itemized Bill Calculation
 * Takes line items, distributes item costs to consumers, and
 * proportionally prorates Tax, Tip, and Discounts across items.
 */
export function calculateItemizedBill(items, taxAmount = 0, tipAmount = 0, discountAmount = 0) {
  const rawSubtotal = items.reduce((sum, it) => sum + (Number(it.price) || 0), 0);
  if (rawSubtotal <= 0) return { splits: [], subtotal: 0, total: 0 };

  const memberItemCost = {};

  items.forEach(item => {
    const price = Number(item.price) || 0;
    const consumers = item.consumers || [];
    if (!consumers.length) return;

    const perPerson = price / consumers.length;
    consumers.forEach(cId => {
      memberItemCost[cId] = (memberItemCost[cId] || 0) + perPerson;
    });
  });

  const netAdjustment = Number(taxAmount || 0) + Number(tipAmount || 0) - Number(discountAmount || 0);
  const ratio = (rawSubtotal + netAdjustment) / rawSubtotal;

  const splits = [];
  let calculatedTotal = 0;
  const entries = Object.entries(memberItemCost);

  entries.forEach(([memberId, cost], idx) => {
    if (idx === entries.length - 1) {
      const grandTotal = round2(rawSubtotal + netAdjustment);
      const remainder = round2(grandTotal - calculatedTotal);
      splits.push({ memberId, amount: Math.max(0, remainder) });
    } else {
      const finalAmount = round2(cost * ratio);
      splits.push({ memberId, amount: finalAmount });
      calculatedTotal = round2(calculatedTotal + finalAmount);
    }
  });

  return {
    splits,
    subtotal: round2(rawSubtotal),
    total: round2(rawSubtotal + netAdjustment)
  };
}
