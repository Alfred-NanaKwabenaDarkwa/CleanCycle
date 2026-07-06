import React, { useState, useEffect, useCallback } from 'react';
import { Truck, RefreshCw, Trash2, AlertTriangle, CheckCircle, Activity, Filter, Navigation, Route, X, MapPin } from 'lucide-react';
import MapContainer from '../components/MapContainer';

const API_BASE = 'http://localhost:8000/api';
// Campus depot — Elizabeth Sey Hall, University of Ghana
const DEPOT = { latitude: 5.6369, longitude: -0.1881, location_name: '🏭 Campus Depot (Return Point)' };

// Haversine distance in km between two [lat, lng] points
function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function FillBar({ value, color }) {
  return (
    <div className="flex items-center gap-2 flex-1">
      <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-700 ${color}`}
          style={{ width: `${Math.min(value, 100)}%` }}
        />
      </div>
      <span className={`text-xs font-bold w-8 text-right ${color.replace('bg-', 'text-')}`}>
        {value.toFixed(0)}%
      </span>
    </div>
  );
}

function statusInfo(organicFill, inorganicFill) {
  const max = Math.max(organicFill, inorganicFill);
  if (max >= 80) return { label: 'Critical', color: 'text-rose-400', dotColor: 'bg-rose-500', pulse: true,  barColor: 'bg-rose-500' };
  if (max >= 50) return { label: 'Warning',  color: 'text-amber-400', dotColor: 'bg-amber-500', pulse: false, barColor: 'bg-amber-500' };
  return             { label: 'Stable',   color: 'text-emerald-400', dotColor: 'bg-emerald-500', pulse: false, barColor: 'bg-emerald-500' };
}

export default function DriverView({ navigate, theme = 'dark' }) {
  const [allBins, setAllBins] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [mapCenter, setMapCenter] = useState([5.6516, -0.1870]);
  const [selectedBin, setSelectedBin] = useState(null);
  const [filter, setFilter] = useState('all');
  const [view, setView] = useState('split');

  // Route state
  const [collectionRoute, setCollectionRoute] = useState(null); // { waypoints: [...], driverPos: [lat,lng] }
  const [routeBuilding, setRouteBuilding] = useState(false);
  const [driverPos, setDriverPos] = useState([5.6480, -0.1855]); // Default: UG campus area

  const fetchData = async () => {
    setLoading(true);
    try {
      const [binsRes, workersRes] = await Promise.all([
        fetch(`${API_BASE}/bins/`),
        fetch(`${API_BASE}/workers/`),
      ]);
      if (binsRes.ok) setAllBins(await binsRes.json());
      if (workersRes.ok) setWorkers(await workersRes.json());
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 15000);
    return () => clearInterval(interval);
  }, []);

  // Try to get the driver's real GPS position
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setDriverPos([pos.coords.latitude, pos.coords.longitude]),
        () => {} // Silently fall back to default
      );
    }
  }, []);

  const buildCollectionRoute = useCallback(() => {
    setRouteBuilding(true);
    // Filter bins that need collection (fill >= 80% = Critical) — nearest first
    const needsCollection = allBins.filter(
      (b) => Math.max(b.organic_fill_rate, b.inorganic_fill_rate) >= 80
    );

    if (needsCollection.length === 0) {
      alert('No bins currently need collection (all fills below 80%).');
      setRouteBuilding(false);
      return;
    }

    // Sort by distance from driver position (nearest first — greedy nearest-neighbor)
    const sorted = [...needsCollection].sort((a, b) => {
      const da = haversine(driverPos[0], driverPos[1], a.latitude, a.longitude);
      const db = haversine(driverPos[0], driverPos[1], b.latitude, b.longitude);
      return da - db;
    });

    // Compute cumulative distance along the route
    let cumDist = 0;
    const stopsWithDist = sorted.map((b, i) => {
      const prevLat = i === 0 ? driverPos[0] : sorted[i - 1].latitude;
      const prevLng = i === 0 ? driverPos[1] : sorted[i - 1].longitude;
      const segDist = haversine(prevLat, prevLng, b.latitude, b.longitude);
      cumDist += segDist;
      return {
        ...b,
        stopIndex: i + 1,
        distFromDriver: haversine(driverPos[0], driverPos[1], b.latitude, b.longitude),
        segmentDist: segDist,
        cumulativeDist: cumDist,
      };
    });

    // Final leg back to depot
    const lastBin = stopsWithDist[stopsWithDist.length - 1];
    const depotDist = haversine(lastBin.latitude, lastBin.longitude, DEPOT.latitude, DEPOT.longitude);
    const totalDist = cumDist + depotDist;

    // Build waypoints: driver start → sorted bins → depot
    const waypoints = [
      { latitude: driverPos[0], longitude: driverPos[1], location_name: '📍 Your Position (Start)', isDriver: true },
      ...stopsWithDist,
      { ...DEPOT, isDepot: true },
    ];

    setCollectionRoute({ waypoints, totalBins: sorted.length, totalDist });
    setMapCenter([sorted[0].latitude, sorted[0].longitude]);
    setRouteBuilding(false);
  }, [allBins, driverPos]);

  // Filtered bins for list view
  const filteredBins = allBins.filter((bin) => {
    const max = Math.max(bin.organic_fill_rate, bin.inorganic_fill_rate);
    if (filter === 'critical') return max >= 80;
    if (filter === 'warning')  return max >= 50 && max < 80;
    if (filter === 'stable')   return max < 50;
    return true;
  });

  const criticalCount = allBins.filter((b) => Math.max(b.organic_fill_rate, b.inorganic_fill_rate) >= 80).length;
  const warningCount  = allBins.filter((b) => { const m = Math.max(b.organic_fill_rate, b.inorganic_fill_rate); return m >= 50 && m < 80; }).length;
  const stableCount   = allBins.filter((b) => Math.max(b.organic_fill_rate, b.inorganic_fill_rate) < 50).length;

  const handleLogout = () => {
    localStorage.removeItem('cc_role');
    localStorage.removeItem('cc_user');
    navigate('/');
  };

  const driverName = localStorage.getItem('cc_user') || 'Driver';

  const cardBg = theme === 'dark' ? 'bg-slate-900/80 border border-slate-800' : 'bg-white border border-slate-200 shadow-sm';

  return (
    <div className={`min-h-screen flex flex-col font-sans ${
      theme === 'dark' ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
    }`}>

      {/* ── Header ── */}
      <header className={`sticky top-0 z-50 flex items-center justify-between px-5 py-3.5 border-b ${
        theme === 'dark'
          ? 'bg-slate-950/90 backdrop-blur-xl border-slate-900'
          : 'bg-white/90 backdrop-blur-xl border-slate-200'
      }`}>
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-600 to-teal-600 flex items-center justify-center shadow-lg shadow-emerald-600/20">
            <Truck className="w-4 h-4 text-white" />
          </div>
          <div>
            <h1 className="text-base font-extrabold tracking-tight leading-none">Driver View</h1>
            <p className={`text-xs mt-0.5 ${theme === 'dark' ? 'text-slate-400' : 'text-slate-500'}`}>
              Welcome, {driverName}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Live indicator */}
          <div className={`flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full ${
            theme === 'dark' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-emerald-50 text-emerald-700'
          }`}>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Live
          </div>

          <button
            onClick={fetchData}
            disabled={loading}
            className={`p-2 rounded-xl cursor-pointer border-none transition ${
              theme === 'dark' ? 'bg-slate-900 hover:bg-slate-800 text-slate-300' : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            onClick={handleLogout}
            className={`text-xs font-bold px-3 py-1.5 rounded-xl cursor-pointer border-none transition ${
              theme === 'dark' ? 'bg-slate-900 hover:bg-slate-800 text-slate-300' : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
            }`}
          >
            Logout
          </button>
        </div>
      </header>

      {/* ── Stats Strip ── */}
      <div className={`flex gap-0 border-b ${
        theme === 'dark' ? 'border-slate-900' : 'border-slate-200'
      }`}>
        {[
          { label: 'Total Bins', value: allBins.length, icon: <Trash2 className="w-3.5 h-3.5" />, color: theme === 'dark' ? 'text-slate-300' : 'text-slate-700' },
          { label: 'Critical',   value: criticalCount,  icon: <AlertTriangle className="w-3.5 h-3.5" />, color: 'text-rose-400' },
          { label: 'Warning',    value: warningCount,   icon: <Activity className="w-3.5 h-3.5" />, color: 'text-amber-400' },
          { label: 'Stable',     value: stableCount,    icon: <CheckCircle className="w-3.5 h-3.5" />, color: 'text-emerald-400' },
        ].map(({ label, value, icon, color }) => (
          <div key={label} className={`flex-1 flex flex-col items-center py-3 gap-0.5 ${
            theme === 'dark' ? 'bg-slate-950' : 'bg-white'
          }`}>
            <div className={`flex items-center gap-1 ${color}`}>{icon}</div>
            <span className={`text-lg font-black leading-none ${color}`}>{value}</span>
            <span className={`text-xs font-semibold ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`}>{label}</span>
          </div>
        ))}
      </div>

      {/* ── Route CTA Banner ── */}
      {!collectionRoute ? (
        <div className={`px-4 py-3 border-b flex items-center justify-between gap-3 ${
          theme === 'dark' ? 'bg-slate-900/50 border-slate-800' : 'bg-emerald-50 border-emerald-100'
        }`}>
          <div>
            <p className={`text-sm font-bold ${theme === 'dark' ? 'text-slate-200' : 'text-slate-800'}`}>
              🗺 Ready to collect? 
            </p>
            <p className={`text-xs mt-0.5 ${theme === 'dark' ? 'text-slate-400' : 'text-slate-500'}`}>
              {criticalCount} bin{criticalCount !== 1 ? 's' : ''} need collection — route sorts nearest first
            </p>
          </div>
          <button
            onClick={buildCollectionRoute}
            disabled={routeBuilding || criticalCount === 0}
            className={`shrink-0 flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold cursor-pointer border-none transition shadow-sm disabled:opacity-50 ${
              criticalCount > 0
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/20'
                : (theme === 'dark' ? 'bg-slate-800 text-slate-500' : 'bg-slate-200 text-slate-400')
            }`}
          >
            <Route className="w-4 h-4" />
            {routeBuilding ? 'Building...' : 'Start Route'}
          </button>
        </div>
      ) : (
        /* ── Active Route Banner ── */
        <div className={`px-4 py-3 border-b ${
          theme === 'dark' ? 'bg-emerald-950/40 border-emerald-900/40' : 'bg-emerald-50 border-emerald-200'
        }`}>
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <p className="text-sm font-bold text-emerald-400">Route Active — Nearest First</p>
              <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                theme === 'dark' ? 'bg-emerald-900/40 text-emerald-300' : 'bg-emerald-100 text-emerald-700'
              }`}>
                {collectionRoute.totalBins} stops
              </span>
              {collectionRoute.totalDist !== undefined && (
                <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                  theme === 'dark' ? 'bg-slate-800 text-slate-300' : 'bg-white text-slate-600'
                }`}>
                  ~{collectionRoute.totalDist.toFixed(1)} km
                </span>
              )}
            </div>
            <button
              onClick={() => { setCollectionRoute(null); }}
              className={`p-1.5 rounded-lg cursor-pointer border-none transition ${
                theme === 'dark' ? 'bg-slate-800 text-slate-400 hover:bg-slate-700' : 'bg-white text-slate-500 hover:bg-slate-100'
              }`}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Stop sequence list */}
          <div className="flex flex-col gap-1.5 max-h-44 overflow-y-auto pr-1">
            {collectionRoute.waypoints.map((wp, i) => {
              const isStart = i === 0;
              const isEnd = i === collectionRoute.waypoints.length - 1;
              const fill = wp.organic_fill_rate !== undefined
                ? Math.max(wp.organic_fill_rate, wp.inorganic_fill_rate)
                : null;
              return (
                <div
                  key={i}
                  onClick={() => { setMapCenter([wp.latitude, wp.longitude]); }}
                  className={`flex items-center gap-2 rounded-lg px-2 py-1.5 cursor-pointer transition-colors ${
                    theme === 'dark' ? 'hover:bg-emerald-900/20' : 'hover:bg-emerald-50'
                  }`}
                >
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 shadow ${
                    isStart ? 'bg-blue-500 text-white' :
                    isEnd   ? 'bg-slate-500 text-white' :
                              'bg-rose-500 text-white'
                  }`}>
                    {isStart ? '▶' : isEnd ? '🏭' : wp.stopIndex}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={`text-xs font-semibold truncate ${theme === 'dark' ? 'text-slate-200' : 'text-slate-700'}`}>
                      {wp.location_name}
                    </p>
                    {wp.distFromDriver !== undefined && (
                      <p className={`text-[9px] ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`}>
                        {wp.distFromDriver.toFixed(2)} km from start · cumulative: {wp.cumulativeDist?.toFixed(2)} km
                      </p>
                    )}
                  </div>
                  {fill !== null && (
                    <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${
                      fill >= 80 ? 'bg-rose-500/20 text-rose-400' : 'bg-amber-500/20 text-amber-400'
                    }`}>
                      {fill.toFixed(0)}%
                    </span>
                  )}
                  {wp.segmentDist !== undefined && (
                    <span className={`text-[9px] shrink-0 font-mono ${
                      theme === 'dark' ? 'text-slate-600' : 'text-slate-400'
                    }`}>
                      +{wp.segmentDist.toFixed(2)}km
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── View Toggle ── */}
      <div className={`flex gap-1 p-3 border-b ${
        theme === 'dark' ? 'bg-slate-950 border-slate-900' : 'bg-white border-slate-200'
      }`}>
        {[
          { id: 'split', label: '⊞ Split' },
          { id: 'map',   label: '🗺 Map' },
          { id: 'list',  label: '☰ List' },
        ].map(v => (
          <button
            key={v.id}
            onClick={() => setView(v.id)}
            className={`flex-1 text-xs font-bold py-1.5 rounded-lg cursor-pointer border-none transition ${
              view === v.id
                ? 'bg-emerald-600 text-white shadow'
                : theme === 'dark'
                  ? 'bg-slate-900 text-slate-400 hover:bg-slate-800'
                  : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
            }`}
          >
            {v.label}
          </button>
        ))}
      </div>

      {/* ── Filter Strip ── */}
      <div className={`flex gap-1.5 px-3 py-2 border-b overflow-x-auto ${
        theme === 'dark' ? 'bg-slate-950 border-slate-900' : 'bg-white border-slate-200'
      }`}>
        {[
          { id: 'all',      label: `All (${allBins.length})`,        active: 'bg-slate-700 text-white' },
          { id: 'critical', label: `🔴 Critical (${criticalCount})`, active: 'bg-rose-600 text-white' },
          { id: 'warning',  label: `🟡 Warning (${warningCount})`,   active: 'bg-amber-600 text-white' },
          { id: 'stable',   label: `🟢 Stable (${stableCount})`,     active: 'bg-emerald-600 text-white' },
        ].map(f => (
          <button
            key={f.id}
            onClick={() => setFilter(f.id)}
            className={`shrink-0 text-xs font-bold px-3 py-1.5 rounded-full cursor-pointer border-none transition whitespace-nowrap ${
              filter === f.id
                ? f.active
                : theme === 'dark'
                  ? 'bg-slate-900 text-slate-400 hover:bg-slate-800'
                  : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* ── Main Content ── */}
      <div className="flex-1 flex flex-col overflow-hidden">

        {/* Map Panel — shows route when active, otherwise all bins */}
        {(view === 'map' || view === 'split') && (
          <div className={`${view === 'split' ? 'h-72' : 'flex-1'} w-full`}>
            <MapContainer
              bins={filteredBins}
              workers={workers}
              activeRoute={collectionRoute}
              mapCenter={mapCenter}
              theme={theme}
            />
          </div>
        )}

        {/* Bin List Panel */}
        {(view === 'list' || view === 'split') && (
          <div className={`${view === 'split' ? 'flex-1' : 'flex-1'} overflow-y-auto`}>
            {filteredBins.length === 0 ? (
              <div className={`flex flex-col items-center justify-center h-40 text-center p-6 ${
                theme === 'dark' ? 'text-slate-500' : 'text-slate-400'
              }`}>
                <Filter className="w-8 h-8 mb-2 opacity-40" />
                <p className="text-xs font-semibold">No bins match this filter</p>
              </div>
            ) : (
              <div className="flex flex-col divide-y divide-slate-900/40">
                {filteredBins.map(bin => {
                  const status = statusInfo(bin.organic_fill_rate, bin.inorganic_fill_rate);
                  const isSelected = selectedBin === bin.id;
                  // Find stop number in route
                  const routeStop = collectionRoute?.waypoints?.find(w => w.id === bin.id);
                  return (
                    <div
                      key={bin.id}
                      onClick={() => {
                        setSelectedBin(isSelected ? null : bin.id);
                        setMapCenter([bin.latitude, bin.longitude]);
                        if (view === 'split') window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className={`px-4 py-3.5 cursor-pointer transition-colors ${
                        isSelected
                          ? theme === 'dark' ? 'bg-slate-800/80' : 'bg-slate-100'
                          : theme === 'dark' ? 'hover:bg-slate-900/60' : 'hover:bg-slate-50'
                      }`}
                    >
                      {/* Row 1: name + badges */}
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className={`w-2 h-2 rounded-full shrink-0 ${status.dotColor} ${status.pulse ? 'animate-pulse' : ''}`} />
                          <span className={`text-xs font-bold truncate ${theme === 'dark' ? 'text-slate-100' : 'text-slate-800'}`}>
                            {bin.location_name}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {routeStop && (
                            <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full bg-rose-500 text-white">
                              Stop #{routeStop.stopIndex}
                            </span>
                          )}
                          <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                            theme === 'dark' ? 'bg-slate-800 text-slate-400' : 'bg-slate-200 text-slate-600'
                          }`}>
                            {bin.bin_type}
                          </span>
                          <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                            status.label === 'Critical'
                              ? (theme === 'dark' ? 'bg-rose-950/60 text-rose-400' : 'bg-rose-50 text-rose-600')
                              : status.label === 'Warning'
                                ? (theme === 'dark' ? 'bg-amber-950/60 text-amber-400' : 'bg-amber-50 text-amber-600')
                                : (theme === 'dark' ? 'bg-emerald-950/60 text-emerald-400' : 'bg-emerald-50 text-emerald-600')
                          }`}>
                            {status.label}
                          </span>
                        </div>
                      </div>

                      {/* Row 2: Fill bars */}
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2">
                          <span className={`text-xs font-bold w-16 shrink-0 ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`}>
                            🌿 Organic
                          </span>
                          <FillBar
                            value={bin.organic_fill_rate}
                            color={bin.organic_fill_rate >= 80 ? 'bg-rose-500' : bin.organic_fill_rate >= 50 ? 'bg-amber-500' : 'bg-emerald-500'}
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`text-xs font-bold w-16 shrink-0 ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`}>
                            🔩 Inorganic
                          </span>
                          <FillBar
                            value={bin.inorganic_fill_rate}
                            color={bin.inorganic_fill_rate >= 80 ? 'bg-rose-500' : bin.inorganic_fill_rate >= 50 ? 'bg-amber-500' : 'bg-emerald-500'}
                          />
                        </div>
                      </div>

                      {/* Row 3: Coords + updated time */}
                      <div className={`flex items-center gap-3 mt-2 text-xs ${
                        theme === 'dark' ? 'text-slate-600' : 'text-slate-400'
                      }`}>
                        <span>📍 {bin.latitude.toFixed(4)}, {bin.longitude.toFixed(4)}</span>
                        <span>🕒 {new Date(bin.last_updated).toLocaleTimeString()}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
