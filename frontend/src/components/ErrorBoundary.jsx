import { Component } from 'react'

export default class ErrorBoundary extends Component {
  state = { error: null }
  static getDerivedStateFromError(error) { return { error } }
  componentDidCatch(error, info) { console.error(error, info) }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="notfound container">
        <h2>Something cracked in the kiln.</h2>
        <p className="muted">An unexpected error occurred. Reloading usually fixes it.</p>
        <button className="btn" onClick={() => window.location.assign('/')}>Back to Maati</button>
      </div>
    )
  }
}
