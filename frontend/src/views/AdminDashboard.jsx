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
  Navigation,
  GraduationCap,
  Camera,
  MapPin,
  Clock,
  ChevronDown,
  CheckCircle2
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
  const [activeTab, setActiveTab] = useState('dispatch'); // 'dispatch' | 'assets' | 'reports'

  // Student reports state
  const [studentReports, setStudentReports] = useState([]);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [expandedReport, setExpandedReport] = useState(null);
  const [reportFilter, setReportFilter] = useState('all'); // 'all' | 'Pending' | 'Resolved'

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

  const fetchStudentReports = async () => {
    setReportsLoading(true);
    try {
      const res = await fetch(`${API_BASE}/student-reports/`);
      if (res.ok) setStudentReports(await res.json());
    } catch (err) {
      console.error('Failed to fetch student reports:', err);
    } finally {
      setReportsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    fetchStudentReports();
    // Refresh every 10 seconds for real-time IoT visualization
    const interval = setInterval(() => {
      fetchData();
      fetchStudentReports();
    }, 10000);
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
            <button
              onClick={() => { setActiveTab('reports'); fetchStudentReports(); }}
              className={`flex-1 py-2 text-xs font-bold rounded-lg border-b-2 text-center transition cursor-pointer relative ${
                activeTab === 'reports' ? activeTabClass : inactiveTabClass
              }`}
            >
              Reports
              {studentReports.filter(r => r.status === 'Pending').length > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 bg-rose-500 rounded-full text-[8px] text-white font-bold flex items-center justify-center">
                  {studentReports.filter(r => r.status === 'Pending').length}
                </span>
              )}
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
          ) : activeTab === 'assets' ? (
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
                  <PlusCircle className="w-4 h-4" /> Register Fleet Operator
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
          ) : (
            <div className={`rounded-2xl shadow-lg border-none backdrop-blur-md flex flex-col gap-0 overflow-hidden ${cardBgClass}`}>
            {/* Tab header */}
            <div className={`px-5 py-4 flex items-center justify-between border-b ${
              theme === 'dark' ? 'border-slate-800' : 'border-slate-100'
            }`}>
              <div className="flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-violet-500" />
                <h3 className="text-sm font-bold">All Student Reports</h3>
                <span className={`ml-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  theme === 'dark' ? 'bg-violet-900/40 text-violet-300' : 'bg-violet-50 text-violet-700'
                }`}>
                  {studentReports.length} total
                </span>
                {studentReports.filter(r => r.status === 'Pending').length > 0 && (
                  <span className="px-1.5 py-0.5 bg-rose-500/20 text-rose-400 rounded-full text-[9px] font-bold">
                    {studentReports.filter(r => r.status === 'Pending').length} pending
                  </span>
                )}
              </div>
              <button
                onClick={fetchStudentReports}
                disabled={reportsLoading}
                className={`p-1.5 rounded-lg cursor-pointer border-none transition ${
                  theme === 'dark' ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${reportsLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {/* Filter pills */}
            <div className={`flex gap-1.5 px-4 py-2.5 border-b ${
              theme === 'dark' ? 'border-slate-800 bg-slate-900/30' : 'border-slate-100 bg-slate-50/60'
            }`}>
              {[
                { id: 'all',      label: `All (${studentReports.length})` },
                { id: 'Pending',  label: `⏳ Pending (${studentReports.filter(r => r.status === 'Pending').length})` },
                { id: 'Resolved', label: `✅ Resolved (${studentReports.filter(r => r.status === 'Resolved').length})` },
              ].map(f => (
                <button
                  key={f.id}
                  onClick={() => setReportFilter(f.id)}
                  className={`text-[10px] font-bold px-2.5 py-1 rounded-full cursor-pointer border-none transition whitespace-nowrap ${
                    reportFilter === f.id
                      ? (theme === 'dark' ? 'bg-violet-600 text-white' : 'bg-violet-600 text-white')
                      : (theme === 'dark' ? 'bg-slate-800 text-slate-400 hover:bg-slate-700' : 'bg-white text-slate-500 hover:bg-slate-100 shadow-sm')
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {/* Reports body */}
            <div className="flex flex-col gap-0 overflow-y-auto flex-1" style={{ maxHeight: '480px' }}>
              {reportsLoading ? (
                <div className="flex items-center justify-center py-12">
                  <RefreshCw className="w-6 h-6 animate-spin text-violet-400" />
                </div>
              ) : studentReports.filter(r => reportFilter === 'all' || r.status === reportFilter).length === 0 ? (
                <div className={`flex flex-col items-center justify-center text-center p-10 ${
                  theme === 'dark' ? 'text-slate-500' : 'text-slate-400'
                }`}>
                  <GraduationCap className="w-10 h-10 mb-3 opacity-30" />
                  <p className="text-sm font-semibold">
                    {reportFilter === 'all' ? 'No student reports yet' : `No ${reportFilter.toLowerCase()} reports`}
                  </p>
                  <p className="text-xs mt-1 opacity-70">Reports submitted by students will appear here.</p>
                </div>
              ) : (
                studentReports
                  .filter(r => reportFilter === 'all' || r.status === reportFilter)
                  .map((report, idx) => (
                    <div
                      key={report.id}
                      className={`border-b last:border-b-0 cursor-pointer transition-all ${
                        theme === 'dark'
                          ? 'border-slate-800 hover:bg-slate-800/40'
                          : 'border-slate-100 hover:bg-slate-50'
                      } ${expandedReport === report.id ? (theme === 'dark' ? 'bg-slate-800/30' : 'bg-violet-50/40') : ''}`}
                      onClick={() => setExpandedReport(expandedReport === report.id ? null : report.id)}
                    >
                      {/* Row */}
                      <div className="px-4 py-3 flex items-start gap-3">
                        {/* Index + status dot */}
                        <div className="flex flex-col items-center gap-1 shrink-0">
                          <span className={`text-[9px] font-black w-5 h-5 rounded-full flex items-center justify-center ${
                            theme === 'dark' ? 'bg-slate-700 text-slate-400' : 'bg-slate-200 text-slate-500'
                          }`}>{idx + 1}</span>
                          <div className={`w-2 h-2 rounded-full ${
                            report.status === 'Resolved' ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'
                          }`} />
                        </div>

                        {/* Main info */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <p className={`text-xs font-bold truncate ${
                              theme === 'dark' ? 'text-slate-200' : 'text-slate-800'
                            }`}>
                              {report.location_name || 'Unknown Location'}
                            </p>
                            <span className={`shrink-0 text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                              report.status === 'Resolved'
                                ? (theme === 'dark' ? 'bg-emerald-900/50 text-emerald-400' : 'bg-emerald-50 text-emerald-700')
                                : (theme === 'dark' ? 'bg-amber-900/50 text-amber-400' : 'bg-amber-50 text-amber-700')
                            }`}>
                              {report.status}
                            </span>
                          </div>

                          {report.description && (
                            <p className={`text-[10px] mt-0.5 line-clamp-2 ${
                              theme === 'dark' ? 'text-slate-400' : 'text-slate-500'
                            }`}>{report.description}</p>
                          )}

                          <div className={`flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1.5 text-[9px] ${
                            theme === 'dark' ? 'text-slate-500' : 'text-slate-400'
                          }`}>
                            <span className="flex items-center gap-1">
                              <Clock className="w-2.5 h-2.5" />
                              {new Date(report.timestamp).toLocaleString()}
                            </span>
                            <span className="flex items-center gap-1">
                              <MapPin className="w-2.5 h-2.5" />
                              {report.latitude?.toFixed(5)}, {report.longitude?.toFixed(5)}
                            </span>
                            {report.image_data && (
                              <span className="flex items-center gap-1 text-violet-400">
                                <Camera className="w-2.5 h-2.5" /> Photo attached
                              </span>
                            )}
                          </div>
                        </div>

                        <ChevronDown className={`w-3.5 h-3.5 shrink-0 mt-0.5 transition-transform duration-200 ${
                          expandedReport === report.id ? 'rotate-180' : ''
                        } ${theme === 'dark' ? 'text-slate-600' : 'text-slate-400'}`} />
                      </div>

                      {/* Expanded detail */}
                      {expandedReport === report.id && (
                        <div className={`px-4 pb-4 space-y-3 border-t ${
                          theme === 'dark' ? 'border-slate-800' : 'border-slate-100'
                        }`}>
                          {/* Full metadata */}
                          <div className={`mt-3 grid grid-cols-2 gap-2 text-[10px] p-3 rounded-xl ${
                            theme === 'dark' ? 'bg-slate-900/60' : 'bg-slate-50'
                          }`}>
                            <div>
                              <span className={theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}>Report ID</span>
                              <p className={`font-mono font-bold mt-0.5 ${
                                theme === 'dark' ? 'text-slate-300' : 'text-slate-700'
                              }`}>#{report.id}</p>
                            </div>
                            <div>
                              <span className={theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}>Submitted</span>
                              <p className={`font-bold mt-0.5 ${
                                theme === 'dark' ? 'text-slate-300' : 'text-slate-700'
                              }`}>{new Date(report.timestamp).toLocaleDateString()}</p>
                            </div>
                            <div className="col-span-2">
                              <span className={theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}>GPS Coordinates</span>
                              <p className={`font-mono font-bold mt-0.5 ${
                                theme === 'dark' ? 'text-slate-300' : 'text-slate-700'
                              }`}>{report.latitude?.toFixed(6)}, {report.longitude?.toFixed(6)}</p>
                            </div>
                            {report.description && (
                              <div className="col-span-2">
                                <span className={theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}>Description</span>
                                <p className={`mt-0.5 leading-relaxed ${
                                  theme === 'dark' ? 'text-slate-300' : 'text-slate-700'
                                }`}>{report.description}</p>
                              </div>
                            )}
                          </div>

                          {/* Photo */}
                          {report.image_data && (
                            <img
                              src={report.image_data}
                              alt="Report photo"
                              className="w-full rounded-xl object-cover max-h-52 shadow-md"
                            />
                          )}

                          {/* Action buttons */}
                          <div className="flex gap-2">
                            {report.status === 'Pending' && (
                              <button
                                onClick={async (e) => {
                                  e.stopPropagation();
                                  try {
                                    await fetch(`${API_BASE}/student-reports/${report.id}/status?status_update=Resolved`, { method: 'PATCH' });
                                    fetchStudentReports();
                                    setExpandedReport(null);
                                  } catch {}
                                }}
                                className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-[11px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer border-none transition"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" /> Mark Resolved
                              </button>
                            )}
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setMapCenter([report.latitude, report.longitude]);
                              }}
                              className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-[11px] font-bold cursor-pointer border-none transition ${
                                theme === 'dark'
                                  ? 'bg-slate-700 hover:bg-slate-600 text-slate-200'
                                  : 'bg-slate-200 hover:bg-slate-300 text-slate-700'
                              }`}
                            >
                              <MapPin className="w-3.5 h-3.5" /> View on Map
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))
              )}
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
