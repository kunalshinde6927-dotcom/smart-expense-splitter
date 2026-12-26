# ⚡ SplitSmart - Smart Expense Splitter & Debt Optimizer

> **High-efficiency, modern web application for group expense tracking, debt simplification, itemized receipt breakdown, and interactive financial analytics.**

---

## 🌟 Key Features

### 1. 🧮 Debt Simplification Engine (Min-Cash-Flow Algorithm)
- Transforms tangled bilateral debts across $N$ members into at most $N-1$ optimal settlement transactions.
- **Greedy Net-Balance Resolution**: Accurately aggregates credits and debits into single net balances with penny-exact rounding preservation.
- Displays bilateral comparison ("5 complicated debts ➔ 3 simple transfers").

### 2. 💸 5 Comprehensive Expense Splitting Modes
1. **Equal Split**: Even distribution with automatic handling of fractional cents allocated to the payer or first member.
2. **Exact Amounts**: Precise custom amounts with real-time balance validation against the total.
3. **Percentage Breakdown**: Splits expenses by percentages with real-time percentage sum check (must equal 100%).
4. **Shares / Weights**: Ratio-based splitting (e.g. 2:1:1 for couples or families).
5. **Itemized Receipt Breakdown**:
   - Add individual line items (dish, grocery item, ticket) and assign specific members to each item.
   - Proportional tax, service charge, and tip allocation distributed across participants according to their subtotal share.

### 3. 📊 Visual Financial Analytics
- **Spending by Category**: Interactive breakdown across Food, Travel, Lodging, Entertainment, Utilities, and Shopping.
- **Member Cost Comparison**: Visual bars comparing who paid vs. who owes.
- **Group Net Cash Flow**: Clear visual indicators of creditors (green) and debtors (red).

### 4. 🌍 Multi-Currency Support & Live Conversion
- Built-in default support for **INR (₹)**, with one-click toggling to **USD ($)**, **EUR (€)**, **GBP (£)**, **CAD (CA$)**, **AUD (AU$)**, and **JPY (¥)**.
- Automatically formats currency throughout the application.

### 5. 👥 Multi-Group Management & Local Persistence
- Create and switch between multiple trip or household groups (e.g., "Goa Road Trip", "Apartment 4B", "Conference 2026").
- Add, edit, or remove group members with custom color tags and avatars.
- 100% client-side persistence via `localStorage` — no login or cloud subscription required.
- **CSV Data Export** and **Instant Demo Data** generator for demonstration and evaluation.

### 6. 🎨 Premium Modern UI / UX
- Sleek glassmorphism theme with smooth micro-animations.
- Full Light / Dark mode toggle with persistent user preference.
- Responsive design tailored for mobile phones, tablets, and desktop displays.

---

## 🚀 Getting Started

### 1. Launch the Application
Run the built-in zero-dependency Node.js HTTP server:

```bash
npm start
```
*Or directly:*
```bash
node serve.js
```

### 2. Open in Browser
Visit **[http://localhost:3000](http://localhost:3000)** in any modern web browser.

---

## 🧪 Algorithmic Validation Suite

SplitSmart includes an automated test suite verifying:
- Equal splitting with penny-exact preservation
- Percentage-based splitting
- Share/ratio distributions
- Itemized receipt breakdown with tax & tip prorating
- Group net balance zero-sum conservation ($\sum \text{balances} = 0$)
- Debt simplification optimality ($\le N-1$ transactions)

Run the automated test suite:
```bash
npm test
```

---

## 📁 Project Architecture

```
smart-expense-splitter/
├── index.html            # Main SPA dashboard, modals, and views
├── serve.js              # Native Node.js HTTP static server
├── package.json          # Project metadata & npm run scripts
├── README.md             # Documentation
├── css/
│   └── style.css         # Modern styling, dark/light themes, animations
├── js/
│   ├── app.js            # App initialization entry point
│   ├── algorithms.js     # Debt simplification & split logic
│   ├── charts.js         # Canvas/SVG financial visualizers
│   ├── storage.js        # LocalStorage state management & seed data
│   └── ui.js             # View rendering, modal handlers & event listeners
└── test/
    └── test_algorithms.js # Automated verification test suite
```

---

## 📜 License
MIT License. SplitSmart is open-source and free to use.
