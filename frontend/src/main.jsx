import { StrictMode, Component } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("Uncaught error captured by ErrorBoundary:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: "40px", textAlign: "center", minHeight: "100vh", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", background: "#0a0d14", color: "#fff", fontFamily: "system-ui, sans-serif" }}>
          <div style={{ fontSize: "48px", marginBottom: "16px" }}>⚠️</div>
          <h2 style={{ fontSize: "24px", color: "#ef4444", marginBottom: "12px", fontWeight: "700" }}>Application Error Prevented</h2>
          <p style={{ color: "#94a3b8", marginBottom: "16px", maxWidth: "500px", lineHeight: "1.6" }}>
            An unexpected runtime issue occurred, but the system intercepted it to prevent application crashes.
          </p>
          {this.state.error && (
            <pre style={{ color: "#fca5a5", background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)", borderRadius: "8px", padding: "12px 16px", marginBottom: "24px", maxWidth: "680px", width: "90%", overflowX: "auto", fontSize: "12px", textAlign: "left", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
              {this.state.error.toString()}
            </pre>
          )}
          <button 
            style={{ padding: "12px 28px", background: "linear-gradient(135deg, #3b82f6 0%, #6366f1 100%)", color: "#fff", border: "none", borderRadius: "10px", cursor: "pointer", fontWeight: "600", fontSize: "14px", boxShadow: "0 4px 12px rgba(59,130,246,0.3)" }} 
            onClick={() => window.location.reload()}
          >
            Reload Application
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
