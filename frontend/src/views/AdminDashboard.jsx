import React, { useState, useEffect } from 'react';
import { 
  Trash2, 
  AlertTriangle, 
  Users, 
  Database, 
  RefreshCw, 
  Send, 
  Sun, 
  Moon, 
  Activity, 
  PlusCircle, 
  Navigation
} from 'lucide-react';
import MapContainer from '../components/MapContainer';
import BinMetricsChart from '../components/BinMetricsChart';
import RouteList from '../components/RouteList';

const API_BASE = 'http://localhost:8000/api';

export default function AdminDashboard({ theme, toggleTheme, navigate }) {
  const [bins, setBins] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [logs, setLogs] = useState([]);
  
  // Logistics Tab states
  const [selectedWorkerId, setSelectedWorkerId] = useState('');
  const [fillThreshold, setFillThreshold] = useState(70.0);
  const [activeRoute, setActiveRoute] = useState(null);
  const [mapCenter, setMapCenter] = useState([5.6080, -0.1880]);
  
  const [loading, setLoading] = useState(false);
  const [routingLoading, setRoutingLoading] = useState(false);
  const [error, setError] = useState(null);

  // Layout and view states
  const [activeTab, setActiveTab] = useState('dispatch'); // 'dispatch' or 'assets'

  // Asset creation form states
  const [binMac, setBinMac] = useState('');
  const [binLocation, setBinLocation] = useState('');
  const [binLat, setBinLat] = useState('5.6080');
  const [binLng, setBinLng] = useState('-0.1880');
  const [binType, setBinType] = useState('Hostel');
  const [binSubmitLoading, setBinSubmitLoading] = useState(false);

  const [workerName, setWorkerName] = useState('');
  const [workerVehicle, setWorkerVehicle] = useState('Tricycle');
  const [workerSubmitLoading, setWorkerSubmitLoading] = useState(false);

  // Fetch all database records
  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [binsRes, workersRes, logsRes] = await Promise.all([
        fetch(`${API_BASE}/bins/`),
        fetch(`${API_BASE}/workers/`),
        fetch(`${API_BASE}/bins/telemetry`)
      ]);

      if (!binsRes.ok || !workersRes.ok || !logsRes.ok) {
        throw new Error("Unable to establish communication with CleanCycle core backend.");
      }

      const binsData = await binsRes.json();
      const workersData = await workersRes.json();
      const logsData = await logsRes.json();

      setBins(binsData);
      setWorkers(workersData);
      setLogs(logsData);
    } catch (err) {
      console.error(err);
      setError("Network offline or backend server not running.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // Refresh every 10 seconds for real-time IoT visualization
    const interval = setInterval(fetchData, 10000);
    return () => clearInterval(interval);
  }, []);

  const handleGenerateRoute = async () => {
    if (!selectedWorkerId) return;
    setRoutingLoading(true);
    try {
      const res = await fetch(`${API_BASE}/routing/optimize?worker_id=${selectedWorkerId}&fill_threshold=${fillThreshold}`);
      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.detail || "Route optimization algorithm failed.");
      }
      const routeData = await res.json();
      setActiveRoute(routeData);

      // Center map on the worker's start location
      if (routeData.waypoints && routeData.waypoints.length > 0) {
        setMapCenter([routeData.waypoints[0].latitude, routeData.waypoints[0].longitude]);
      }
    } catch (err) {
      alert(err.message);
    } finally {
      setRoutingLoading(false);
    }
  };

  const handleSelectWaypoint = (coords) => {
    setMapCenter(coords);
  };

  // Add Smart Bin Form Submission
  const handleAddBin = async (e) => {
    e.preventDefault();
    if (!binMac || !binLocation || !binLat || !binLng) {
      alert("Please fill in all bin registration fields.");
      return;
    }
    setBinSubmitLoading(true);
    try {
      const res = await fetch(`${API_BASE}/bins/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mac_address: binMac.toUpperCase().trim(),
          location_name: binLocation.trim(),
          latitude: parseFloat(binLat),
          longitude: parseFloat(binLng),
          bin_type: binType
        })
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.detail || "Failed to register new Smart Bin node.");
      }

      alert("IoT Smart Bin successfully registered and added to database!");
      setBinMac('');
      setBinLocation('');
      fetchData(); // Reload data
    } catch (err) {
      alert(err.message);
    } finally {
      setBinSubmitLoading(false);
    }
  };

  // Add Worker Operator Form Submission
  const handleAddWorker = async (e) => {
    e.preventDefault();
    if (!workerName.trim()) {
      alert("Please enter the operator name.");
      return;
    }
    setWorkerSubmitLoading(true);
    try {
      const res = await fetch(`${API_BASE}/workers/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: workerName.trim(),
          vehicle_type: workerVehicle,
          is_active: true
        })
      });

      if (!res.ok) {
        throw new Error("Failed to register new operator account.");
      }

      alert("Fleet operator registered successfully!");
      setWorkerName('');
      fetchData(); // Reload data
    } catch (err) {
      alert(err.message);
    } finally {
      setWorkerSubmitLoading(false);
    }
  };

  // Metrics Calculations
  const totalBins = bins.length;
  const criticalBins = bins.filter(b => b.organic_fill_rate >= 80 || b.inorganic_fill_rate >= 80).length;
  const activeOperators = workers.filter(w => w.is_active).length;
  const dataPayloads = logs.length;

  // Colors based on theme
  const cardBgClass = theme === 'dark' 
    ? 'bg-slate-900/60 text-slate-100' 
    : 'bg-white/70 text-slate-800 shadow-sm shadow-slate-100/50';
  
  const textMutedClass = theme === 'dark' ? 'text-slate-400' : 'text-slate-500';
  const labelClass = theme === 'dark' ? 'text-slate-400' : 'text-slate-655 text-slate-600';
  const headerBorderClass = theme === 'dark' ? 'border-slate-900/60' : 'border-slate-200/50';
  const activeTabClass = theme === 'dark' 
    ? 'border-indigo-500 text-indigo-400 font-bold bg-indigo-500/10' 
    : 'border-indigo-650 text-indigo-700 font-bold bg-indigo-50/50';
  const inactiveTabClass = theme === 'dark' 
    ? 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/30' 
    : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-100/50';
  const inputClass = theme === 'dark'
    ? 'w-full bg-slate-950/80 border border-slate-850 rounded-xl px-3 py-2.5 text-xs text-slate-200 outline-none focus:border-indigo-500 transition-colors'
    : 'w-full bg-slate-100/80 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-800 outline-none focus:bg-white focus:border-indigo-500 transition-colors';

  return (
    <div className={`min-h-screen p-6 flex flex-col font-sans transition-colors duration-300 ${
      theme === 'dark' ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
    }`}>
      {/* Header bar */}
      <header className={`flex flex-col sm:flex-row justify-between items-start sm:items-center border-b pb-5 mb-6 gap-4 ${headerBorderClass}`}>
        <div>
          <div className="flex items-center gap-2">
            <span className="w-4 h-4 bg-indigo-555 bg-indigo-600 rounded-full shadow-lg shadow-indigo-600/30"></span>
            <h1 className="text-2xl font-black tracking-tight flex items-center gap-2">
              CleanCycle 
              <span className={`text-xs font-semibold px-2 py-0.5 rounded border transition-colors ${
                theme === 'dark' 
                  ? 'text-indigo-400 bg-indigo-950/40 border-indigo-900/50' 
                  : 'text-indigo-700 bg-indigo-50 border-indigo-200'
              }`}>
                Supervisor Portal
              </span>
            </h1>
          </div>

        </div>

        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
          {error && <span className="text-xs text-rose-500 font-semibold">{error}</span>}
          
          <button 
            onClick={fetchData}
            disabled={loading}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50 transition border-none shadow-sm ${
              theme === 'dark' 
                ? 'bg-slate-900 hover:bg-slate-800 text-slate-200' 
                : 'bg-white hover:bg-slate-100 text-slate-700'
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>

          {/* Theme Toggle Button */}
          <button 
            onClick={toggleTheme}
            className={`p-2 rounded-xl transition border-none cursor-pointer shadow-sm ${
              theme === 'dark' 
                ? 'bg-slate-900 hover:bg-slate-800 text-amber-400' 
                : 'bg-white hover:bg-slate-100 text-slate-700'
            }`}
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Grid of Key Metrics Cards — unified soft card style */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-6">
        {[
          { label: 'Total IoT Bins',        icon: <Trash2 className="w-4 h-4" />,         value: totalBins,        unit: '' },
          { label: 'Overflow Alerts',        icon: <AlertTriangle className="w-4 h-4" />,  value: criticalBins,     unit: '' },
          { label: 'Active Fleet',           icon: <Users className="w-4 h-4" />,          value: activeOperators,  unit: '' },
          { label: 'Telemetry Feeds',        icon: <Database className="w-4 h-4" />,       value: dataPayloads,     unit: '' },
          { label: 'Avg fill at collection', icon: <Trash2 className="w-4 h-4" />,         value: 83,               unit: ' %' },
          { label: 'Route completion',       icon: <Activity className="w-4 h-4" />,       value: 88,               unit: ' %' },
        ].map(({ label, icon, value, unit }) => (
          <div
            key={label}
            className={`p-5 rounded-2xl flex flex-col justify-between shadow-sm border-none transition-colors duration-300 min-h-[110px] ${
              theme === 'dark' ? 'bg-slate-900/60 text-slate-100' : 'bg-[#eef2f6] text-slate-800'
            }`}
          >
            <p className={`text-xs font-medium leading-snug ${
              theme === 'dark' ? 'text-slate-400' : 'text-slate-500'
            }`}>{label}</p>
            <div className="flex items-center gap-2.5 mt-3">
              <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                theme === 'dark' ? 'bg-slate-800 text-slate-300' : 'bg-[#dde3ea] text-slate-600'
              }`}>
                {icon}
              </div>
              <span className="text-2xl font-light tracking-tight">
                {value}<span className="text-sm font-normal">{unit}</span>
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Main Content Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 flex-1 items-stretch">
        
        {/* Left Side: Navigation / Asset controls */}
        <div className="lg:col-span-4 flex flex-col gap-6">
          
          {/* Tab controller header */}
          <div className={`flex rounded-xl p-1 bg-transparent border-none ${
            theme === 'dark' ? 'bg-slate-900/30' : 'bg-slate-100/50'
          }`}>
            <button
              onClick={() => setActiveTab('dispatch')}
              className={`flex-1 py-2 text-xs font-bold rounded-lg border-b-2 text-center transition cursor-pointer ${
                activeTab === 'dispatch' ? activeTabClass : inactiveTabClass
              }`}
            >
              Logistics Dispatch
            </button>
            <button
              onClick={() => setActiveTab('assets')}
              className={`flex-1 py-2 text-xs font-bold rounded-lg border-b-2 text-center transition cursor-pointer ${
                activeTab === 'assets' ? activeTabClass : inactiveTabClass
              }`}
            >
              Asset Registry
            </button>
          </div>

          {activeTab === 'dispatch' ? (
            <>
              {/* Dispatch Panel */}
              <div className={`rounded-2xl p-5 shadow-lg border-none backdrop-blur-md ${cardBgClass}`}>
                <h3 className="text-sm font-bold mb-3.5 flex items-center gap-1.5">
                  <Navigation className="w-4 h-4 text-indigo-500" /> Optimize Dispatch Routing
                </h3>
                
                <div className="space-y-4">
                  <div>
                    <label className={`block text-[10px] font-bold uppercase tracking-wider mb-1.5 ${labelClass}`}>Select Worker Operator</label>
                    <select 
                      value={selectedWorkerId}
                      onChange={(e) => setSelectedWorkerId(e.target.value)}
                      className={inputClass}
                    >
                      <option value="">Choose active driver...</option>
                      {workers.map(w => (
                        <option key={w.id} value={w.id}>
                          {w.name} ({w.vehicle_type} - {w.is_active ? 'Active' : 'Inactive'})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-1.5">
                      <label className={`block text-[10px] font-bold uppercase tracking-wider ${labelClass}`}>Fill Rate Trigger</label>
                      <span className="text-xs text-indigo-500 font-bold">{fillThreshold}%</span>
                    </div>
                    <input 
                      type="range"
                      min="30"
                      max="90"
                      step="5"
                      value={fillThreshold}
                      onChange={(e) => setFillThreshold(parseFloat(e.target.value))}
                      className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                    />
                    <div className="flex justify-between text-[9px] text-slate-400 mt-1">
                      <span>30% (Thorough)</span>
                      <span>90% (Urgent only)</span>
                    </div>
                  </div>

                  <button
                    onClick={handleGenerateRoute}
                    disabled={routingLoading || !selectedWorkerId}
                    className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white py-3 rounded-xl text-xs font-bold cursor-pointer transition disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-indigo-600/20 border-none"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {routingLoading ? "Running OR-Tools VRP..." : "Generate Optimized Route"}
                  </button>
                </div>
              </div>

              {/* Optimized Route List */}
              <div className="flex-1 min-h-[300px]">
                <RouteList 
                  activeRoute={activeRoute} 
                  onSelectWaypoint={handleSelectWaypoint} 
                  theme={theme}
                />
              </div>
            </>
          ) : (
            /* Asset Management registry tab */
            <div className={`rounded-2xl p-5 shadow-lg border-none backdrop-blur-md flex flex-col gap-6 ${cardBgClass}`}>
              
              {/* Form 1: Add IoT Smart Bin */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-500 mb-3 flex items-center gap-1.5">
                  <PlusCircle className="w-4 h-4" /> Register Smart Bin
                </h3>
                <form onSubmit={handleAddBin} className="space-y-3">
                  <div>
                    <label className={`block text-[9px] font-bold uppercase tracking-wider mb-1 ${labelClass}`}>MAC Address / Node ID</label>
                    <input 
                      type="text" 
                      placeholder="e.g. AA:BB:CC:DD:EE:05" 
                      value={binMac}
                      onChange={(e) => setBinMac(e.target.value)}
                      className={inputClass}
                      required
                    />
                  </div>
                  <div>
                    <label className={`block text-[9px] font-bold uppercase tracking-wider mb-1 ${labelClass}`}>Location Name</label>
                    <input 
                      type="text" 
                      placeholder="e.g. Balme Library Annex" 
                      value={binLocation}
                      onChange={(e) => setBinLocation(e.target.value)}
                      className={inputClass}
                      required
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className={`block text-[9px] font-bold uppercase tracking-wider mb-1 ${labelClass}`}>Latitude</label>
                      <input 
                        type="number" 
                        step="0.0001" 
                        value={binLat}
                        onChange={(e) => setBinLat(e.target.value)}
                        className={inputClass}
                        required
                      />
                    </div>
                    <div>
                      <label className={`block text-[9px] font-bold uppercase tracking-wider mb-1 ${labelClass}`}>Longitude</label>
                      <input 
                        type="number" 
                        step="0.0001" 
                        value={binLng}
                        onChange={(e) => setBinLng(e.target.value)}
                        className={inputClass}
                        required
                      />
                    </div>
                  </div>
                  <div>
                    <label className={`block text-[9px] font-bold uppercase tracking-wider mb-1 ${labelClass}`}>Location Category</label>
                    <select
                      value={binType}
                      onChange={(e) => setBinType(e.target.value)}
                      className={inputClass}
                    >
                      <option value="Hostel">Hostel Area</option>
                      <option value="Department">Academic Department</option>
                      <option value="Canteen">Campus Dining/Canteen</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    disabled={binSubmitLoading}
                    className="w-full flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white py-2.5 rounded-xl text-xs font-bold cursor-pointer transition border-none shadow-sm disabled:opacity-50"
                  >
                    {binSubmitLoading ? "Registering..." : "Add IoT Bin"}
                  </button>
                </form>
              </div>

              <hr className={theme === 'dark' ? 'border-slate-800' : 'border-slate-100'} />

              {/* Form 2: Add Worker Driver/Vehicle */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-500 mb-3 flex items-center gap-1.5">
                  <Users className="w-4 h-4" /> Register Fleet Operator
                </h3>
                <form onSubmit={handleAddWorker} className="space-y-3">
                  <div>
                    <label className={`block text-[9px] font-bold uppercase tracking-wider mb-1 ${labelClass}`}>Operator Full Name</label>
                    <input 
                      type="text" 
                      placeholder="e.g. Kwame Attah" 
                      value={workerName}
                      onChange={(e) => setWorkerName(e.target.value)}
                      className={inputClass}
                      required
                    />
                  </div>
                  <div>
                    <label className={`block text-[9px] font-bold uppercase tracking-wider mb-1 ${labelClass}`}>Vehicle Model / Type</label>
                    <select
                      value={workerVehicle}
                      onChange={(e) => setWorkerVehicle(e.target.value)}
                      className={inputClass}
                    >
                      <option value="Tricycle">Operator Tricycle (🛺)</option>
                      <option value="Truck">Operator Waste Truck (🚚)</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    disabled={workerSubmitLoading}
                    className="w-full flex items-center justify-center gap-1.5 bg-indigo-650 hover:bg-indigo-600 active:bg-indigo-700 text-white py-2.5 rounded-xl text-xs font-bold cursor-pointer transition border-none shadow-sm disabled:opacity-50"
                  >
                    {workerSubmitLoading ? "Registering..." : "Add Operator"}
                  </button>
                </form>
              </div>

            </div>
          )}

        </div>

        {/* Right Side: Map & Analytics Charts */}
        <div className="lg:col-span-8 flex flex-col gap-6 min-h-[500px]">
          
          {/* Map Section */}
          <div className="flex-1 min-h-[400px]">
            <MapContainer 
              bins={bins}
              workers={workers}
              activeRoute={activeRoute}
              mapCenter={mapCenter}
              theme={theme}
            />
          </div>

          {/* Live Charts Section */}
          <div className="h-[300px]">
            <BinMetricsChart logs={logs} theme={theme} />
          </div>
        </div>

      </div>
    </div>
  );
}
