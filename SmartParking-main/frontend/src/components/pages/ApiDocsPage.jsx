import React, { useState, useRef } from 'react';

const backendUrl = process.env.REACT_APP_API_URL || 'http://localhost:8000';

export default function ApiDocsPage() {
  const [iframeError, setIframeError] = useState(false);
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const iframeRef = useRef(null);

  const swaggerUrl = `${backendUrl}/docs`;
  const redocUrl = `${backendUrl}/redoc`;

  return (
    <div style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto' }}>
      {/* Header */}
      <div style={{ marginBottom: '24px' }}>
        <h2 style={{ color: 'var(--text-primary)', margin: 0 }}>API Documentation</h2>
        <p style={{ color: 'var(--text-muted)', fontSize: '14px', margin: '4px 0 0' }}>
          Interactive FastAPI / OpenAPI docs — explore and test every endpoint directly from your browser.
        </p>
      </div>

      {/* Buttons */}
      <div className="glass" style={{ borderRadius: '14px', padding: '20px', marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: '180px' }}>
          <div style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: '4px' }}>Open in a new tab</div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            Swagger UI lets you try requests live. ReDoc gives a clean reference view.
          </div>
        </div>

        <button
          onClick={() => window.open(swaggerUrl, '_blank', 'noopener,noreferrer')}
          style={{
            padding: '10px 22px',
            borderRadius: '10px',
            background: 'var(--blue)',
            color: '#fff',
            border: 'none',
            cursor: 'pointer',
            fontWeight: 700,
            fontSize: '14px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            whiteSpace: 'nowrap',
          }}
        >
          <span style={{ fontSize: '16px' }}>⚡</span>
          Open Swagger UI
        </button>

        <button
          onClick={() => window.open(redocUrl, '_blank', 'noopener,noreferrer')}
          style={{
            padding: '10px 22px',
            borderRadius: '10px',
            background: 'rgba(255,255,255,0.08)',
            color: 'var(--text-primary)',
            border: '1px solid var(--panel-border)',
            cursor: 'pointer',
            fontWeight: 700,
            fontSize: '14px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            whiteSpace: 'nowrap',
          }}
        >
          <span style={{ fontSize: '16px' }}>📄</span>
          Open ReDoc
        </button>
      </div>

      {/* Backend URL note */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
        <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Backend:</span>
        <code style={{
          background: 'rgba(255,255,255,0.06)',
          padding: '3px 10px',
          borderRadius: '6px',
          fontSize: '12px',
          color: 'var(--text-primary)',
          border: '1px solid var(--panel-border)',
        }}>{backendUrl}</code>
      </div>

      {/* Iframe */}
      <div
        className="glass"
        style={{
          borderRadius: '16px',
          overflow: 'hidden',
          position: 'relative',
          minHeight: '720px',
        }}
      >
        {/* Header bar */}
        <div style={{
          padding: '12px 18px',
          borderBottom: '1px solid var(--panel-border)',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
        }}>
          <span style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '14px' }}>Swagger UI</span>
          <code style={{ fontSize: '11px', color: 'var(--text-muted)', background: 'rgba(255,255,255,0.04)', padding: '2px 8px', borderRadius: '4px' }}>{swaggerUrl}</code>
          <button
            onClick={() => { setIframeError(false); setIframeLoaded(false); if (iframeRef.current) iframeRef.current.src = swaggerUrl; }}
            style={{ marginLeft: 'auto', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '12px', padding: '4px 8px', borderRadius: '6px' }}
          >
            Reload ↺
          </button>
        </div>

        {/* Loading indicator */}
        {!iframeLoaded && !iframeError && (
          <div style={{
            position: 'absolute',
            top: '50px',
            left: 0,
            right: 0,
            bottom: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '12px',
            background: 'rgba(0,0,0,0.2)',
          }}>
            <div style={{ width: '32px', height: '32px', border: '3px solid rgba(255,255,255,0.1)', borderTopColor: 'var(--blue)', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
            <div style={{ color: 'var(--text-muted)', fontSize: '13px' }}>Loading Swagger UI…</div>
          </div>
        )}

        {/* Fallback message */}
        {iframeError && (
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '14px',
            padding: '60px 24px',
            textAlign: 'center',
          }}>
            <span style={{ fontSize: '40px' }}>⚠️</span>
            <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '16px' }}>
              Could not load Swagger UI in the embedded frame
            </div>
            <div style={{ color: 'var(--text-muted)', fontSize: '14px', maxWidth: '480px', lineHeight: 1.6 }}>
              The backend may be offline, or the browser may be blocking the iframe due to cross-origin or
              CSP restrictions. Use the <strong style={{ color: 'var(--text-primary)' }}>Open Swagger UI</strong> button
              above to open it in a new tab.
            </div>
            <button
              onClick={() => window.open(swaggerUrl, '_blank', 'noopener,noreferrer')}
              style={{ padding: '10px 22px', borderRadius: '10px', background: 'var(--blue)', color: '#fff', border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: '14px' }}
            >
              Open Swagger UI ↗
            </button>
          </div>
        )}

        {/* Iframe itself */}
        {!iframeError && (
          <iframe
            ref={iframeRef}
            src={swaggerUrl}
            title="Swagger UI"
            width="100%"
            height="700"
            style={{
              border: 'none',
              display: 'block',
              background: '#fff',
              opacity: iframeLoaded ? 1 : 0,
              transition: 'opacity 0.3s',
            }}
            onLoad={() => setIframeLoaded(true)}
            onError={() => { setIframeError(true); setIframeLoaded(false); }}
          />
        )}
      </div>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}
