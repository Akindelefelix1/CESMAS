import { useState } from 'react'
import { ArrowRight, BookOpen, CalendarDays, GraduationCap, MessageCircle, Send, Sparkles } from 'lucide-react'
import { PageHeading } from '@/shared/PageHeading'
import './ai-assistants.css'

const assistants = [
  { id: 'student', name: 'AI Student Adviser', role: 'Student', icon: <GraduationCap size={19} />, prompts: ['Help me plan my course registration', 'What deadlines are coming up?'] },
  { id: 'lecturer', name: 'AI Lecturer Assistant', role: 'Lecturer', icon: <BookOpen size={19} />, prompts: ['Draft a lesson outline for CSC 301', 'Suggest formative assessment questions'] },
  { id: 'registrar', name: 'AI Registrar Assistant', role: 'Registrar', icon: <CalendarDays size={19} />, prompts: ['Summarize pending admission decisions', 'Find records awaiting clearance'] },
  { id: 'executive', name: 'AI Executive Assistant', role: 'Executive', icon: <Sparkles size={19} />, prompts: ['Prepare an enrolment briefing', "Summarize this week's approvals"] },
]

type Message = { role: 'assistant' | 'user'; text: string }

export default function AiAssistantsPage() {
  const [active, setActive] = useState(assistants[0]!)
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState<Message[]>([
    { role: 'assistant', text: 'Hello. I can help you explore a sample workflow. Choose a prompt or ask a question to see a simulated response.' },
  ])

  const selectAssistant = (assistant: typeof assistants[number]) => {
    setActive(assistant)
    setMessages([{ role: 'assistant', text: `You are using the ${assistant.name} demo. Choose a sample prompt or type a question.` }])
    setInput('')
  }

  const send = (prompt = input) => {
    const question = prompt.trim()
    if (!question) return
    setMessages((current) => [...current,
      { role: 'user', text: question },
      { role: 'assistant', text: `Here is a simulated ${active.role.toLowerCase()} assistant response. Based on the sample institution data, I would review the relevant records and present next steps for your approval. No AI service or institutional records were contacted.` },
    ])
    setInput('')
  }

  return <div className="page ai-page">
    <PageHeading eyebrow="CEPHAS HIGHERED AI" title="AI assistants" description="Explore role-specific assistant demonstrations. Responses are scripted and use no external AI service." />
    <div className="ai-layout">
      <aside className="card assistant-list" aria-label="Available assistants">
        <div className="assistant-list-heading"><div><span className="assistant-kicker">WORKSPACE</span><h2>Choose an assistant</h2></div><span className="assistant-count">04</span></div>
        <p className="assistant-list-copy">Pick a role to see prompts tailored to its daily work.</p>
        <div className="assistant-options">{assistants.map((assistant) => <button className={`assistant-option ${active.id === assistant.id ? 'active' : ''}`} key={assistant.id} aria-pressed={active.id === assistant.id} onClick={() => selectAssistant(assistant)}><span className={`assistant-option-icon icon-${assistant.id}`}>{assistant.icon}</span><span className="assistant-option-copy"><b>{assistant.name}</b><small>{assistant.role} workspace</small></span><span className="assistant-option-arrow"><ArrowRight size={16} /></span></button>)}</div>
        <div className="assistant-list-note"><Sparkles size={15} /><span>Demo mode <small>Responses are scripted for this preview.</small></span></div>
      </aside>

      <section className="card ai-chat" aria-label={`${active.name} conversation`}>
        <header className="ai-chat-head"><span className={`assistant-avatar icon-${active.id}`}>{active.icon}</span><span className="ai-chat-title"><b>{active.name}</b><small><i className="assistant-status-dot" /> {active.role} assistant - Simulated</small></span><span className="badge neutral ai-demo-badge">DEMO</span></header>
        <div className="ai-messages" aria-live="polite" aria-relevant="additions text">{messages.map((message, index) => <article className={`chat-bubble ${message.role}`} key={`${message.role}-${index}`}><span className="message-avatar">{message.role === 'assistant' ? <Sparkles size={15} /> : 'AO'}</span><div className="message-content"><small>{message.role === 'assistant' ? active.name : 'You'}</small><p>{message.text}</p></div></article>)}</div>
        <div className="sample-prompts"><div className="sample-prompts-heading"><span>Try a prompt</span><small>Choose one to get started</small></div><div className="sample-prompt-list">{active.prompts.map((prompt) => <button key={prompt} onClick={() => send(prompt)}>{prompt}<ArrowRight size={15} /></button>)}</div></div>
        <form className="ai-composer" onSubmit={(event) => { event.preventDefault(); send() }}><label className="sr-only" htmlFor="assistant-message">Message {active.name}</label><input id="assistant-message" value={input} onChange={(event) => setInput(event.target.value)} placeholder={`Ask the ${active.role.toLowerCase()} assistant...`} /><button className="button primary" type="submit" disabled={!input.trim()}><Send size={15} /><span>Send</span></button></form>
        <p className="ai-disclaimer"><MessageCircle size={13} /> Demo only - No AI service or institutional records are connected.</p>
      </section>
    </div>
  </div>
}
