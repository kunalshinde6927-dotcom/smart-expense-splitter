/**
 * Automated Test Suite for SplitSmart Algorithms
 * Validates Net Balances, Greedy Min-Cash Flow, Itemized splits, and conservation of money.
 */

import { 
  computeNetBalances, 
  simplifyDebts, 
  computeBilateralDebts, 
  splitEqual, 
  splitByPercentage, 
  splitByShares, 
  calculateItemizedBill,
  round2 
} from '../js/algorithms.js';

function assert(condition, message) {
  if (!condition) {
    console.error(`❌ FAIL: ${message}`);
    process.exit(1);
  } else {
    console.log(`✅ PASS: ${message}`);
  }
}

console.log('--- Running SplitSmart Algorithms Validation ---');

// 1. Split Equal Test with odd penny remainder
const equalSplits = splitEqual(100, ['m1', 'm2', 'm3']);
const sumEqual = equalSplits.reduce((s, x) => s + x.amount, 0);
assert(round2(sumEqual) === 100, `splitEqual preserves exact total: expected 100, got ${sumEqual}`);
assert(equalSplits[0].amount === 33.34 && equalSplits[1].amount === 33.33, 'Penny remainder allocated to first member');

// 2. Split by Percentage Test
const pctSplits = splitByPercentage(200, { m1: 50, m2: 25, m3: 25 });
const sumPct = pctSplits.reduce((s, x) => s + x.amount, 0);
assert(round2(sumPct) === 200, `splitByPercentage preserves total: expected 200, got ${sumPct}`);
assert(pctSplits[0].amount === 100 && pctSplits[1].amount === 50 && pctSplits[2].amount === 50, 'Percentage breakdown correct');

// 3. Split by Shares Test
const shareSplits = splitByShares(300, { m1: 2, m2: 1 });
assert(shareSplits[0].amount === 200 && shareSplits[1].amount === 100, 'Share weights 2:1 split 300 into 200 and 100');

// 4. Itemized Bill Calculation Test (with Tax and Tip)
const items = [
  { name: 'Burger', price: 20, consumers: ['m1'] },
  { name: 'Pizza', price: 30, consumers: ['m1', 'm2'] },
  { name: 'Drinks', price: 50, consumers: ['m2'] }
];
const itemizedResult = calculateItemizedBill(items, 10, 15, 0);
assert(itemizedResult.subtotal === 100, 'Itemized subtotal is 100');
assert(itemizedResult.total === 125, 'Itemized total with tax & tip is 125');
const sumItemizedSplits = itemizedResult.splits.reduce((s, x) => s + x.amount, 0);
assert(round2(sumItemizedSplits) === 125, `Sum of itemized splits is 125, got ${sumItemizedSplits}`);

// 5. Debt Simplification (Min-Cash-Flow) Test
const members = [
  { id: 'A', name: 'Alice' },
  { id: 'B', name: 'Bob' },
  { id: 'C', name: 'Charlie' },
  { id: 'D', name: 'David' }
];

const memberMap = {
  A: { name: 'Alice' },
  B: { name: 'Bob' },
  C: { name: 'Charlie' },
  D: { name: 'David' }
};

// A paid 100 for A, B, C, D (25 each)
// B paid 60 for B, C (30 each)
// C paid 40 for D (40 for D)
const expenses = [
  {
    payerId: 'A',
    amount: 100,
    splits: [{ memberId: 'A', amount: 25 }, { memberId: 'B', amount: 25 }, { memberId: 'C', amount: 25 }, { memberId: 'D', amount: 25 }]
  },
  {
    payerId: 'B',
    amount: 60,
    splits: [{ memberId: 'B', amount: 30 }, { memberId: 'C', amount: 30 }]
  },
  {
    payerId: 'C',
    amount: 40,
    splits: [{ memberId: 'D', amount: 40 }]
  }
];

const netBalances = computeNetBalances(members, expenses);
console.log('Computed Net Balances:', netBalances);

// Total net balance of group must strictly be 0
const totalGroupNet = Object.values(netBalances).reduce((acc, v) => acc + v, 0);
assert(Math.abs(totalGroupNet) < 0.001, `Group conservation of money: net balances sum to 0 (got ${totalGroupNet})`);

// Net balance expectations:
// A: paid 100, consumed 25 -> Net = +75
// B: paid 60, consumed 25 + 30 = 55 -> Net = +5
// C: paid 40, consumed 25 + 30 = 55 -> Net = -15
// D: paid 0, consumed 25 + 40 = 65 -> Net = -65
assert(netBalances['A'] === 75, `Alice net balance is +75, got ${netBalances['A']}`);
assert(netBalances['B'] === 5, `Bob net balance is +5, got ${netBalances['B']}`);
assert(netBalances['C'] === -15, `Charlie net balance is -15, got ${netBalances['C']}`);
assert(netBalances['D'] === -65, `David net balance is -65, got ${netBalances['D']}`);

// Simplify Debts
const simplified = simplifyDebts(netBalances, memberMap);
console.log('Simplified Settlement Transactions:', simplified);
assert(simplified.length <= members.length - 1, `Max transactions bound satisfied: <= ${members.length - 1}`);

// Check that simplified payments fully settle net balances
const verifiedBalances = { ...netBalances };
simplified.forEach(tx => {
  verifiedBalances[tx.fromId] += tx.amount;
  verifiedBalances[tx.toId] -= tx.amount;
});
Object.entries(verifiedBalances).forEach(([mId, val]) => {
  assert(Math.abs(val) < 0.01, `Member ${mId} fully settled after simplified transactions (remaining: ${val})`);
});

// Compare with bilateral debts
const bilateral = computeBilateralDebts(members, expenses, [], memberMap);
console.log('Bilateral Debts Count:', bilateral.length, 'vs Simplified:', simplified.length);
assert(simplified.length <= bilateral.length, 'Simplification reduced or matched transaction count');

console.log('\n🎉 ALL ALGORITHM TESTS PASSED WITH 100% ACCURACY!');
