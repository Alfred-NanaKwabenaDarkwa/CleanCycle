import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Camera,
  MapPin,
  Send,
  CheckCircle,
  AlertTriangle,
  Clock,
  Home,
  Trash2,
  ImageIcon,
  X,
  ChevronDown,
  Loader2,
  GraduationCap,
  RefreshCw,
  Eye,
  Navigation
} from 'lucide-react';

const API_BASE = 'http://localhost:8000/api';

// ─── Campus location presets (University of Ghana, Legon) ────────────────────
const CAMPUS_LOCATIONS = [
  { name: 'Balme Library', lat: 5.6516, lng: -0.1870 },
  { name: 'Commonwealth Hall', lat: 5.6540, lng: -0.1892 },
  { name: 'Great Hall Forecourt', lat: 5.6491, lng: -0.1876 },
  { name: 'Volta Hall', lat: 5.6548, lng: -0.1898 },
  { name: 'Department of Computer Science', lat: 5.6503, lng: -0.1862 },
  { name: 'Student Union Building', lat: 5.6510, lng: -0.1870 },
  { name: 'Sports Stadium', lat: 5.6475, lng: -0.1855 },
  { name: 'Legon Hall', lat: 5.6530, lng: -0.1900 },
  { name: 'Other / Use GPS', lat: null, lng: null },
];

// ─── Helper: Format relative timestamps ──────────────────────────────────────
function timeAgo(dateStr) {
  const diff = (Date.now() - new Date(dateStr)) / 1000;
  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

export default function StudentPortal({ navigate, theme = 'dark' }) {
  // ── View state ──────────────────────────────────────────────────────────────
  const [view, setView] = useState('home'); // 'home' | 'report' | 'myreports' | 'find_bin'

  // ── Find Bins state ─────────────────────────────────────────────────────────
  const [allBins, setAllBins] = useState([]);
  const [nearestBins, setNearestBins] = useState([]);
  const [binSearchLoading, setBinSearchLoading] = useState(false);
  const [searchReference, setSearchReference] = useState('');
  const [customSearchCoords, setCustomSearchCoords] = useState(null);

  // Haversine distance calculator
  const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371000; // in meters
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  const handleFindBins = async (refLocName) => {
    setBinSearchLoading(true);
    let refCoords = null;

    if (refLocName === 'Use GPS') {
      if (!navigator.geolocation) {
        alert('Geolocation is not supported by your browser.');
        setBinSearchLoading(false);
        return;
      }
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setCustomSearchCoords(coords);
          await performBinSearch(coords);
        },
        () => {
          alert('Unable to retrieve your location. Please select a preset location instead.');
          setBinSearchLoading(false);
        }
      );
    } else {
      const preset = CAMPUS_LOCATIONS.find(l => l.name === refLocName);
      if (preset && preset.lat !== null) {
        refCoords = { lat: preset.lat, lng: preset.lng };
        setCustomSearchCoords(null);
        await performBinSearch(refCoords);
      } else {
        setBinSearchLoading(false);
      }
    }
  };

  const performBinSearch = async (coords) => {
    try {
      const res = await fetch(`${API_BASE}/bins/`);
      if (res.ok) {
        const binsData = await res.json();
        setAllBins(binsData);
        // Filter bins that are not full (<94%)
        const availableBins = binsData.filter(bin => {
          const maxFill = Math.max(bin.organic_fill_rate, bin.inorganic_fill_rate);
          return maxFill < 94;
        });

        // Map and sort by distance
        const sorted = availableBins.map(bin => {
          const distance = calculateDistance(coords.lat, coords.lng, bin.latitude, bin.longitude);
          return { ...bin, distance };
        }).sort((a, b) => a.distance - b.distance);

        setNearestBins(sorted);
      }
    } catch (err) {
      console.error('Error finding bins:', err);
    } finally {
      setBinSearchLoading(false);
    }
  };


  // ── Report form state ───────────────────────────────────────────────────────
  const [selectedLocation, setSelectedLocation] = useState('');
  const [description, setDescription] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [imageBase64, setImageBase64] = useState(null);
  const [gpsCoords, setGpsCoords] = useState(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  // ── Reports list state ──────────────────────────────────────────────────────
  const [reports, setReports] = useState([]);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [expandedReport, setExpandedReport] = useState(null);

  const fileInputRef = useRef(null);

  // ── Theme tokens ────────────────────────────────────────────────────────────
  const bg       = theme === 'dark' ? 'bg-[#080e1a]' : 'bg-slate-50';
  const cardBg   = theme === 'dark' ? 'bg-slate-900/70 backdrop-blur-md' : 'bg-white/80 backdrop-blur-md';
  const inputBg  = theme === 'dark'
    ? 'bg-slate-950/80 border border-slate-800 text-slate-100 placeholder-slate-500 focus:border-violet-500'
    : 'bg-white border border-slate-200 text-slate-800 placeholder-slate-400 focus:border-violet-500';
  const textMain  = theme === 'dark' ? 'text-slate-100' : 'text-slate-900';
  const textMuted = theme === 'dark' ? 'text-slate-400' : 'text-slate-500';
  const divider   = theme === 'dark' ? 'border-slate-800/70' : 'border-slate-200/80';

  // ── Fetch all student reports (for admin-side "My Reports" view) ────────────
  const fetchReports = useCallback(async () => {
    setReportsLoading(true);
    try {
      const res = await fetch(`${API_BASE}/student-reports/`);
      if (res.ok) setReports(await res.json());
    } catch (err) {
      console.error(err);
    } finally {
      setReportsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (view === 'myreports') fetchReports();
  }, [view, fetchReports]);

  // ── Handle image selection & convert to base64 ──────────────────────────────
  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    const reader = new FileReader();
    reader.onload = (ev) => {
      setImagePreview(ev.target.result);
      setImageBase64(ev.target.result); // Full data-URL (base64)
    };
    reader.readAsDataURL(file);
  };

  const clearImage = () => {
    setImageFile(null);
    setImagePreview(null);
    setImageBase64(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // ── Get GPS coordinates from browser ───────────────────────────────────────
  const handleGetGPS = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setSelectedLocation('Other / Use GPS');
        setGpsLoading(false);
      },
      () => {
        alert('Unable to retrieve your location. Please choose a location manually.');
        setGpsLoading(false);
      }
    );
  };

  // ── Resolve coordinates from selected campus location ──────────────────────
  const getCoords = () => {
    const preset = CAMPUS_LOCATIONS.find(l => l.name === selectedLocation);
    if (preset && preset.lat !== null) return { lat: preset.lat, lng: preset.lng };
    if (gpsCoords) return gpsCoords;
    return null;
  };

  // ── Submit report ───────────────────────────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError(null);

    if (!selectedLocation) {
      setSubmitError('Please select a campus location for this report.');
      return;
    }

    const coords = getCoords();
    if (!coords) {
      setSubmitError('Could not determine GPS coordinates. Please use "Get My GPS" or pick a known location.');
      return;
    }

    if (!description.trim() && !imageBase64) {
      setSubmitError('Please add a description or attach a photo of the area.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        description: description.trim() || null,
        latitude: coords.lat,
        longitude: coords.lng,
        image_data: imageBase64 || null,
        location_name: selectedLocation !== 'Other / Use GPS' ? selectedLocation : `GPS: ${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`,
      };

      const res = await fetch(`${API_BASE}/student-reports/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || 'Submission failed. Please try again.');
      }

      setSubmitSuccess(true);
      // Reset form after success
      setTimeout(() => {
        setSubmitSuccess(false);
        setSelectedLocation('');
        setDescription('');
        clearImage();
        setGpsCoords(null);
        setView('home');
      }, 2800);
    } catch (err) {
      setSubmitError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // ─── Render: Success overlay ────────────────────────────────────────────────
  // ═══════════════════════════════════════════════════════════════════════════
  if (submitSuccess) {
    return (
      <div className={`min-h-screen flex flex-col items-center justify-center ${bg} ${textMain} font-sans`}>
        <div className="flex flex-col items-center gap-5 text-center px-6">
          <div className="w-24 h-24 rounded-full bg-emerald-500/10 border-2 border-emerald-500/40 flex items-center justify-center animate-pulse">
            <CheckCircle className="w-12 h-12 text-emerald-400" />
          </div>
          <div>
            <h2 className="text-2xl font-black tracking-tight text-emerald-400">Report Submitted!</h2>
            <p className={`mt-2 text-sm max-w-xs ${textMuted}`}>
              Your rubbish area report has been logged. Campus cleaning teams will be notified.
            </p>
          </div>
          <div className={`text-xs px-4 py-2 rounded-full font-semibold ${
            theme === 'dark' ? 'bg-emerald-900/30 text-emerald-400' : 'bg-emerald-50 text-emerald-700'
          }`}>
            🎉 Thank you for keeping campus clean!
          </div>
        </div>
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // ─── Render: Home view ──────────────────────────────────────────────────────
  // ═══════════════════════════════════════════════════════════════════════════
  if (view === 'home') {
    return (
      <div className={`min-h-screen flex flex-col font-sans ${bg} ${textMain}`}>
        
        {/* Header */}
        <header className={`px-5 pt-8 pb-0 flex justify-between items-start`}>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <div className="w-8 h-8 rounded-xl bg-violet-600 flex items-center justify-center shadow-lg shadow-violet-600/30">
                <GraduationCap className="w-4 h-4 text-white" />
              </div>
              <span className={`text-xs font-bold uppercase tracking-widest ${
                theme === 'dark' ? 'text-violet-400' : 'text-violet-600'
              }`}>CleanCycle</span>
            </div>
            <h1 className={`text-3xl font-black tracking-tight leading-none ${textMain}`}>
              Student<br />
              <span className={theme === 'dark' ? 'text-violet-400' : 'text-violet-600'}>Portal</span>
            </h1>
            <p className={`text-sm mt-2 ${textMuted}`}>Help keep our campus clean ♻️</p>
          </div>

          {navigate && (
            <button
              onClick={() => navigate('/')}
              className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-xl font-semibold cursor-pointer border-none transition ${
                theme === 'dark'
                  ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  : 'bg-white text-slate-600 hover:bg-slate-100 shadow-sm'
              }`}
            >
              <Home className="w-3.5 h-3.5" /> Dashboard
            </button>
          )}
        </header>

        {/* Hero Illustration Strip */}
        <div className={`mx-5 mt-6 rounded-2xl overflow-hidden relative p-5 min-h-[140px] flex flex-col justify-end ${
          theme === 'dark'
            ? 'bg-gradient-to-br from-violet-950/60 via-indigo-950/60 to-slate-900'
            : 'bg-gradient-to-br from-violet-100 via-indigo-50 to-white'
        }`}>
          {/* decorative blobs */}
          <div className="absolute top-3 right-4 w-32 h-32 rounded-full bg-violet-500/10 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-4 -left-4 w-24 h-24 rounded-full bg-indigo-500/10 blur-2xl pointer-events-none" />
          <div className="flex items-end gap-3">
            <div className={`flex gap-2`}>
              {['🗑️','🌿','♻️'].map((emoji, i) => (
                <div key={i} className={`w-12 h-12 rounded-2xl flex items-center justify-center text-2xl ${
                  theme === 'dark' ? 'bg-slate-800/70' : 'bg-white/70'
                } shadow backdrop-blur-sm`}>{emoji}</div>
              ))}
            </div>
            <div>
              <p className={`text-sm font-bold ${theme === 'dark' ? 'text-violet-300' : 'text-violet-700'}`}>Spot rubbish?</p>
              <p className={`text-xs ${textMuted}`}>Report it in seconds.</p>
            </div>
          </div>
        </div>

        {/* Action Cards */}
        <div className="p-5 flex flex-col gap-3 flex-1">

          {/* Primary CTA: Submit Report */}
          <button
            onClick={() => setView('report')}
            className="w-full group relative overflow-hidden rounded-2xl p-5 text-left cursor-pointer border-none transition-all duration-200 active:scale-[0.98] bg-violet-600 hover:bg-violet-500 shadow-xl shadow-violet-600/30"
          >
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full -translate-y-8 translate-x-8 group-hover:scale-125 transition-transform duration-300" />
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <Camera className="w-6 h-6 text-white" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-white leading-tight">Report Rubbish Area</h2>
                <p className="text-sm text-violet-200 mt-0.5">Photo + description + location</p>
              </div>
              <div className="ml-auto">
                <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center">
                  <Send className="w-4 h-4 text-white" />
                </div>
              </div>
            </div>
          </button>

          {/* Nearest Available Bin Finder CTA */}
          <button
            onClick={() => { setView('find_bin'); setNearestBins([]); setSearchReference(''); }}
            className="w-full group relative overflow-hidden rounded-2xl p-5 text-left cursor-pointer border-none transition-all duration-200 active:scale-[0.98] bg-emerald-600 hover:bg-emerald-500 shadow-xl shadow-emerald-650/30 text-white"
          >
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full -translate-y-8 translate-x-8 group-hover:scale-125 transition-transform duration-300" />
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <MapPin className="w-6 h-6 text-white" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-white leading-tight">Find Nearest Space</h2>
                <p className="text-sm text-emerald-105 text-emerald-100 mt-0.5">Locate nearby bins with room (&lt;94%)</p>
              </div>
              <div className="ml-auto">
                <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center">
                  <Navigation className="w-4 h-4 text-white animate-pulse" />
                </div>
              </div>
            </div>
          </button>


          {/* Info stats strip */}
          <div className={`mt-2 rounded-2xl p-4 grid grid-cols-3 gap-3 border-none ${
            theme === 'dark' ? 'bg-slate-900/40' : 'bg-slate-100/60'
          }`}>
            {[
              { emoji: '📍', label: 'GPS-tagged', desc: 'Every report' },
              { emoji: '📸', label: 'Photo proof', desc: 'Camera capture' },
              { emoji: '⚡', label: 'Live alerts', desc: 'Instant notify' },
            ].map(({ emoji, label, desc }) => (
              <div key={label} className="flex flex-col items-center text-center gap-1">
                <span className="text-xl">{emoji}</span>
                <span className={`text-xs font-bold ${textMain}`}>{label}</span>
                <span className={`text-[10px] ${textMuted}`}>{desc}</span>
              </div>
            ))}
          </div>

        </div>
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // ─── Render: Reports List View ──────────────────────────────────────────────
  // ═══════════════════════════════════════════════════════════════════════════
  if (view === 'myreports') {
    return (
      <div className={`min-h-screen flex flex-col font-sans ${bg} ${textMain}`}>
        
        {/* Header */}
        <header className={`sticky top-0 z-50 px-5 py-4 flex justify-between items-center border-b ${divider} ${
          theme === 'dark' ? 'bg-[#080e1a]/90 backdrop-blur-xl' : 'bg-slate-50/90 backdrop-blur-xl'
        }`}>
          <button
            onClick={() => setView('home')}
            className={`flex items-center gap-2 text-sm font-bold cursor-pointer border-none bg-transparent ${
              theme === 'dark' ? 'text-slate-300 hover:text-white' : 'text-slate-600 hover:text-slate-900'
            } transition`}
          >
            ← Back
          </button>
          <h2 className="text-base font-extrabold">Campus Reports</h2>
          <button
            onClick={fetchReports}
            disabled={reportsLoading}
            className={`p-1.5 rounded-lg cursor-pointer border-none transition ${
              theme === 'dark' ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${reportsLoading ? 'animate-spin' : ''}`} />
          </button>
        </header>

        <div className="p-4 flex flex-col gap-3 flex-1">
          {reportsLoading ? (
            <div className="flex-1 flex items-center justify-center">
              <Loader2 className="w-8 h-8 text-violet-500 animate-spin" />
            </div>
          ) : reports.length === 0 ? (
            <div className={`flex-1 flex flex-col items-center justify-center text-center p-8 rounded-2xl border-dashed border-2 ${divider}`}>
              <Trash2 className={`w-12 h-12 mb-3 ${textMuted}`} />
              <p className={`font-bold ${textMain}`}>No Reports Yet</p>
              <p className={`text-sm mt-1 max-w-[200px] ${textMuted}`}>Be the first to report a dirty area on campus.</p>
              <button
                onClick={() => setView('report')}
                className="mt-4 px-4 py-2 text-sm font-bold rounded-xl bg-violet-600 text-white cursor-pointer border-none hover:bg-violet-500 transition"
              >
                Submit First Report
              </button>
            </div>
          ) : (
            reports.map((report) => (
              <div
                key={report.id}
                className={`rounded-2xl overflow-hidden border-none shadow-sm cursor-pointer transition-all duration-200 ${cardBg}`}
                onClick={() => setExpandedReport(expandedReport === report.id ? null : report.id)}
              >
                {/* Report card header */}
                <div className="p-4 flex items-start gap-3">
                  {/* Status dot */}
                  <div className={`mt-0.5 w-2.5 h-2.5 rounded-full shrink-0 ${
                    report.status === 'Resolved' ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'
                  }`} />

                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-start gap-2">
                      <p className={`text-sm font-bold truncate ${textMain}`}>
                        {report.location_name || 'Unknown Location'}
                      </p>
                      <span className={`text-xs font-bold px-2 py-0.5 rounded-full shrink-0 ${
                        report.status === 'Resolved'
                          ? (theme === 'dark' ? 'bg-emerald-900/40 text-emerald-400' : 'bg-emerald-50 text-emerald-700')
                          : (theme === 'dark' ? 'bg-amber-900/40 text-amber-400' : 'bg-amber-50 text-amber-700')
                      }`}>
                        {report.status}
                      </span>
                    </div>
                    {report.description && (
                      <p className={`text-xs mt-1 line-clamp-2 ${textMuted}`}>{report.description}</p>
                    )}
                    <div className={`flex items-center gap-3 mt-2 text-xs ${textMuted}`}>
                      <span className="flex items-center gap-1">
                        <Clock className="w-2.5 h-2.5" />
                        {timeAgo(report.timestamp)}
                      </span>
                      <span className="flex items-center gap-1">
                        <MapPin className="w-2.5 h-2.5" />
                        {report.latitude.toFixed(4)}, {report.longitude.toFixed(4)}
                      </span>
                      {report.image_data && (
                        <span className="flex items-center gap-1">
                          <Camera className="w-2.5 h-2.5" /> Photo
                        </span>
                      )}
                    </div>
                  </div>

                  <ChevronDown className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                    expandedReport === report.id ? 'rotate-180' : ''
                  } ${textMuted}`} />
                </div>

                {/* Expanded: show full image */}
                {expandedReport === report.id && report.image_data && (
                  <div className="px-4 pb-4">
                    <img
                      src={report.image_data}
                      alt="Report photo"
                      className="w-full rounded-xl object-cover max-h-64 shadow-md"
                    />
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // ─── Render: Find Nearest Bin View ──────────────────────────────────────────
  // ═══════════════════════════════════════════════════════════════════════════
  if (view === 'find_bin') {
    return (
      <div className={`min-h-screen flex flex-col font-sans ${bg} ${textMain}`}>
        
        {/* Header */}
        <header className={`sticky top-0 z-50 px-5 py-4 flex justify-between items-center border-b ${divider} ${
          theme === 'dark' ? 'bg-[#080e1a]/90 backdrop-blur-xl' : 'bg-slate-50/90 backdrop-blur-xl'
        }`}>
          <button
            onClick={() => setView('home')}
            className={`flex items-center gap-2 text-sm font-bold cursor-pointer border-none bg-transparent transition ${
              theme === 'dark' ? 'text-slate-300 hover:text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            ← Back
          </button>
          <h2 className="text-base font-extrabold">Find Nearest Bin</h2>
          <div className="w-10" />
        </header>

        <div className="p-5 flex flex-col gap-4 flex-1">
          {/* Reference location picker */}
          <div>
            <label className={`block text-xs font-extrabold uppercase tracking-widest mb-2 ${textMuted}`}>
              Search Reference Point
            </label>
            <div className="flex gap-2">
              <div className="flex-1 relative">
                <select
                  value={searchReference}
                  onChange={(e) => {
                    setSearchReference(e.target.value);
                    if (e.target.value) handleFindBins(e.target.value);
                  }}
                  className={`w-full rounded-xl px-3 py-3 text-sm outline-none transition appearance-none pr-8 ${inputBg}`}
                >
                  <option value="">Select starting location...</option>
                  <option value="Use GPS">My Live GPS Location</option>
                  {CAMPUS_LOCATIONS.filter(l => l.name !== 'Other / Use GPS').map(loc => (
                    <option key={loc.name} value={loc.name}>{loc.name}</option>
                  ))}
                </select>
                <ChevronDown className={`absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 pointer-events-none ${textMuted}`} />
              </div>
            </div>
          </div>

          {/* Results display */}
          <div className="flex-1 flex flex-col gap-3 min-h-[300px]">
            {binSearchLoading ? (
              <div className="flex-1 flex flex-col items-center justify-center gap-2">
                <Loader2 className="w-8 h-8 text-violet-500 animate-spin" />
                <span className="text-sm text-slate-400">Finding nearby bins...</span>
              </div>
            ) : searchReference === '' ? (
              <div className={`flex-1 flex flex-col items-center justify-center text-center p-8 rounded-2xl border-dashed border-2 ${divider}`}>
                <MapPin className={`w-12 h-12 mb-3 text-violet-500`} />
                <p className={`text-base font-bold ${textMain}`}>Select reference point</p>
                <p className={`text-sm mt-1 max-w-[200px] ${textMuted}`}>Choose where you are on campus to locate the closest available waste bin.</p>
              </div>
            ) : nearestBins.length === 0 ? (
              <div className={`flex-1 flex flex-col items-center justify-center text-center p-8 rounded-2xl border-dashed border-2 ${divider}`}>
                <AlertTriangle className={`w-12 h-12 mb-3 text-amber-500`} />
                <p className={`font-bold ${textMain}`}>No Available Bins found</p>
                <p className={`text-sm mt-1 max-w-[200px] ${textMuted}`}>All bins in the area appear to be fully saturated (&ge;94%).</p>
              </div>
            ) : (
              <div className="flex flex-col gap-3 overflow-y-auto max-h-[500px]">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500 px-1">
                  Bins with deposit space (<span className="text-emerald-500">Available</span>)
                </div>
                {nearestBins.map((bin, index) => {
                  const maxFill = Math.max(bin.organic_fill_rate, bin.inorganic_fill_rate);
                  return (
                    <div
                      key={bin.id}
                      className={`p-4 rounded-2xl border-none shadow-sm flex flex-col gap-3 ${cardBg}`}
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="w-5 h-5 rounded-full bg-violet-600 text-white font-bold flex items-center justify-center text-xs">
                              {index + 1}
                            </span>
                            <span className={`text-sm font-bold ${textMain}`}>{bin.location_name}</span>
                          </div>
                          <span className={`text-xs mt-0.5 block ${
                            theme === 'dark' ? 'text-indigo-400' : 'text-indigo-650'
                          } font-bold`}>
                            {bin.distance >= 1000 ? `${(bin.distance / 1000).toFixed(2)} km` : `${Math.round(bin.distance)} meters`} away
                          </span>
                        </div>

                        <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-500">
                          {maxFill.toFixed(0)}% Saturated
                        </span>
                      </div>

                      {/* Fill rate detailed preview */}
                      <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-slate-950/20 border-none">
                        <div>
                          <span className={`text-xs uppercase font-bold ${textMuted}`}>Organic</span>
                          <span className="text-sm font-black block mt-0.5 text-emerald-500">{bin.organic_fill_rate.toFixed(0)}%</span>
                          <div className="h-1 bg-slate-800 rounded-full overflow-hidden mt-1">
                            <div className="h-1 bg-emerald-500 rounded-full" style={{ width: `${bin.organic_fill_rate}%` }} />
                          </div>
                        </div>
                        <div>
                          <span className={`text-xs uppercase font-bold ${textMuted}`}>Inorganic</span>
                          <span className="text-sm font-black block mt-0.5 text-emerald-500">{bin.inorganic_fill_rate.toFixed(0)}%</span>
                          <div className="h-1 bg-slate-800 rounded-full overflow-hidden mt-1">
                            <div className="h-1 bg-emerald-500 rounded-full" style={{ width: `${bin.inorganic_fill_rate}%` }} />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // ─── Render: Report Submission Form ────────────────────────────────────────
  // ═══════════════════════════════════════════════════════════════════════════
  return (
    <div className={`min-h-screen flex flex-col font-sans ${bg} ${textMain}`}>
      
      {/* Header */}
      <header className={`sticky top-0 z-50 px-5 py-4 flex justify-between items-center border-b ${divider} ${
        theme === 'dark' ? 'bg-[#080e1a]/90 backdrop-blur-xl' : 'bg-slate-50/90 backdrop-blur-xl'
      }`}>
        <button
          onClick={() => setView('home')}
          className={`flex items-center gap-2 text-sm font-bold cursor-pointer border-none bg-transparent transition ${
            theme === 'dark' ? 'text-slate-300 hover:text-white' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          ← Back
        </button>
        <h2 className="text-base font-extrabold">New Rubbish Report</h2>
        <div className="w-10" />
      </header>

      <form onSubmit={handleSubmit} className="flex flex-col gap-5 p-5 flex-1">

        {/* ── Section 1: Image Upload ──────────────────────────────────────── */}
        <div>
          <label className={`block text-xs font-extrabold uppercase tracking-widest mb-2 ${textMuted}`}>
            📸 Photo Evidence
          </label>

          {imagePreview ? (
            <div className="relative w-full rounded-2xl overflow-hidden shadow-lg border-none">
              <img
                src={imagePreview}
                alt="Preview"
                className="w-full object-cover max-h-64"
              />
              <button
                type="button"
                onClick={clearImage}
                className="absolute top-3 right-3 w-8 h-8 rounded-full bg-slate-900/70 backdrop-blur-sm flex items-center justify-center cursor-pointer border-none hover:bg-rose-600/80 transition"
              >
                <X className="w-4 h-4 text-white" />
              </button>
              <div className={`absolute bottom-3 left-3 text-xs px-2 py-1 rounded-lg font-semibold ${
                theme === 'dark' ? 'bg-slate-900/80 text-slate-300' : 'bg-white/80 text-slate-700'
              }`}>
                {imageFile?.name}
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className={`w-full border-2 border-dashed rounded-2xl p-8 flex flex-col items-center gap-3 cursor-pointer transition-all active:scale-[0.98] border-none ${
                theme === 'dark'
                  ? 'bg-slate-900/40 border-slate-700 hover:border-violet-500/50 hover:bg-violet-950/20'
                  : 'bg-slate-100/60 border-slate-300 hover:border-violet-400/60 hover:bg-violet-50/40'
              }`}
              style={{ border: `2px dashed ${theme === 'dark' ? '#334155' : '#cbd5e1'}` }}
            >
              <div className={`w-14 h-14 rounded-2xl flex items-center justify-center ${
                theme === 'dark' ? 'bg-slate-800' : 'bg-white shadow-sm'
              }`}>
                <Camera className={`w-7 h-7 ${theme === 'dark' ? 'text-violet-400' : 'text-violet-500'}`} />
              </div>
              <div className="text-center">
                <p className={`text-base font-bold ${textMain}`}>Tap to attach a photo</p>
                <p className={`text-sm mt-1 ${textMuted}`}>JPG, PNG, HEIC up to 10MB</p>
              </div>
            </button>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleImageChange}
            className="hidden"
          />
        </div>

        {/* ── Section 2: Location ──────────────────────────────────────────── */}
        <div>
          <label className={`block text-xs font-extrabold uppercase tracking-widest mb-2 ${textMuted}`}>
            📍 Campus Location
          </label>
          <div className="flex gap-2">
            <div className="flex-1 relative">
              <select
                value={selectedLocation}
                onChange={(e) => setSelectedLocation(e.target.value)}
                className={`w-full rounded-xl px-3 py-3 text-sm outline-none transition appearance-none pr-8 ${inputBg}`}
              >
                <option value="">Choose a location...</option>
                {CAMPUS_LOCATIONS.map(loc => (
                  <option key={loc.name} value={loc.name}>{loc.name}</option>
                ))}
              </select>
              <ChevronDown className={`absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 pointer-events-none ${textMuted}`} />
            </div>

            <button
              type="button"
              onClick={handleGetGPS}
              disabled={gpsLoading}
              title="Use my GPS location"
              className={`px-3 rounded-xl text-sm font-bold cursor-pointer border-none flex items-center gap-1.5 transition disabled:opacity-60 ${
                theme === 'dark'
                  ? 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                  : 'bg-white hover:bg-slate-100 text-slate-700 shadow-sm'
              }`}
            >
              {gpsLoading
                ? <Loader2 className="w-4 h-4 animate-spin" />
                : <MapPin className="w-4 h-4 text-violet-500" />
              }
              GPS
            </button>
          </div>

          {gpsCoords && selectedLocation === 'Other / Use GPS' && (
            <div className={`mt-2 px-3 py-2 rounded-xl text-xs flex items-center gap-2 ${
              theme === 'dark' ? 'bg-violet-950/30 text-violet-300' : 'bg-violet-50 text-violet-700'
            }`}>
              <MapPin className="w-3 h-3 shrink-0" />
              GPS: {gpsCoords.lat.toFixed(5)}, {gpsCoords.lng.toFixed(5)}
            </div>
          )}
        </div>

        {/* ── Section 3: Description ───────────────────────────────────────── */}
        <div>
          <label className={`block text-xs font-extrabold uppercase tracking-widest mb-2 ${textMuted}`}>
            ✍️ Description <span className="normal-case font-normal">(optional)</span>
          </label>
          <textarea
            rows={4}
            placeholder="e.g. Large pile of plastic waste outside the canteen entrance, hasn't been collected for 3 days..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={`w-full rounded-xl px-4 py-3 text-sm outline-none transition resize-none ${inputBg}`}
          />
        </div>

        {/* ── Error message ──────────────────────────────────────────────── */}
        {submitError && (
          <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm font-semibold">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            {submitError}
          </div>
        )}

        {/* ── Submit button ─────────────────────────────────────────────── */}
        <button
          type="submit"
          disabled={submitting}
          className="w-full flex items-center justify-center gap-2.5 py-4 rounded-2xl text-base font-black cursor-pointer border-none transition-all active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed bg-violet-600 hover:bg-violet-500 text-white shadow-xl shadow-violet-600/30"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" /> Submitting Report…
            </>
          ) : (
            <>
              <Send className="w-4 h-4" /> Submit Rubbish Report
            </>
          )}
        </button>

        {/* ── Disclaimer ─────────────────────────────────────────────────── */}
        <p className={`text-center text-xs leading-relaxed px-4 ${textMuted}`}>
          Reports are visible to campus cleaning supervisors and are used solely to improve waste collection on campus.
        </p>

      </form>
    </div>
  );
}
