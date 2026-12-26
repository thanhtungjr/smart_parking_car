
import React, { useEffect, useMemo, useState } from 'react';

import UserDashboard from './components/pages/UserDashboard';
import AdminDashboard from './components/pages/AdminDashboard';

import Header from './components/Header';
import Dashboard from './components/pages/Dashboard';
import SlotEditor from './components/pages/SlotEditor';
import AnalyticsPage from './components/pages/AnalyticsPage';
import LPRPage from './components/pages/LPRPage';
import RevenuePage from './components/pages/RevenuePage';
import AlertsPage from './components/pages/AlertsPage';
import SettingsPage from './components/pages/SettingsPage';
import LoginPage from './components/pages/LoginPage';
import UsersPage from './components/pages/UsersPage';
import CashierDashboard from './components/pages/CashierDashboard';
import ModelsPage from './components/pages/ModelsPage';
import BenchmarkPage from './components/pages/BenchmarkPage';
import ApiDocsPage from './components/pages/ApiDocsPage';

import { authFetch, loadAuth, saveAuth } from './lib/auth';
import { wsUrl } from './lib/api';

function App() {

  // ==========================================
  // 1. APPLICATION STATE
  // ==========================================

  const initialParams = new URLSearchParams(
    window.location.search
  );

  const [currentPage, setCurrentPage] = useState(
    initialParams.get('page') || 'Dashboard'
  );

  const [feedState, setFeedState] = useState({
    mode: 'none',
    source: null,
    token: 0,
    activeCameraId: null,
    cameras: []
  });

  const [activeAlert] = useState(null);

  const [auth, setAuth] = useState(() => loadAuth());

  const [authReady, setAuthReady] = useState(false);

  const currentUser = auth?.user || null;

  const token = auth?.token || null;

  const [wsData, setWsData] = useState({
    status: {},
    stats: {},
    alerts: []
  });

  const [wsConnected, setWsConnected] = useState(false);

  const [wsReconnecting, setWsReconnecting] =
    useState(false);

  const wsStatus = wsConnected
    ? 'connected'
    : 'disconnected';


  // ==========================================
  // 2. WEBSOCKET CONNECTION
  // ==========================================

  useEffect(() => {

    const wsTarget = wsUrl('/ws/parking-updates');

    let ws = null;
    let reconnectTimer = null;
    let disposed = false;

    const connect = () => {

      if (disposed) return;

      try {

        ws = new WebSocket(wsTarget);

      } catch {

        setWsConnected(false);
        return;

      }

      ws.onopen = () => {

        setWsConnected(true);
        setWsReconnecting(false);

      };

      ws.onmessage = (event) => {

        try {

          const msg = JSON.parse(event.data);

          if (msg.type === 'update') {

            setWsData({
              status: msg.status || {},
              stats: msg.stats || {},
              alerts: []
            });

          }

        } catch {}

      };

      ws.onclose = () => {

        if (disposed) return;

        setWsConnected(false);

        ws = null;

        reconnectTimer = setTimeout(connect, 3000);

        setWsReconnecting(true);

      };

      ws.onerror = () => {

        if (ws) {

          ws.close();
          ws = null;

        }

      };

    };

    connect();

    return () => {

      disposed = true;

      clearTimeout(reconnectTimer);

      if (ws) {

        ws.close();

      }

    };

  }, []);


  // ==========================================
  // 3. ROLE AND PAGE PERMISSIONS
  // ==========================================

  const allowedPages = useMemo(() => {

    const role = currentUser?.role || 'user';

    if (role === 'user') {

      return ['Dashboard'];

    }

    if (role === 'cashier') {

      return ['CashierDashboard'];

    }

    return [

      'Dashboard',

      'Analytics',

      'Revenue',

      'Alerts',

      'LPR',

      ...(role !== 'user'
        ? ['SlotEditor']
        : []),

      ...(role === 'admin'
        ? ['Settings', 'Users']
        : []),

      'Models',

      'Benchmark',

      'ApiDocs'

    ];

  }, [currentUser]);


  // ==========================================
  // 4. PAGE NAVIGATION
  // ==========================================

  useEffect(() => {

    const params = new URLSearchParams(
      window.location.search
    );

    const requestedPage = params.get('page');

    if (requestedPage) {

      setCurrentPage(requestedPage);

    }

  }, []);


  useEffect(() => {

    if (!allowedPages.includes(currentPage)) {

      const role = currentUser?.role || 'user';

      setCurrentPage(
        role === 'cashier'
          ? 'CashierDashboard'
          : 'Dashboard'
      );

    }

  }, [allowedPages, currentPage, currentUser?.role]);


  // ==========================================
  // 5. AUTHENTICATION VALIDATION
  // ==========================================

  useEffect(() => {

    const validate = async () => {

      if (!token) {

        setAuthReady(true);
        return;

      }

      try {

        const response = await authFetch(
          '/auth/me',
          {},
          token
        );

        const payload = await response.json();

        if (!response.ok) {

          throw new Error(
            payload.detail || 'Session expired'
          );

        }

        const nextAuth = {
          token,
          user: payload.user
        };

        setAuth(nextAuth);

        saveAuth(nextAuth);

        const role = payload.user?.role || 'user';

        setCurrentPage(
          role === 'cashier'
            ? 'CashierDashboard'
            : 'Dashboard'
        );

      } catch {

        setAuth(null);

        saveAuth(null);

      } finally {

        setAuthReady(true);

      }

    };

    validate();

  }, [token]);


  // ==========================================
  // 6. LOGIN AND LOGOUT
  // ==========================================

  const handleLogin = (payload) => {

    saveAuth(payload);

    setAuth(payload);

    const role = payload.user?.role || 'user';

    setCurrentPage(
      role === 'cashier'
        ? 'CashierDashboard'
        : 'Dashboard'
    );

    setAuthReady(true);

  };


  const handleLogout = () => {

    saveAuth(null);

    setAuth(null);

    setCurrentPage('Dashboard');

  };


  // ==========================================
  // 7. LOADING SCREEN
  // ==========================================

  if (!authReady) {

    return (

      <div
        style={{
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          color: 'var(--text-primary)'
        }}
      >

        Loading...

      </div>

    );

  }


  // ==========================================
  // 8. LOGIN PAGE
  // ==========================================

  if (!currentUser || !token) {

    return (

      <LoginPage
        onLogin={handleLogin}
      />

    );

  }


  // ==========================================
  // 9. USER DASHBOARD
  // ==========================================

  if (currentUser.role === 'user') {

    return (

      <UserDashboard
        currentUser={currentUser}
        wsData={wsData}
        token={token}
        onLogout={handleLogout}
      />

    );

  }


  // ==========================================
  // 10. ADMIN DASHBOARD
  // ==========================================

  if (
    currentUser.role === 'admin' &&
    currentPage === 'Dashboard'
  ) {

    return (

      <AdminDashboard
        currentUser={currentUser}
        feedState={feedState}
        setFeedState={setFeedState}
        wsData={wsData}
        wsStatus={wsStatus}
        token={token}
        onLogout={handleLogout}
        allowedPages={allowedPages}
        onNavigate={setCurrentPage}
      />

    );

  }


  // ==========================================
  // 11. APPLICATION PAGES
  // ==========================================

  return (

    <>

      {/* Navigation header */}

      {currentPage !== 'CashierDashboard' && (

        <Header
          currentPage={currentPage}
          setCurrentPage={setCurrentPage}
          wsConnected={wsConnected}
          currentUser={currentUser}
          onLogout={handleLogout}
        />

      )}


      {/* WebSocket reconnect notification */}

      {currentPage !== 'CashierDashboard' &&
        wsReconnecting &&
        currentUser && (

        <div
          style={{
            position: 'fixed',
            top: '80px',
            left: 0,
            right: 0,
            zIndex: 999,
            background: '#fff3cd',
            borderBottom: '1px solid #ffeeba',
            color: '#856404',
            padding: '8px 16px',
            fontSize: '13px',
            textAlign: 'center'
          }}
        >

          Reconnecting...

        </div>

      )}


      {/* System alerts */}

      {activeAlert && (

        <div
          style={{
            position: 'fixed',
            top: wsReconnecting ? '116px' : '80px',
            left: '16px',
            right: '16px',
            zIndex: 1000,
            background: '#f8d7da',
            border: '1px solid #f5c6cb',
            color: '#721c24',
            padding: '10px 14px',
            borderRadius: '8px',
            fontSize: '14px'
          }}
        >

          {activeAlert.message}

        </div>

      )}


      {/* Application content */}

      <div
        style={{
          marginTop:
            currentPage === 'CashierDashboard'
              ? 0
              : '80px'
        }}
      >


        {/* Default dashboard */}

        {currentPage === 'Dashboard' && (

          <Dashboard
            feedState={feedState}
            setFeedState={setFeedState}
            wsStatus={wsStatus}
            wsData={wsData}
            token={token}
            currentUser={currentUser}
          />

        )}


        {/* Parking slot configuration */}

        {currentPage === 'SlotEditor' && (

          <SlotEditor />

        )}


        {/* Parking analytics */}

        {currentPage === 'Analytics' && (

          <AnalyticsPage />

        )}


        {/* License plate recognition */}

        {currentPage === 'LPR' && (

          <LPRPage />

        )}


        {/* Revenue management */}

        {currentPage === 'Revenue' && (

          <RevenuePage />

        )}


        {/* System alerts */}

        {currentPage === 'Alerts' && (

          <AlertsPage />

        )}


        {/* System settings */}

        {currentPage === 'Settings' && (

          <SettingsPage
            token={token}
          />

        )}


        {/* User management */}

        {currentPage === 'Users' && (

          <UsersPage
            currentUser={currentUser}
          />

        )}


        {/* Parking payment management */}

        {currentPage === 'CashierDashboard' && (

          <CashierDashboard
            currentUser={currentUser}
            token={token}
            onLogout={handleLogout}
          />

        )}


        {/* AI model management */}

        {currentPage === 'Models' && (

          <ModelsPage />

        )}


        {/* AI performance evaluation */}

        {currentPage === 'Benchmark' && (

          <BenchmarkPage />

        )}


        {/* API documentation */}

        {currentPage === 'ApiDocs' && (

          <ApiDocsPage />

        )}

      </div>

    </>

  );

}

export default App;
