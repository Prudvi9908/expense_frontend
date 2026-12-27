import { useCallback, useEffect, useState } from 'react'
import './App.css'

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8080').replace(/\/$/, '')

function App() {
  const [expenses, setExpenses] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('All')
  const [title, setTitle] = useState('')
  const [amount, setAmount] = useState('')
  const [categoryName, setCategoryName] = useState('')
  const [categories, setCategories] = useState([])

  async function apiRequest(path, method = 'GET', data = null) {
    const options = { method }

    if (data) {
      options.headers = { 'Content-Type': 'application/json' }
      options.body = JSON.stringify(data)
    }

    const response = await fetch(API_URL + path, options)

    if (!response.ok) {
      throw new Error('Request failed: ' + response.status)
    }

    if (response.status === 204) return null
    return response.json()
  }

  const loadExpenses = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const data = await apiRequest('/transaction/fetch')

      if (Array.isArray(data)) {
        setExpenses(data)
      } else if (data.expenses) {
        setExpenses(data.expenses)
      } else if (data.data) {
        setExpenses(data.data)
      } else {
        setExpenses([])
      }
    } catch {
      setError('Could not connect to the backend')
    }

    setLoading(false)
  }, [])

  const loadCategories = useCallback(async () => {
    try {
      const data = await apiRequest('/category/fetch')
      const categoryList = Array.isArray(data) ? data : []
      setCategories(categoryList)
    } catch {
      setCategories([])
    }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadExpenses()
      loadCategories()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [loadExpenses, loadCategories])

  function addExpense(event) {
    event.preventDefault()
    setError('')

    async function saveExpense() {
      try {
        let category
        const typedCategory = categoryName.trim()

        if (!typedCategory) {
          throw new Error('Category is required')
        }

        const existingCategory = categories.find(
          (item) =>
            item.name &&
            item.name.toLowerCase() === typedCategory.toLowerCase(),
        )

        if (existingCategory) {
          category = existingCategory
        } else {
          category = await apiRequest('/category/insert', 'POST', {
            name: typedCategory,
            type: 'expense',
          })

          setCategories((current) => [...current, category])
        }

        const newExpense = {
          amount: Number(amount),
          description: title,
          category: { id: category.id },
        }

        await apiRequest('/transaction/insert', 'POST', newExpense)

        setTitle('')
        setAmount('')
        setCategoryName('')
        loadExpenses()
      } catch (caughtError) {
        setError(
          caughtError.message === 'Category is required'
            ? caughtError.message
            : 'Could not add expense',
        )
      }
    }

    saveExpense()
  }

  async function deleteExpense(expense) {
    const id = expense.id || expense._id

    if (!id) {
      setError('This expense does not have an id')
      return
    }

    try {
      await apiRequest('/transaction/delete/' + id, 'DELETE')

      setExpenses(expenses.filter((item) => (item.id || item._id) !== id))
    } catch {
      setError('Could not delete expense')
    }
  }

  const total = expenses.reduce(
    (sum, expense) => sum + Number(expense.amount || 0),
    0,
  )

  const highest = expenses.reduce(
    (value, expense) => Math.max(value, Number(expense.amount || 0)),
    0,
  )

  const shownExpenses =
    filter === 'All'
      ? expenses
      : expenses.filter(
          (expense) => (expense.category?.name || expense.category || 'Other') === filter,
        )

  const categoryFilters = [
    'All',
    ...new Set(
      expenses
        .map((expense) => expense.category?.name || expense.category)
        .filter(Boolean),
    ),
  ]

  function formatAmount(value) {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2,
    }).format(Number(value || 0))
  }

  function scrollToForm() {
    document.querySelector('#expense-form')?.scrollIntoView()
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">E</span>
          <span>Expense</span>
        </div>

        <nav className="nav">
          <button className="nav-item active" type="button">
            <span>▦</span> Dashboard
          </button>
          <button className="nav-item" type="button" onClick={scrollToForm}>
            <span>＋</span> Add expense
          </button>
        </nav>

        <div className="sidebar-footer">
          <span className="status-dot"></span>
          <span>
            {loading
              ? 'Connecting...'
              : error
                ? 'Backend offline'
                : 'Backend connected'}
          </span>
        </div>
      </aside>

      <section className="content">
        <header className="topbar">
          <div>
            <p className="eyebrow">OVERVIEW</p>
            <h1>My expenses</h1>
          </div>
          <button className="primary-button" type="button" onClick={scrollToForm}>
            + Add expense
          </button>
        </header>

        <div className="summary-grid">
          <article className="summary-card">
            <p>Total spent</p>
            <strong>{formatAmount(total)}</strong>
            <span>{expenses.length} transactions</span>
          </article>

          <article className="summary-card accent-card">
            <p>Highest expense</p>
            <strong>{formatAmount(highest)}</strong>
            <span>Top transaction</span>
          </article>
        </div>

        {error && (
          <div className="error-banner" role="alert">
            <span>{error}</span>
            <button type="button" onClick={loadExpenses}>Retry</button>
          </div>
        )}

        <section className="workspace">
          <div className="table-card">
            <div className="section-heading">
              <div>
                <p className="eyebrow">ACTIVITY</p>
                <h2>Recent expenses</h2>
              </div>

              <select
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
              >
                {categoryFilters.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </div>

            {loading ? (
              <div className="empty-state">Loading expenses...</div>
            ) : shownExpenses.length === 0 ? (
              <div className="empty-state">
                <strong>No expenses yet</strong>
                <span>Add your first expense to get started.</span>
              </div>
            ) : (
              <div className="expense-list">
                {shownExpenses.map((expense, index) => (
                  <article
                    className="expense-row"
                    key={expense.id || expense._id || index}
                  >
                    <div className="expense-icon">
                      {(expense.category?.name || expense.title || 'E')
                        .charAt(0)
                        .toUpperCase()}
                    </div>

                    <div className="expense-main">
                      <strong>{expense.description || expense.title || 'Expense'}</strong>
                      <span>
                        {expense.category?.name || expense.category || 'Other'}
                      </span>
                    </div>

                    <strong className="expense-amount">
                      -{formatAmount(expense.amount)}
                    </strong>

                    <button
                      className="delete-button"
                      type="button"
                      onClick={() => deleteExpense(expense)}
                    >
                      ×
                    </button>
                  </article>
                ))}
              </div>
            )}
          </div>

          <aside className="form-card" id="expense-form">
            <p className="eyebrow">NEW ENTRY</p>
            <h2>Add expense</h2>

            <form onSubmit={addExpense}>
              <label>
                Title
                <input
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="e.g. Grocery shopping"
                  required
                />
              </label>

              <label>
                Amount
                <input
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  required
                />
              </label>

              <label>
                Category
                <input
                  list="category-options"
                  value={categoryName}
                  onChange={(event) => setCategoryName(event.target.value)}
                  placeholder="Choose or type a category"
                  required
                />
                <datalist id="category-options">
                  {categories.map((item) => (
                    <option key={item.id} value={item.name} />
                  ))}
                </datalist>
              </label>

              <button className="submit-button" type="submit">
                Add expense
              </button>
            </form>
          </aside>
        </section>
      </section>
    </main>
  )
}

export default App
