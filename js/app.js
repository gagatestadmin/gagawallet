/* =====================================================================
   GaGa Wallet — Application Logic
   Vanilla JS SPA with hash router, localStorage store, real-time calc.
   ===================================================================== */
"use strict";

/* ===================== CONFIG ===================== */
var CURRENCIES = { BDT:"৳", USD:"$", EUR:"€", GBP:"£", INR:"₹", PKR:"₨", SAR:"﷼", AED:"د.إ", MYR:"RM", SGD:"S$" };
var EXPENSE_CATS = ["Food & Dining","Groceries","Transport","Shopping","Bills & Utilities","Entertainment","Health","Education","Travel","Rent","Other"];
var INCOME_CATS = ["Salary","Freelance","Business","Investment","Gift","Refund","Other"];
var ASSET_TYPES = ["Stock","Crypto","Forex","Commodity"];
var ASSET_SYMBOLS = {
  Stock:["AAPL","GOOGL","MSFT","TSLA","AMZN","META","NVDA","JPM","V","WMT"],
  Crypto:["BTC","ETH","BNB","SOL","XRP","ADA","DOGE","DOT","AVAX","MATIC"],
  Forex:["EUR/USD","GBP/USD","USD/JPY","AUD/USD","USD/CAD","USD/BDT"],
  Commodity:["Gold","Silver","Oil","Natural Gas","Copper","Wheat"]
};
var BILL_CATS = [
  {name:"Electricity",icon:"⚡",color:"yellow"},{name:"Gas",icon:"🔥",color:"orange"},
  {name:"Water",icon:"💧",color:"blue"},{name:"Internet",icon:"🌐",color:"accent"},
  {name:"Mobile",icon:"📱",color:"purple"},{name:"Rent",icon:"🏠",color:"red"},
  {name:"Insurance",icon:"🛡️",color:"green"},{name:"Credit Card",icon:"💳",color:"pink"},
  {name:"Subscription",icon:"📺",color:"purple"},{name:"Loan",icon:"🏦",color:"blue"},
  {name:"Tax",icon:"📄",color:"yellow"},{name:"Other",icon:"📋",color:"gray"}
];
var SAVINGS_ICONS = ["☀️","💼","🎨","🚗","🏠","🛍️","🛡️","💧","🔧","⚠️","🎮","✈️","🎓","💍","💻","📱","🏖️","👶","🐶","📚"];
var AVATAR_COLORS = ["av-0","av-1","av-2","av-3","av-4","av-5","av-6","av-7"];

/* ===================== STORE ===================== */
var Store = {
  KEY: "gaga_wallet_v2",
  data: null,
  load: function() {
    var raw = null;
    try { raw = localStorage.getItem(this.KEY); } catch(e) {}
    if (raw) {
      try { this.data = JSON.parse(raw); return; } catch(e) {}
    }
    this.data = this.defaults();
    this.save();
  },
  save: function() {
    try { localStorage.setItem(this.KEY, JSON.stringify(this.data)); } catch(e) { console.error("Save failed", e); }
  },
  defaults: function() {
    var d = {
      settings: {
        currency: "BDT", userName: "User", bio: "",
        email: "", phone: "", monthlyBudget: 30000,
        profileInitial: "U", memberSince: new Date().toISOString().slice(0,10)
      },
      transactions: [],
      budgets: {},
      loans: [],
      assets: [],
      goals: [],
      wallets: [
        {id:"bkash",name:"bKash",balance:0,txns:[]},
        {id:"nagad",name:"Nagad",balance:0,txns:[]},
        {id:"rocket",name:"Rocket",balance:0,txns:[]}
      ],
      bills: [],
      persons: {}
    };
    // Seed person data from Excel extraction
    if (typeof APP_DATA !== "undefined") {
      var roster = APP_DATA.roster || [];
      for (var i=0; i<roster.length; i++) {
        var r = roster[i];
        var p = APP_DATA.persons[r.sheetName];
        if (p) {
          d.persons[r.sheetName] = {
            sl: r.sl, sheetName: r.sheetName,
            displayName: r.displayName, status: r.status,
            info: p.info || {}, transactions: p.transactions || []
          };
        }
      }
    }
    return d;
  },
  reset: function() {
    this.data = this.defaults();
    this.save();
  },
  uid: function() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2,7);
  }
};

/* ===================== STATE ===================== */
var State = {
  route: "dashboard",
  params: {},
  sortKey: null, sortDir: "asc",
  filterType: "all", filterCat: "all", filterMonth: "all",
  searchTerm: "",
  modalOpen: false
};

/* ===================== HELPERS ===================== */
function $(id) { return document.getElementById(id); }
function el(tag, cls, html) {
  var e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
}
function esc(s) {
  if (s === null || s === undefined) return "";
  return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}
function fmtMoney(val, cur) {
  cur = cur || Store.data.settings.currency;
  var sym = CURRENCIES[cur] || cur + " ";
  var n = Number(val) || 0;
  return sym + n.toLocaleString("en-US", {minimumFractionDigits:0, maximumFractionDigits:2});
}
function fmtMoneySigned(val, cur) {
  var n = Number(val) || 0;
  var sign = n < 0 ? "-" : "";
  return sign + fmtMoney(Math.abs(n), cur);
}
function fmtDate(d) {
  if (!d) return "—";
  var dt = new Date(d);
  if (isNaN(dt)) return d;
  return dt.toLocaleDateString("en-US", {month:"short",day:"numeric",year:"numeric"});
}
function fmtDateShort(d) {
  if (!d) return "—";
  var dt = new Date(d);
  if (isNaN(dt)) return d;
  return (dt.getMonth()+1) + "/" + dt.getDate() + "/" + dt.getFullYear();
}
function todayStr() { return new Date().toISOString().slice(0,10); }
function monthKey(d) {
  var dt = d ? new Date(d) : new Date();
  return dt.getFullYear() + "-" + String(dt.getMonth()+1).padStart(2,"0");
}
function daysBetween(a, b) {
  var d1 = new Date(a), d2 = new Date(b);
  return Math.round((d2 - d1) / 86400000);
}
function daysUntil(d) {
  if (!d) return null;
  return daysBetween(todayStr(), d);
}
function avatarColor(name) {
  var h = 0;
  for (var i=0; i<name.length; i++) h = (h * 31 + name.charCodeAt(i)) & 0x7fffffff;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}
function initials(name) {
  if (!name) return "?";
  var parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0,2).toUpperCase();
}
function downloadCSV(filename, rows) {
  var csv = rows.map(function(r) {
    return r.map(function(c) {
      c = c === null || c === undefined ? "" : String(c);
      if (c.indexOf(",") >= 0 || c.indexOf('"') >= 0 || c.indexOf("\n") >= 0)
        c = '"' + c.replace(/"/g,'""') + '"';
      return c;
    }).join(",");
  }).join("\n");
  var blob = new Blob([csv], {type:"text/csv"});
  var url = URL.createObjectURL(blob);
  var a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click();
  document.body.removeChild(a); URL.revokeObjectURL(url);
}
function toast(msg, type) {
  var c = $("toast-container");
  if (!c) return;
  var t = el("div", "toast " + (type||"info"));
  var icon = type === "success" ? "✅" : type === "error" ? "❌" : "ℹ️";
  t.innerHTML = '<span>' + icon + '</span><span>' + esc(msg) + '</span>';
  c.appendChild(t);
  setTimeout(function() { t.style.opacity = "0"; t.style.transform = "translateX(20px)"; t.style.transition = "all .3s"; setTimeout(function(){ if (t.parentNode) t.parentNode.removeChild(t); }, 300); }, 2800);
}

/* ===================== CALC ENGINE ===================== */
var Calc = {
  allTxns: function() { return Store.data.transactions; },
  monthTxns: function(mk) {
    mk = mk || monthKey();
    return this.allTxns().filter(function(t) { return monthKey(t.date) === mk; });
  },
  income: function(txns) {
    txns = txns || this.allTxns();
    return txns.filter(function(t) { return t.type === "income"; }).reduce(function(s,t){ return s + (Number(t.amount)||0); }, 0);
  },
  expense: function(txns) {
    txns = txns || this.allTxns();
    return txns.filter(function(t) { return t.type === "expense"; }).reduce(function(s,t){ return s + (Number(t.amount)||0); }, 0);
  },
  netSavings: function(mk) {
    var txns = mk ? this.monthTxns(mk) : this.allTxns();
    return this.income(txns) - this.expense(txns);
  },
  lastMonthSavings: function() {
    var d = new Date(); d.setMonth(d.getMonth()-1);
    var mk = d.getFullYear() + "-" + String(d.getMonth()+1).padStart(2,"0");
    return this.netSavings(mk);
  },
  portfolioValue: function() {
    return Store.data.assets.reduce(function(s,a){ return s + (Number(a.quantity)||0) * (Number(a.currentPrice)||0); }, 0);
  },
  portfolioCost: function() {
    return Store.data.assets.reduce(function(s,a){ return s + (Number(a.quantity)||0) * (Number(a.buyPrice)||0); }, 0);
  },
  portfolioGain: function() { return this.portfolioValue() - this.portfolioCost(); },
  portfolioReturnPct: function() {
    var c = this.portfolioCost();
    if (c === 0) return 0;
    return (this.portfolioGain() / c) * 100;
  },
  walletBalance: function() {
    return Store.data.wallets.reduce(function(s,w){ return s + (Number(w.balance)||0); }, 0);
  },
  savingsGoalsTotal: function() {
    return Store.data.goals.reduce(function(s,g){ return s + (Number(g.saved)||0); }, 0);
  },
  savingsTargetsTotal: function() {
    return Store.data.goals.reduce(function(s,g){ return s + (Number(g.target)||0); }, 0);
  },
  youOwe: function() {
    // person ledger: Borrow means you owe them
    var total = 0;
    var persons = Store.data.persons;
    for (var k in persons) {
      var p = persons[k];
      for (var i=0; i<p.transactions.length; i++) {
        var t = p.transactions[i];
        if (t.status === "Pending") {
          if (t.type === "Borrow") total += Number(t.amount)||0;
        }
      }
    }
    return total;
  },
  youAreOwed: function() {
    var total = 0;
    var persons = Store.data.persons;
    for (var k in persons) {
      var p = persons[k];
      for (var i=0; i<p.transactions.length; i++) {
        var t = p.transactions[i];
        if (t.status === "Pending") {
          if (t.type === "Lend") total += Number(t.amount)||0;
        }
      }
    }
    return total;
  },
  loansOutstanding: function() {
    return Store.data.loans.filter(function(l){ return l.status !== "settled"; });
  },
  netWorth: function() {
    return this.portfolioValue() + this.savingsGoalsTotal() + this.walletBalance() + this.netSavings() - this.youOwe();
  },
  billsDue: function() {
    return Store.data.bills.filter(function(b){ return b.status !== "paid"; });
  },
  billsOverdue: function() {
    var today = todayStr();
    return Store.data.bills.filter(function(b){ return b.status !== "paid" && b.dueDate < today; });
  },
  billsDueThisWeek: function() {
    var today = todayStr();
    return Store.data.bills.filter(function(b) {
      if (b.status === "paid") return false;
      var days = daysUntil(b.dueDate);
      return days !== null && days >= 0 && days <= 7;
    });
  },
  billsTotalDue: function() {
    return this.billsDue().reduce(function(s,b){ return s + (Number(b.amount)||0); }, 0);
  },
  healthScore: function() {
    var score = 50;
    var income = this.income(this.monthTxns());
    var expense = this.expense(this.monthTxns());
    // Savings ratio
    if (income > 0) {
      var ratio = (income - expense) / income;
      score += Math.max(-20, Math.min(25, ratio * 50));
    }
    // Portfolio
    var pv = this.portfolioValue();
    if (pv > 0) score += Math.min(10, pv / 5000);
    // Savings goals
    var gs = this.savingsGoalsTotal();
    if (gs > 0) score += Math.min(8, gs / 5000);
    // Overdue bills penalty
    var overdue = this.billsOverdue().length;
    score -= overdue * 5;
    // Debt penalty
    var debt = this.youOwe();
    if (debt > 0) score -= Math.min(15, debt / 2000);
    // Budget adherence
    var budgets = Store.data.budgets;
    var overBudget = 0;
    for (var cat in budgets) {
      if (budgets[cat].limit > 0) {
        var spent = this.catExpense(cat);
        if (spent > budgets[cat].limit) overBudget++;
      }
    }
    score -= overBudget * 3;
    return Math.max(0, Math.min(100, Math.round(score)));
  },
  catExpense: function(cat, mk) {
    var txns = mk ? this.monthTxns(mk) : this.monthTxns();
    return txns.filter(function(t){ return t.type === "expense" && t.category === cat; })
      .reduce(function(s,t){ return s + (Number(t.amount)||0); }, 0);
  },
  catBreakdown: function(mk) {
    var txns = mk ? this.monthTxns(mk) : this.monthTxns();
    var map = {};
    txns.filter(function(t){ return t.type === "expense"; }).forEach(function(t) {
      var c = t.category || "Other";
      map[c] = (map[c]||0) + (Number(t.amount)||0);
    });
    return map;
  },
  personSummary: function(p) {
    var borrowed=0, lent=0, paid=0, returned=0, pending=0;
    for (var i=0; i<p.transactions.length; i++) {
      var t = p.transactions[i];
      var amt = Number(t.amount)||0;
      if (t.type === "Borrow") borrowed += amt;
      if (t.type === "Lend") lent += amt;
      if (t.type === "Payment") paid += amt;
      if (t.type === "Return") returned += amt;
      if (t.status === "Pending") pending++;
    }
    // Net: if you borrowed from them, you owe (negative = payable). If you lent, they owe you (positive = receivable)
    var net = (lent + returned) - (borrowed + paid);
    return { borrowed:borrowed, lent:lent, paid:paid, returned:returned, pending:pending, net:net, count:p.transactions.length };
  },
  allPersonsSummary: function() {
    var arr = [];
    var persons = Store.data.persons;
    for (var k in persons) {
      var p = persons[k];
      var s = this.personSummary(p);
      arr.push({
        key: k, sl: p.sl, sheetName: p.sheetName,
        displayName: p.displayName, status: p.status,
        lent: s.lent, borrowed: s.borrowed, paid: s.paid,
        returned: s.returned, pending: s.pending, net: s.net,
        txnCount: s.count, summary: s
      });
    }
    return arr.sort(function(a,b){ return a.sl - b.sl; });
  },
  totalLent: function() {
    return this.allPersonsSummary().reduce(function(s,p){ return s + p.lent; }, 0);
  },
  totalBorrowed: function() {
    return this.allPersonsSummary().reduce(function(s,p){ return s + p.borrowed; }, 0);
  },
  totalPaid: function() {
    return this.allPersonsSummary().reduce(function(s,p){ return s + p.paid; }, 0);
  },
  totalReturned: function() {
    return this.allPersonsSummary().reduce(function(s,p){ return s + p.returned; }, 0);
  },
  personNetBalance: function(key) {
    if (key) {
      var p = Store.data.persons[key];
      return p ? this.personSummary(p).net : 0;
    }
    return this.allPersonsSummary().reduce(function(s,p){ return s + p.net; }, 0);
  },
  personTotalTxns: function(key) {
    if (key) {
      var p = Store.data.persons[key];
      return p ? this.personSummary(p).count : 0;
    }
    return this.allPersonsSummary().reduce(function(s,p){ return s + p.txnCount; }, 0);
  },
  personPending: function(key) {
    if (key) {
      var p = Store.data.persons[key];
      return p ? this.personSummary(p).pending : 0;
    }
    return this.allPersonsSummary().reduce(function(s,p){ return s + p.pending; }, 0);
  },
  personActiveCount: function() {
    return this.allPersonsSummary().filter(function(p){ return p.txnCount > 0; }).length;
  },
  sixMonthData: function() {
    var months = [];
    for (var i=5; i>=0; i--) {
      var d = new Date();
      d.setMonth(d.getMonth()-i);
      var mk = d.getFullYear() + "-" + String(d.getMonth()+1).padStart(2,"0");
      var txns = this.monthTxns(mk);
      months.push({
        label: d.toLocaleDateString("en-US", {month:"short"}),
        income: this.income(txns),
        expense: this.expense(txns)
      });
    }
    return months;
  }
};

/* ===================== MODAL ===================== */
function openModal(title, bodyHTML, footerHTML) {
  var overlay = $("modal-overlay");
  var modal = $("modal");
  var footer = footerHTML ? '<div class="modal-footer">' + footerHTML + '</div>' : "";
  modal.innerHTML =
    '<div class="modal-header"><span class="modal-title">' + esc(title) + '</span>' +
    '<button class="modal-close" onclick="closeModal()">✕</button></div>' +
    '<div class="modal-body">' + bodyHTML + '</div>' + footer;
  overlay.classList.add("open");
  State.modalOpen = true;
}
function closeModal() {
  var overlay = $("modal-overlay");
  overlay.classList.remove("open");
  $("modal").innerHTML = "";
  State.modalOpen = false;
}
$("modal-overlay").addEventListener("click", function(e) {
  if (e.target === this) closeModal();
});

/* ===================== CHARTS ===================== */
var Charts = {
  barChart: function(canvas, data, opts) {
    opts = opts || {};
    var ctx = canvas.getContext("2d");
    var dpr = window.devicePixelRatio || 1;
    var w = canvas.clientWidth, h = canvas.clientHeight || 200;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    if (!data || data.length === 0) {
      ctx.fillStyle = "#6B7A99";
      ctx.font = "13px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("No data yet", w/2, h/2);
      return;
    }
    var padding = { top:20, right:20, bottom:30, left:50 };
    var cw = w - padding.left - padding.right;
    var ch = h - padding.top - padding.bottom;
    var maxVal = 0;
    data.forEach(function(d) { if (d.income > maxVal) maxVal = d.income; if (d.expense > maxVal) maxVal = d.expense; });
    if (maxVal === 0) maxVal = 100;
    maxVal = maxVal * 1.15;

    // Grid lines
    ctx.strokeStyle = "#2A3454"; ctx.lineWidth = 1;
    ctx.fillStyle = "#6B7A99"; ctx.font = "10px Inter, sans-serif"; ctx.textAlign = "right";
    for (var g=0; g<=4; g++) {
      var y = padding.top + (ch/4)*g;
      ctx.beginPath(); ctx.moveTo(padding.left, y); ctx.lineTo(w-padding.right, y); ctx.stroke();
      ctx.fillText(Math.round(maxVal - (maxVal/4)*g), padding.left - 6, y+3);
    }

    var groupW = cw / data.length;
    var barW = Math.min(20, groupW * 0.28);
    data.forEach(function(d, i) {
      var gx = padding.left + groupW * i + groupW/2;
      // Income bar
      var ih = (d.income / maxVal) * ch;
      ctx.fillStyle = "#34D399";
      ctx.fillRect(gx - barW - 2, padding.top + ch - ih, barW, ih);
      // Expense bar
      var eh = (d.expense / maxVal) * ch;
      ctx.fillStyle = "#F87171";
      ctx.fillRect(gx + 2, padding.top + ch - eh, barW, eh);
      // Label
      ctx.fillStyle = "#6B7A99"; ctx.font = "10px Inter, sans-serif"; ctx.textAlign = "center";
      ctx.fillText(d.label, gx, h - 10);
    });
  },
  doughnut: function(canvas, data, opts) {
    opts = opts || {};
    var ctx = canvas.getContext("2d");
    var dpr = window.devicePixelRatio || 1;
    var w = canvas.clientWidth, h = canvas.clientHeight || 200;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    if (!data || data.length === 0) {
      ctx.fillStyle = "#6B7A99"; ctx.font = "13px Inter, sans-serif"; ctx.textAlign = "center";
      ctx.fillText("No expenses this month yet", w/2, h/2);
      return;
    }
    var total = data.reduce(function(s,d){ return s + d.value; }, 0);
    if (total === 0) { ctx.fillStyle = "#6B7A99"; ctx.font = "13px Inter, sans-serif"; ctx.textAlign = "center"; ctx.fillText("No expenses this month yet", w/2, h/2); return; }

    var cx = w/2, cy = h/2, r = Math.min(w, h)/2 - 10, ir = r * 0.6;
    var start = -Math.PI/2;
    var colors = ["#2DD4BF","#60A5FA","#A78BFA","#FBBF24","#F87171","#34D399","#FB923C","#F472B6","#FCD34D","#94A3B8"];
    data.forEach(function(d, i) {
      var angle = (d.value / total) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, start, start + angle);
      ctx.arc(cx, cy, ir, start + angle, start, true);
      ctx.closePath();
      ctx.fillStyle = colors[i % colors.length];
      ctx.fill();
      start += angle;
    });
    // Center text
    ctx.fillStyle = "#E8ECF4"; ctx.font = "bold 16px Inter, sans-serif"; ctx.textAlign = "center";
    ctx.fillText(fmtMoney(total, Store.data.settings.currency), cx, cy + 2);
    ctx.fillStyle = "#6B7A99"; ctx.font = "10px Inter, sans-serif";
    ctx.fillText("Total", cx, cy + 18);
  },
  healthRing: function(canvas, score) {
    var ctx = canvas.getContext("2d");
    var dpr = window.devicePixelRatio || 1;
    var w = canvas.width = 120 * dpr, h = canvas.height = 120 * dpr;
    canvas.style.width = "120px"; canvas.style.height = "120px";
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, 120, 120);
    var cx = 60, cy = 60, r = 48, lw = 10;
    // Background
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI*2);
    ctx.strokeStyle = "#2A3454"; ctx.lineWidth = lw; ctx.stroke();
    // Progress
    var color = score >= 70 ? "#34D399" : score >= 40 ? "#FBBF24" : "#F87171";
    ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI/2, -Math.PI/2 + (score/100)*Math.PI*2);
    ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineCap = "round"; ctx.stroke();
    // Text
    ctx.fillStyle = "#E8ECF4"; ctx.font = "bold 24px Inter, sans-serif"; ctx.textAlign = "center";
    ctx.fillText(score, cx, cy + 6);
    ctx.fillStyle = "#6B7A99"; ctx.font = "9px Inter, sans-serif";
    ctx.fillText("HEALTH", cx, cy + 22);
  }
};

/* ===================== ROUTER ===================== */
var ROUTES = {
  dashboard: { title:"Dashboard", render: renderDashboard },
  transactions: { title:"Transactions", render: renderTransactions },
  budget: { title:"Budget Tracker", render: renderBudget },
  loans: { title:"Loans & Borrow", render: renderLoans },
  markets: { title:"Markets", render: renderMarkets },
  goals: { title:"Savings Goals", render: renderGoals },
  banking: { title:"Mobile Banking", render: renderBanking },
  bills: { title:"Bill Reminders", render: renderBills },
  people: { title:"People Ledger", render: renderPeople },
  person: { title:"Person Detail", render: renderPerson },
  summary: { title:"Summary All", render: renderSummary },
  ai: { title:"AI Advisor", render: renderAI },
  settings: { title:"Settings", render: renderSettings },
  instructions: { title:"Instructions", render: renderInstructions }
};

function router() {
  var hash = location.hash.slice(1) || "dashboard";
  var parts = hash.split("/");
  var route = parts[0];
  State.params = {};
  if (parts[1]) State.params.id = decodeURIComponent(parts[1]);

  if (!ROUTES[route]) route = "dashboard";
  State.route = route;

  // Update nav active state
  document.querySelectorAll(".nav-item, .mn-item").forEach(function(n) {
    var r = n.getAttribute("data-route");
    n.classList.toggle("active", r === route || (route === "person" && r === "people"));
  });

  // Update title
  var title = ROUTES[route].title;
  $("topbar-title").textContent = title;

  // Close mobile sidebar
  $("sidebar").classList.remove("open");

  // Render
  var content = $("app-content");
  content.innerHTML = "";
  ROUTES[route].render(content);

  // Scroll to top
  window.scrollTo(0, 0);
}

function navigate(route, param) {
  var hash = route;
  if (param) hash += "/" + encodeURIComponent(param);
  location.hash = hash;
}

/* ===================== DASHBOARD ===================== */
function renderDashboard(c) {
  var s = Store.data.settings;
  var income = Calc.income(Calc.monthTxns());
  var expense = Calc.expense(Calc.monthTxns());
  var netSav = Calc.netSavings();
  var lastSav = Calc.lastMonthSavings();
  var pv = Calc.portfolioValue();
  var pg = Calc.portfolioGain();
  var nw = Calc.netWorth();
  var health = Calc.healthScore();
  var walletBal = Calc.walletBalance();
  var catData = Calc.catBreakdown();
  var sixMonth = Calc.sixMonthData();

  var incomeTrend = lastSav > 0 ? ((netSav - lastSav) / Math.abs(lastSav) * 100) : 0;
  var healthLabel = health >= 70 ? "Excellent" : health >= 50 ? "Good" : health >= 30 ? "Fair" : "Needs Attention";
  var healthColor = health >= 70 ? "var(--green)" : health >= 40 ? "var(--yellow)" : "var(--red)";

  c.innerHTML =
    '<div class="page-header"><div class="ph-row">' +
      '<div><div class="ph-title">Welcome back, ' + esc(s.userName) + ' 👋</div>' +
      '<div class="ph-sub">This month you\'ve saved ' + fmtMoneySigned(netSav) + '</div></div>' +
      '<div class="ph-actions">' +
        '<button class="btn" onclick="exportStatement()">📥 Export Statement</button>' +
        '<button class="btn btn-primary" onclick="openTxnModal()">+ Add Transaction</button>' +
      '</div>' +
    '</div></div>' +

    '<div class="kpi-grid cols-4">' +
      kpiCard("Monthly Income", fmtMoney(income), "vs last month", "💰", "var(--accent)", incomeTrend >= 0 ? "up" : "down", Math.abs(incomeTrend).toFixed(1) + "%") +
      kpiCard("Monthly Expenses", fmtMoney(expense), "vs last month", "💸", "var(--red)", expense < income ? "up" : "down", fmtMoney(income - expense)) +
      kpiCard("Net Savings", fmtMoneySigned(netSav), "This month", "🏦", "var(--green)", netSav >= 0 ? "up" : "down", netSav >= 0 ? "Positive" : "Negative") +
      kpiCard("Portfolio", fmtMoney(pv), (pg >= 0 ? "+" : "") + fmtMoney(pg) + " gain", "📈", "var(--blue)", pg >= 0 ? "up" : "down", Calc.portfolioReturnPct().toFixed(1) + "%") +
    '</div>' +

    '<div class="kpi-grid cols-4" style="margin-top:0">' +
      kpiCard("Net Worth", fmtMoney(nw), "Portfolio + Savings - Debts", "💎", "var(--purple)") +
      kpiCard("Wallet Balance", fmtMoney(walletBal), "3 wallets connected", "📱", "var(--accent)") +
      kpiCard("You Owe", fmtMoney(Calc.youOwe()), "From people ledger", "🔴", "var(--red)") +
      kpiCard("You Are Owed", fmtMoney(Calc.youAreOwed()), "From people ledger", "🟢", "var(--green)") +
    '</div>' +

    '<div class="panel-grid cols-2" style="margin-bottom:16px">' +
      '<div class="panel">' +
        '<div class="panel-header"><span class="panel-title">6-Month Income vs Expense</span></div>' +
        '<div class="chart-container"><canvas id="dash-bar" style="width:100%;height:220px"></canvas></div>' +
        '<div class="chart-legend">' +
          '<span class="cl-item"><span class="cl-dot" style="background:#34D399"></span> Income</span>' +
          '<span class="cl-item"><span class="cl-dot" style="background:#F87171"></span> Expense</span>' +
        '</div>' +
      '</div>' +
      '<div class="panel">' +
        '<div class="panel-header"><span class="panel-title">Spending by Category</span></div>' +
        '<div class="chart-container"><canvas id="dash-donut" style="width:100%;height:220px"></canvas></div>' +
        '<div class="chart-legend" id="dash-donut-legend"></div>' +
      '</div>' +
    '</div>' +

    '<div class="panel-grid cols-2">' +
      '<div class="panel">' +
        '<div class="panel-header"><span class="panel-title">Financial Health Score</span></div>' +
        '<div class="health-ring-wrap">' +
          '<canvas id="health-ring"></canvas>' +
          '<div class="health-ring-info">' +
            '<div class="hri-score">Score: ' + health + '/100</div>' +
            '<div class="hri-label" style="color:' + healthColor + '">' + healthLabel + '</div>' +
            '<div class="hri-tips" id="health-tips"></div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="panel">' +
        '<div class="panel-header"><span class="panel-title">Quick Actions</span></div>' +
        '<div class="quick-actions">' +
          '<div class="quick-action" onclick="openTxnModal()"><span class="qa-icon">🧾</span><span class="qa-label">Add Transaction</span></div>' +
          '<div class="quick-action" onclick="navigate(\'goals\')"><span class="qa-icon">🎯</span><span class="qa-label">New Goal</span></div>' +
          '<div class="quick-action" onclick="navigate(\'markets\')"><span class="qa-icon">📈</span><span class="qa-label">Add Asset</span></div>' +
          '<div class="quick-action" onclick="navigate(\'bills\')"><span class="qa-icon">🔔</span><span class="qa-label">Add Bill</span></div>' +
          '<div class="quick-action" onclick="navigate(\'loans\')"><span class="qa-icon">💳</span><span class="qa-label">Track Loan</span></div>' +
          '<div class="quick-action" onclick="navigate(\'ai\')"><span class="qa-icon">✨</span><span class="qa-label">Ask AI</span></div>' +
        '</div>' +
        '<div style="margin-top:16px">' +
          '<div class="stat-row"><span class="sr-label">Active Goals</span><span class="sr-value">' + Store.data.goals.length + '</span></div>' +
          '<div class="stat-row"><span class="sr-label">Tracked Assets</span><span class="sr-value">' + Store.data.assets.length + '</span></div>' +
          '<div class="stat-row"><span class="sr-label">Upcoming Bills</span><span class="sr-value">' + Calc.billsDue().length + '</span></div>' +
          '<div class="stat-row"><span class="sr-label">Active Loans</span><span class="sr-value">' + Calc.loansOutstanding().length + '</span></div>' +
        '</div>' +
      '</div>' +
    '</div>';

  // Render charts after DOM update
  setTimeout(function() {
    var barCanvas = $("dash-bar");
    if (barCanvas) Charts.barChart(barCanvas, sixMonth);
    var donutCanvas = $("dash-donut");
    var catArr = Object.keys(catData).map(function(k){ return {label:k, value:catData[k]}; }).sort(function(a,b){ return b.value - a.value; }).slice(0,8);
    if (donutCanvas) Charts.doughnut(donutCanvas, catArr);
    var legendEl = $("dash-donut-legend");
    if (legendEl && catArr.length > 0) {
      var colors = ["#2DD4BF","#60A5FA","#A78BFA","#FBBF24","#F87171","#34D399","#FB923C","#F472B6"];
      legendEl.innerHTML = catArr.map(function(d, i) {
        return '<span class="cl-item"><span class="cl-dot" style="background:' + colors[i%colors.length] + '"></span> ' + esc(d.label) + '</span>';
      }).join("");
    }
    var ring = $("health-ring");
    if (ring) Charts.healthRing(ring, health);
    // Health tips
    var tips = [];
    if (health < 70) {
      if (Calc.youOwe() > 0) tips.push("• You owe " + fmtMoney(Calc.youOwe()) + " — settling debts will improve your score.");
      if (Calc.billsOverdue().length > 0) tips.push("• " + Calc.billsOverdue().length + " overdue bill(s) are hurting your score.");
      if (netSav < 0) tips.push("• You spent more than you earned this month.");
      if (pv === 0) tips.push("• Consider investing to grow your net worth.");
    } else {
      tips.push("• Great financial discipline! Keep up the good work.");
      if (Calc.youAreOwed() > 0) tips.push("• " + fmtMoney(Calc.youAreOwed()) + " is owed to you — follow up to collect.");
    }
    var tipsEl = $("health-tips");
    if (tipsEl) tipsEl.innerHTML = tips.join("<br>");
  }, 50);
}

function kpiCard(label, value, sub, icon, color, trendDir, trendVal) {
  var trendHTML = "";
  if (trendDir) {
    var arrow = trendDir === "up" ? "↗" : "↘";
    trendHTML = '<div class="kpi-trend ' + trendDir + '">' + arrow + ' ' + esc(trendVal) + '</div>';
  }
  return '<div class="kpi-card">' +
    '<div class="kpi-icon" style="background:' + (color || "var(--bg-3)") + "20" + ';color:' + (color || "var(--text-muted)") + '">' + icon + '</div>' +
    '<div class="kpi-label">' + label + '</div>' +
    '<div class="kpi-value">' + esc(value) + '</div>' +
    '<div class="kpi-sub">' + esc(sub) + '</div>' +
    trendHTML +
  '</div>';
}

function exportStatement() {
  var rows = [["Date","Type","Category","Description","Amount","Currency"]];
  Calc.allTxns().forEach(function(t) {
    rows.push([t.date, t.type, t.category||"", t.description||"", t.amount, t.currency||Store.data.settings.currency]);
  });
  downloadCSV("gaga_statement_" + todayStr() + ".csv", rows);
  toast("Statement exported", "success");
}

/* ===================== TRANSACTIONS ===================== */
function renderTransactions(c) {
  var txns = Calc.allTxns();
  var income = Calc.income(txns);
  var expense = Calc.expense(txns);
  var bal = income - expense;

  c.innerHTML =
    '<div class="page-header"><div class="ph-row">' +
      '<div><div class="ph-title">Transactions</div><div class="ph-sub">' + txns.length + ' records</div></div>' +
      '<div class="ph-actions">' +
        '<button class="btn" onclick="exportTxnCSV()">📥 Export CSV</button>' +
        '<button class="btn btn-primary" onclick="openTxnModal()">+ Add</button>' +
      '</div>' +
    '</div></div>' +

    '<div class="kpi-grid cols-3">' +
      kpiCard("Total Income", fmtMoney(income), "All time", "💰", "var(--green)") +
      kpiCard("Total Expense", fmtMoney(expense), "All time", "💸", "var(--red)") +
      kpiCard("Balance", fmtMoneySigned(bal), "Income - Expense", "⚖️", bal >= 0 ? "var(--green)" : "var(--red)") +
    '</div>' +

    '<div class="filter-bar">' +
      '<div class="search-box"><span class="search-icon">🔍</span><input type="text" id="txn-search" placeholder="Search transactions..." oninput="filterTxns()"></div>' +
      '<select class="form-select" style="width:auto" id="txn-type-filter" onchange="filterTxns()">' +
        '<option value="all">All Types</option><option value="income">Income</option><option value="expense">Expense</option>' +
      '</select>' +
      '<select class="form-select" style="width:auto" id="txn-cat-filter" onchange="filterTxns()">' +
        '<option value="all">All Categories</option>' +
        EXPENSE_CATS.concat(INCOME_CATS).filter(function(v,i,a){return a.indexOf(v)===i;}).map(function(cat){ return '<option value="'+esc(cat)+'">'+esc(cat)+'</option>'; }).join("") +
      '</select>' +
      '<select class="form-select" style="width:auto" id="txn-month-filter" onchange="filterTxns()">' +
        '<option value="all">All Months</option>' + txnMonthOptions() +
      '</select>' +
    '</div>' +

    '<div class="panel">' +
      '<div class="table-wrap"><table class="data-table" id="txn-table">' +
        '<thead><tr>' +
          '<th>Description</th><th>Category</th><th>Date</th><th>Recurring</th><th class="num">Amount</th><th></th>' +
        '</tr></thead><tbody id="txn-tbody"></tbody>' +
      '</table></div>' +
      '<div id="txn-empty"></div>' +
    '</div>';

  filterTxns();
}

function txnMonthOptions() {
  var months = {};
  Calc.allTxns().forEach(function(t) {
    if (t.date) { var mk = monthKey(t.date); months[mk] = true; }
  });
  return Object.keys(months).sort().reverse().map(function(mk) {
    var d = new Date(mk + "-01");
    return '<option value="'+mk+'">' + d.toLocaleDateString("en-US",{month:"long",year:"numeric"}) + '</option>';
  }).join("");
}

function filterTxns() {
  var search = ($("txn-search") ? $("txn-search").value : "").toLowerCase();
  var typeF = $("txn-type-filter") ? $("txn-type-filter").value : "all";
  var catF = $("txn-cat-filter") ? $("txn-cat-filter").value : "all";
  var monthF = $("txn-month-filter") ? $("txn-month-filter").value : "all";

  var filtered = Calc.allTxns().filter(function(t) {
    if (typeF !== "all" && t.type !== typeF) return false;
    if (catF !== "all" && t.category !== catF) return false;
    if (monthF !== "all" && monthKey(t.date) !== monthF) return false;
    if (search) {
      var hay = ((t.description||"") + " " + (t.category||"")).toLowerCase();
      if (hay.indexOf(search) < 0) return false;
    }
    return true;
  }).sort(function(a,b) { return (b.date||"").localeCompare(a.date||""); });

  var tbody = $("txn-tbody");
  var emptyEl = $("txn-empty");
  if (!tbody) return;

  if (filtered.length === 0) {
    tbody.innerHTML = "";
    emptyEl.innerHTML = '<div class="empty-state"><div class="es-icon">🧾</div><div class="es-title">No transactions found</div><div class="es-sub">Add one now or adjust filters</div><button class="btn btn-primary" onclick="openTxnModal()">+ Add Transaction</button></div>';
    return;
  }
  emptyEl.innerHTML = "";
  tbody.innerHTML = filtered.map(function(t) {
    var color = t.type === "income" ? "var(--green)" : "var(--red)";
    var sign = t.type === "income" ? "+" : "-";
    return '<tr>' +
      '<td style="color:var(--text);font-weight:500">' + esc(t.description || "(no description)") + '</td>' +
      '<td><span class="badge badge-gray">' + esc(t.category || "—") + '</span></td>' +
      '<td>' + fmtDate(t.date) + '</td>' +
      '<td>' + (t.recurring ? '<span class="badge badge-blue">🔁 Recurring</span>' : '<span style="color:var(--text-muted)">—</span>') + '</td>' +
      '<td class="num" style="color:'+color+';font-weight:700">' + sign + fmtMoney(t.amount, t.currency) + '</td>' +
      '<td><button class="btn btn-sm btn-ghost" onclick="editTxn(\''+t.id+'\')">✏️</button> <button class="btn btn-sm btn-ghost" onclick="deleteTxn(\''+t.id+'\')">🗑️</button></td>' +
    '</tr>';
  }).join("");
}

function openTxnModal(editId) {
  var t = editId ? Calc.allTxns().find(function(x){ return x.id === editId; }) : null;
  var type = t ? t.type : "expense";
  var cats = type === "income" ? INCOME_CATS : EXPENSE_CATS;

  var body =
    '<div class="tab-row">' +
      '<button class="tab-btn ' + (type==="income"?"active":"") + '" onclick="switchTxnType(\'income\')" id="tab-income" style="border-color:'+(type==="income"?"var(--green)":"")+';background:'+(type==="income"?"var(--green-soft)":"")+';color:'+(type==="income"?"var(--green)":"")+'">💰 Income</button>' +
      '<button class="tab-btn ' + (type==="expense"?"active":"") + '" onclick="switchTxnType(\'expense\')" id="tab-expense" style="border-color:'+(type==="expense"?"var(--red)":"")+';background:'+(type==="expense"?"var(--red-soft)":"")+';color:'+(type==="expense"?"var(--red)":"")+'">💸 Expense</button>' +
    '</div>' +
    '<input type="hidden" id="txn-edit-id" value="' + (editId||"") + '">' +
    '<input type="hidden" id="txn-type-val" value="' + type + '">' +
    '<div class="form-group">' +
      '<label class="form-label">Amount</label>' +
      '<div style="display:flex;gap:10px">' +
        '<input type="number" class="form-input" id="txn-amount" placeholder="0.00" step="0.01" value="' + (t?t.amount:"") + '" style="flex:1">' +
        '<select class="form-select" id="txn-currency" style="width:100px">' +
          Object.keys(CURRENCIES).map(function(c){ return '<option value="'+c+'"'+((t?t.currency:Store.data.settings.currency)===c?" selected":"")+'>'+c+'</option>'; }).join("") +
        '</select>' +
      '</div>' +
    '</div>' +
    '<div class="form-group">' +
      '<label class="form-label">Category</label>' +
      '<select class="form-select" id="txn-category">' +
        cats.map(function(cat){ return '<option value="'+esc(cat)+'"'+(t&&t.category===cat?" selected":"")+'>'+esc(cat)+'</option>'; }).join("") +
      '</select>' +
    '</div>' +
    '<div class="form-group">' +
      '<label class="form-label">Description</label>' +
      '<input type="text" class="form-input" id="txn-desc" placeholder="Description (optional)" value="' + esc(t?t.description:"") + '">' +
    '</div>' +
    '<div class="form-group">' +
      '<label class="form-label">Date</label>' +
      '<input type="date" class="form-input" id="txn-date" value="' + (t?t.date:todayStr()) + '">' +
    '</div>' +
    '<div class="form-group">' +
      '<label class="form-label">Quick amounts</label>' +
      '<div class="quick-amounts">' +
        [500,1000,2000,5000,10000,20000].map(function(a){ return '<div class="quick-amount" onclick="addQuickAmount('+a+')">+'+a.toLocaleString()+'</div>'; }).join("") +
      '</div>' +
    '</div>' +
    '<div class="form-group" style="display:flex;align-items:center;gap:10px">' +
      '<label class="toggle"><input type="checkbox" id="txn-recurring" '+(t&&t.recurring?"checked":"")+'><span class="slider"></span></label>' +
      '<span style="font-size:13px;color:var(--text-2)">Recurring transaction</span>' +
    '</div>';

  var footer = '<button class="btn" onclick="closeModal()">Cancel</button>' +
    '<button class="btn btn-primary" onclick="saveTxn()">+ ' + (editId?"Save Changes":"Add Transaction") + '</button>';

  openModal("Add Transaction", body, footer);
}

function switchTxnType(type) {
  $("txn-type-val").value = type;
  // Update tabs
  var ti = $("tab-income"), te = $("tab-expense");
  if (type === "income") {
    ti.className = "tab-btn active"; ti.style.cssText = "border-color:var(--green);background:var(--green-soft);color:var(--green)";
    te.className = "tab-btn"; te.style.cssText = "";
    $("txn-category").innerHTML = INCOME_CATS.map(function(cat){ return '<option value="'+esc(cat)+'">'+esc(cat)+'</option>'; }).join("");
  } else {
    te.className = "tab-btn active"; te.style.cssText = "border-color:var(--red);background:var(--red-soft);color:var(--red)";
    ti.className = "tab-btn"; ti.style.cssText = "";
    $("txn-category").innerHTML = EXPENSE_CATS.map(function(cat){ return '<option value="'+esc(cat)+'">'+esc(cat)+'</option>'; }).join("");
  }
}

function addQuickAmount(a) {
  var inp = $("txn-amount");
  var cur = parseFloat(inp.value) || 0;
  inp.value = (cur + a).toFixed(2);
}

function saveTxn() {
  var editId = $("txn-edit-id").value;
  var type = $("txn-type-val").value;
  var amount = parseFloat($("txn-amount").value);
  var currency = $("txn-currency").value;
  var category = $("txn-category").value;
  var desc = $("txn-desc").value.trim();
  var date = $("txn-date").value;
  var recurring = $("txn-recurring").checked;

  if (!amount || amount <= 0) { toast("Please enter a valid amount", "error"); return; }
  if (!date) { toast("Please select a date", "error"); return; }

  if (editId) {
    var t = Calc.allTxns().find(function(x){ return x.id === editId; });
    if (t) { t.type=type; t.amount=amount; t.currency=currency; t.category=category; t.description=desc; t.date=date; t.recurring=recurring; }
    toast("Transaction updated", "success");
  } else {
    Store.data.transactions.push({ id: Store.uid(), type:type, amount:amount, currency:currency, category:category, description:desc, date:date, recurring:recurring });
    toast("Transaction added", "success");
  }
  Store.save();
  closeModal();
  router();
}

function editTxn(id) { openTxnModal(id); }

function deleteTxn(id) {
  if (!confirm("Delete this transaction?")) return;
  Store.data.transactions = Store.data.transactions.filter(function(t){ return t.id !== id; });
  Store.save();
  toast("Transaction deleted", "info");
  router();
}

function exportTxnCSV() {
  var rows = [["Date","Type","Category","Description","Amount","Currency","Recurring"]];
  Calc.allTxns().forEach(function(t) {
    rows.push([t.date, t.type, t.category||"", t.description||"", t.amount, t.currency||"", t.recurring?"Yes":"No"]);
  });
  downloadCSV("gaga_transactions_" + todayStr() + ".csv", rows);
  toast("Transactions exported", "success");
}

/* ===================== BUDGET TRACKER ===================== */
function renderBudget(c) {
  var budgets = Store.data.budgets;
  var monthlyBudget = Store.data.settings.monthlyBudget;
  var mk = monthKey();
  var totalSpent = 0, totalLimit = 0;

  var catRows = EXPENSE_CATS.map(function(cat) {
    var b = budgets[cat] || { limit: 0 };
    var spent = Calc.catExpense(cat, mk);
    totalSpent += spent;
    totalLimit += b.limit || 0;
    var pct = b.limit > 0 ? (spent / b.limit) * 100 : 0;
    var remaining = (b.limit||0) - spent;
    var barClass = pct >= 100 ? "red" : pct >= 80 ? "yellow" : "green";
    var daysLeft = new Date(new Date().getFullYear(), new Date().getMonth()+1, 0).getDate() - new Date().getDate();
    var dailyAllowance = daysLeft > 0 ? remaining / daysLeft : 0;
    return '<div class="budget-cat">' +
      '<div class="bc-head">' +
        '<span class="bc-icon">' + catIcon(cat) + '</span>' +
        '<span class="bc-name">' + esc(cat) + '</span>' +
        '<span class="bc-spent" style="color:'+(spent>(b.limit||0)?"var(--red)":"var(--text)")+'">' + fmtMoney(spent) + ' / ' + fmtMoney(b.limit||0) + '</span>' +
      '</div>' +
      '<div class="progress-track"><div class="progress-fill ' + barClass + '" style="width:'+Math.min(100,pct)+'%"></div></div>' +
      '<div class="bc-daily">' +
        (b.limit > 0 ?
          (remaining >= 0 ? '<span style="color:var(--green)">' + fmtMoney(remaining) + ' remaining</span> · ' + fmtMoney(dailyAllowance) + '/day' : '<span style="color:var(--red)">Over by ' + fmtMoney(Math.abs(remaining)) + '</span>')
          : '<span style="color:var(--text-muted)">No limit set — click to add</span>') +
      '</div>' +
      '<div style="margin-top:10px;display:flex;gap:8px">' +
        '<input type="number" class="form-input" style="flex:1;max-width:120px" placeholder="Set limit" value="' + (b.limit||"") + '" id="budget-'+cat.replace(/[^a-zA-Z]/g,'')+'">' +
        '<button class="btn btn-sm btn-primary" onclick="setBudget(\''+esc(cat)+'\')">Set</button>' +
      '</div>' +
    '</div>';
  }).join("");

  var overallPct = totalLimit > 0 ? (totalSpent / totalLimit) * 100 : 0;

  c.innerHTML =
    '<div class="page-header"><div class="ph-row">' +
      '<div><div class="ph-title">Budget Tracker</div><div class="ph-sub">Monthly spending limits by category</div></div>' +
      '<div class="ph-actions"><button class="btn btn-primary" onclick="openBudgetModal()">⚙️ Set Overall Budget</button></div>' +
    '</div></div>' +

    '<div class="kpi-grid cols-4">' +
      kpiCard("Total Budget", fmtMoney(totalLimit), "Sum of category limits", "📅", "var(--accent)") +
      kpiCard("Total Spent", fmtMoney(totalSpent), "This month", "💸", "var(--red)") +
      kpiCard("Remaining", fmtMoney(totalLimit - totalSpent), "This month", "💰", totalLimit-totalSpent >= 0 ? "var(--green)" : "var(--red)") +
      kpiCard("Overall Progress", overallPct.toFixed(0) + "%", "of budget used", "📊", overallPct >= 100 ? "var(--red)" : overallPct >= 80 ? "var(--yellow)" : "var(--green)") +
    '</div>' +

    '<div class="panel" style="margin-bottom:16px">' +
      '<div class="panel-header"><span class="panel-title">Overall Budget Progress</span></div>' +
      '<div class="progress-track" style="height:12px"><div class="progress-fill '+(overallPct>=100?"red":overallPct>=80?"yellow":"green")+'" style="width:'+Math.min(100,overallPct)+'%"></div></div>' +
      '<div style="display:flex;justify-content:space-between;margin-top:8px;font-size:12px;color:var(--text-muted)">' +
        '<span>'+fmtMoney(totalSpent)+' spent</span><span>'+fmtMoney(Math.max(0,totalLimit-totalSpent))+' remaining</span>' +
      '</div>' +
    '</div>' +

    '<div class="panel">' +
      '<div class="panel-header"><span class="panel-title">Category Budgets</span><span class="panel-sub">Set monthly limits and track progress</span></div>' +
      catRows +
    '</div>';
}

function catIcon(cat) {
  var icons = {"Food & Dining":"🍽️","Groceries":"🛒","Transport":"🚌","Shopping":"🛍️","Bills & Utilities":"💡","Entertainment":"🎮","Health":"💊","Education":"🎓","Travel":"✈️","Rent":"🏠","Other":"📦"};
  return icons[cat] || "📦";
}

function setBudget(cat) {
  var id = "budget-" + cat.replace(/[^a-zA-Z]/g, '');
  var val = parseFloat($(id).value) || 0;
  if (!Store.data.budgets[cat]) Store.data.budgets[cat] = {};
  Store.data.budgets[cat].limit = val;
  Store.save();
  toast("Budget set for " + cat, "success");
  router();
}

function openBudgetModal() {
  var body =
    '<div class="form-group">' +
      '<label class="form-label">Overall Monthly Budget</label>' +
      '<input type="number" class="form-input" id="overall-budget" value="' + Store.data.settings.monthlyBudget + '" step="100">' +
      '<div class="form-hint">This is your target total monthly spending.</div>' +
    '</div>';
  var footer = '<button class="btn" onclick="closeModal()">Cancel</button><button class="btn btn-primary" onclick="saveOverallBudget()">Save</button>';
  openModal("Set Overall Budget", body, footer);
}

function saveOverallBudget() {
  var val = parseFloat($("overall-budget").value) || 0;
  Store.data.settings.monthlyBudget = val;
  Store.save();
  closeModal();
  toast("Overall budget updated", "success");
  router();
}

/* ===================== LOANS & BORROW ===================== */
function renderLoans(c) {
  var loans = Store.data.loans;
  var iLent = loans.filter(function(l){ return l.direction === "lent"; });
  var iBorrowed = loans.filter(function(l){ return l.direction === "borrowed"; });
  var totalLent = iLent.filter(function(l){return l.status!=="settled";}).reduce(function(s,l){return s + (l.amount - (l.repaid||0));},0);
  var totalBorrowed = iBorrowed.filter(function(l){return l.status!=="settled";}).reduce(function(s,l){return s + (l.amount - (l.repaid||0));},0);

  c.innerHTML =
    '<div class="page-header"><div class="ph-row">' +
      '<div><div class="ph-title">Loans & Borrow</div><div class="ph-sub">Track lending and borrowing with due dates and interest</div></div>' +
      '<div class="ph-actions"><button class="btn btn-primary" onclick="openLoanModal()">+ Add Loan</button></div>' +
    '</div></div>' +

    '<div class="tab-row">' +
      '<button class="tab-btn active" onclick="switchLoanTab(\'all\',this)">All</button>' +
      '<button class="tab-btn" onclick="switchLoanTab(\'lent\',this)">I Lent</button>' +
      '<button class="tab-btn" onclick="switchLoanTab(\'borrowed\',this)">I Borrowed</button>' +
    '</div>' +

    '<div class="kpi-grid cols-4">' +
      kpiCard("You Lent", fmtMoney(totalLent), iLent.length + " loans", "🟢", "var(--green)") +
      kpiCard("You Borrowed", fmtMoney(totalBorrowed), iBorrowed.length + " loans", "🔴", "var(--red)") +
      kpiCard("Net Position", fmtMoneySigned(totalLent - totalBorrowed), "Lent - Borrowed", "⚖️", totalLent-totalBorrowed >= 0 ? "var(--green)" : "var(--red)") +
      kpiCard("Overdue", loans.filter(function(l){return l.status!=="settled" && l.dueDate && daysUntil(l.dueDate)<0;}).length + "", "loans past due", "⚠️", "var(--red)") +
    '</div>' +

    '<div class="panel" id="loans-panel">' +
      '<div class="panel-header"><span class="panel-title">All Loans</span></div>' +
      '<div id="loans-list">' + renderLoanList(loans) + '</div>' +
    '</div>';
}

function renderLoanList(loans) {
  if (loans.length === 0) {
    return '<div class="empty-state"><div class="es-icon">💳</div><div class="es-title">No loans yet</div><div class="es-sub">Track money you lend or borrow</div><button class="btn btn-primary" onclick="openLoanModal()">+ Add Loan</button></div>';
  }
  return loans.map(function(l) {
    var remaining = l.amount - (l.repaid||0);
    var overdue = l.dueDate && daysUntil(l.dueDate) < 0 && l.status !== "settled";
    var statusBadge = l.status === "settled" ? '<span class="badge badge-green">Settled</span>' :
      overdue ? '<span class="badge badge-red">Overdue</span>' :
      l.dueDate ? '<span class="badge badge-yellow">Due ' + fmtDateShort(l.dueDate) + '</span>' :
      '<span class="badge badge-gray">Open</span>';
    var icon = l.direction === "lent" ? "🟢" : "🔴";
    var color = l.direction === "lent" ? "var(--green)" : "var(--red)";
    return '<div class="loan-card">' +
      '<div class="lc-head">' +
        '<div class="lc-icon" style="background:' + color + '20">' + icon + '</div>' +
        '<div><div class="lc-title">' + (l.direction === "lent" ? "You lent to " : "You borrowed from ") + esc(l.person||"Someone") + '</div>' +
        '<div class="lc-meta"><span>' + statusBadge + '</span>' + (l.interestRate ? '<span>Interest: ' + l.interestRate + '%</span>' : '') + (l.dueDate ? '<span>Due: ' + fmtDate(l.dueDate) + '</span>' : '') + '</div>' +
        '</div>' +
        '<div class="lc-amount ' + l.direction + '">' + fmtMoney(remaining) + '</div>' +
      '</div>' +
      '<div class="lc-meta"><span>Original: ' + fmtMoney(l.amount) + '</span><span>Repaid: ' + fmtMoney(l.repaid||0) + '</span><span>' + (l.description||"") + '</span></div>' +
      (l.status !== "settled" ? '<div class="lc-actions"><button class="btn btn-sm btn-primary" onclick="repayLoan(\''+l.id+'\')">💰 Repay</button><button class="btn btn-sm" onclick="settleLoan(\''+l.id+'\')">✓ Settle</button><button class="btn btn-sm btn-danger" onclick="deleteLoan(\''+l.id+'\')">🗑️</button></div>' :
        '<div class="lc-actions"><button class="btn btn-sm btn-danger" onclick="deleteLoan(\''+l.id+'\')">🗑️ Delete</button></div>') +
    '</div>';
  }).join("");
}

var loanFilter = "all";
function switchLoanTab(tab, btn) {
  loanFilter = tab;
  document.querySelectorAll('.tab-row .tab-btn').forEach(function(b){ b.classList.remove("active"); });
  btn.classList.add("active");
  var loans = Store.data.loans;
  if (tab === "lent") loans = loans.filter(function(l){ return l.direction === "lent"; });
  if (tab === "borrowed") loans = loans.filter(function(l){ return l.direction === "borrowed"; });
  var list = $("loans-list");
  if (list) list.innerHTML = renderLoanList(loans);
  var header = document.querySelector("#loans-panel .panel-title");
  if (header) header.textContent = tab === "lent" ? "Loans You Gave" : tab === "borrowed" ? "Loans You Took" : "All Loans";
}

function openLoanModal() {
  var body =
    '<div class="form-row cols-2">' +
      '<div class="form-group"><label class="form-label">Direction</label>' +
        '<select class="form-select" id="loan-direction"><option value="lent">I Lent (money out)</option><option value="borrowed">I Borrowed (money in)</option></select>' +
      '</div>' +
      '<div class="form-group"><label class="form-label">Person</label>' +
        '<input type="text" class="form-input" id="loan-person" placeholder="Name">' +
      '</div>' +
    '</div>' +
    '<div class="form-row cols-2">' +
      '<div class="form-group"><label class="form-label">Amount</label><input type="number" class="form-input" id="loan-amount" placeholder="0.00" step="0.01"></div>' +
      '<div class="form-group"><label class="form-label">Interest Rate (%)</label><input type="number" class="form-input" id="loan-interest" placeholder="0" step="0.1"></div>' +
    '</div>' +
    '<div class="form-row cols-2">' +
      '<div class="form-group"><label class="form-label">Date</label><input type="date" class="form-input" id="loan-date" value="'+todayStr()+'"></div>' +
      '<div class="form-group"><label class="form-label">Due Date</label><input type="date" class="form-input" id="loan-due"></div>' +
    '</div>' +
    '<div class="form-group"><label class="form-label">Description</label><input type="text" class="form-input" id="loan-desc" placeholder="Optional notes"></div>';
  var footer = '<button class="btn" onclick="closeModal()">Cancel</button><button class="btn btn-primary" onclick="saveLoan()">+ Add Loan</button>';
  openModal("Add Loan", body, footer);
}

function saveLoan() {
  var dir = $("loan-direction").value;
  var person = $("loan-person").value.trim();
  var amount = parseFloat($("loan-amount").value);
  var interest = parseFloat($("loan-interest").value) || 0;
  var date = $("loan-date").value;
  var due = $("loan-due").value;
  var desc = $("loan-desc").value.trim();
  if (!amount || amount <= 0) { toast("Enter a valid amount", "error"); return; }
  if (!person) { toast("Enter a person name", "error"); return; }
  Store.data.loans.push({ id: Store.uid(), direction:dir, person:person, amount:amount, repaid:0, interestRate:interest, date:date, dueDate:due, description:desc, status:"active" });
  Store.save();
  closeModal();
  toast("Loan added", "success");
  router();
}

function repayLoan(id) {
  var l = Store.data.loans.find(function(x){ return x.id === id; });
  if (!l) return;
  var remaining = l.amount - (l.repaid||0);
  var amt = prompt("Enter repayment amount:", remaining);
  if (amt === null) return;
  amt = parseFloat(amt) || 0;
  if (amt <= 0) return;
  l.repaid = (l.repaid||0) + amt;
  if (l.repaid >= l.amount) l.status = "settled";
  Store.save();
  toast("Repayment recorded", "success");
  router();
}

function settleLoan(id) {
  var l = Store.data.loans.find(function(x){ return x.id === id; });
  if (!l) return;
  if (!confirm("Mark this loan as fully settled?")) return;
  l.repaid = l.amount;
  l.status = "settled";
  Store.save();
  toast("Loan settled", "success");
  router();
}

function deleteLoan(id) {
  if (!confirm("Delete this loan?")) return;
  Store.data.loans = Store.data.loans.filter(function(l){ return l.id !== id; });
  Store.save();
  toast("Loan deleted", "info");
  router();
}

/* ===================== MARKETS ===================== */
function renderMarkets(c) {
  var assets = Store.data.assets;
  var tv = Calc.portfolioValue();
  var tc = Calc.portfolioCost();
  var tg = Calc.portfolioGain();
  var tr = Calc.portfolioReturnPct();

  c.innerHTML =
    '<div class="page-header"><div class="ph-row">' +
      '<div><div class="ph-title">Market Portfolio</div><div class="ph-sub">' + assets.length + ' assets tracked</div></div>' +
      '<div class="ph-actions"><button class="btn btn-primary" onclick="openAssetModal()">+ Add Asset</button></div>' +
    '</div></div>' +

    '<div class="kpi-grid cols-4">' +
      kpiCard("Total Value", fmtMoney(tv), "Current market value", "💰", "var(--accent)") +
      kpiCard("Total Cost", fmtMoney(tc), "Total invested", "🏦", "var(--text-2)") +
      kpiCard("Total Gain/Loss", (tg>=0?"+":"")+fmtMoney(tg), "Value - Cost", "📈", tg>=0?"var(--green)":"var(--red)") +
      kpiCard("Return %", (tr>=0?"+":"")+tr.toFixed(2)+"%", "Overall return", "📊", tr>=0?"var(--green)":"var(--red)") +
    '</div>' +

    '<div class="tab-row" id="market-tabs">' +
      '<button class="tab-btn active" onclick="filterAssets(\'all\',this)">All</button>' +
      '<button class="tab-btn" onclick="filterAssets(\'Stock\',this)">Stock</button>' +
      '<button class="tab-btn" onclick="filterAssets(\'Crypto\',this)">Crypto</button>' +
      '<button class="tab-btn" onclick="filterAssets(\'Forex\',this)">Forex</button>' +
      '<button class="tab-btn" onclick="filterAssets(\'Commodity\',this)">Commodity</button>' +
    '</div>' +

    '<div class="panel">' +
      '<div class="panel-header"><span class="panel-title">Portfolio Holdings</span></div>' +
      '<div id="asset-list">' + renderAssetList(assets, "all") + '</div>' +
    '</div>';
}

function renderAssetList(assets, filter) {
  var filtered = filter === "all" ? assets : assets.filter(function(a){ return a.type === filter; });
  if (filtered.length === 0) {
    return '<div class="empty-state"><div class="es-icon">📈</div><div class="es-title">No assets</div><div class="es-sub">Add your first investment to start tracking</div><button class="btn btn-primary" onclick="openAssetModal()">+ Add Asset</button></div>';
  }
  var typeColors = { Stock:"var(--blue)", Crypto:"var(--accent)", Forex:"var(--purple)", Commodity:"var(--yellow)" };
  return filtered.map(function(a) {
    var value = (a.quantity||0) * (a.currentPrice||0);
    var cost = (a.quantity||0) * (a.buyPrice||0);
    var gain = value - cost;
    var gainPct = cost > 0 ? (gain/cost*100) : 0;
    var color = typeColors[a.type] || "var(--text-muted)";
    return '<div class="portfolio-row">' +
      '<div class="pr-icon" style="background:'+color+'20;color:'+color+'">' + esc((a.symbol||"?").slice(0,3)) + '</div>' +
      '<div class="pr-info"><div class="pr-symbol">' + esc(a.symbol||"") + ' <span class="badge badge-gray" style="margin-left:4px">'+esc(a.type)+'</span></div>' +
      '<div class="pr-name">' + (a.quantity||0) + ' units @ ' + fmtMoney(a.currentPrice) + ' <button class="btn btn-sm btn-ghost" onclick="updatePrice(\''+a.id+'\')">✏️</button></div></div>' +
      '<div class="pr-values">' +
        '<div class="pr-value">' + fmtMoney(value) + '</div>' +
        '<div class="pr-gain ' + (gain>=0?"text-pos":"text-neg") + '">' + (gain>=0?"+":"") + fmtMoney(gain) + ' (' + (gainPct>=0?"+":"")+gainPct.toFixed(1)+'%)</div>' +
      '</div>' +
      '<button class="btn btn-sm btn-danger" onclick="deleteAsset(\''+a.id+'\')">🗑️</button>' +
    '</div>';
  }).join("");
}

function filterAssets(type, btn) {
  document.querySelectorAll("#market-tabs .tab-btn").forEach(function(b){ b.classList.remove("active"); });
  btn.classList.add("active");
  $("asset-list").innerHTML = renderAssetList(Store.data.assets, type);
}

function openAssetModal() {
  var body =
    '<div class="form-row cols-2">' +
      '<div class="form-group"><label class="form-label">Asset Type</label>' +
        '<select class="form-select" id="asset-type" onchange="updateAssetSymbols()">' +
          ASSET_TYPES.map(function(t){ return '<option value="'+t+'">'+t+'</option>'; }).join("") +
        '</select>' +
      '</div>' +
      '<div class="form-group"><label class="form-label">Symbol</label>' +
        '<select class="form-select" id="asset-symbol">' +
          ASSET_SYMBOLS.Stock.map(function(s){ return '<option value="'+s+'">'+s+'</option>'; }).join("") +
        '</select>' +
      '</div>' +
    '</div>' +
    '<div class="form-row cols-3">' +
      '<div class="form-group"><label class="form-label">Quantity</label><input type="number" class="form-input" id="asset-qty" placeholder="0" step="0.0001"></div>' +
      '<div class="form-group"><label class="form-label">Buy Price</label><input type="number" class="form-input" id="asset-buy" placeholder="0.00" step="0.01"></div>' +
      '<div class="form-group"><label class="form-label">Current Price</label><input type="number" class="form-input" id="asset-current" placeholder="0.00" step="0.01"></div>' +
    '</div>';
  var footer = '<button class="btn" onclick="closeModal()">Cancel</button><button class="btn btn-primary" onclick="saveAsset()">+ Add Asset</button>';
  openModal("Add Asset", body, footer);
}

function updateAssetSymbols() {
  var type = $("asset-type").value;
  var symbols = ASSET_SYMBOLS[type] || [];
  $("asset-symbol").innerHTML = symbols.map(function(s){ return '<option value="'+s+'">'+s+'</option>'; }).join("");
}

function saveAsset() {
  var type = $("asset-type").value;
  var symbol = $("asset-symbol").value;
  var qty = parseFloat($("asset-qty").value);
  var buy = parseFloat($("asset-buy").value);
  var cur = parseFloat($("asset-current").value);
  if (!qty || qty <= 0) { toast("Enter quantity", "error"); return; }
  if (!buy || buy <= 0) { toast("Enter buy price", "error"); return; }
  if (!cur || cur <= 0) cur = buy;
  Store.data.assets.push({ id: Store.uid(), type:type, symbol:symbol, quantity:qty, buyPrice:buy, currentPrice:cur });
  Store.save();
  closeModal();
  toast("Asset added", "success");
  router();
}

function updatePrice(id) {
  var a = Store.data.assets.find(function(x){ return x.id === id; });
  if (!a) return;
  var p = prompt("Enter current price for " + a.symbol + ":", a.currentPrice);
  if (p === null) return;
  p = parseFloat(p);
  if (p > 0) { a.currentPrice = p; Store.save(); toast("Price updated", "success"); router(); }
}

function deleteAsset(id) {
  if (!confirm("Delete this asset?")) return;
  Store.data.assets = Store.data.assets.filter(function(a){ return a.id !== id; });
  Store.save();
  toast("Asset deleted", "info");
  router();
}

/* ===================== SAVINGS GOALS ===================== */
function renderGoals(c) {
  var cur = Store.data.settings.currency;
  var sym = CURRENCIES[cur];
  var goals = Store.data.goals;
  var saved = Calc.savingsGoalsTotal();
  var targets = Calc.savingsTargetsTotal();
  var overallPct = targets > 0 ? Math.round((saved / targets) * 100) : 0;

  var html = '<div class="kpi-row">';
  html += kpiCard("Total Saved", sym + fmtMoney(saved), "of " + sym + fmtMoney(targets), "💰", "accent");
  html += kpiCard("Active Goals", goals.length, "savings targets", "🎯", "green");
  html += kpiCard("Remaining", sym + fmtMoney(Math.max(0, targets - saved), cur), "to reach all goals", "⏳", "yellow");
  html += kpiCard("Overall Progress", overallPct + "%", "combined completion", "📊", "purple");
  html += '</div>';

  html += '<div class="panel">';
  html += '<div class="panel-head"><div class="panel-title">Your Savings Goals</div>';
  html += '<button class="btn btn-primary" onclick="openGoalModal()">+ New Goal</button></div>';

  if (goals.length === 0) {
    html += '<div class="empty-state"><div class="empty-icon">🎯</div>';
    html += '<div class="empty-title">No savings goals yet</div>';
    html += '<div class="empty-desc">Create your first savings goal to start tracking progress toward your dreams.</div>';
    html += '<button class="btn btn-primary" onclick="openGoalModal()">+ Create Your First Goal</button></div>';
  } else {
    html += '<div class="goals-grid">';
    for (var i = 0; i < goals.length; i++) {
      var g = goals[i];
      var pct = g.target > 0 ? Math.min(100, Math.round((g.saved / g.target) * 100)) : 0;
      var remaining = Math.max(0, g.target - g.saved);
      var isDone = g.saved >= g.target;
      html += '<div class="goal-card' + (isDone ? ' goal-done' : '') + '">';
      html += '<div class="goal-head">';
      html += '<div class="goal-icon">' + (g.icon || '🎯') + '</div>';
      html += '<div class="goal-info"><div class="goal-name">' + esc(g.name) + '</div>';
      html += '<div class="goal-date">Target: ' + (g.deadline ? fmtDateShort(g.deadline) : 'No deadline') + '</div></div>';
      if (isDone) html += '<div class="badge badge-green">✓ Done</div>';
      else html += '<button class="btn-icon" onclick="addFundsGoal(\'' + g.id + '\')" title="Add funds">+</button>';
      html += '</div>';
      html += '<div class="goal-amounts"><span class="goal-saved">' + sym + fmtMoney(g.saved) + '</span>';
      html += '<span class="goal-target">/ ' + sym + fmtMoney(g.target) + '</span></div>';
      html += '<div class="progress-bar"><div class="progress-fill' + (isDone ? ' green' : '') + '" style="width:' + pct + '%"></div></div>';
      html += '<div class="goal-footer"><span>' + pct + '% complete</span>';
      if (!isDone) html += '<span>' + sym + fmtMoney(remaining) + ' left</span>';
      html += '</div>';
      html += '<div class="goal-actions">';
      html += '<button class="btn btn-sm" onclick="addFundsGoal(\'' + g.id + '\')">+ Add Funds</button>';
      html += '<button class="btn btn-sm" onclick="editGoal(\'' + g.id + '\')">Edit</button>';
      html += '<button class="btn-icon danger" onclick="deleteGoal(\'' + g.id + '\')" title="Delete">🗑</button>';
      html += '</div></div>';
    }
    html += '</div>';
  }
  html += '</div>';

  c.innerHTML = html;
}

function openGoalModal(editId) {
  var g = editId ? Store.data.goals.find(function(x) { return x.id === editId; }) : null;
  var iconsHTML = SAVINGS_ICONS.map(function(ic, idx) {
    return '<div class="icon-pick' + (g && g.icon === ic ? ' selected' : (idx === 0 && !g ? ' selected' : '')) + '" onclick="pickGoalIcon(this,\'' + ic + '\')">' + ic + '</div>';
  }).join('');

  openModal(
    editId ? 'Edit Savings Goal' : 'New Savings Goal',
    '<div class="form-group"><label>Goal Name</label>' +
    '<input type="text" id="goal-name" class="form-input" placeholder="e.g. New Car, Emergency Fund, Vacation" value="' + (g ? esc(g.name) : '') + '"></div>' +
    '<div class="form-group"><label>Target Amount</label>' +
    '<input type="number" id="goal-target" class="form-input" placeholder="50000" value="' + (g ? g.target : '') + '"></div>' +
    '<div class="form-group"><label>Already Saved</label>' +
    '<input type="number" id="goal-saved" class="form-input" placeholder="0" value="' + (g ? g.saved : '0') + '"></div>' +
    '<div class="form-group"><label>Target Date (optional)</label>' +
    '<input type="date" id="goal-deadline" class="form-input" value="' + (g && g.deadline ? g.deadline : '') + '"></div>' +
    '<div class="form-group"><label>Choose Icon</label>' +
    '<div class="icon-picker" id="goal-icon-picker">' + iconsHTML + '</div>' +
    '<input type="hidden" id="goal-icon" value="' + (g ? g.icon : SAVINGS_ICONS[0]) + '">',
    '<button class="btn btn-ghost" onclick="closeModal()">Cancel</button>' +
    '<button class="btn btn-primary" onclick="saveGoal(' + (editId ? "'" + editId + "'" : 'null') + ')">Save Goal</button>'
  );
}

function pickGoalIcon(elem, ic) {
  document.querySelectorAll('.icon-pick').forEach(function(e) { e.classList.remove('selected'); });
  elem.classList.add('selected');
  $('goal-icon').value = ic;
}

function saveGoal(editId) {
  var name = $('goal-name').value.trim();
  var target = parseFloat($('goal-target').value);
  var saved = parseFloat($('goal-saved').value) || 0;
  var deadline = $('goal-deadline').value;
  var icon = $('goal-icon').value;
  if (!name) { toast("Enter a goal name", "error"); return; }
  if (!target || target <= 0) { toast("Enter a valid target amount", "error"); return; }
  if (editId) {
    var g = Store.data.goals.find(function(x) { return x.id === editId; });
    if (g) { g.name = name; g.target = target; g.saved = saved; g.deadline = deadline; g.icon = icon; }
  } else {
    Store.data.goals.push({ id: Store.uid(), name: name, target: target, saved: saved, deadline: deadline, icon: icon });
  }
  Store.save();
  closeModal();
  toast("Goal saved", "success");
  router();
}

function addFundsGoal(id) {
  var g = Store.data.goals.find(function(x) { return x.id === id; });
  if (!g) return;
  openModal(
    'Add Funds — ' + g.name,
    '<div class="form-group"><label>Current saved: ' + CURRENCIES[Store.data.settings.currency] + fmtMoney(g.saved) + ' / ' + CURRENCIES[Store.data.settings.currency] + fmtMoney(g.target) + '</label></div>' +
    '<div class="form-group"><label>Amount to Add</label>' +
    '<input type="number" id="goal-add-amount" class="form-input" placeholder="Enter amount" autofocus></div>' +
    '<div class="quick-amounts">' +
    '<button class="qa-btn" onclick="quickGoalAmount(500)">+500</button>' +
    '<button class="qa-btn" onclick="quickGoalAmount(1000)">+1K</button>' +
    '<button class="qa-btn" onclick="quickGoalAmount(5000)">+5K</button>' +
    '<button class="qa-btn" onclick="quickGoalAmount(10000)">+10K</button></div>',
    '<button class="btn btn-ghost" onclick="closeModal()">Cancel</button>' +
    '<button class="btn btn-primary" onclick="confirmAddFunds(\'' + id + '\')">Add Funds</button>'
  );
}

function quickGoalAmount(a) {
  var inp = $('goal-add-amount');
  var cur = parseFloat(inp.value) || 0;
  inp.value = cur + a;
}

function confirmAddFunds(id) {
  var amt = parseFloat($('goal-add-amount').value);
  if (!amt || amt <= 0) { toast("Enter a valid amount", "error"); return; }
  var g = Store.data.goals.find(function(x) { return x.id === id; });
  if (g) { g.saved += amt; Store.save(); toast("Funds added!", "success"); closeModal(); router(); }
}

function editGoal(id) { openGoalModal(id); }

function deleteGoal(id) {
  if (!confirm("Delete this savings goal?")) return;
  Store.data.goals = Store.data.goals.filter(function(g) { return g.id !== id; });
  Store.save();
  toast("Goal deleted", "info");
  router();
}

/* ===================== MOBILE BANKING ===================== */
function renderBanking(c) {
  var cur = Store.data.settings.currency;
  var sym = CURRENCIES[cur];
  var wallets = Store.data.wallets;
  var totalBal = wallets.reduce(function(s, w) { return s + (w.balance || 0); }, 0);
  var totalTxns = wallets.reduce(function(s, w) { return s + (w.txns ? w.txns.length : 0); }, 0);

  var walletStyles = {
    bkash: { gradient: 'linear-gradient(135deg,#E2136E,#d40e62)', logo: 'bKash', icon: '📲' },
    nagad: { gradient: 'linear-gradient(135deg,#EC1C24,#FF6B00)', logo: 'Nagad', icon: '💳' },
    rocket: { gradient: 'linear-gradient(135deg,#8B2C8B,#4A0E78)', logo: 'Rocket', icon: '🚀' }
  };

  var html = '<div class="kpi-row">';
  html += kpiCard("Total Balance", sym + fmtMoney(totalBal), "across all wallets", "💳", "accent");
  html += kpiCard("Total Transactions", totalTxns, "wallet transactions", "📋", "blue");
  html += kpiCard("Active Wallets", wallets.length, "mobile accounts", "📱", "green");
  html += '</div>';

  html += '<div class="panel"><div class="panel-head"><div class="panel-title">Mobile Wallets</div>';
  html += '<button class="btn btn-primary" onclick="openWalletModal()">+ Add Money</button></div>';

  html += '<div class="wallet-grid">';
  for (var i = 0; i < wallets.length; i++) {
    var w = wallets[i];
    var st = walletStyles[w.id] || { gradient: 'var(--bg-3)', logo: w.name, icon: '💳' };
    html += '<div class="wallet-card" style="background:' + st.gradient + '">';
    html += '<div class="wc-top"><div class="wc-brand"><span class="wc-icon">' + st.icon + '</span> ' + st.logo + '</div>';
    html += '<div class="wc-type">Mobile Wallet</div></div>';
    html += '<div class="wc-balance-label">Available Balance</div>';
    html += '<div class="wc-balance">' + sym + fmtMoney(w.balance || 0) + '</div>';
    html += '<div class="wc-actions">';
    html += '<button class="wc-btn" onclick="walletAction(\'' + w.id + '\',\'add\')">+ Add</button>';
    html += '<button class="wc-btn" onclick="walletAction(\'' + w.id + '\',\'send\')">Send</button>';
    html += '<button class="wc-btn" onclick="walletAction(\'' + w.id + '\',\'cashout\')">Cash Out</button>';
    html += '</div></div>';
  }
  html += '</div>';

  // Recent wallet transactions
  html += '<div class="panel-sub-title">Recent Wallet Transactions</div>';
  var allWTxns = [];
  wallets.forEach(function(w) {
    (w.txns || []).forEach(function(t) { allWTxns.push({ wallet: w.name, walletId: w.id, t: t }); });
  });
  allWTxns.sort(function(a, b) { return (b.t.date || '').localeCompare(a.t.date || ''); });
  if (allWTxns.length === 0) {
    html += '<div class="empty-state"><div class="empty-icon">📱</div>';
    html += '<div class="empty-title">No wallet transactions yet</div>';
    html += '<div class="empty-desc">Add money to your mobile wallets to start tracking.</div></div>';
  } else {
    html += '<div class="data-table"><table><thead><tr><th>Date</th><th>Wallet</th><th>Type</th><th>Details</th><th>Amount</th></tr></thead><tbody>';
    for (var j = 0; j < Math.min(20, allWTxns.length); j++) {
      var wt = allWTxns[j];
      var isOut = wt.t.type === 'send' || wt.t.type === 'cashout';
      html += '<tr><td>' + fmtDateShort(wt.t.date) + '</td><td>' + esc(wt.wallet) + '</td>';
      html += '<td><span class="badge ' + (isOut ? 'badge-red' : 'badge-green') + '">' + esc(wt.t.type) + '</span></td>';
      html += '<td>' + esc(wt.t.note || wt.t.type) + '</td>';
      html += '<td class="' + (isOut ? 't-red' : 't-green') + '">' + (isOut ? '-' : '+') + sym + fmtMoney(wt.t.amount) + '</td></tr>';
    }
    html += '</tbody></table></div>';
  }
  html += '</div>';

  c.innerHTML = html;
}

function walletAction(walletId, action) {
  var w = Store.data.wallets.find(function(x) { return x.id === walletId; });
  if (!w) return;
  var sym = CURRENCIES[Store.data.settings.currency];
  var titles = { add: 'Add Money', send: 'Send Money', cashout: 'Cash Out' };
  openModal(
    titles[action] + ' — ' + w.name,
    '<div class="form-group"><label>Current Balance: ' + sym + fmtMoney(w.balance || 0) + '</label></div>' +
    '<div class="form-group"><label>Amount</label>' +
    '<input type="number" id="wallet-amt" class="form-input" placeholder="Enter amount" autofocus></div>' +
    '<div class="form-group"><label>Note (optional)</label>' +
    '<input type="text" id="wallet-note" class="form-input" placeholder="e.g. Salary deposit, Payment to shop"></div>' +
    '<div class="quick-amounts">' +
    '<button class="qa-btn" onclick="quickWallet(500)">500</button>' +
    '<button class="qa-btn" onclick="quickWallet(1000)">1K</button>' +
    '<button class="qa-btn" onclick="quickWallet(2000)">2K</button>' +
    '<button class="qa-btn" onclick="quickWallet(5000)">5K</button></div>',
    '<button class="btn btn-ghost" onclick="closeModal()">Cancel</button>' +
    '<button class="btn btn-primary" onclick="confirmWalletAction(\'' + walletId + '\',\'' + action + '\')">Confirm</button>'
  );
}

function quickWallet(a) {
  $('wallet-amt').value = a;
}

function confirmWalletAction(walletId, action) {
  var amt = parseFloat($('wallet-amt').value);
  var note = $('wallet-note').value.trim();
  if (!amt || amt <= 0) { toast("Enter a valid amount", "error"); return; }
  var w = Store.data.wallets.find(function(x) { return x.id === walletId; });
  if (!w) return;
  if ((action === 'send' || action === 'cashout') && amt > (w.balance || 0)) {
    toast("Insufficient balance", "error"); return;
  }
  if (action === 'add') w.balance = (w.balance || 0) + amt;
  else w.balance = (w.balance || 0) - amt;
  if (!w.txns) w.txns = [];
  w.txns.push({ id: Store.uid(), date: todayStr(), type: action, amount: amt, note: note });
  Store.save();
  closeModal();
  toast("Transaction completed", "success");
  router();
}

function openWalletModal() {
  var opts = Store.data.wallets.map(function(w) {
    return '<option value="' + w.id + '">' + w.name + ' (Balance: ' + CURRENCIES[Store.data.settings.currency] + fmtMoney(w.balance || 0) + ')</option>';
  }).join('');
  openModal(
    'Add Money to Wallet',
    '<div class="form-group"><label>Select Wallet</label>' +
    '<select id="wallet-select" class="form-input">' + opts + '</select></div>' +
    '<div class="form-group"><label>Amount</label>' +
    '<input type="number" id="wallet-amt2" class="form-input" placeholder="Enter amount"></div>' +
    '<div class="form-group"><label>Note</label>' +
    '<input type="text" id="wallet-note2" class="form-input" placeholder="Source or note"></div>',
    '<button class="btn btn-ghost" onclick="closeModal()">Cancel</button>' +
    '<button class="btn btn-primary" onclick="confirmAddWalletMoney()">Add Money</button>'
  );
}

function confirmAddWalletMoney() {
  var wid = $('wallet-select').value;
  var amt = parseFloat($('wallet-amt2').value);
  var note = $('wallet-note2').value.trim();
  if (!amt || amt <= 0) { toast("Enter a valid amount", "error"); return; }
  var w = Store.data.wallets.find(function(x) { return x.id === wid; });
  if (w) {
    w.balance = (w.balance || 0) + amt;
    if (!w.txns) w.txns = [];
    w.txns.push({ id: Store.uid(), date: todayStr(), type: 'add', amount: amt, note: note });
    Store.save();
    closeModal();
    toast("Money added to " + w.name, "success");
    router();
  }
}

/* ===================== BILL REMINDERS ===================== */
function renderBills(c) {
  var cur = Store.data.settings.currency;
  var sym = CURRENCIES[cur];
  var bills = Store.data.bills || [];

  var dueThisWeek = Calc.billsDueThisWeek();
  var overdue = Calc.billsOverdue();
  var totalDue = Calc.billsTotalDue();

  var html = '<div class="kpi-row">';
  html += kpiCard("Total Due", sym + fmtMoney(totalDue), "all unpaid bills", "💳", "red");
  html += kpiCard("Overdue", overdue, "bills past due date", "⚠️", "yellow");
  html += kpiCard("Due This Week", dueThisWeek, "bills due soon", "📅", "accent");
  html += kpiCard("Total Bills", bills.length, "all tracked bills", "📋", "blue");
  html += '</div>';

  html += '<div class="panel"><div class="panel-head"><div class="panel-title">Bill Reminders</div>';
  html += '<button class="btn btn-primary" onclick="openBillModal()">+ Add Bill</button></div>';

  // Sort bills: overdue first, then by due date
  bills.sort(function(a, b) {
    var aStatus = billStatus(a);
    var bStatus = billStatus(b);
    var order = { overdue: 0, due_soon: 1, upcoming: 2, paid: 3 };
    if (order[aStatus] !== order[bStatus]) return order[aStatus] - order[bStatus];
    return (a.dueDate || '').localeCompare(b.dueDate || '');
  });

  if (bills.length === 0) {
    html += '<div class="empty-state"><div class="empty-icon">🔔</div>';
    html += '<div class="empty-title">No bills tracked yet</div>';
    html += '<div class="empty-desc">Add your utility, rent, subscription, and other recurring bills to get reminders before they are due.</div>';
    html += '<button class="btn btn-primary" onclick="openBillModal()">+ Add Your First Bill</button></div>';
  } else {
    html += '<div class="bills-grid">';
    for (var i = 0; i < bills.length; i++) {
      var b = bills[i];
      var cat = BILL_CATS.find(function(x) { return x.name === b.category; }) || BILL_CATS[BILL_CATS.length - 1];
      var status = billStatus(b);
      var statusInfo = {
        overdue: { cls: 'bill-overdue', label: 'Overdue', badge: 'badge-red' },
        due_soon: { cls: 'bill-due-soon', label: 'Due Soon', badge: 'badge-yellow' },
        upcoming: { cls: '', label: 'Upcoming', badge: 'badge-blue' },
        paid: { cls: 'bill-paid', label: 'Paid', badge: 'badge-green' }
      }[status];
      var days = b.paid ? 0 : daysUntil(b.dueDate);

      html += '<div class="bill-card ' + statusInfo.cls + '">';
      html += '<div class="bill-head"><div class="bill-cat-icon">' + cat.icon + '</div>';
      html += '<div class="bill-info"><div class="bill-name">' + esc(b.name) + '</div>';
      html += '<div class="bill-cat">' + esc(b.category) + (b.recurring ? ' · Recurring' : '') + '</div></div>';
      html += '<span class="badge ' + statusInfo.badge + '">' + statusInfo.label + '</span></div>';
      html += '<div class="bill-amount">' + sym + fmtMoney(b.amount) + '</div>';
      if (!b.paid) {
        html += '<div class="bill-due">Due: ' + fmtDateShort(b.dueDate);
        if (status === 'overdue') html += ' <span class="t-red">(' + Math.abs(days) + ' days overdue)</span>';
        else if (status === 'due_soon') html += ' <span class="t-yellow">(in ' + days + ' days)</span>';
        else html += ' (in ' + days + ' days)';
        html += '</div>';
      } else {
        html += '<div class="bill-due t-green">✓ Paid on ' + fmtDateShort(b.paidDate || b.dueDate) + '</div>';
      }
      html += '<div class="bill-actions">';
      if (!b.paid) html += '<button class="btn btn-sm btn-primary" onclick="markBillPaid(\'' + b.id + '\')">Mark Paid</button>';
      html += '<button class="btn btn-sm" onclick="editBill(\'' + b.id + '\')">Edit</button>';
      html += '<button class="btn-icon danger" onclick="deleteBill(\'' + b.id + '\')">🗑</button>';
      html += '</div></div>';
    }
    html += '</div>';
  }
  html += '</div>';

  c.innerHTML = html;
}

function billStatus(b) {
  if (b.paid) return 'paid';
  var days = daysUntil(b.dueDate);
  if (days < 0) return 'overdue';
  if (days <= 7) return 'due_soon';
  return 'upcoming';
}

function openBillModal(editId) {
  var b = editId ? Store.data.bills.find(function(x) { return x.id === editId; }) : null;
  var catOpts = BILL_CATS.map(function(c) {
    return '<option value="' + c.name + '"' + (b && b.category === c.name ? ' selected' : '') + '>' + c.icon + ' ' + c.name + '</option>';
  }).join('');
  openModal(
    editId ? 'Edit Bill' : 'Add Bill Reminder',
    '<div class="form-group"><label>Bill Name</label>' +
    '<input type="text" id="bill-name" class="form-input" placeholder="e.g. Electricity Bill, Netflix" value="' + (b ? esc(b.name) : '') + '"></div>' +
    '<div class="form-group"><label>Category</label>' +
    '<select id="bill-category" class="form-input">' + catOpts + '</select></div>' +
    '<div class="form-group"><label>Amount</label>' +
    '<input type="number" id="bill-amount" class="form-input" placeholder="1500" value="' + (b ? b.amount : '') + '"></div>' +
    '<div class="form-group"><label>Due Date</label>' +
    '<input type="date" id="bill-due" class="form-input" value="' + (b ? b.dueDate : todayStr()) + '"></div>' +
    '<div class="form-group"><label class="checkbox-label"><input type="checkbox" id="bill-recurring" ' + (b && b.recurring ? 'checked' : '') + '> Recurring monthly</label></div>',
    '<button class="btn btn-ghost" onclick="closeModal()">Cancel</button>' +
    '<button class="btn btn-primary" onclick="saveBill(' + (editId ? "'" + editId + "'" : 'null') + ')">Save Bill</button>'
  );
}

function saveBill(editId) {
  var name = $('bill-name').value.trim();
  var category = $('bill-category').value;
  var amount = parseFloat($('bill-amount').value);
  var dueDate = $('bill-due').value;
  var recurring = $('bill-recurring').checked;
  if (!name) { toast("Enter bill name", "error"); return; }
  if (!amount || amount <= 0) { toast("Enter valid amount", "error"); return; }
  if (!dueDate) { toast("Select due date", "error"); return; }
  if (editId) {
    var b = Store.data.bills.find(function(x) { return x.id === editId; });
    if (b) { b.name = name; b.category = category; b.amount = amount; b.dueDate = dueDate; b.recurring = recurring; }
  } else {
    Store.data.bills.push({ id: Store.uid(), name: name, category: category, amount: amount, dueDate: dueDate, recurring: recurring, paid: false });
  }
  Store.save();
  closeModal();
  toast("Bill saved", "success");
  router();
}

function markBillPaid(id) {
  var b = Store.data.bills.find(function(x) { return x.id === id; });
  if (!b) return;
  b.paid = true;
  b.paidDate = todayStr();
  // If recurring, create next month's bill
  if (b.recurring) {
    var nextDue = b.dueDate;
    var d = new Date(b.dueDate);
    d.setMonth(d.getMonth() + 1);
    nextDue = d.toISOString().slice(0, 10);
    Store.data.bills.push({ id: Store.uid(), name: b.name, category: b.category, amount: b.amount, dueDate: nextDue, recurring: true, paid: false });
  }
  Store.save();
  toast("Bill marked as paid" + (b.recurring ? " — next bill created" : ""), "success");
  router();
}

function editBill(id) { openBillModal(id); }

function deleteBill(id) {
  if (!confirm("Delete this bill?")) return;
  Store.data.bills = Store.data.bills.filter(function(b) { return b.id !== id; });
  Store.save();
  toast("Bill deleted", "info");
  router();
}

/* ===================== PEOPLE LEDGER ===================== */
function renderPeople(c) {
  var cur = Store.data.settings.currency;
  var sym = CURRENCIES[cur];
  var persons = Store.data.persons;
  var keys = Object.keys(persons);

  var summary = Calc.allPersonsSummary();
  var totalLent = Calc.totalLent();
  var totalBorrowed = Calc.totalBorrowed();
  var totalPaid = Calc.totalPaid();
  var totalReturned = Calc.totalReturned();
  var activeCount = Calc.personActiveCount();

  var html = '<div class="kpi-row">';
  html += kpiCard("Total People", keys.length, "in your ledger", "👥", "blue");
  html += kpiCard("Active Persons", activeCount, "with pending txns", "⚡", "yellow");
  html += kpiCard("You Lent", sym + fmtMoney(totalLent), "total lent out", "💸", "accent");
  html += kpiCard("You Borrowed", sym + fmtMoney(totalBorrowed), "total borrowed", "📥", "red");
  html += '</div>';

  html += '<div class="kpi-row">';
  html += kpiCard("Received Back", sym + fmtMoney(totalReturned), "repayments received", "✅", "green");
  html += kpiCard("You Paid Back", sym + fmtMoney(totalPaid), "repayments made", "💰", "purple");
  html += kpiCard("Net You're Owed", sym + fmtMoneySigned(totalLent - totalReturned, cur), "lent - returned", "⚖️", totalLent - totalReturned >= 0 ? "green" : "red");
  html += kpiCard("Net You Owe", sym + fmtMoneySigned(totalBorrowed - totalPaid, cur), "borrowed - paid", "⚖️", totalBorrowed - totalPaid >= 0 ? "red" : "green");
  html += '</div>';

  html += '<div class="panel"><div class="panel-head"><div class="panel-title">People Ledger</div>';
  html += '<div class="filter-inline"><input type="text" class="form-input" id="people-search" placeholder="🔍 Search people..." oninput="filterPeople()" style="width:240px"></div></div>';

  // Summary table
  html += '<div class="data-table people-table"><table id="people-table"><thead><tr>';
  html += '<th>Person</th><th>Status</th><th>Lent</th><th>Borrowed</th><th>Paid</th><th>Returned</th><th>Net Balance</th><th>Pending</th><th></th></tr></thead><tbody>';
  for (var i = 0; i < summary.length; i++) {
    var p = summary[i];
    var net = Calc.personNetBalance(p.key);
    var pending = Calc.personPending(p.key);
    html += '<tr class="person-row" data-name="' + esc(p.displayName).toLowerCase() + '" onclick="navigate(\'person\',\'' + p.key.replace(/'/g,"\\'") + '\')">';
    html += '<td><div class="person-cell"><div class="avatar ' + avatarColor(p.displayName) + '">' + initials(p.displayName) + '</div>';
    html += '<div><div class="p-name">' + esc(p.displayName) + '</div><div class="p-sub">' + esc(p.sl) + '</div></div></div></td>';
    html += '<td><span class="badge ' + (p.status === 'Active' ? 'badge-green' : 'badge-gray') + '">' + esc(p.status || 'Active') + '</span></td>';
    html += '<td class="t-accent">' + sym + fmtMoney(p.lent) + '</td>';
    html += '<td class="t-red">' + sym + fmtMoney(p.borrowed) + '</td>';
    html += '<td class="t-yellow">' + sym + fmtMoney(p.paid) + '</td>';
    html += '<td class="t-green">' + sym + fmtMoney(p.returned) + '</td>';
    var netCls = net > 0 ? 't-green' : (net < 0 ? 't-red' : 't-muted');
    html += '<td class="' + netCls + '"><strong>' + sym + fmtMoneySigned(net, cur) + '</strong></td>';
    html += '<td>' + (pending > 0 ? '<span class="badge badge-yellow">' + pending + ' pending</span>' : '<span class="t-muted">—</span>') + '</td>';
    html += '<td><button class="btn btn-sm" onclick="event.stopPropagation();navigate(\'person\',\'' + p.key.replace(/'/g,"\\'") + '\')">View</button></td>';
    html += '</tr>';
  }
  html += '</tbody></table></div>';
  html += '</div>';

  c.innerHTML = html;
}

function filterPeople() {
  var term = ($('people-search').value || '').toLowerCase();
  document.querySelectorAll('.person-row').forEach(function(row) {
    var name = row.getAttribute('data-name') || '';
    row.style.display = name.indexOf(term) >= 0 ? '' : 'none';
  });
}

/* ===================== PERSON DETAIL ===================== */
function renderPerson(c) {
  var cur = Store.data.settings.currency;
  var sym = CURRENCIES[cur];
  var key = State.params.id;
  var p = Store.data.persons[key];
  if (!p) {
    c.innerHTML = '<div class="empty-state"><div class="empty-icon">🔍</div><div class="empty-title">Person not found</div>';
    c.innerHTML += '<button class="btn btn-primary" onclick="navigate(\'people\')">← Back to People</button></div>';
    return;
  }

  var info = p.info || {};
  var txns = p.transactions || [];
  var net = Calc.personNetBalance(key);
  var lent = txns.filter(function(t) { return t.type === 'Lend'; }).reduce(function(s, t) { return s + (t.amount || 0); }, 0);
  var borrowed = txns.filter(function(t) { return t.type === 'Borrow'; }).reduce(function(s, t) { return s + (t.amount || 0); }, 0);
  var paid = txns.filter(function(t) { return t.type === 'Payment'; }).reduce(function(s, t) { return s + (t.amount || 0); }, 0);
  var returned = txns.filter(function(t) { return t.type === 'Return'; }).reduce(function(s, t) { return s + (t.amount || 0); }, 0);
  var pending = txns.filter(function(t) { return t.status === 'Pending'; }).length;

  var html = '<div class="person-header-card">';
  html += '<div class="ph-back"><button class="btn btn-ghost" onclick="navigate(\'people\')">← Back</button></div>';
  html += '<div class="ph-main"><div class="avatar avatar-lg ' + avatarColor(p.displayName) + '">' + initials(p.displayName) + '</div>';
  html += '<div class="ph-info"><div class="ph-name">' + esc(p.displayName) + '</div>';
  html += '<div class="ph-sl">' + esc(p.sl) + '</div>';
  html += '<span class="badge ' + (p.status === 'Active' ? 'badge-green' : 'badge-gray') + '">' + esc(p.status || 'Active') + '</span></div></div>';

  // Person info (editable)
  html += '<div class="ph-info-grid">';
  var infoFields = [
    { key: 'phone', label: 'Phone', icon: '📱' },
    { key: 'email', label: 'Email', icon: '✉️' },
    { key: 'address', label: 'Address', icon: '📍' },
    { key: 'relation', label: 'Relation', icon: '🤝' },
    { key: 'note', label: 'Notes', icon: '📝' }
  ];
  for (var fi = 0; fi < infoFields.length; fi++) {
    var f = infoFields[fi];
    var val = info[f.key] || '';
    html += '<div class="ph-info-item"><div class="phi-label">' + f.icon + ' ' + f.label + '</div>';
    html += '<input type="text" class="form-input phi-input" value="' + esc(val) + '" onchange="updatePersonInfo(\'' + encodeURIComponent(key) + '\',\'' + f.key + '\',this.value)" placeholder="Add ' + f.label + '"></div>';
  }
  html += '</div></div>';

  // KPI summary
  html += '<div class="kpi-row">';
  html += kpiCard("You Lent", sym + fmtMoney(lent), "total lent", "💸", "accent");
  html += kpiCard("You Borrowed", sym + fmtMoney(borrowed), "total borrowed", "📥", "red");
  html += kpiCard("Returned to You", sym + fmtMoney(returned), "repayments received", "✅", "green");
  html += kpiCard("You Paid Back", sym + fmtMoney(paid), "repayments made", "💰", "purple");
  html += '</div>';

  html += '<div class="kpi-row">';
  var netCls = net > 0 ? "green" : (net < 0 ? "red" : "blue");
  var netLabel = net > 0 ? "They owe you" : (net < 0 ? "You owe them" : "Settled");
  html += kpiCard("Net Balance", sym + fmtMoneySigned(net, cur), netLabel, "⚖️", netCls);
  html += kpiCard("Total Transactions", txns.length, "all records", "📋", "blue");
  html += kpiCard("Pending", pending, "unresolved items", "⏳", "yellow");
  html += '</div>';

  // Transactions table
  html += '<div class="panel"><div class="panel-head"><div class="panel-title">Transaction History</div>';
  html += '<button class="btn btn-primary" onclick="openPersonTxnModal(\'' + encodeURIComponent(key) + '\')">+ Add Transaction</button></div>';

  if (txns.length === 0) {
    html += '<div class="empty-state"><div class="empty-icon">📝</div><div class="empty-title">No transactions with this person</div></div>';
  } else {
    html += '<div class="data-table"><table><thead><tr><th>Date</th><th>Type</th><th>Description</th><th>Amount</th><th>Status</th><th></th></tr></thead><tbody>';
    for (var ti = 0; ti < txns.length; ti++) {
      var t = txns[ti];
      var typeBadge = {
        Lend: 'badge-accent', Borrow: 'badge-red', Payment: 'badge-purple', Return: 'badge-green'
      }[t.type] || 'badge-gray';
      html += '<tr><td>' + fmtDateShort(t.date) + '</td>';
      html += '<td><span class="badge ' + typeBadge + '">' + esc(t.type) + '</span></td>';
      html += '<td>' + esc(t.description || t.type) + '</td>';
      html += '<td class="t-accent">' + sym + fmtMoney(t.amount) + '</td>';
      html += '<td><span class="badge ' + (t.status === 'Completed' ? 'badge-green' : 'badge-yellow') + '">' + esc(t.status) + '</span></td>';
      html += '<td>';
      if (t.status === 'Pending') html += '<button class="btn btn-sm btn-primary" onclick="markPersonTxnDone(\'' + encodeURIComponent(key) + '\',' + ti + ')">Mark Done</button> ';
      html += '<button class="btn-icon danger" onclick="deletePersonTxn(\'' + encodeURIComponent(key) + '\',' + ti + ')">🗑</button>';
      html += '</td></tr>';
    }
    html += '</tbody></table></div>';
  }
  html += '</div>';

  c.innerHTML = html;
}

function updatePersonInfo(encodedKey, field, value) {
  var key = decodeURIComponent(encodedKey);
  var p = Store.data.persons[key];
  if (!p) return;
  if (!p.info) p.info = {};
  p.info[field] = value;
  Store.save();
  toast("Info updated", "success");
}

function openPersonTxnModal(encodedKey) {
  var key = decodeURIComponent(encodedKey);
  openModal(
    'Add Transaction',
    '<div class="form-group"><label>Type</label>' +
    '<select id="ptxn-type" class="form-input" onchange="switchPersonTxnType()">' +
    '<option value="Lend">Lend (I gave money)</option>' +
    '<option value="Borrow">Borrow (I took money)</option>' +
    '<option value="Payment">Payment (I repaid them)</option>' +
    '<option value="Return">Return (They repaid me)</option></select></div>' +
    '<div class="form-group"><label>Amount</label>' +
    '<input type="number" id="ptxn-amount" class="form-input" placeholder="Enter amount"></div>' +
    '<div class="form-group"><label>Date</label>' +
    '<input type="date" id="ptxn-date" class="form-input" value="' + todayStr() + '"></div>' +
    '<div class="form-group"><label>Description (optional)</label>' +
    '<input type="text" id="ptxn-desc" class="form-input" placeholder="What is this for?"></div>' +
    '<div class="form-group"><label>Status</label>' +
    '<select id="ptxn-status" class="form-input"><option value="Pending">Pending</option><option value="Completed">Completed</option></select></div>',
    '<button class="btn btn-ghost" onclick="closeModal()">Cancel</button>' +
    '<button class="btn btn-primary" onclick="savePersonTxn(\'' + encodeURIComponent(key) + '\')">Save Transaction</button>'
  );
}

function switchPersonTxnType() {
  var type = $('ptxn-type').value;
  var statusSel = $('ptxn-status');
  if (type === 'Payment' || type === 'Return') statusSel.value = 'Completed';
}

function savePersonTxn(encodedKey) {
  var key = decodeURIComponent(encodedKey);
  var p = Store.data.persons[key];
  if (!p) return;
  var type = $('ptxn-type').value;
  var amount = parseFloat($('ptxn-amount').value);
  var date = $('ptxn-date').value;
  var desc = $('ptxn-desc').value.trim();
  var status = $('ptxn-status').value;
  if (!amount || amount <= 0) { toast("Enter valid amount", "error"); return; }
  if (!p.transactions) p.transactions = [];
  p.transactions.push({ date: date, type: type, amount: amount, description: desc, status: status });
  Store.save();
  closeModal();
  toast("Transaction added", "success");
  router();
}

function markPersonTxnDone(encodedKey, idx) {
  var key = decodeURIComponent(encodedKey);
  var p = Store.data.persons[key];
  if (p && p.transactions && p.transactions[idx]) {
    p.transactions[idx].status = 'Completed';
    Store.save();
    toast("Marked as completed", "success");
    router();
  }
}

function deletePersonTxn(encodedKey, idx) {
  if (!confirm("Delete this transaction?")) return;
  var key = decodeURIComponent(encodedKey);
  var p = Store.data.persons[key];
  if (p && p.transactions) {
    p.transactions.splice(idx, 1);
    Store.save();
    toast("Transaction deleted", "info");
    router();
  }
}

/* ===================== SUMMARY ALL ===================== */
function renderSummary(c) {
  var cur = Store.data.settings.currency;
  var sym = CURRENCIES[cur];
  var summary = Calc.allPersonsSummary();
  var state = State;
  state.sortKey = state.sortKey || 'displayName';
  state.sortDir = state.sortDir || 'asc';

  // Sort the summary
  var sk = state.sortKey, sd = state.sortDir;
  summary.sort(function(a, b) {
    var av = a[sk], bv = b[sk];
    if (typeof av === 'string') av = av.toLowerCase();
    if (typeof bv === 'string') bv = bv.toLowerCase();
    if (av < bv) return sd === 'asc' ? -1 : 1;
    if (av > bv) return sd === 'asc' ? 1 : -1;
    return 0;
  });

  var totalLent = Calc.totalLent();
  var totalBorrowed = Calc.totalBorrowed();
  var totalPaid = Calc.totalPaid();
  var totalReturned = Calc.totalReturned();

  var html = '<div class="kpi-row">';
  html += kpiCard("Total People", summary.length, "in ledger", "👥", "blue");
  html += kpiCard("Total Lent", sym + fmtMoney(totalLent), "all-time", "💸", "accent");
  html += kpiCard("Total Borrowed", sym + fmtMoney(totalBorrowed), "all-time", "📥", "red");
  html += kpiCard("Total Returned", sym + fmtMoney(totalReturned), "received back", "✅", "green");
  html += '</div>';

  html += '<div class="kpi-row">';
  html += kpiCard("Total Paid Back", sym + fmtMoney(totalPaid), "repaid by you", "💰", "purple");
  var netOwed = totalLent - totalReturned;
  var netOwe = totalBorrowed - totalPaid;
  html += kpiCard("Net Receivable", sym + fmtMoneySigned(netOwed, cur), "you're owed (net)", "📈", netOwed >= 0 ? "green" : "red");
  html += kpiCard("Net Payable", sym + fmtMoneySigned(netOwe, cur), "you owe (net)", "📉", netOwe >= 0 ? "red" : "green");
  html += kpiCard("Net Position", sym + fmtMoneySigned(netOwed - netOwe, cur), "receivable - payable", "⚖️", netOwed - netOwe >= 0 ? "green" : "red");
  html += '</div>';

  html += '<div class="panel"><div class="panel-head"><div class="panel-title">Aggregate Summary — All People</div>';
  html += '<button class="btn btn-primary" onclick="exportSummaryCSV()">⬇ Export CSV</button></div>';

  html += '<div class="data-table"><table id="summary-table"><thead><tr>';
  var cols = [
    { key: 'displayName', label: 'Person' },
    { key: 'lent', label: 'Lent' },
    { key: 'borrowed', label: 'Borrowed' },
    { key: 'paid', label: 'Paid' },
    { key: 'returned', label: 'Returned' },
    { key: 'netBalance', label: 'Net Balance' },
    { key: 'txnCount', label: 'Txns' }
  ];
  for (var ci = 0; ci < cols.length; ci++) {
    var col = cols[ci];
    var arrow = state.sortKey === col.key ? (state.sortDir === 'asc' ? ' ↑' : ' ↓') : '';
    html += '<th class="sortable" onclick="sortSummary(\'' + col.key + '\')">' + col.label + arrow + '</th>';
  }
  html += '<th>Action</th></tr></thead><tbody>';

  for (var i = 0; i < summary.length; i++) {
    var p = summary[i];
    var net = p.lent + p.returned - p.borrowed - p.paid;
    p.netBalance = net;
    var netCls = net > 0 ? 't-green' : (net < 0 ? 't-red' : 't-muted');
    html += '<tr>';
    html += '<td><div class="person-cell"><div class="avatar ' + avatarColor(p.displayName) + '">' + initials(p.displayName) + '</div>';
    html += '<div><div class="p-name">' + esc(p.displayName) + '</div><div class="p-sub">' + esc(p.sl) + '</div></div></div></td>';
    html += '<td class="t-accent">' + sym + fmtMoney(p.lent) + '</td>';
    html += '<td class="t-red">' + sym + fmtMoney(p.borrowed) + '</td>';
    html += '<td class="t-yellow">' + sym + fmtMoney(p.paid) + '</td>';
    html += '<td class="t-green">' + sym + fmtMoney(p.returned) + '</td>';
    html += '<td class="' + netCls + '"><strong>' + sym + fmtMoneySigned(net, cur) + '</strong></td>';
    html += '<td>' + p.txnCount + '</td>';
    html += '<td><button class="btn btn-sm" onclick="navigate(\'person\',\'' + p.key.replace(/'/g,"\\'") + '\')">View</button></td>';
    html += '</tr>';
  }
  // Totals row
  html += '<tr class="totals-row"><td><strong>TOTAL</strong></td>';
  html += '<td class="t-accent"><strong>' + sym + fmtMoney(totalLent) + '</strong></td>';
  html += '<td class="t-red"><strong>' + sym + fmtMoney(totalBorrowed) + '</strong></td>';
  html += '<td class="t-yellow"><strong>' + sym + fmtMoney(totalPaid) + '</strong></td>';
  html += '<td class="t-green"><strong>' + sym + fmtMoney(totalReturned) + '</strong></td>';
  html += '<td><strong>' + sym + fmtMoneySigned(netOwed - netOwe, cur) + '</strong></td>';
  html += '<td><strong>' + summary.reduce(function(s, p) { return s + p.txnCount; }, 0) + '</strong></td>';
  html += '<td></td></tr>';
  html += '</tbody></table></div></div>';

  c.innerHTML = html;
}

function sortSummary(key) {
  if (State.sortKey === key) {
    State.sortDir = State.sortDir === 'asc' ? 'desc' : 'asc';
  } else {
    State.sortKey = key;
    State.sortDir = 'asc';
  }
  router();
}

function exportSummaryCSV() {
  var summary = Calc.allPersonsSummary();
  var rows = [['Person', 'SL', 'Lent', 'Borrowed', 'Paid', 'Returned', 'Net Balance', 'Transactions']];
  for (var i = 0; i < summary.length; i++) {
    var p = summary[i];
    var net = p.lent + p.returned - p.borrowed - p.paid;
    rows.push([p.displayName, p.sl, p.lent, p.borrowed, p.paid, p.returned, net, p.txnCount]);
  }
  rows.push([]);
  rows.push(['TOTAL', '', Calc.totalLent(), Calc.totalBorrowed(), Calc.totalPaid(), Calc.totalReturned(), Calc.totalLent() - Calc.totalReturned() - (Calc.totalBorrowed() - Calc.totalPaid()), '']);
  downloadCSV('gaga_summary_all.csv', rows);
  toast("Summary exported", "success");
}

/* ===================== AI ADVISOR ===================== */
function renderAI(c) {
  var html = '<div class="ai-layout">';
  html += '<div class="ai-main">';
  html += '<div class="ai-header"><div class="ai-avatar">✨</div>';
  html += '<div><div class="ai-title">GaGa AI Advisor</div>';
  html += '<div class="ai-sub">Your personal financial intelligence assistant</div></div></div>';

  html += '<div class="ai-chat" id="ai-chat">';
  html += '<div class="ai-msg bot"><div class="ai-msg-avatar">✨</div><div class="ai-msg-body">';
  html += 'Hello! I\'m your GaGa AI Advisor. I\'ve analyzed your financial data and here are my insights. You can also ask me questions about your finances.';
  html += '</div></div>';
  html += '</div>';

  html += '<div class="ai-input-area">';
  html += '<input type="text" id="ai-input" class="ai-input" placeholder="Ask about your finances..." onkeypress="if(event.key===\'Enter\')aiSend()">';
  html += '<button class="btn btn-primary" onclick="aiSend()">Send</button>';
  html += '</div>';
  html += '</div>';

  // Quick suggestions
  html += '<div class="ai-sidebar">';
  html += '<div class="ai-side-title">Quick Questions</div>';
  html += '<button class="ai-suggest" onclick="aiAsk(\'health\')">📊 How is my financial health?</button>';
  html += '<button class="ai-suggest" onclick="aiAsk(\'savings\')">💰 Am I saving enough?</button>';
  html += '<button class="ai-suggest" onclick="aiAsk(\'spending\')">💸 Where am I overspending?</button>';
  html += '<button class="ai-suggest" onclick="aiAsk(\'budget\')">📋 Budget analysis</button>';
  html += '<button class="ai-suggest" onclick="aiAsk(\'loans\')">💳 Loan summary</button>';
  html += '<button class="ai-suggest" onclick="aiAsk(\'goals\')">🎯 Savings goals progress</button>';
  html += '<button class="ai-suggest" onclick="aiAsk(\'bills\')">🔔 Upcoming bills</button>';
  html += '<button class="ai-suggest" onclick="aiAsk(\'tips\')">💡 General financial tips</button>';
  html += '<div class="ai-side-title" style="margin-top:24px">Live Insights</div>';
  html += '<div class="ai-insight-box" id="ai-live-insights"></div>';
  html += '</div>';
  html += '</div>';

  c.innerHTML = html;
  // Generate live insights after render
  setTimeout(function() { aiGenerateInsights(); }, 100);
}

function aiAddMsg(text, isBot) {
  var chat = $('ai-chat');
  if (!chat) return;
  var div = document.createElement('div');
  div.className = 'ai-msg ' + (isBot ? 'bot' : 'user');
  div.innerHTML = '<div class="ai-msg-avatar">' + (isBot ? '✨' : '🧑') + '</div><div class="ai-msg-body">' + text + '</div>';
  chat.appendChild(div);
  chat.scrollTop = chat.scrollHeight;
}

function aiSend() {
  var inp = $('ai-input');
  var q = inp.value.trim();
  if (!q) return;
  aiAddMsg(esc(q), false);
  inp.value = '';
  setTimeout(function() {
    var resp = aiRespond(q);
    aiAddMsg(resp, true);
  }, 400);
}

function aiAsk(topic) {
  var labels = {
    health: 'How is my financial health?',
    savings: 'Am I saving enough?',
    spending: 'Where am I overspending?',
    budget: 'Budget analysis',
    loans: 'Loan summary',
    goals: 'Savings goals progress',
    bills: 'Upcoming bills',
    tips: 'General financial tips'
  };
  aiAddMsg(esc(labels[topic] || topic), false);
  setTimeout(function() {
    var resp = aiRespondTopic(topic);
    aiAddMsg(resp, true);
  }, 400);
}

function aiRespond(q) {
  q = q.toLowerCase();
  if (q.indexOf('health') >= 0) return aiRespondTopic('health');
  if (q.indexOf('save') >= 0) return aiRespondTopic('savings');
  if (q.indexOf('spend') >= 0 || q.indexOf('overspend') >= 0) return aiRespondTopic('spending');
  if (q.indexOf('budget') >= 0) return aiRespondTopic('budget');
  if (q.indexOf('loan') >= 0) return aiRespondTopic('loans');
  if (q.indexOf('goal') >= 0) return aiRespondTopic('goals');
  if (q.indexOf('bill') >= 0) return aiRespondTopic('bills');
  if (q.indexOf('tip') >= 0 || q.indexOf('advice') >= 0) return aiRespondTopic('tips');
  if (q.indexOf('net worth') >= 0 || q.indexOf('networth') >= 0) {
    var nw = Calc.netWorth();
    return 'Your current net worth is <strong>' + CURRENCIES[Store.data.settings.currency] + fmtMoney(nw) + '</strong>. This includes your wallet balances, portfolio value, savings, and loans (owed to you minus owed by you). ' + (nw > 0 ? 'Great news — you\'re in positive territory! 📈' : 'Consider focusing on reducing debts to improve this. 📉');
  }
  if (q.indexOf('income') >= 0) {
    var inc = Calc.income();
    return 'Your total recorded income is <strong>' + CURRENCIES[Store.data.settings.currency] + fmtMoney(inc) + '</strong> across all transactions. ';
  }
  if (q.indexOf('expense') >= 0 || q.indexOf('expens') >= 0) {
    var exp = Calc.expense();
    return 'Your total recorded expenses are <strong>' + CURRENCIES[Store.data.settings.currency] + fmtMoney(exp) + '</strong>. Your top spending categories may reveal opportunities to cut back.';
  }
  return 'I can help you analyze your financial health, savings rate, spending patterns, budget adherence, loans, savings goals, and upcoming bills. Try clicking one of the quick questions on the right, or ask me about your net worth, income, or expenses!';
}

function aiRespondTopic(topic) {
  var cur = Store.data.settings.currency;
  var sym = CURRENCIES[cur];
  var score = Calc.healthScore();
  var inc = Calc.income();
  var exp = Calc.expense();
  var savings = Calc.netSavings();
  var budget = Store.data.settings.monthlyBudget;
  var monthExp = 0;
  var mTxns = Calc.monthTxns(monthKey(new Date()));
  for (var i = 0; i < mTxns.length; i++) if (mTxns[i].type === 'Expense') monthExp += mTxns[i].amount;

  switch(topic) {
    case 'health':
      var tips = [];
      if (score >= 80) tips.push('Excellent! Your financial health score is <strong>' + score + '/100</strong>. You\'re managing your finances very well. Keep up the great work!');
      else if (score >= 60) tips.push('Good progress! Your financial health score is <strong>' + score + '/100</strong>. There\'s room for improvement — focus on increasing your savings rate and staying within budget.');
      else if (score >= 40) tips.push('Your financial health score is <strong>' + score + '/100</strong>. Consider reducing expenses, building an emergency fund, and paying down debts.');
      else tips.push('Your financial health score is <strong>' + score + '/100</strong>. This needs attention. Start by tracking all expenses, creating a budget, and prioritizing debt repayment.');
      if (savings < 0) tips.push('⚠️ You\'re spending more than you earn. This is unsustainable — review your top expense categories immediately.');
      if (monthExp > budget) tips.push('⚠️ You\'ve exceeded your monthly budget of ' + sym + fmtMoney(budget) + ' by ' + sym + fmtMoney(monthExp - budget) + '.');
      return tips.join('<br><br>');

    case 'savings':
      var rate = inc > 0 ? Math.round((savings / inc) * 100) : 0;
      var msg = 'Your total savings are <strong>' + sym + fmtMoney(savings) + '</strong>, which is a <strong>' + rate + '% savings rate</strong>. ';
      if (rate >= 20) msg += 'Excellent! You\'re saving more than 20% of your income — this is the gold standard for financial health. 🏆';
      else if (rate >= 10) msg += 'Good! You\'re saving 10-20% of income. Aim for 20%+ to accelerate your financial goals. 💪';
      else if (rate > 0) msg += 'You\'re saving, but below 10%. Try to increase your savings rate by reducing non-essential spending. 📈';
      else msg += 'You\'re not currently saving. Start by setting aside even a small amount each month. Every bit counts! 🌱';
      var goalsTotal = Calc.savingsTargetsTotal();
      if (goalsTotal > 0) msg += '<br><br>You have savings goals totaling ' + sym + fmtMoney(goalsTotal) + ' and have saved ' + sym + fmtMoney(Calc.savingsGoalsTotal()) + ' (' + Math.round(Calc.savingsGoalsTotal()/goalsTotal*100) + '%).';
      return msg;

    case 'spending':
      var breakdown = Calc.catBreakdown();
      var topCats = breakdown.sort(function(a,b){ return b.amount - a.amount; }).slice(0, 5);
      if (topCats.length === 0) return 'No expense data yet. Start adding transactions to see your spending breakdown!';
      var msg = 'Your top spending categories are:<br><br>';
      for (var i = 0; i < topCats.length; i++) {
        msg += '• <strong>' + topCats[i].category + '</strong>: ' + sym + fmtMoney(topCats[i].amount) + ' (' + topCats[i].pct + '%)<br>';
      }
      msg += '<br>Total expenses: ' + sym + fmtMoney(exp) + '. ';
      var topCat = topCats[0];
      if (topCat.pct > 30) msg += 'Your highest category (' + topCat.category + ') takes ' + topCat.pct + '% of spending — consider if there\'s room to optimize.';
      else msg += 'Your spending is reasonably distributed across categories.';
      return msg;

    case 'budget':
      var pct = budget > 0 ? Math.round((monthExp / budget) * 100) : 0;
      var msg = 'Your monthly budget is <strong>' + sym + fmtMoney(budget) + '</strong>. So far this month you\'ve spent <strong>' + sym + fmtMoney(monthExp) + '</strong> (' + pct + '% of budget). ';
      if (pct > 100) msg += '⚠️ You\'re over budget by ' + sym + fmtMoney(monthExp - budget) + '! Review your spending and adjust.';
      else if (pct > 80) msg += 'You\'re close to your budget limit. Be careful with remaining spending this month.';
      else if (pct > 50) msg += 'You\'re on track. You have ' + sym + fmtMoney(budget - monthExp) + ' remaining this month.';
      else msg += 'Great budget management! You have plenty of room with ' + sym + fmtMoney(budget - monthExp) + ' remaining.';
      // Category budgets
      var catBudgets = Store.data.budgets || {};
      var catKeys = Object.keys(catBudgets).filter(function(k){ return catBudgets[k] > 0; });
      if (catKeys.length > 0) {
        msg += '<br><br>Category budget status:<br>';
        for (var ci = 0; ci < catKeys.length; ci++) {
          var cat = catKeys[ci];
          var catSpend = Calc.catExpense(cat);
          var catLimit = catBudgets[cat];
          var catPct = Math.round((catSpend / catLimit) * 100);
          var status = catPct > 100 ? '🔴' : (catPct > 80 ? '🟡' : '🟢');
          msg += status + ' ' + cat + ': ' + sym + fmtMoney(catSpend) + '/' + sym + fmtMoney(catLimit) + '<br>';
        }
      }
      return msg;

    case 'loans':
      var outstanding = Calc.loansOutstanding();
      var youOwe = Calc.youOwe();
      var youAreOwed = Calc.youAreOwed();
      var loans = Store.data.loans || [];
      var overdue = loans.filter(function(l) { return l.status !== 'settled' && daysUntil(l.dueDate) < 0; }).length;
      var msg = 'You have <strong>' + loans.length + '</strong> loans on record with <strong>' + sym + fmtMoney(outstanding) + '</strong> outstanding. ';
      msg += '<br>• You owe: ' + sym + fmtMoney(youOwe) + '<br>• You\'re owed: ' + sym + fmtMoney(youAreOwed);
      if (overdue > 0) msg += '<br><br>⚠️ ' + overdue + ' loan(s) are overdue! Consider settling these soon.';
      if (youOwe > youAreOwed) msg += '<br><br>Your net loan position is negative — you owe more than you\'re owed. Prioritize repayment.';
      else if (youAreOwed > 0) msg += '<br><br>Your net loan position is positive. Follow up on outstanding loans owed to you.';
      return msg;

    case 'goals':
      var goals = Store.data.goals || [];
      if (goals.length === 0) return 'You don\'t have any savings goals yet. Create one to start tracking progress toward your financial dreams!';
      var totalSaved = Calc.savingsGoalsTotal();
      var totalTarget = Calc.savingsTargetsTotal();
      var overallPct = totalTarget > 0 ? Math.round((totalSaved / totalTarget) * 100) : 0;
      var msg = 'You have <strong>' + goals.length + '</strong> savings goals. Overall progress: <strong>' + overallPct + '%</strong> (' + sym + fmtMoney(totalSaved) + ' of ' + sym + fmtMoney(totalTarget) + ').<br><br>';
      for (var i = 0; i < goals.length; i++) {
        var g = goals[i];
        var pct = g.target > 0 ? Math.round((g.saved / g.target) * 100) : 0;
        msg += '🎯 ' + g.name + ': ' + pct + '% (' + sym + fmtMoney(g.saved) + '/' + sym + fmtMoney(g.target) + ')';
        if (g.deadline) {
          var days = daysUntil(g.deadline);
          if (days >= 0) msg += ' — ' + days + ' days left';
          else if (pct < 100) msg += ' — ⚠️ overdue by ' + Math.abs(days) + ' days';
        }
        msg += '<br>';
      }
      return msg;

    case 'bills':
      var bills = Store.data.bills || [];
      if (bills.length === 0) return 'You don\'t have any bills tracked yet. Add your recurring bills to get reminders before they\'re due!';
      var dueSoon = Calc.billsDueThisWeek();
      var overdueB = Calc.billsOverdue();
      var totalDue = Calc.billsTotalDue();
      var msg = 'You have <strong>' + bills.length + '</strong> bills tracked. Total due: <strong>' + sym + fmtMoney(totalDue) + '</strong>.<br><br>';
      if (overdueB > 0) msg += '🔴 ' + overdueB + ' bill(s) are overdue!<br>';
      if (dueSoon > 0) msg += '🟡 ' + dueSoon + ' bill(s) due within 7 days<br>';
      var upcoming = bills.filter(function(b) { return !b.paid && daysUntil(b.dueDate) >= 0; }).sort(function(a,b){ return a.dueDate.localeCompare(b.dueDate); }).slice(0, 5);
      if (upcoming.length > 0) {
        msg += '<br>Next due bills:<br>';
        for (var i = 0; i < upcoming.length; i++) {
          msg += '• ' + upcoming[i].name + ' — ' + sym + fmtMoney(upcoming[i].amount) + ' due ' + fmtDateShort(upcoming[i].dueDate) + '<br>';
        }
      }
      return msg;

    case 'tips':
      var tips = [];
      tips.push('📊 <strong>Track everything:</strong> The foundation of good finance is knowing where your money goes. Log every transaction.');
      tips.push('💰 <strong>50/30/20 rule:</strong> Allocate ~50% to needs, 30% to wants, and 20% to savings/debt repayment.');
      tips.push('🚨 <strong>Emergency fund:</strong> Aim for 3-6 months of expenses in an easily accessible account.');
      tips.push('💳 <strong>Avoid high-interest debt:</strong> Pay off credit cards in full each month to avoid interest charges.');
      tips.push('📈 <strong>Invest early:</strong> Compound interest rewards those who start early, even with small amounts.');
      tips.push('🎯 <strong>Set SMART goals:</strong> Specific, Measurable, Achievable, Relevant, Time-bound financial goals.');
      tips.push('📝 <strong>Review monthly:</strong> Check your budget vs. actual spending at the end of each month.');
      tips.push('🤝 <strong>Track loans:</strong> Always document money lent or borrowed — use the People Ledger feature!');
      return tips.join('<br><br>');
  }
  return 'I\'m here to help with your financial questions!';
}

function aiGenerateInsights() {
  var box = $('ai-live-insights');
  if (!box) return;
  var cur = Store.data.settings.currency;
  var sym = CURRENCIES[cur];
  var score = Calc.healthScore();
  var insights = [];

  // Health score insight
  var scoreColor = score >= 70 ? 'green' : (score >= 50 ? 'yellow' : 'red');
  insights.push('<div class="ai-insight ' + scoreColor + '"><span class="ai-ins-num">' + score + '</span><span class="ai-ins-text">Health Score</span></div>');

  // Savings rate
  var inc = Calc.income(), savings = Calc.netSavings();
  var rate = inc > 0 ? Math.round((savings / inc) * 100) : 0;
  var rateColor = rate >= 20 ? 'green' : (rate >= 10 ? 'yellow' : 'red');
  insights.push('<div class="ai-insight ' + rateColor + '"><span class="ai-ins-num">' + rate + '%</span><span class="ai-ins-text">Savings Rate</span></div>');

  // Budget usage
  var budget = Store.data.settings.monthlyBudget;
  var monthExp = 0;
  var mTxns = Calc.monthTxns(monthKey(new Date()));
  for (var i = 0; i < mTxns.length; i++) if (mTxns[i].type === 'Expense') monthExp += mTxns[i].amount;
  var bPct = budget > 0 ? Math.round((monthExp / budget) * 100) : 0;
  var bColor = bPct > 100 ? 'red' : (bPct > 80 ? 'yellow' : 'green');
  insights.push('<div class="ai-insight ' + bColor + '"><span class="ai-ins-num">' + bPct + '%</span><span class="ai-ins-text">Budget Used</span></div>');

  // Net worth
  var nw = Calc.netWorth();
  var nwColor = nw > 0 ? 'green' : 'red';
  insights.push('<div class="ai-insight ' + nwColor + '"><span class="ai-ins-num">' + sym + fmtMoney(Math.abs(nw)) + '</span><span class="ai-ins-text">Net Worth</span></div>');

  box.innerHTML = insights.join('');
}

/* ===================== SETTINGS ===================== */
function renderSettings(c) {
  var s = Store.data.settings;
  var curOpts = Object.keys(CURRENCIES).map(function(code) {
    return '<option value="' + code + '"' + (s.currency === code ? ' selected' : '') + '>' + code + ' (' + CURRENCIES[code] + ')</option>';
  }).join('');

  var html = '<div class="settings-layout">';

  // Profile section
  html += '<div class="panel"><div class="panel-head"><div class="panel-title">👤 Profile</div></div>';
  html += '<div class="settings-grid">';
  html += '<div class="form-group"><label>Display Name</label><input type="text" id="set-name" class="form-input" value="' + esc(s.userName) + '"></div>';
  html += '<div class="form-group"><label>Initial / Avatar Letter</label><input type="text" id="set-initial" class="form-input" maxlength="2" value="' + esc(s.profileInitial) + '"></div>';
  html += '<div class="form-group"><label>Email</label><input type="email" id="set-email" class="form-input" value="' + esc(s.email) + '" placeholder="you@example.com"></div>';
  html += '<div class="form-group"><label>Phone</label><input type="text" id="set-phone" class="form-input" value="' + esc(s.phone) + '" placeholder="+880..."></div>';
  html += '<div class="form-group" style="grid-column:span 2"><label>Bio</label><textarea id="set-bio" class="form-input" rows="2" placeholder="A short bio about you">' + esc(s.bio) + '</textarea></div>';
  html += '</div>';
  html += '<div style="margin-top:16px"><button class="btn btn-primary" onclick="saveProfile()">Save Profile</button></div>';
  html += '</div>';

  // Preferences
  html += '<div class="panel"><div class="panel-head"><div class="panel-title">⚙️ Preferences</div></div>';
  html += '<div class="settings-grid">';
  html += '<div class="form-group"><label>Currency</label><select id="set-currency" class="form-input" onchange="saveCurrency()">' + curOpts + '</select></div>';
  html += '<div class="form-group"><label>Monthly Budget</label><input type="number" id="set-budget" class="form-input" value="' + s.monthlyBudget + '" onchange="saveMonthlyBudget()"></div>';
  html += '</div>';
  html += '<div style="margin-top:16px;font-size:13px;color:var(--text-muted)">Currency changes apply instantly across the app. Budget changes update your dashboard.</div>';
  html += '</div>';

  // Data Management
  html += '<div class="panel"><div class="panel-head"><div class="panel-title">💾 Data Management</div></div>';
  html += '<div class="info-list">';
  html += '<div class="info-item"><div class="info-icon">📤</div><div class="info-content"><div class="info-title">Export All Data</div><div class="info-desc">Download all your financial data as a JSON backup file.</div><button class="btn btn-sm" onclick="exportAllData()">Export JSON</button></div></div>';
  html += '<div class="info-item"><div class="info-icon">📥</div><div class="info-content"><div class="info-title">Import Data</div><div class="info-desc">Restore from a previously exported JSON backup.</div><input type="file" id="import-file" accept=".json" style="display:none" onchange="importData(event)"><button class="btn btn-sm" onclick="$(\'import-file\').click()">Choose File</button></div></div>';
  html += '<div class="info-item"><div class="info-icon">📊</div><div class="info-content"><div class="info-title">Export Transactions CSV</div><div class="info-desc">Download all transactions as a spreadsheet.</div><button class="btn btn-sm" onclick="exportTxnCSV()">Export CSV</button></div></div>';
  html += '<div class="info-item"><div class="info-icon">🔄</div><div class="info-content"><div class="info-title">Reset to Excel Data</div><div class="info-desc">Restore all person ledger data from the original Excel file. This will not affect your transactions, budgets, or other data.</div><button class="btn btn-sm" onclick="resetPersonData()">Reset People Data</button></div></div>';
  html += '<div class="info-item"><div class="info-icon">🗑️</div><div class="info-content"><div class="info-title">Reset All Data</div><div class="info-desc">⚠️ Permanently delete all data and start fresh. This cannot be undone.</div><button class="btn btn-sm btn-danger" onclick="resetAllData()">Reset Everything</button></div></div>';
  html += '</div>';
  html += '</div>';

  // About
  html += '<div class="panel"><div class="panel-head"><div class="panel-title">ℹ️ About</div></div>';
  html += '<div class="about-box">';
  html += '<div class="about-logo">G</div>';
  html += '<div class="about-name">GaGa Wallet</div>';
  html += '<div class="about-sub">Smart Finance Hub — Personal Finance Tracker</div>';
  html += '<div class="about-ver">Version 2.0 · Built with vanilla JS</div>';
  html += '<div class="about-desc">A complete personal finance management application converted from a Microsoft Excel workbook into a modern, real-time web application. All data is stored locally in your browser — nothing is sent to any server.</div>';
  html += '<div class="about-features">✓ Transactions &nbsp;✓ Budgets &nbsp;✓ Loans &nbsp;✓ Markets &nbsp;✓ Savings Goals &nbsp;✓ Mobile Banking &nbsp;✓ Bills &nbsp;✓ People Ledger &nbsp;✓ AI Advisor</div>';
  html += '</div></div>';

  html += '</div>';

  c.innerHTML = html;
}

function saveProfile() {
  Store.data.settings.userName = $('set-name').value.trim() || 'User';
  Store.data.settings.profileInitial = ($('set-initial').value.trim() || 'U').charAt(0).toUpperCase();
  Store.data.settings.email = $('set-email').value.trim();
  Store.data.settings.phone = $('set-phone').value.trim();
  Store.data.settings.bio = $('set-bio').value.trim();
  Store.save();
  updateUserChip();
  toast("Profile saved", "success");
}

function saveCurrency() {
  Store.data.settings.currency = $('set-currency').value;
  Store.save();
  toast("Currency updated", "success");
  router();
}

function saveMonthlyBudget() {
  Store.data.settings.monthlyBudget = parseFloat($('set-budget').value) || 0;
  Store.save();
  toast("Budget updated", "success");
}

function exportAllData() {
  var blob = new Blob([JSON.stringify(Store.data, null, 2)], { type: 'application/json' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'gaga_wallet_backup_' + todayStr() + '.json';
  a.click();
  toast("Data exported", "success");
}

function importData(event) {
  var file = event.target.files[0];
  if (!file) return;
  var reader = new FileReader();
  reader.onload = function(e) {
    try {
      var data = JSON.parse(e.target.result);
      Store.data = data;
      Store.save();
      toast("Data imported successfully", "success");
      router();
    } catch(err) {
      toast("Invalid backup file", "error");
    }
  };
  reader.readAsText(file);
}

function resetPersonData() {
  if (!confirm("Reset person ledger data from the original Excel? Your transactions and other data will be preserved.")) return;
  Store.data.persons = {};
  var defaults = Store.defaults();
  Store.data.persons = defaults.persons;
  Store.save();
  toast("People data reset to Excel", "success");
  router();
}

function resetAllData() {
  if (!confirm("⚠️ This will permanently delete ALL data and start fresh. This cannot be undone. Are you sure?")) return;
  if (!confirm("Final confirmation: Delete everything?")) return;
  Store.reset();
  toast("All data reset", "info");
  router();
}

/* ===================== INSTRUCTIONS ===================== */
function renderInstructions(c) {
  var features = [
    { icon: '📊', title: 'Dashboard', desc: 'Your financial command center showing key metrics at a glance: net worth, total income, expenses, savings, wallet balances, portfolio value, loans outstanding, and bills due. The 6-month bar chart visualizes income vs expenses trends, the doughnut chart breaks down spending by category, and the health score ring gives you a 0-100 financial wellness rating based on savings rate, budget adherence, debt levels, and goal progress.' },
    { icon: '🧾', title: 'Transactions', desc: 'Record all your income and expenses with categories, dates, and notes. Filter by type, category, or month. Search by description. Each transaction updates all calculations in real-time across the entire app. Export your transaction history to CSV for external use. Quick-amount buttons speed up data entry.' },
    { icon: '📅', title: 'Budget Tracker', desc: 'Set an overall monthly budget and individual category limits. The tracker shows progress bars for each category with color-coded status (green for on-track, yellow for approaching limit, red for over budget). Adjust category limits inline without opening a modal. Your budget usage feeds into the health score calculation.' },
    { icon: '💳', title: 'Loans & Borrow', desc: 'Track money you\'ve lent to others and money you\'ve borrowed. Switch between "I Lent" and "I Borrowed" tabs. Record repayments, mark loans as settled, and track due dates. Overdue loans are flagged with warning badges and counted in the navigation badge. Each loan\'s outstanding balance is calculated automatically.' },
    { icon: '📈', title: 'Markets', desc: 'Track your investment portfolio across stocks, cryptocurrencies, forex, and commodities. Add assets with buy price and current price to see unrealized gains/losses. Update current prices to reflect market changes. The portfolio value, cost basis, and return percentage feed into your net worth calculation.' },
    { icon: '🎯', title: 'Savings Goals', desc: 'Create multiple savings goals with target amounts, deadlines, and custom icons. Track progress with visual progress bars. Add funds incrementally as you save. Goals that reach 100% are marked as complete. The overall progress across all goals is shown on the dashboard.' },
    { icon: '📱', title: 'Mobile Banking', desc: 'Manage your bKash, Nagad, and Rocket mobile wallet balances. Add money, send money, and cash out — all transactions are logged. Each wallet card shows the current balance and recent transactions. The total across all wallets contributes to your net worth.' },
    { icon: '🔔', title: 'Bill Reminders', desc: 'Never miss a payment deadline. Add bills with categories, amounts, and due dates. Bills are automatically sorted by urgency: overdue first, then due soon, then upcoming. Recurring bills automatically generate the next month\'s bill when marked as paid. The navigation badge shows the count of due bills.' },
    { icon: '👥', title: 'People Ledger', desc: 'Manage all your lending and borrowing relationships in one place. This data was imported from your Excel workbook with 100 people, each having lend, borrow, and payment transactions. Search and filter people, view aggregate statistics, and click any person to see their detailed transaction history and add new transactions.' },
    { icon: '📋', title: 'Summary All', desc: 'A comprehensive aggregate table showing all people with their lent, borrowed, paid, returned amounts, and net balances. Sort by any column by clicking the header. The totals row shows your overall lending position. Export the complete summary to CSV for accounting or tax purposes.' },
    { icon: '✨', title: 'AI Advisor', desc: 'Your personal financial intelligence assistant. Ask questions about your financial health, savings rate, spending patterns, budget adherence, loans, savings goals, and upcoming bills. The advisor analyzes your real data and provides personalized insights and recommendations. Live insight cards show your key metrics at a glance.' },
    { icon: '⚙️', title: 'Settings', desc: 'Customize your experience: change your display name and avatar, select from 10 currencies, set your monthly budget, export all data as JSON backup, import from a previous backup, export transactions as CSV, reset person data from the original Excel, or completely reset all data. All data is stored locally in your browser.' }
  ];

  var html = '<div class="instructions-layout">';

  // Hero
  html += '<div class="instr-hero">';
  html += '<div class="instr-hero-logo">G</div>';
  html += '<div class="instr-hero-title">GaGa Wallet</div>';
  html += '<div class="instr-hero-sub">Smart Finance Hub — Complete User Guide</div>';
  html += '<div class="instr-hero-desc">Welcome to GaGa Wallet, your all-in-one personal finance management application. This guide walks you through every feature to help you take control of your financial life. All data is stored locally in your browser — your financial information never leaves your device.</div>';
  html += '</div>';

  // Getting Started
  html += '<div class="panel"><div class="panel-head"><div class="panel-title">🚀 Getting Started</div></div>';
  html += '<div class="info-list">';
  html += '<div class="info-item"><div class="info-icon">1️⃣</div><div class="info-content"><div class="info-title">Set Up Your Profile</div><div class="info-desc">Go to Settings to set your display name, choose your currency, and set your monthly budget. This personalizes the app and ensures all amounts display correctly.</div></div></div>';
  html += '<div class="info-item"><div class="info-icon">2️⃣</div><div class="info-content"><div class="info-title">Add Transactions</div><div class="info-desc">Start recording your income and expenses in the Transactions section. Categorize each entry to get meaningful spending insights. Every transaction updates your dashboard in real-time.</div></div></div>';
  html += '<div class="info-item"><div class="info-icon">3️⃣</div><div class="info-content"><div class="info-title">Create Budgets</div><div class="info-desc">Set category-level budgets in the Budget Tracker to monitor spending limits. The app will alert you when you approach or exceed your limits.</div></div></div>';
  html += '<div class="info-item"><div class="info-icon">4️⃣</div><div class="info-content"><div class="info-title">Set Savings Goals</div><div class="info-desc">Define what you\'re saving for — a car, emergency fund, vacation — and track your progress over time. Add funds as you save toward each goal.</div></div></div>';
  html += '<div class="info-item"><div class="info-icon">5️⃣</div><div class="info-content"><div class="info-title">Ask the AI Advisor</div><div class="info-desc">Visit the AI Advisor for personalized insights based on your data. Ask about your financial health, spending patterns, or get general financial tips.</div></div></div>';
  html += '</div></div>';

  // Features
  html += '<div class="panel"><div class="panel-head"><div class="panel-title">📦 Feature Guide</div></div>';
  html += '<div class="features-grid">';
  for (var i = 0; i < features.length; i++) {
    var f = features[i];
    html += '<div class="feature-card">';
    html += '<div class="feature-icon">' + f.icon + '</div>';
    html += '<div class="feature-title">' + f.title + '</div>';
    html += '<div class="feature-desc">' + f.desc + '</div>';
    html += '</div>';
  }
  html += '</div></div>';

  // Data & Privacy
  html += '<div class="panel"><div class="panel-head"><div class="panel-title">🔒 Data & Privacy</div></div>';
  html += '<div class="info-list">';
  html += '<div class="info-item"><div class="info-icon">💾</div><div class="info-content"><div class="info-title">Local Storage</div><div class="info-desc">All your financial data is stored in your browser\'s local storage. No data is transmitted to any server. This means your information is private and only accessible from this browser on this device.</div></div></div>';
  html += '<div class="info-item"><div class="info-icon">📤</div><div class="info-content"><div class="info-title">Regular Backups</div><div class="info-desc">Use Settings → Export All Data to create a JSON backup file. Store this file safely. If you clear your browser data or switch devices, you can import this backup to restore everything.</div></div></div>';
  html += '<div class="info-item"><div class="info-icon">🔄</div><div class="info-content"><div class="info-title">Excel Data Import</div><div class="info-desc">The People Ledger was pre-loaded with data extracted from your original Excel workbook (GaGa-Personal_Finance.xlsx) containing 100 people with lending and borrowing records. You can reset this data anytime from Settings.</div></div></div>';
  html += '<div class="info-item"><div class="info-icon">⚠️</div><div class="info-content"><div class="info-title">Clearing Browser Data</div><div class="info-desc">Be aware that clearing your browser\'s cache/local storage will erase all app data. Always export a backup before clearing browser data or using private/incognito mode.</div></div></div>';
  html += '</div></div>';

  // Keyboard & Tips
  html += '<div class="panel"><div class="panel-head"><div class="panel-title">⌨️ Tips & Shortcuts</div></div>';
  html += '<div class="info-list">';
  html += '<div class="info-item"><div class="info-icon">🔍</div><div class="info-content"><div class="info-title">Global Search</div><div class="info-desc">Use the search bar in the top bar to search across transactions, bills, and people. The search filters results as you type.</div></div></div>';
  html += '<div class="info-item"><div class="info-icon">📱</div><div class="info-content"><div class="info-title">Mobile Friendly</div><div class="info-desc">The app is fully responsive. On mobile devices, the sidebar collapses and a bottom navigation bar appears for easy access to key sections.</div></div></div>';
  html += '<div class="info-item"><div class="info-icon">⬇️</div><div class="info-content"><div class="info-title">CSV Export</div><div class="info-desc">Export transactions and the people summary to CSV format, which can be opened in Excel, Google Sheets, or any spreadsheet application.</div></div></div>';
  html += '<div class="info-item"><div class="info-icon">🎨</div><div class="info-content"><div class="info-title">Real-Time Updates</div><div class="info-desc">Every change you make — adding a transaction, updating a budget, marking a bill paid — instantly updates all calculations, charts, and the dashboard. No refresh needed.</div></div></div>';
  html += '</div></div>';

  html += '</div>';
  c.innerHTML = html;
}

/* ===================== INIT & EVENT LISTENERS ===================== */
function updateUserChip() {
  var s = Store.data.settings;
  var av = $('user-avatar');
  var un = $('user-name');
  if (av) av.textContent = s.profileInitial || (s.userName || 'U').charAt(0).toUpperCase();
  if (un) un.textContent = s.userName || 'User';
}

function updateNavBadges() {
  // Loans overdue badge
  var loansBadge = $('nav-loans-badge');
  if (loansBadge) {
    var overdueLoans = (Store.data.loans || []).filter(function(l) {
      return l.status !== 'settled' && daysUntil(l.dueDate) < 0;
    }).length;
    loansBadge.textContent = overdueLoans > 0 ? overdueLoans : '';
    loansBadge.style.display = overdueLoans > 0 ? '' : 'none';
  }
  // Bills due badge
  var billsBadge = $('nav-bills-badge');
  if (billsBadge) {
    var dueBills = (Store.data.bills || []).filter(function(b) {
      return !b.paid && daysUntil(b.dueDate) <= 7;
    }).length;
    billsBadge.textContent = dueBills > 0 ? dueBills : '';
    billsBadge.style.display = dueBills > 0 ? '' : 'none';
  }
}

function globalSearch(term) {
  term = (term || '').toLowerCase().trim();
  if (!term) return;
  // Search transactions
  var txnMatches = Store.data.transactions.filter(function(t) {
    return (t.description || '').toLowerCase().indexOf(term) >= 0 ||
           (t.category || '').toLowerCase().indexOf(term) >= 0;
  });
  // Search bills
  var billMatches = (Store.data.bills || []).filter(function(b) {
    return (b.name || '').toLowerCase().indexOf(term) >= 0 ||
           (b.category || '').toLowerCase().indexOf(term) >= 0;
  });
  // Search people
  var personMatches = [];
  var persons = Store.data.persons;
  for (var k in persons) {
    if ((persons[k].displayName || '').toLowerCase().indexOf(term) >= 0) {
      personMatches.push({ key: k, name: persons[k].displayName });
    }
  }

  var results = '<div class="search-results-panel">';
  results += '<div class="search-results-head">Search Results for "' + esc(term) + '"</div>';

  if (txnMatches.length > 0) {
    results += '<div class="sr-section"><div class="sr-section-title">Transactions (' + txnMatches.length + ')</div>';
    for (var i = 0; i < Math.min(5, txnMatches.length); i++) {
      var t = txnMatches[i];
      results += '<div class="sr-item" onclick="navigate(\'transactions\')"><span class="sr-icon">🧾</span>' + esc(t.description || t.category) + ' — ' + fmtMoney(t.amount) + '</div>';
    }
    if (txnMatches.length > 5) results += '<div class="sr-more">+' + (txnMatches.length - 5) + ' more in Transactions</div>';
    results += '</div>';
  }

  if (billMatches.length > 0) {
    results += '<div class="sr-section"><div class="sr-section-title">Bills (' + billMatches.length + ')</div>';
    for (var j = 0; j < Math.min(5, billMatches.length); j++) {
      var b = billMatches[j];
      results += '<div class="sr-item" onclick="navigate(\'bills\')"><span class="sr-icon">🔔</span>' + esc(b.name) + ' — ' + fmtMoney(b.amount) + '</div>';
    }
    results += '</div>';
  }

  if (personMatches.length > 0) {
    results += '<div class="sr-section"><div class="sr-section-title">People (' + personMatches.length + ')</div>';
    for (var m = 0; m < Math.min(5, personMatches.length); m++) {
      var pm = personMatches[m];
      results += '<div class="sr-item" onclick="navigate(\'person\',\'' + pm.key + '\')"><span class="sr-icon">👤</span>' + esc(pm.name) + '</div>';
    }
    if (personMatches.length > 5) results += '<div class="sr-more">+' + (personMatches.length - 5) + ' more in People</div>';
    results += '</div>';
  }

  if (txnMatches.length === 0 && billMatches.length === 0 && personMatches.length === 0) {
    results += '<div class="sr-empty">No results found for "' + esc(term) + '"</div>';
  }

  results += '</div>';

  var content = $('app-content');
  content.innerHTML = results;
  $('topbar-title').textContent = 'Search: ' + term;
  document.querySelectorAll('.nav-item, .mn-item').forEach(function(n) {
    n.classList.remove('active');
  });
}

var searchTimer = null;
function setupSearch() {
  var inp = $('global-search');
  if (!inp) return;
  inp.addEventListener('input', function() {
    var term = this.value.trim();
    if (searchTimer) clearTimeout(searchTimer);
    if (term.length >= 2) {
      searchTimer = setTimeout(function() { globalSearch(term); }, 350);
    } else if (term.length === 0) {
      // Return to current route
      router();
    }
  });
}

function setupThemeToggle() {
  var btn = $('theme-toggle');
  if (!btn) return;
  var saved = localStorage.getItem('gaga_theme');
  if (saved === 'light') {
    document.body.classList.add('light-theme');
    btn.textContent = '🌙';
  }
  btn.addEventListener('click', function() {
    document.body.classList.toggle('light-theme');
    var isLight = document.body.classList.contains('light-theme');
    btn.textContent = isLight ? '🌙' : '☀️';
    localStorage.setItem('gaga_theme', isLight ? 'light' : 'dark');
    toast(isLight ? 'Light theme' : 'Dark theme', 'info');
    setTimeout(router, 100);
  });
}

function setupNotifications() {
  var btn = $('notif-btn');
  if (!btn) return;
  btn.addEventListener('click', function() {
    var alerts = [];
    var cur = Store.data.settings.currency;
    var sym = CURRENCIES[cur];

    // Overdue bills
    var overdueBills = (Store.data.bills || []).filter(function(b) { return !b.paid && daysUntil(b.dueDate) < 0; });
    for (var i = 0; i < overdueBills.length; i++) {
      alerts.push('🔴 ' + overdueBills[i].name + ' is overdue (' + sym + fmtMoney(overdueBills[i].amount) + ')');
    }
    // Due soon bills
    var dueSoon = (Store.data.bills || []).filter(function(b) { return !b.paid && daysUntil(b.dueDate) >= 0 && daysUntil(b.dueDate) <= 7; });
    for (var j = 0; j < dueSoon.length; j++) {
      alerts.push('🟡 ' + dueSoon[j].name + ' due in ' + daysUntil(dueSoon[j].dueDate) + ' day(s)');
    }
    // Overdue loans
    var overdueLoans = (Store.data.loans || []).filter(function(l) { return l.status !== 'settled' && daysUntil(l.dueDate) < 0; });
    for (var k = 0; k < overdueLoans.length; k++) {
      alerts.push('🔴 Loan: ' + overdueLoans[k].person + ' is overdue');
    }
    // Budget warnings
    var budget = Store.data.settings.monthlyBudget;
    var monthExp = 0;
    var mTxns = Calc.monthTxns(monthKey(new Date()));
    for (var mi = 0; mi < mTxns.length; mi++) if (mTxns[mi].type === 'Expense') monthExp += mTxns[mi].amount;
    if (monthExp > budget) {
      alerts.push('🔴 You\'re over budget by ' + sym + fmtMoney(monthExp - budget));
    }

    if (alerts.length === 0) {
      alerts.push('✅ All clear! No alerts at this time.');
    }

    openModal(
      'Notifications (' + alerts.length + ')',
      '<div class="notif-list">' + alerts.map(function(a) { return '<div class="notif-item">' + a + '</div>'; }).join('') + '</div>',
      '<button class="btn btn-primary" onclick="closeModal()">Close</button>'
    );
  });
}

function init() {
  // Load store
  Store.load();

  // Setup event listeners
  // Sidebar nav clicks
  document.querySelectorAll('.nav-item').forEach(function(item) {
    item.addEventListener('click', function() {
      var route = this.getAttribute('data-route');
      if (route) navigate(route);
    });
  });

  // Mobile bottom nav clicks
  document.querySelectorAll('.mn-item').forEach(function(item) {
    item.addEventListener('click', function() {
      var route = this.getAttribute('data-route');
      if (route) navigate(route);
    });
  });

  // Mobile menu toggle
  var menuToggle = $('menu-toggle');
  if (menuToggle) {
    menuToggle.addEventListener('click', function() {
      $('sidebar').classList.toggle('open');
    });
  }

  // Modal overlay click to close
  var overlay = $('modal-overlay');
  if (overlay) {
    overlay.addEventListener('click', function(e) {
      if (e.target === overlay) closeModal();
    });
  }

  // Escape key to close modal
  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') closeModal();
  });

  // User chip click -> settings
  var chip = $('user-chip');
  if (chip) {
    chip.addEventListener('click', function() { navigate('settings'); });
  }

  // Setup search, theme, notifications
  setupSearch();
  setupThemeToggle();
  setupNotifications();

  // Update user chip
  updateUserChip();

  // Hash change listener
  window.addEventListener('hashchange', function() {
    router();
    updateUserChip();
    updateNavBadges();
  });

  // Initial route
  router();
  updateNavBadges();
}

// Start the app when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
