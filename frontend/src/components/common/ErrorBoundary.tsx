import { Component, type ReactNode } from 'react';
import i18n from 'i18next';
export default class ErrorBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <div className="wrap panel">
        <h1>{i18n.t('Something went wrong')}</h1>
        <button className="btn" onClick={() => location.reload()}>
          {i18n.t('Retry')}
        </button>{' '}
        <a href="/">{i18n.t('Home')}</a>
      </div>
    ) : (
      this.props.children
    );
  }
}
