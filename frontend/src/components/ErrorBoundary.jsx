import { Component } from 'react'
import ErrorState from './ErrorState.jsx'

/**
 * Catches a render error in one page so the rest of the app (sidebar, navigation) keeps working.
 * Props: children, resetKey (changing it clears the error, e.g. the route path).
 */
export default class ErrorBoundary extends Component {
  state = { error: null, key: this.props.resetKey }

  static getDerivedStateFromError(error) {
    return { error }
  }

  static getDerivedStateFromProps(props, state) {
    return props.resetKey !== state.key ? { error: null, key: props.resetKey } : null
  }

  componentDidCatch(error, info) {
    console.error('Page crashed:', error, info?.componentStack)
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-card">
        <ErrorState
          title="This part of the page hit an error"
          message="The rest of the app still works. Reload to try again."
          onRetry={() => this.setState({ error: null })}
        />
      </div>
    )
  }
}
