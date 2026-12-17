import { useEffect, useState } from "react";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

function App() {
  const [token, setToken] = useState(localStorage.getItem("token") || "");
  const [authMode, setAuthMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [expenses, setExpenses] = useState([]);
  const [summary, setSummary] = useState([]);
  const [filterCategory, setFilterCategory] = useState("");

  // 1. State for each form field
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Food");
  const [payMode, setPayMode] = useState("UPI");
  const [amount, setAmount] = useState("");
  const [expenseDate, setExpenseDate] = useState("2026-12-16");

  async function handleAuth(e) {
    e.preventDefault();
    const endpoint = authMode === "login" ? "/login" : "/register";

    const res = await fetch(`${API_URL}${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });

    const data = await res.json();

    if (!res.ok) {
      alert(data.detail || "Authentication failed");
      return;
    }

    if (authMode === "register") {
      alert("Account created! Now log in.");
      setAuthMode("login");
      setPassword("");
      return;
    }

    localStorage.setItem("token", data.access_token);
    setToken(data.access_token);
    setEmail("");
    setPassword("");
  }

  function handleLogout() {
    localStorage.removeItem("token");
    setToken("");
    setExpenses([]);
    setSummary([]);
  }

  // 2. Fetch expenses (with optional category filter)
  async function fetchExpenses(selectedCategory = filterCategory) {
    let url = `${API_URL}/expenses`;
    if (selectedCategory) {
      url += `?category=${selectedCategory}`;
    }

    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      setExpenses(await res.json());
    }
  }

  async function fetchSummary() {
    const res = await fetch(`${API_URL}/expenses/summary`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      setSummary(await res.json());
    }
  }

  async function handleDelete(id) {
    const res = await fetch(`${API_URL}/expenses/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });

    if (res.ok) {
      fetchExpenses();
      fetchSummary();
    }
  }

  // Load summary on login/refresh
  useEffect(() => {
    if (token) fetchSummary();
  }, [token]);

  // Load expenses on login/refresh or when category filter changes
  useEffect(() => {
    if (token) fetchExpenses(filterCategory);
  }, [token, filterCategory]);

  // 3. Runs when you click "Add Expense"
  async function handleSubmit(e) {
    e.preventDefault();

    const res = await fetch(`${API_URL}/expenses`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        title: title,
        category: category,
        pay_mode: payMode,
        amount: Number(amount),
        expense_date: expenseDate,
      }),
    });

    if (res.ok) {
      setTitle("");
      setAmount("");
      fetchExpenses();
      fetchSummary();
    } else {
      alert("Could not save expense. Make sure amount is greater than 0.");
    }
  }

  if (!token) {
    return (
      <div style={{ maxWidth: "400px", margin: "40px auto", fontFamily: "sans-serif" }}>
        <h2>{authMode === "login" ? "Login" : "Create Account"}</h2>
        <form onSubmit={handleAuth}>
          <div style={{ marginBottom: "10px" }}>
            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div style={{ marginBottom: "10px" }}>
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <button type="submit">
            {authMode === "login" ? "Login" : "Register"}
          </button>
        </form>

        <p style={{ marginTop: "16px" }}>
          {authMode === "login" ? "New here? " : "Already have an account? "}
          <button
            type="button"
            onClick={() => setAuthMode(authMode === "login" ? "register" : "login")}
          >
            {authMode === "login" ? "Register" : "Login"}
          </button>
        </p>
      </div>
    );
  }

  return (
    <div style={{ padding: "24px", fontFamily: "sans-serif" }}>
      <button onClick={handleLogout} style={{ float: "right" }}>
        Logout
      </button>

      <h1>UPI & Expense Tracker</h1>

      <form
        onSubmit={handleSubmit}
        style={{ marginBottom: "24px", display: "flex", gap: "8px", flexWrap: "wrap" }}
      >
        <input
          type="text"
          placeholder="Title (e.g. Cold Coffee)"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
        />

        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="Food">Food</option>
          <option value="Travel">Travel</option>
          <option value="Bills">Bills</option>
          <option value="Other">Other</option>
        </select>

        <select value={payMode} onChange={(e) => setPayMode(e.target.value)}>
          <option value="UPI">UPI</option>
          <option value="Card">Card</option>
          <option value="Cash">Cash</option>
        </select>

        <input
          type="number"
          step="0.01"
          placeholder="Amount (₹)"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          required
        />

        <input
          type="date"
          value={expenseDate}
          onChange={(e) => setExpenseDate(e.target.value)}
          required
        />

        <button type="submit">Add Expense</button>
      </form>

      {/* Spending Summary */}
      {summary.length > 0 && (
        <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", marginBottom: "20px" }}>
          {summary.map((row) => (
            <div
              key={row.category}
              style={{ border: "1px solid #ccc", borderRadius: "8px", padding: "10px 16px" }}
            >
              <strong>{row.category}</strong>: ₹{row.total_amount} ({row.expense_count})
            </div>
          ))}
        </div>
      )}

      {/* Category Filter */}
      <div style={{ marginBottom: "16px" }}>
        <label>Filter by Category: </label>
        <select
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value)}
        >
          <option value="">All</option>
          <option value="Food">Food</option>
          <option value="Travel">Travel</option>
          <option value="Bills">Bills</option>
          <option value="Other">Other</option>
        </select>
      </div>

      {expenses.length === 0 ? (
        <p>No expenses found yet.</p>
      ) : (
        <ul>
          {expenses.map((item) => (
            <li key={item.id} style={{ marginBottom: "8px" }}>
              <strong>{item.title}</strong> — ₹{item.amount} ({item.category}, {item.pay_mode}){" "}
              <button onClick={() => handleDelete(item.id)}>Delete</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default App;
