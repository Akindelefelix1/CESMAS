import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Link } from 'react-router-dom'

type State = { failed: boolean }

export class RouteErrorBoundary extends Component<{ children: ReactNode }, State> {
  override state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Page failed to render', error, info.componentStack)
  }

  override render() {
    if (this.state.failed) {
      return <main className="page route-error" role="alert"><div className="page-heading"><div><div className="eyebrow">WORKSPACE ERROR</div><h1>This page could not load</h1><p>Try loading the workspace again or return to the dashboard.</p></div></div><div className="heading-actions"><button className="button secondary" onClick={() => this.setState({ failed: false })}>Try again</button><Link className="button primary" to="/">Return to dashboard</Link></div></main>
    }
    return this.props.children
  }
}
