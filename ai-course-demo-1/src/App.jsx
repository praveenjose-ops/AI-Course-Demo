import { useEffect, useMemo, useRef, useState } from 'react'
import Confetti from './Confetti.jsx'
import { supabase } from './lib/supabaseClient.js'
import './App.css'

const categories = [
  {
    id: 'orders',
    title: 'Your orders',
    blurb: 'Track a sample parcel or check a demo order.',
  },
  {
    id: 'returns',
    title: 'Returns and refunds',
    blurb: 'Start a practice return with fictional pickup codes.',
  },
  {
    id: 'delivery',
    title: 'Delivery help',
    blurb: 'See sample delivery times and address tips.',
  },
  {
    id: 'account',
    title: 'Account and login',
    blurb: 'Practice account questions. No real login is used.',
  },
  {
    id: 'payments',
    title: 'Payments',
    blurb: 'Review fictional payment and invoice examples.',
  },
  {
    id: 'support',
    title: 'Support hours',
    blurb: 'Find the classroom demo hours and contact notes.',
  },
]

const fallbackFaqs = [
  {
    id: 'order',
    categoryId: 'orders',
    question: 'Where is my sample order?',
    answer:
      'Demo order SH-2048 left the fictional Pune warehouse this morning and is due tomorrow.',
  },
  {
    id: 'invoice',
    categoryId: 'orders',
    question: 'Can I download a sample invoice?',
    answer:
      'Yes. Open demo order SH-2048 and use the sample invoice INV-2048. No real payment was taken.',
  },
  {
    id: 'return',
    categoryId: 'returns',
    question: 'How do I return an item?',
    answer:
      'Open a demo return within 7 days. Use sample pickup code RT-118. No real parcel is collected.',
  },
  {
    id: 'refund',
    categoryId: 'returns',
    question: 'When will a sample refund appear?',
    answer:
      'A classroom refund is marked complete 2 demo days after the sample pickup. No real money moves.',
  },
  {
    id: 'delivery-time',
    categoryId: 'delivery',
    question: 'How long does demo delivery take?',
    answer:
      'Fictional metro orders arrive in 1 to 2 demo days. Sample remote pins can take 4 demo days.',
  },
  {
    id: 'address',
    categoryId: 'delivery',
    question: 'Can I change a sample delivery address?',
    answer:
      'Yes, until the demo parcel is marked out for delivery. Use fictional address 14 Sample Lane, Pune.',
  },
  {
    id: 'login',
    categoryId: 'account',
    question: 'Do I need an account to use this demo?',
    answer:
      'No. This classroom page needs no login, password, or real customer profile.',
  },
  {
    id: 'payment',
    categoryId: 'payments',
    question: 'Which sample payment methods are shown?',
    answer:
      'The demo lists fictional UPI ID demo@sahaay and sample card ending 4242. Do not enter a real card.',
  },
  {
    id: 'hours',
    categoryId: 'support',
    question: 'When is support open?',
    answer:
      'This classroom demo is always open. The fictional desk hours are 9:00 to 18:00 IST, Monday to Friday.',
  },
]

const starterMessages = [
  {
    id: 1,
    from: 'agent',
    name: 'Sahaay',
    text: 'Hello Meera, I am the Sahaay demo helper. Pick a help topic, or ask about a sample order, return, or support hours.',
  },
  {
    id: 2,
    from: 'user',
    name: 'Meera Kapoor',
    text: 'Hi, can you check demo order SH-2048?',
  },
  {
    id: 3,
    from: 'agent',
    name: 'Sahaay',
    text: 'Yes. Demo order SH-2048 is packed and waiting for the fictional evening van.',
  },
]

function mapFaq(row) {
  return {
    id: row.id,
    categoryId: row.category || 'support',
    question: row.question,
    answer: row.answer,
  }
}

function findFaq(faqs, matcher) {
  return faqs.find(matcher)
}

function replyFor(text, faqs) {
  const lower = text.toLowerCase()
  const matchedFaq = faqs.find(
    (faq) =>
      lower.includes(faq.question.toLowerCase()) ||
      faq.question.toLowerCase().includes(lower),
  )

  if (matchedFaq) {
    return matchedFaq.answer
  }

  const keywordFaq =
    (lower.includes('order') || lower.includes('sh-2048') || lower.includes('invoice')
      ? findFaq(faqs, (faq) => faq.categoryId === 'orders')
      : null) ||
    (lower.includes('return') || lower.includes('refund')
      ? findFaq(faqs, (faq) => faq.categoryId === 'returns')
      : null) ||
    (lower.includes('deliver') || lower.includes('address')
      ? findFaq(faqs, (faq) => faq.categoryId === 'delivery')
      : null) ||
    (lower.includes('account') || lower.includes('login')
      ? findFaq(faqs, (faq) => faq.categoryId === 'account')
      : null) ||
    (lower.includes('pay') || lower.includes('card') || lower.includes('upi')
      ? findFaq(faqs, (faq) => faq.categoryId === 'payments')
      : null) ||
    (lower.includes('hour') || lower.includes('open')
      ? findFaq(faqs, (faq) => faq.categoryId === 'support')
      : null)

  if (keywordFaq) {
    return keywordFaq.answer
  }

  return 'Thanks. This is a classroom demo, so I only use sample replies. Try a help topic such as orders, returns, delivery, account, payments, or support hours.'
}

function App() {
  const [messages, setMessages] = useState(starterMessages)
  const [draft, setDraft] = useState('')
  const [search, setSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [faqs, setFaqs] = useState(fallbackFaqs)
  const [faqStatus, setFaqStatus] = useState('loading')
  const [celebrating, setCelebrating] = useState(false)
  const messagesRef = useRef(null)

  const visibleFaqs = useMemo(() => {
    const query = search.trim().toLowerCase()

    return faqs.filter((faq) => {
      const matchesCategory =
        selectedCategory === 'all' || faq.categoryId === selectedCategory
      const matchesSearch =
        !query ||
        faq.question.toLowerCase().includes(query) ||
        faq.answer.toLowerCase().includes(query)

      return matchesCategory && matchesSearch
    })
  }, [faqs, search, selectedCategory])

  useEffect(() => {
    const list = messagesRef.current
    if (list) {
      list.scrollTop = list.scrollHeight
    }
  }, [messages])

  useEffect(() => {
    let cancelled = false

    async function loadFaqs() {
      if (!supabase) {
        setFaqStatus('fallback')
        return
      }

      const { data, error } = await supabase
        .from('faq_entries')
        .select('id, question, answer, category, is_published')
        .eq('is_published', true)
        .order('created_at', { ascending: true })

      if (cancelled) {
        return
      }

      if (error || !data?.length) {
        setFaqStatus('fallback')
        return
      }

      setFaqs(data.map(mapFaq))
      setFaqStatus('ready')
    }

    loadFaqs()

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!celebrating) {
      return undefined
    }

    const timer = window.setTimeout(() => setCelebrating(false), 6000)
    return () => window.clearTimeout(timer)
  }, [celebrating])

  function sendMessage(text) {
    const trimmed = text.trim()
    if (!trimmed) {
      return
    }

    const nextId = messages.length + 1
    setMessages([
      ...messages,
      { id: nextId, from: 'user', name: 'You', text: trimmed },
      {
        id: nextId + 1,
        from: 'agent',
        name: 'Sahaay',
        text: replyFor(trimmed, faqs),
      },
    ])
    setDraft('')
  }

  function handleSubmit(event) {
    event.preventDefault()
    sendMessage(draft)
  }

  function handleSearchSubmit(event) {
    event.preventDefault()
    if (visibleFaqs[0]) {
      sendMessage(visibleFaqs[0].question)
    }
  }

  function handleCelebrate() {
    setCelebrating(true)
  }

  return (
    <div className="page">
      <Confetti active={celebrating} />

      {celebrating ? (
        <div className="celebration" role="status">
          <p>Happy Christmas</p>
          <p>Happy New Year</p>
        </div>
      ) : null}

      <header className="topbar">
        <div className="brand">
          <div className="logo" aria-hidden="true">
            S
          </div>
          <div>
            <h1>Sahaay</h1>
            <p>Customer support demo</p>
          </div>
        </div>

        <form className="search" onSubmit={handleSearchSubmit}>
          <label className="sr-only" htmlFor="help-search">
            Search sample help
          </label>
          <input
            id="help-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search sample orders, returns, and help topics"
          />
          <button type="submit">Search</button>
        </form>

        <div className="header-actions">
          <p className="demo-label">Demo data</p>
          <button type="button" className="praveen-button" onClick={handleCelebrate}>
            Praveen
          </button>
        </div>
      </header>

      <nav className="topic-nav" aria-label="Help topics">
        <button
          type="button"
          className={selectedCategory === 'all' ? 'active' : ''}
          onClick={() => setSelectedCategory('all')}
        >
          All topics
        </button>
        {categories.map((category) => (
          <button
            key={category.id}
            type="button"
            className={selectedCategory === category.id ? 'active' : ''}
            onClick={() => setSelectedCategory(category.id)}
          >
            {category.title}
          </button>
        ))}
      </nav>

      <section className="hero">
        <h2>Hello. How can Sahaay help you today?</h2>
        <p>
          This page uses fictional names, orders, and answers only. The sample
          questions come from the classroom database. Nothing is sent to a live
          AI service, and no account is required.
        </p>
      </section>

      <section className="categories" aria-labelledby="category-heading">
        <h3 id="category-heading">Browse help topics</h3>
        <div className="category-grid">
          {categories.map((category) => (
            <button
              key={category.id}
              type="button"
              className={`category-card ${
                selectedCategory === category.id ? 'selected' : ''
              }`}
              onClick={() => setSelectedCategory(category.id)}
            >
              <strong>{category.title}</strong>
              <span>{category.blurb}</span>
            </button>
          ))}
        </div>
      </section>

      <div className="layout">
        <section className="panel" aria-labelledby="faq-heading">
          <h3 id="faq-heading">Sample questions</h3>
          {faqStatus === 'loading' ? (
            <p className="empty">Loading sample questions...</p>
          ) : visibleFaqs.length === 0 ? (
            <p className="empty">No sample questions match that search.</p>
          ) : (
            <div className="faq-list">
              {visibleFaqs.map((faq) => (
                <button
                  key={faq.id}
                  type="button"
                  className="faq-card"
                  onClick={() => sendMessage(faq.question)}
                >
                  <strong>{faq.question}</strong>
                  <span>{faq.answer}</span>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="panel chat-window" aria-labelledby="chat-heading">
          <h3 id="chat-heading">Sample chat</h3>
          <div className="messages" ref={messagesRef}>
            {messages.map((message) => (
              <article
                key={message.id}
                className={`bubble ${message.from}`}
              >
                <small>{message.name}</small>
                {message.text}
              </article>
            ))}
          </div>
          <form className="composer" onSubmit={handleSubmit}>
            <input
              type="text"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Type a sample question"
              aria-label="Type a sample question"
            />
            <button type="submit">Send</button>
          </form>
          <p className="hint">
            Replies come from this page only. They are not live AI answers.
          </p>
        </section>
      </div>
    </div>
  )
}

export default App
