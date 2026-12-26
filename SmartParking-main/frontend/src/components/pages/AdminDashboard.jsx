
import React, { useEffect, useState } from 'react';

import LiveFeed from '../LiveFeed';
import ActivityLog from '../ActivityLog';
import SessionsTable from '../SessionsTable';

import { authFetch } from '../../lib/auth';


// ==========================================
// STYLES
// ==========================================

const panel = {
  background: '#17212e',
  border: '1px solid #334155',
  borderRadius: 14,
  padding: 20,
  minWidth: 0
};

const button = {
  background: '#2563eb',
  color: '#ffffff',
  border: 'none',
  borderRadius: 8,
  padding: '11px 16px',
  cursor: 'pointer'
};

const selectStyle = {
  width: '100%',
  background: '#0f172a',
  color: '#ffffff',
  border: '1px solid #475569',
  borderRadius: 8,
  padding: 12,
  marginTop: 6,
  marginBottom: 14
};

const previewStyle = {
  width: '100%',
  height: 360,
  objectFit: 'contain',
  background: '#080d15',
  borderRadius: 10
};


// ==========================================
// API REQUEST
// ==========================================

async function simulationRequest(
  path,
  token,
  method = 'GET',
  body
) {

  const options = { method };

  if (body !== undefined) {
    options.body = body;
  }

  const response = await authFetch(
    path,
    options,
    token
  );

  const data = await response.json();

  if (!response.ok) {

    throw new Error(
      typeof data.detail === 'string'
        ? data.detail
        : JSON.stringify(data.detail || 'API error')
    );

  }

  return data;

}


// ==========================================
// CAMERA SOURCE SELECTOR
// ==========================================

function CameraSource({
  camera,
  token,
  onStart,
  onStop
}) {

  const [mode, setMode] = useState('images');

  const [files, setFiles] = useState([]);

  const [filename, setFilename] = useState('');

  const [error, setError] = useState('');

  const [busy, setBusy] = useState(false);

  const [loading, setLoading] = useState(true);

  const [refresh, setRefresh] = useState(0);

  const folder = `${camera}_${mode}`;


  // Read available files from backend folder

  useEffect(() => {

    let active = true;

    setFiles([]);
    setFilename('');
    setError('');
    setLoading(true);

    const loadFiles = async () => {

      try {

        const data = await simulationRequest(
          `/simulation/files/${folder}`,
          token
        );

        if (!active) return;

        const list = data.files || [];

        setFiles(list);

        setFilename(
          list[0]?.name || ''
        );

      } catch (err) {

        if (active) {
          setError(err.message);
        }

      } finally {

        if (active) {
          setLoading(false);
        }

      }

    };

    loadFiles();

    return () => {
      active = false;
    };

  }, [folder, token, refresh]);


  // Start selected camera

  const handleStart = async () => {

    if (!filename) return;

    setBusy(true);
    setError('');

    try {

      await onStart(folder, filename);

    } catch (err) {

      setError(err.message);

    } finally {

      setBusy(false);

    }

  };


  // Stop selected camera

  const handleStop = async () => {

    setBusy(true);
    setError('');

    try {

      await onStop();

    } catch (err) {

      setError(err.message);

    } finally {

      setBusy(false);

    }

  };


  return (

    <div style={{ marginTop: 18 }}>

      <h3>Nguồn dữ liệu đầu vào</h3>

      <label>Loại nguồn</label>

      <select
        style={selectStyle}
        value={mode}
        disabled={busy}
        onChange={e => {

          setFilename('');
          setMode(e.target.value);

        }}
      >

        <option value="images">
          Ảnh tĩnh
        </option>

        <option value="videos">
          Video giả lập camera
        </option>

      </select>


      <label>Thư mục đầu vào</label>

      <div style={{

        background: '#0f172a',
        borderRadius: 8,
        padding: 12,
        marginTop: 6,
        marginBottom: 14,
        color: '#94a3b8',
        overflowWrap: 'anywhere'

      }}>

        test_data/{folder}/

      </div>


      <label>Chọn file</label>

      <select
        style={selectStyle}
        value={filename}
        disabled={busy || loading}
        onChange={e =>
          setFilename(e.target.value)
        }
      >

        {files.length === 0 && (

          <option value="">

            {loading
              ? 'Đang tải danh sách...'
              : 'Thư mục chưa có dữ liệu'}

          </option>

        )}

        {files.map(file => (

          <option
            key={file.name}
            value={file.name}
          >

            {file.name}

          </option>

        ))}

      </select>


      {filename && (

        <p style={{

          color: '#94a3b8',
          fontSize: 13,
          overflowWrap: 'anywhere'

        }}>

          Đường dẫn:
          {' '}
          test_data/{folder}/{filename}

        </p>

      )}


      <div style={{

        display: 'flex',
        flexWrap: 'wrap',
        gap: 8

      }}>

        <button
          style={button}
          onClick={handleStart}
          disabled={!filename || busy || loading}
        >

          {busy
            ? 'Đang xử lý...'
            : 'Bắt đầu nhận diện'}

        </button>


        <button
          style={{
            ...button,
            background: '#b91c1c'
          }}
          onClick={handleStop}
          disabled={busy}
        >

          Dừng

        </button>


        <button
          style={{
            ...button,
            background: '#475569'
          }}
          disabled={busy || loading}
          onClick={() =>
            setRefresh(value => value + 1)
          }
        >

          Làm mới danh sách

        </button>

      </div>


      {error && (

        <p style={{ color: '#f87171' }}>

          {error}

        </p>

      )}

    </div>

  );

}


// ==========================================
// ADMIN DASHBOARD
// ==========================================

export default function AdminDashboard({

  currentUser,
  feedState,
  setFeedState,
  wsData,
  wsStatus,
  token,
  onLogout,
  allowedPages = [],
  onNavigate

}) {

  const [cam1, setCam1] = useState({});

  const [cam1Error, setCam1Error] = useState('');

  const stats = wsData?.stats || {};


  // ==========================================
  // STATISTICS
  // ==========================================

  const cards = [

    {
      label: 'Tổng số ô đỗ',
      value: stats.total ?? '—',
      color: '#60a5fa'
    },

    {
      label: 'Ô còn trống',
      value: stats.available ?? '—',
      color: '#22c55e'
    },

    {
      label: 'Ô đã sử dụng',
      value: stats.occupied ?? '—',
      color: '#f87171'
    },

    {
      label: 'Xe vào hôm nay',
      value: '—',
      color: '#60a5fa'
    },

    {
      label: 'Xe ra hôm nay',
      value: '—',
      color: '#fbbf24'
    },

    {
      label: 'Doanh thu hôm nay',
      value: '—',
      color: '#22c55e'
    }

  ];


  // ==========================================
  // GET CAMERA 1 AI RESULT
  // ==========================================

  useEffect(() => {

    let active = true;

    let timer;

    const poll = async () => {

      try {

        const data = await simulationRequest(
          '/simulation/cam1/result',
          token
        );

        if (active) {

          setCam1(data);

          setCam1Error('');

        }

      } catch (err) {

        if (active) {

          setCam1Error(err.message);

        }

      } finally {

        if (active) {

          timer = setTimeout(poll, 1000);

        }

      }

    };

    poll();

    return () => {

      active = false;

      clearTimeout(timer);

    };

  }, [token]);


  // ==========================================
  // START CAMERA 1
  // ==========================================

  const startCam1 = async (folder, filename) => {

    await simulationRequest(

      '/simulation/cam1/start',

      token,

      'POST',

      {
        folder,
        filename
      }

    );

    setCam1({
      running: true,
      source: filename
    });

  };


  // ==========================================
  // STOP CAMERA 1
  // ==========================================

  const stopCam1 = async () => {

    await simulationRequest(

      '/simulation/cam1/stop',

      token,

      'POST',

      {}

    );

    setCam1(previous => ({

      ...previous,

      running: false

    }));

  };


  // ==========================================
  // START CAMERA 2
  // ==========================================

  const startCam2 = async (folder, filename) => {

    const data = await simulationRequest(

      '/simulation/cam2/start',

      token,

      'POST',

      {
        folder,
        filename
      }

    );

    setFeedState(previous => ({

      ...previous,

      mode: data.mode || 'upload',

      source: data.source,

      token: Date.now(),

      activeCameraId: null

    }));

  };


  // ==========================================
  // STOP CAMERA 2
  // ==========================================

  const stopCam2 = async () => {

    await simulationRequest(

      '/simulation/cam2/stop',

      token,

      'POST',

      {}

    );

    setFeedState(previous => ({

      ...previous,

      mode: 'none',

      source: null,

      token: Date.now(),

      activeCameraId: null

    }));

  };


  // ==========================================
  // MAIN INTERFACE
  // ==========================================

  return (

    <main style={{

      minHeight: '100vh',

      background: '#0b111b',

      color: '#f1f5f9',

      padding: 24,

      boxSizing: 'border-box'

    }}>

      <div style={{

        maxWidth: 1500,

        margin: '0 auto',

        display: 'grid',

        gap: 20

      }}>


        {/* HEADER */}

        <header style={{

          ...panel,

          display: 'flex',

          alignItems: 'center',

          justifyContent: 'space-between',

          flexWrap: 'wrap',

          gap: 12

        }}>

          <div>

            <h1 style={{ margin: 0 }}>

              SmartParking — Admin Dashboard

            </h1>

            <p style={{
              color: '#94a3b8',
              marginBottom: 0
            }}>

              AI Parking Management System

            </p>

            <p style={{

              color: wsStatus === 'connected'
                ? '#22c55e'
                : '#f87171'

            }}>

              Simulation Mode | {wsStatus}

            </p>

          </div>


          <div style={{

            display: 'flex',

            alignItems: 'center',

            flexWrap: 'wrap',

            gap: 12

          }}>

            <select
              style={button}
              value="Dashboard"
              onChange={e =>
                onNavigate(e.target.value)
              }
            >

              {allowedPages.map(page => (

                <option
                  key={page}
                  value={page}
                >

                  {page}

                </option>

              ))}

            </select>

            <span>

              {currentUser?.username || 'Admin'}

            </span>

            <button
              style={{
                ...button,
                background: '#b91c1c'
              }}
              onClick={onLogout}
            >

              Đăng xuất

            </button>

          </div>

        </header>


        {/* STATISTICS CARDS */}

        <section style={{

          display: 'grid',

          gridTemplateColumns:
            'repeat(auto-fit, minmax(160px, 1fr))',

          gap: 12

        }}>

          {cards.map(card => (

            <div
              key={card.label}
              style={panel}
            >

              <small style={{
                color: '#94a3b8'
              }}>

                {card.label}

              </small>

              <h2 style={{

                color: card.color,

                margin: '12px 0 0'

              }}>

                {card.value}

              </h2>

            </div>

          ))}

        </section>


        {/* TWO CAMERA PANELS */}

        <section style={{

          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          alignItems: 'start',
          gap: 20,
          height: 'auto',
          minHeight: 0,
          position: 'relative',
          overflow: 'visible'
        }}>


          {/* ================================= */}
          {/* CAMERA 1 - LICENSE PLATE          */}
          {/* ================================= */}

          <div style={panel}>

            <h2>

              Camera 1 — Nhận diện biển số

            </h2>

            <p style={{ color: '#94a3b8' }}>

              License Plate Recognition

            </p>


            {/* Camera 1 AI image */}

            {cam1.image ? (

              <img
                src={
                  `data:image/jpeg;base64,${cam1.image}`
                }
                alt="License plate recognition result"
                style={previewStyle}
              />

            ) : (

              <div style={{

                ...previewStyle,

                display: 'grid',

                placeItems: 'center',

                color: '#94a3b8'

              }}>

                {cam1.running
                  ? 'AI đang nhận diện biển số...'
                  : 'Chưa chọn nguồn Camera 1'}

              </div>

            )}


            {/* Camera 1 source selection */}

            <CameraSource

              camera="cam1"

              token={token}

              onStart={startCam1}

              onStop={stopCam1}

            />


            {/* Camera 1 recognition results */}

            <div style={{

              marginTop: 20,

              background: '#0f172a',

              borderRadius: 10,

              padding: 18

            }}>

              <h3>Kết quả nhận diện</h3>

              <small style={{
                color: '#94a3b8'
              }}>

                Biển số phương tiện

              </small>

              <h1 style={{

                color: '#22c55e',

                margin: '10px 0 18px'

              }}>

                {cam1.plate || '—'}

              </h1>


              <p>

                Nguồn đang xử lý:
                {' '}
                {cam1.source || 'Chưa chọn'}

              </p>


              <p>

                Độ tin cậy:
                {' '}

                {cam1.confidence != null

                  ? `${(
                      cam1.confidence * 100
                    ).toFixed(1)}%`

                  : '—'}

              </p>


              <p>

                Thời gian xử lý:
                {' '}

                {cam1.processing_ms != null

                  ? `${cam1.processing_ms} ms`

                  : '—'}

              </p>


              <p>

                Trạng thái:
                {' '}

                {cam1.running

                  ? 'Đang nhận diện'

                  : cam1.source

                    ? 'Đã dừng / Hoàn tất'

                    : 'Chờ nguồn đầu vào'}

              </p>


              {(cam1.error || cam1Error) && (

                <p style={{
                  color: '#f87171'
                }}>

                  {cam1.error || cam1Error}

                </p>

              )}

            </div>


            <button
              style={{
                ...button,
                marginTop: 16
              }}
              onClick={() =>
                onNavigate('LPR')
              }
            >

              Xem lịch sử biển số

            </button>

          </div>


          {/* ================================= */}
          {/* CAMERA 2 - PARKING OCCUPANCY      */}
          {/* ================================= */}

          <div style={panel}>

            <h2>

              Camera 2 — Nhận diện bãi đỗ

            </h2>

            <p style={{ color: '#94a3b8' }}>

              Parking Occupancy Detection

            </p>


            {/* Existing parking AI pipeline */}
           <div style={{

             width: '100%',
             height: '420px',
             position: 'relative',
             overflow: 'hidden',
             borderRadius: 10
           }}></div>
           
            <LiveFeed

              feedState={feedState}

            />


            {/* Camera 2 source selection */}

            <CameraSource

              camera="cam2"

              token={token}

              onStart={startCam2}

              onStop={stopCam2}

            />


            {/* Camera 2 recognition results */}

            <div style={{

              marginTop: 20,

              background: '#0f172a',

              padding: 18,

              borderRadius: 10

            }}>

              <h3>

                Kết quả nhận diện bãi đỗ

              </h3>

              <p>

                Tổng số ô đỗ:
                {' '}
                {stats.total ?? '—'}

              </p>

              <p style={{
                color: '#22c55e'
              }}>

                Ô còn trống:
                {' '}
                {stats.available ?? '—'}

              </p>

              <p style={{
                color: '#f87171'
              }}>

                Ô đã sử dụng:
                {' '}
                {stats.occupied ?? '—'}

              </p>

              <p>

                Tỷ lệ lấp đầy:
                {' '}

                {stats.occupancy_rate != null

                  ? `${Number(
                      stats.occupancy_rate
                    ).toFixed(1)}%`

                  : '—'}

              </p>


              <p style={{
                overflowWrap: 'anywhere'
              }}>

                Nguồn:
                {' '}
                {feedState?.source || 'Chưa chọn'}

              </p>

            </div>


            <button
              style={{
                ...button,
                marginTop: 16
              }}
              onClick={() =>
                onNavigate('SlotEditor')
              }
            >

              Thiết lập vị trí ô đỗ

            </button>

          </div>

        </section>


        {/* PARKING HISTORY */}

        <section style={{

          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: 20,
          marginTop: 24,
          position: 'relative',
          height: 'auto',
          alignItems: 'start'
        }}>

          <div style={{ minWidth: 0 }}>
            <ActivityLog />
          </div>

          <div style={{ minWidth: 0 }}>
           <SessionsTable />
          </div>

        </section>

      </div>

    </main>

  );

}
