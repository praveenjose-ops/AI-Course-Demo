import { useEffect, useRef, useState } from 'react'
import './App.css'

const faqs = [
  {
    id: 'order',
    question: 'Where is my sample order?',
    answer:
      'Demo order SH-2048 left the fictional Pune warehouse this morning and is due tomorrow.',
  },
  {
    id: 'return',
    question: 'How do I return an item?',
    answer:
      'Open a demo return within 7 days. Use sample pickup code RT-118. No real parcel is collected.',
  },
  {
    id: 'hours',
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
    text: 'Hello Meera, I am the Sahaay demo helper. Ask about a sample order, a return, or support hours.',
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

function replyFor(text) {
  const lower = text.toLowerCase()

  if (lower.includes('order') || lower.includes('sh-2048')) {
    return faqs[0].answer
  }
  if (lower.includes('return')) {
    return faqs[1].answer
  }
  if (lower.includes('hour') || lower.includes('open')) {
    return faqs[2].answer
  }

  return 'Thanks. This is a classroom demo, so I only use sample replies. Try asking about an order, a return, or support hours.'
}

function App() {
  const [messages, setMessages] = useState(starterMessages)
  const [draft, setDraft] = useState('')
  const messagesRef = useRef(null)

  useEffect(() => {
    const list = messagesRef.current
    if (list) {
      list.scrollTop = list.scrollHeight
    }
  }, [messages])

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
        text: replyFor(trimmed),
      },
    ])
    setDraft('')
  }

  function handleSubmit(event) {
    event.preventDefault()
    sendMessage(draft)
  }

  return (
    <div className="page">
      <header className="topbar">
        <div className="brand">
          <div className="logo" aria-hidden="true">
            S
          </div>
          <div>
            <h1>Sahaay</h1>
            <p>Customer support demo for class practice</p>
          </div>
        </div>
        <p className="demo-label">Demo data</p>
      </header>

      <section className="hero">
        <h2>How can we help today?</h2>
        <p>
          This page uses fictional names, orders, and answers only. Nothing is
          sent to a live AI service, and no account is required.
        </p>
      </section>

      <div className="layout">
        <section className="panel" aria-labelledby="faq-heading">
          <h3 id="faq-heading">Sample questions</h3>
          <div className="faq-list">
            {faqs.map((faq) => (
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
