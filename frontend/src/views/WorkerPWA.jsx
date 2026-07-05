import React, { useState, useEffect } from 'react';
import { Navigation, Compass, User, RefreshCw, CheckCircle, ArrowRight, Play, Home, MapPin, Zap, X } from 'lucide-react';
import MapContainer from '../components/MapContainer';

const API_BASE = 'http://localhost:8000/api';

export default function WorkerPWA({ navigate, theme = 'dark', isStandalone = false, isSimulator = false }) {
  const [workers, setWorkers] = useState([]);
  const [selectedWorkerId, setSelectedWorkerId] = useState('');
  const [currentWorker, setCurrentWorker] = useState(null);
  const [activeRoute, setActiveRoute] = useState(null);
  const [currentWaypointIndex, setCurrentWaypointIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [gpsSimulating, setGpsSimulating] = useState(false);

  // Fetch workers
  const fetchWorkers = async () => {
    try {
      const res = await fetch(`${API_BASE}/workers/`);
      if (res.ok) {
        const data = await res.json();
        setWorkers(data);
      }
    } catch (err) {
      console.error("Error fetching workers:", err);
    }
  };

  useEffect(() => {
    fetchWorkers();
  }, []);

  // Update selected worker state
  useEffect(() => {
    if (selectedWorkerId) {
      const w = workers.find(x => x.id === parseInt(selectedWorkerId));
      setCurrentWorker(w);
      setActiveRoute(null);
      setCurrentWaypointIndex(0);
    } else {
      setCurrentWorker(null);
      setActiveRoute(null);
    }
  }, [selectedWorkerId, workers]);

  // Request optimized routing for selected worker
  const handleFetchRoute = async () => {
    if (!currentWorker) return;
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/routing/optimize?worker_id=${currentWorker.id}&fill_threshold=50.0`);
      if (res.ok) {
        const data = await res.json();
        setActiveRoute(data);
        setCurrentWaypointIndex(0);
      } else {
        alert("Failed to fetch route. Make sure worker is active.");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Simulate GPS coordinates update as worker moves
  const handleSimulateGPSUpdate = async (lat, lng) => {
    if (!currentWorker) return;
    setGpsSimulating(true);
    try {
      const res = await fetch(`${API_BASE}/workers/${currentWorker.id}/location`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ latitude: lat, longitude: lng, is_active: true })
      });
      if (res.ok) {
        const updatedWorker = await res.json();
        setCurrentWorker(updatedWorker);
        fetchWorkers();
      }
    } catch (err) {
      console.error("GPS simulation error:", err);
    } finally {
      setGpsSimulating(false);
    }
  };

  // Advance to the next waypoint in the queue
  const handleNextStop = () => {
    if (!activeRoute || currentWaypointIndex >= activeRoute.waypoints.length - 1) return;
    const nextIdx = currentWaypointIndex + 1;
    setCurrentWaypointIndex(nextIdx);
    const nextWaypoint = activeRoute.waypoints[nextIdx];
    handleSimulateGPSUpdate(nextWaypoint.latitude, nextWaypoint.longitude);
  };

  // Simulate emptying the compartments of the current bin
  const handleCompleteCollection = async () => {
    if (!activeRoute) return;
    const currentWaypoint = activeRoute.waypoints[currentWaypointIndex];
    if (currentWaypoint.type !== 'bin') return;

    setLoading(true);
    try {
      const binsRes = await fetch(`${API_BASE}/bins/`);
      const binsData = await binsRes.json();
      const targetBin = binsData.find(b => b.id === currentWaypoint.bin_id);
      
      if (!targetBin) throw new Error("Bin not found in local registries.");

      const telemetryRes = await fetch(`${API_BASE}/bins/telemetry`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mac_address: targetBin.mac_address,
          organic_distance: 100.0,
          inorganic_distance: 100.0
        })
      });

      if (telemetryRes.ok) {
        alert(`Bin emptied: ${currentWaypoint.location_name}. Sensors reset to 0%.`);
        handleFetchRoute();
      } else {
        alert("Failed to report collection completion to server.");
      }
    } catch (err) {
      alert("Error logging completion: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const currentWaypoint = activeRoute?.waypoints?.[currentWaypointIndex];
  const isFinalStop = activeRoute && (currentWaypointIndex === activeRoute.waypoints.length - 1);

  // Theme-based style tokens
  const bg = theme === 'dark' ? 'bg-slate-950' : 'bg-slate-50';
  const cardBg = theme === 'dark' ? 'bg-slate-900/70 backdrop-blur-md' : 'bg-white/80 backdrop-blur-md';
  const textMain = theme === 'dark' ? 'text-slate-100' : 'text-slate-900';
  const textMuted = theme === 'dark' ? 'text-slate-400' : 'text-slate-500';
  const inputCls = theme === 'dark'
    ? 'flex-1 bg-slate-950/80 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 transition'
    : 'flex-1 bg-slate-100 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 focus:bg-white transition';
  const headerBg = theme === 'dark'
    ? 'bg-slate-900/80 backdrop-blur-md border-b border-slate-800/60'
    : 'bg-white/80 backdrop-blur-md border-b border-slate-100/80';

  const emptyStateBg = theme === 'dark'
    ? 'bg-slate-900/50 border-dashed border-slate-800'
    : 'bg-slate-100/50 border-dashed border-slate-200';

  return (
    <div className={`min-h-full ${bg} ${textMain} flex flex-col font-sans ${isSimulator ? 'h-full overflow-hidden' : 'min-h-screen max-w-md mx-auto shadow-2xl'}`}>
      
      {/* PWA App Bar */}
      <header className={`sticky top-0 z-[1100] p-4 flex justify-between items-center shrink-0 ${headerBg}`}>
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 bg-indigo-650 bg-indigo-600 rounded-full flex items-center justify-center shadow">
            <Compass className="w-3.5 h-3.5 text-white animate-spin-slow" />
          </div>
          <h1 className="font-extrabold text-sm tracking-tight">CleanCycle Operator</h1>
        </div>
        <div className="flex items-center gap-2">
          <div className="text-[9px] text-emerald-500 font-bold bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
            ● Live
          </div>
          {isStandalone && navigate && (
            <button
              onClick={() => navigate('/')}
              className={`flex items-center gap-1 text-[10px] px-2 py-1 rounded-lg font-bold cursor-pointer transition border-none ${
                theme === 'dark' ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <Home className="w-3 h-3" /> Dashboard
            </button>
          )}
        </div>
      </header>

      <div className="p-4 flex-1 flex flex-col gap-4 overflow-y-auto">
        
        {/* Worker Selector */}
        <div className={`p-4 rounded-2xl shadow-md border-none ${cardBg}`}>
          <label className={`flex items-center gap-1.5 text-[10px] uppercase font-bold tracking-wider mb-2 ${textMuted}`}>
            <User className="w-3.5 h-3.5 text-indigo-500" /> Choose Operator Account
          </label>
          <div className="flex gap-2">
            <select
              value={selectedWorkerId}
              onChange={(e) => setSelectedWorkerId(e.target.value)}
              className={inputCls}
            >
              <option value="">Select profile...</option>
              {workers.map(w => (
                <option key={w.id} value={w.id}>{w.name} ({w.vehicle_type})</option>
              ))}
            </select>
            {currentWorker && (
              <button
                onClick={handleFetchRoute}
                disabled={loading}
                className="bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 px-3.5 rounded-xl text-xs font-bold transition flex items-center justify-center cursor-pointer disabled:opacity-60 border-none shadow"
              >
                {loading
                  ? <RefreshCw className="w-3.5 h-3.5 animate-spin text-white" />
                  : <Play className="w-3.5 h-3.5 text-white" />
                }
              </button>
            )}
          </div>

          {/* Route Summary Bar */}
          {activeRoute && (
            <div className={`mt-3 px-3 py-2 rounded-xl text-[10px] flex justify-between items-center border-none ${
              theme === 'dark' ? 'bg-indigo-950/40 text-indigo-300' : 'bg-indigo-50 text-indigo-700'
            }`}>
              <span className="font-bold">{activeRoute.waypoints.length} stops</span>
              <span>•</span>
              <span>{(activeRoute.total_distance_meters / 1000).toFixed(2)} km route</span>
              <span>•</span>
              <span className="font-bold">{activeRoute.vehicle_type}</span>
            </div>
          )}
        </div>

        {/* Dynamic Route Waypoint Controller */}
        {activeRoute ? (
          <div className="flex flex-col gap-4 flex-1">
            
            {/* Live Navigation Map View */}
            <div className="h-56 w-full rounded-2xl overflow-hidden shadow-lg">
              <MapContainer
                bins={activeRoute.waypoints.filter(w => w.type === 'bin').map(w => ({
                  id: w.bin_id,
                  location_name: w.location_name,
                  latitude: w.latitude,
                  longitude: w.longitude,
                  organic_fill_rate: w.organic_fill || 0,
                  inorganic_fill_rate: w.inorganic_fill || 0,
                  bin_type: 'Hostel',
                  last_updated: new Date()
                }))}
                workers={currentWorker ? [currentWorker] : []}
                activeRoute={activeRoute}
                mapCenter={currentWaypoint ? [currentWaypoint.latitude, currentWaypoint.longitude] : [5.6080, -0.1880]}
                theme={theme}
              />
            </div>

            {/* Waypoint progress bar */}
            <div className={`w-full h-1 rounded-full overflow-hidden ${theme === 'dark' ? 'bg-slate-800' : 'bg-slate-200'}`}>
              <div
                className="h-1 bg-indigo-500 rounded-full transition-all duration-500"
                style={{ width: `${((currentWaypointIndex + 1) / activeRoute.waypoints.length) * 100}%` }}
              />
            </div>

            {/* Current Waypoint Details Card */}
            {currentWaypoint && (
              <div className={`rounded-2xl p-4 shadow-xl border-none flex flex-col gap-3 relative overflow-hidden ${
                theme === 'dark' ? 'bg-slate-900/80 backdrop-blur-md' : 'bg-white/90 backdrop-blur-md shadow-slate-200'
              }`}>
                {/* Decorative gradient blob */}
                <div className="absolute top-0 right-0 w-28 h-28 bg-indigo-500/5 rounded-full blur-2xl pointer-events-none" />
                
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-extrabold uppercase bg-indigo-500/15 text-indigo-500 px-2.5 py-1 rounded-full">
                    Stop {currentWaypointIndex + 1} / {activeRoute.waypoints.length}
                  </span>
                  <span className={`text-[10px] font-semibold capitalize px-2 py-0.5 rounded-full ${
                    currentWaypoint.type === 'bin' 
                      ? 'bg-amber-500/10 text-amber-500'
                      : currentWaypoint.type === 'depot'
                        ? 'bg-emerald-500/10 text-emerald-500'
                        : 'bg-slate-500/10 text-slate-500'
                  }`}>
                    {currentWaypoint.type}
                  </span>
                </div>

                <div>
                  <h3 className={`font-extrabold text-base ${textMain}`}>{currentWaypoint.location_name}</h3>
                  <p className={`text-[10px] mt-0.5 font-mono ${textMuted}`}>
                    {currentWaypoint.latitude.toFixed(5)}, {currentWaypoint.longitude.toFixed(5)}
                  </p>
                </div>

                {currentWaypoint.type === 'bin' && (
                  <div className={`grid grid-cols-2 gap-3 mt-1 p-3 rounded-xl border-none ${
                    theme === 'dark' ? 'bg-slate-950/60' : 'bg-slate-50/80'
                  }`}>
                    <div>
                      <div className={`text-[9px] uppercase font-bold ${textMuted}`}>Organic</div>
                      <div className="text-sm font-black text-emerald-500">{Math.round(currentWaypoint.organic_fill)}% Full</div>
                      <div className="mt-1 h-1 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div className="h-1 bg-emerald-500 rounded-full" style={{ width: `${currentWaypoint.organic_fill}%` }} />
                      </div>
                    </div>
                    <div>
                      <div className={`text-[9px] uppercase font-bold ${textMuted}`}>Inorganic</div>
                      <div className="text-sm font-black text-amber-500">{Math.round(currentWaypoint.inorganic_fill)}% Full</div>
                      <div className="mt-1 h-1 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div className="h-1 bg-amber-500 rounded-full" style={{ width: `${currentWaypoint.inorganic_fill}%` }} />
                      </div>
                    </div>
                  </div>
                )}

                {/* Action buttons */}
                <div className="flex gap-2 mt-1">
                  {currentWaypoint.type === 'bin' && (
                    <button
                      onClick={handleCompleteCollection}
                      disabled={loading}
                      className="flex-1 flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-bold py-2.5 rounded-xl text-xs transition cursor-pointer border-none shadow disabled:opacity-60"
                    >
                      <CheckCircle className="w-4 h-4" />
                      {loading ? "Processing..." : "Empty Bin"}
                    </button>
                  )}
                  
                  {!isFinalStop ? (
                    <button
                      onClick={handleNextStop}
                      disabled={gpsSimulating}
                      className={`flex-1 flex items-center justify-center gap-1.5 font-bold py-2.5 rounded-xl text-xs transition cursor-pointer border-none shadow disabled:opacity-60 ${
                        theme === 'dark' 
                          ? 'bg-slate-800 hover:bg-slate-700 text-white' 
                          : 'bg-slate-200 hover:bg-slate-300 text-slate-800'
                      }`}
                    >
                      {gpsSimulating ? "Moving..." : "Next Stop"}
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <div className="flex-1 flex items-center justify-center gap-1.5 text-xs font-bold text-emerald-500 bg-emerald-500/10 py-2.5 rounded-xl border-none">
                      <CheckCircle className="w-4 h-4" /> Route Complete!
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Stops list mini scroll */}
            <div className={`rounded-2xl p-3 border-none shadow-md ${cardBg}`}>
              <h4 className={`text-[10px] uppercase font-bold tracking-wider mb-2 ${textMuted}`}>All Stops</h4>
              <div className="space-y-1.5 max-h-28 overflow-y-auto pr-1">
                {activeRoute.waypoints.map((wp, i) => (
                  <div key={i} className={`flex items-center gap-2 text-[10px] p-1.5 rounded-lg transition ${
                    i === currentWaypointIndex 
                      ? 'bg-indigo-500/10 text-indigo-500 font-bold' 
                      : i < currentWaypointIndex 
                        ? `${textMuted} line-through opacity-50` 
                        : textMuted
                  }`}>
                    <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[8px] font-bold shrink-0 ${
                      i < currentWaypointIndex 
                        ? 'bg-emerald-500/20 text-emerald-500' 
                        : i === currentWaypointIndex 
                          ? 'bg-indigo-500 text-white' 
                          : theme === 'dark' ? 'bg-slate-800 text-slate-400' : 'bg-slate-200 text-slate-500'
                    }`}>
                      {i < currentWaypointIndex ? '✓' : i + 1}
                    </span>
                    <span className="truncate">{wp.location_name}</span>
                  </div>
                ))}
              </div>
            </div>

          </div>
        ) : (
          /* Empty state */
          <div className={`flex-1 border rounded-2xl flex flex-col items-center justify-center text-center p-6 h-64 ${emptyStateBg}`}>
            <div className={`w-14 h-14 rounded-full flex items-center justify-center mb-3 ${
              theme === 'dark' ? 'bg-slate-800' : 'bg-slate-200'
            }`}>
              <Navigation className={`w-6 h-6 ${theme === 'dark' ? 'text-slate-600' : 'text-slate-400'}`} />
            </div>
            <p className={`text-xs font-semibold ${theme === 'dark' ? 'text-slate-400' : 'text-slate-600'}`}>No Active Route</p>
            <p className={`text-[11px] mt-1 max-w-[200px] ${textMuted}`}>
              {selectedWorkerId 
                ? "Tap the play button above to load your collection route." 
                : "Select your operator account to access dispatch directions."}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
