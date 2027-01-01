import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  DashboardApp,
  DashboardProvider,
  DashboardService,
  HttpDashboardTransport,
  MockDashboardTransport
} from '@nimo-deck/dashboard';
import '@nimo-deck/dashboard/theme.css';

// Configure transport:
// - ?mock=true forces standalone interactive preview mode
// - ?mock=false, ?api=<url>, ?token=<token>, or saved localStorage credentials use HttpDashboardTransport
// - Static web deployments (such as Vercel) default to interactive preview mode because
//   local filesystem watching, Git CLI orchestration, and embedded SQLite require the Desktop app
//   or a self-hosted DeckWebServer backend.
const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();
const explicitMock = params.get('mock');
const apiUrl =
  params.get('api') ||
  (typeof localStorage !== 'undefined' ? localStorage.getItem('deck_api_url') : null) ||
  undefined;
const token =
  params.get('token') ||
  (typeof localStorage !== 'undefined' ? localStorage.getItem('deck_token') : null) ||
  undefined;

const hasExplicitBackend = Boolean(apiUrl || token || explicitMock === 'false');
const useMock = explicitMock === 'true' || !hasExplicitBackend;

const transport = useMock
  ? new MockDashboardTransport()
  : new HttpDashboardTransport({
      baseUrl: apiUrl || (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000'),
      authToken: token
    });

const service = new DashboardService(transport);

const WebShell: React.FC = () => {
  const [bannerDismissed, setBannerDismissed] = useState(false);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', overflow: 'hidden' }}>
      {useMock && !bannerDismissed && (
        <div
          role="status"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            padding: '8px 16px',
            backgroundColor: '#1E293B',
            borderBottom: '1px solid #334155',
            color: '#E2E8F0',
            fontSize: '12px',
            lineHeight: 1.4,
            flexShrink: 0
          }}
        >
          <span>
            <strong style={{ color: '#60A5FA' }}>Desktop-First Web Preview:</strong>{' '}
            Full local Git sync, Chokidar file watching, embedded SQLite, and Vault snapshots run in the{' '}
            <strong>NIMO-DECK Electron Desktop App</strong>. Showing interactive demo data — connect a self-hosted{' '}
            <code>DeckWebServer</code> via <code>?api=http://localhost:3000&amp;token=&lt;token&gt;</code>.
          </span>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss preview notice"
            style={{
              background: 'transparent',
              border: '1px solid #475569',
              borderRadius: '4px',
              color: '#CBD5E1',
              cursor: 'pointer',
              fontSize: '11px',
              padding: '2px 8px',
              flexShrink: 0
            }}
          >
            Dismiss
          </button>
        </div>
      )}
      <div style={{ flex: 1, minHeight: 0, display: 'flex', overflow: 'hidden' }}>
        <DashboardProvider service={service}>
          <DashboardApp />
        </DashboardProvider>
      </div>
    </div>
  );
};

const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(
    <React.StrictMode>
      <WebShell />
    </React.StrictMode>
  );
}
