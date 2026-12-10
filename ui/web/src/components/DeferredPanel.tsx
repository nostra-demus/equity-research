import { Component, Suspense, type ReactNode } from 'react'

/** A failed optional download must leave the rest of the cockpit usable. Closing the panel and
 * reloading fetches the current deployment's chunk map when an old tab outlives its assets. */
export class DeferredPanel extends Component<{ name: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (this.state.failed) return <section aria-label={this.props.name}><p role="alert">{this.props.name} could not open.</p><button type="button" onClick={() => window.location.reload()}>Reload the dashboard</button></section>
    return <Suspense fallback={<p role="status">Opening {this.props.name}…</p>}>{this.props.children}</Suspense>
  }
}
