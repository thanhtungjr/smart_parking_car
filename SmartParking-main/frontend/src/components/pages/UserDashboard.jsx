
import React from 'react';

const UserDashboard = ({ currentUser, wsData, onLogout }) => {
  const slots = Object.entries(wsData?.status || {});

  const total = slots.length;

  const available = slots.filter(([id, value]) => {
    const status =
      typeof value === 'string' ? value : value?.status;

    return status === 'available';
  }).length;

  const percentage = total
    ? (available / total) * 100
    : 0;

  const cardStyle = {
    background: '#ffffff',
    border: '1px solid #e5e7eb',
    borderRadius: '16px',
    padding: '24px',
    marginBottom: '20px'
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: '#f5f6f8',
      color: '#1f2937',
      padding: '24px',
      boxSizing: 'border-box'
    }}>

      <div style={{
        maxWidth: '1100px',
        margin: '0 auto'
      }}>

        {/* Header */}
        <div style={{
          ...cardStyle,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px'
        }}>
          <div>
            <h2 style={{ margin: 0 }}>
              SmartParking
            </h2>

            <p style={{
              color: '#6b7280',
              marginBottom: 0
            }}>
              Xin chào, {currentUser?.full_name ||
                currentUser?.username || 'User'}
            </p>
          </div>

          <button
            onClick={onLogout}
            style={{
              background: '#ef4444',
              color: '#ffffff',
              border: 'none',
              borderRadius: '8px',
              padding: '12px 20px',
              cursor: 'pointer'
            }}
          >
            Đăng xuất
          </button>
        </div>

        {/* Available parking spaces */}
        <div style={{
          ...cardStyle,
          textAlign: 'center'
        }}>
          <p style={{ color: '#6b7280' }}>
            Số chỗ đỗ còn trống
          </p>

          <div style={{
            fontSize: '52px',
            fontWeight: 700,
            color: '#15803d'
          }}>
            {total ? `${available} / ${total}` : '--'}
          </div>

          <p style={{
            color: available > 0
              ? '#15803d'
              : '#6b7280'
          }}>
            {!total
              ? 'Đang chờ dữ liệu bãi đỗ'
              : available > 0
                ? 'Bãi đỗ vẫn còn chỗ'
                : 'Bãi đỗ đã hết chỗ trống'}
          </p>

          <div style={{
            background: '#eeeeee',
            height: '12px',
            borderRadius: '20px',
            overflow: 'hidden'
          }}>
            <div style={{
              width: `${percentage}%`,
              height: '100%',
              background: '#22c55e',
              transition: 'width 0.3s'
            }} />
          </div>
        </div>

        {/* Parking layout */}
        <div style={cardStyle}>
          <h3>Tình trạng bãi đỗ</h3>

          <div style={{
            display: 'grid',
            gridTemplateColumns:
              'repeat(auto-fit, minmax(110px, 1fr))',
            gap: '12px'
          }}>
            {slots.map(([id, value]) => {
              const status =
                typeof value === 'string'
                  ? value
                  : value?.status;

              const free = status === 'available';
              const occupied = status === 'occupied';

              return (
                <div
                  key={id}
                  style={{
                    textAlign: 'center',
                    padding: '20px 10px',
                    borderRadius: '10px',
                    border: `1px solid ${
                      free ? '#22c55e' :
                      occupied ? '#ef4444' : '#9ca3af'
                    }`,
                    background:
                      free ? '#e8f5e9' :
                      occupied ? '#fce8e8' : '#f3f4f6'
                  }}
                >
                  <div style={{ fontSize: '25px' }}>
                    {free ? '🅿️' : occupied ? '🚗' : '—'}
                  </div>

                  <p>{id}</p>
                </div>
              );
            })}
          </div>

          {!total && (
            <p>Chưa có dữ liệu ô đỗ.</p>
          )}

          <div style={{
            textAlign: 'center',
            marginTop: '24px'
          }}>
            <span style={{ color: '#15803d' }}>
              ● Còn trống
            </span>

            <span style={{
              color: '#dc2626',
              marginLeft: '20px'
            }}>
              ● Đã có xe
            </span>
          </div>
        </div>

        {/* Personal parking information */}
        <div style={cardStyle}>
          <h3>Thông tin gửi xe của tôi</h3>

          <p style={{ color: '#6b7280' }}>
            Chưa có thông tin phiên gửi xe cá nhân.
          </p>

          <hr style={{
            border: 0,
            borderTop: '1px solid #e5e7eb'
          }} />

          <p>Phí gửi xe tạm tính</p>

          <h2>-- đ</h2>
        </div>

      </div>
    </div>
  );
};

export default UserDashboard;
