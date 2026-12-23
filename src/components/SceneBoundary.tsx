import { Component, type ErrorInfo, type ReactNode } from 'react'

type Props = {
  children: ReactNode
  onError: () => void
}

type State = {
  failed: boolean
}

/** If WebGL or the 3D chunk fails, keep the journey readable over a CSS star field. */
export class SceneBoundary extends Component<Props, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    this.props.onError()
  }

  render() {
    if (this.state.failed) {
      return (
        <div className="webgl-fallback">
          <div className="webgl-fallback-note">3D view unavailable · static star field active</div>
        </div>
      )
    }
    return this.props.children
  }
}
