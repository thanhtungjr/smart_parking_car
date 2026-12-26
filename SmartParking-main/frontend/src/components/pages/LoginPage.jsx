
import React, { useState } from 'react';
import { apiUrl } from '../../lib/api';

const LoginPage = ({ onLogin }) => {
  const [role, setRole] = useState('admin');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Select login role
  const handleRoleChange = (selectedRole) => {
    setRole(selectedRole);
    setUsername('');
    setPassword('');
    setError('');
  };

  // Login authentication
  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await fetch(apiUrl('/auth/login'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          username: username.trim(),
          password
        }),
      });

      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.detail || 'Login failed');
      }

      // Read role returned by the backend
      const actualRole = String(
        payload.user?.role || payload.role || ''
      ).toLowerCase();

      // Verify selected role
      if (actualRole !== role) {
        throw new Error(
          'This account does not match the selected role.'
        );
      }

      // Preserve the original authentication payload
      onLogin(payload);

    } catch (err) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const inputStyle = {
    width: '100%',
    boxSizing: 'border-box',
    padding: '13px 14px',
    borderRadius: '12px',
    border: '1px solid rgba(255,255,255,0.1)',
    background: 'rgba(7,12,20,0.75)',
    color: 'var(--text-primary)',
    outline: 'none',
    fontSize: '14px'
  };

  const labelStyle = {
    fontSize: '12px',
    color: 'var(--text-muted)',
    textTransform: 'uppercase',
    letterSpacing: '0.08em'
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        padding: '32px 16px',
        background:
          'radial-gradient(circle at top left, rgba(52,152,219,0.18), transparent 35%), radial-gradient(circle at bottom right, rgba(46,204,113,0.12), transparent 30%), #0b111b'
      }}
    >
      <div
        className="glass"
        style={{
          width: '100%',
          maxWidth: '460px',
          padding: '30px',
          borderRadius: '18px',
          boxSizing: 'border-box'
        }}
      >

        {/* Header */}
        <div style={{ marginBottom: '24px' }}>
          <div
            style={{
              fontSize: '28px',
              fontWeight: 700,
              color: 'var(--text-primary)',
              marginBottom: '8px'
            }}
          >
            SmartParking Access
          </div>

          <div
            style={{
              fontSize: '14px',
              color: 'var(--text-secondary)',
              lineHeight: 1.6
            }}
          >
            Intelligent Parking Management System
          </div>
        </div>

        {/* Role selection */}
        <div style={{ marginBottom: '22px' }}>
          <div style={{ ...labelStyle, marginBottom: '10px' }}>
            Select your role
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '12px'
            }}
          >
            {[
              {
                value: 'admin',
                title: 'Admin',
                icon: '🛡️',
                description: 'Administrator'
              },
              {
                value: 'user',
                title: 'User',
                icon: '👤',
                description: 'Parking Customer'
              }
            ].map((item) => (
              <button
                key={item.value}
                type="button"
                disabled={loading}
                aria-pressed={role === item.value}
                onClick={() => handleRoleChange(item.value)}
                style={{
                  padding: '18px 10px',
                  borderRadius: '12px',
                  cursor: 'pointer',
                  textAlign: 'center',
                  border:
                    role === item.value
                      ? '2px solid #3498DB'
                      : '2px solid rgba(255,255,255,0.08)',
                  background:
                    role === item.value
                      ? 'rgba(52,152,219,0.15)'
                      : 'rgba(7,12,20,0.5)',
                  color: 'var(--text-primary)',
                  transition: 'all 0.2s ease'
                }}
              >
                <div style={{ fontSize: '30px' }}>
                  {item.icon}
                </div>

                <div
                  style={{
                    fontSize: '16px',
                    fontWeight: 700,
                    marginTop: '8px'
                  }}
                >
                  {item.title}
                </div>

                <div
                  style={{
                    fontSize: '11px',
                    marginTop: '5px',
                    color: 'var(--text-secondary)'
                  }}
                >
                  {item.description}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Login form */}
        <form
          onSubmit={handleSubmit}
          style={{ display: 'grid', gap: '16px' }}
        >

          {/* Username */}
          <label style={{ display: 'grid', gap: '7px' }}>
            <span style={labelStyle}>
              Username
            </span>

            <input
              type="text"
              value={username}
              required
              autoComplete="username"
              disabled={loading}
              placeholder={
                role === 'admin'
                  ? 'Enter admin username'
                  : 'Enter your username'
              }
              onChange={(e) => setUsername(e.target.value)}
              style={inputStyle}
            />
          </label>

          {/* Password */}
          <label style={{ display: 'grid', gap: '7px' }}>
            <span style={labelStyle}>
              Password
            </span>

            <div style={{ position: 'relative' }}>
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                required
                autoComplete="current-password"
                disabled={loading}
                placeholder="Enter your password"
                onChange={(e) => setPassword(e.target.value)}
                style={{
                  ...inputStyle,
                  paddingRight: '65px'
                }}
              />

              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                style={{
                  position: 'absolute',
                  right: '12px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                  fontSize: '12px'
                }}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </label>

          {/* Error message */}
          {error && (
            <div
              role="alert"
              style={{
                padding: '12px 14px',
                borderRadius: '12px',
                background: 'rgba(231,76,60,0.12)',
                border: '1px solid rgba(231,76,60,0.24)',
                color: '#ffb4aa',
                fontSize: '13px'
              }}
            >
              {error}
            </div>
          )}

          {/* Login button */}
          <button
            type="submit"
            disabled={loading}
            style={{
              marginTop: '8px',
              padding: '14px 16px',
              borderRadius: '12px',
              border: 'none',
              background:
                'linear-gradient(135deg, #3498DB, #1ABC9C)',
              color: 'white',
              fontSize: '15px',
              fontWeight: 700,
              cursor: loading ? 'wait' : 'pointer',
              opacity: loading ? 0.7 : 1
            }}
          >
            {loading
              ? 'Signing in...'
              : role === 'admin'
                ? 'Sign In as Admin'
                : 'Sign In as User'}
          </button>

          {/* Role description */}
          <div
            style={{
              textAlign: 'center',
              fontSize: '12px',
              lineHeight: 1.6,
              color: 'var(--text-secondary)'
            }}
          >
            {role === 'admin'
              ? 'Manage cameras, vehicles, parking spaces and system operations.'
              : 'View available parking spaces, parking fees and your parking history.'}
          </div>

        </form>

        {/* Footer */}
        <div
          style={{
            marginTop: '24px',
            paddingTop: '16px',
            borderTop: '1px solid rgba(255,255,255,0.08)',
            textAlign: 'center',
            fontSize: '11px',
            color: 'var(--text-muted)'
          }}
        >
          SmartParking · Computer Vision System
        </div>

      </div>
    </div>
  );
};

export default LoginPage;
