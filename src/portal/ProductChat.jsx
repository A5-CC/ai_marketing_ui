import { useEffect, useRef } from 'react'

const EXAMPLES = ['Which of these ideas would you make first, and why?', 'Find 3 new ideas for small restaurants', 'Make the ad’s picture bolder']

// The AI marks important words with two stars.
function Words({ text }) {
  return text.split('**').map((part, at) => (at % 2 ? <strong key={at}>{part}</strong> : part))
}

export default function ProductChat({ chat, about, draft, onDraft, onAsk, onNew, onForget, busy, message, open, onOpen, input }) {
  const history = useRef(null)
  const { messages = [], answering } = chat || {}
  useEffect(() => { if (history.current) history.current.scrollTop = history.current.scrollHeight }, [messages.length, answering, open])

  function send(event) {
    event.preventDefault()
    if (draft.trim() && !answering && !busy) onAsk(draft.trim())
  }

  return (
    <>
      <button type="button" className="solid-button chat-open" aria-expanded={open} onClick={() => onOpen(!open)}>{open ? 'Close chat' : 'Chat'}</button>
      <aside className={open ? 'card product-chat open' : 'card product-chat'} aria-label="Chat">
        <div className="record-head"><h2>Chat</h2>{messages.length > 0 && <button className="link-button" type="button" disabled={busy || answering} onClick={onNew}>Start over</button>}</div>
        <div className="chat-messages" ref={history} role="log" aria-live="polite">
          {!messages.length && (
            <>
              <p>Ask for new ideas, have a product made, or say what should be different about a product, its sales page or its ad.</p>
              {EXAMPLES.map((example) => <button key={example} type="button" className="chat-example" onClick={() => onDraft(example)}>{example}</button>)}
            </>
          )}
          {messages.map(({ role, text, at }) => <div key={`${role}${at}`} className={`chat-message ${role}`}><Words text={text} /></div>)}
          {answering && <div className="chat-message assistant thinking" role="status">Thinking…</div>}
        </div>
        {message}
        <form onSubmit={send}>
          {about && <p className="chat-about">About: {about.label} <button type="button" className="link-button" onClick={onForget}>Clear</button></p>}
          <textarea ref={input} aria-label="Your message" rows={3} maxLength={4000} placeholder={about?.product_id ? 'What should be different?' : 'What would you like?'} value={draft} onChange={(event) => onDraft(event.target.value)}
            onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) send(event) }} />
          <button className="solid-button" type="submit" disabled={busy || answering || !draft.trim()}>Send</button>
        </form>
      </aside>
    </>
  )
}
