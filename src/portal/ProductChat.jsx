import { Fragment, useEffect, useRef } from 'react'
import WebLink from './WebLink'

const EXAMPLES = ['Which of these ideas would you make first, and why?', 'Find 3 new ideas for small restaurants', 'What could a planner for $29 earn with $10 of ads a day?', 'Make the ad’s picture bolder']

// The AI marks important words with two stars, and what it read on a page with the page's number.
function Words({ text, sources = [] }) {
  const linked = (part) => part.split(/\[(\d+)\]/).map((piece, at) => {
    if (at % 2 === 0) return piece
    const source = sources[piece - 1]
    return source ? <WebLink key={at} url={source.url} aria-label={`Source ${piece}`}>[{piece}]</WebLink> : `[${piece}]`
  })
  return text.split('**').map((part, at) => (at % 2 ? <strong key={at}>{linked(part)}</strong> : <Fragment key={at}>{linked(part)}</Fragment>))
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
          {messages.map(({ role, text, sources, at }) => (
            <div key={`${role}${at}`} className={`chat-message ${role}`}>
              <Words text={text} sources={sources} />
              {sources && (
                <details className="chat-sources" open={sources.length <= 5}><summary>{sources.length === 1 ? 'One source' : `${sources.length} sources`}</summary>
                  <ol>{sources.map(({ title, url }) => <li key={url}><WebLink url={url} title={title}>{title}</WebLink></li>)}</ol>
                </details>
              )}
            </div>
          ))}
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
