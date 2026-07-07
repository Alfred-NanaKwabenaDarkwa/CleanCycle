import React, { useEffect, useState } from 'react';
import { MapContainer as LeafletMap, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Campus dumpsite — Elizabeth Sey Hall, University of Ghana, Legon
const DEPOT = [5.6369, -0.1881];

// Component to dynamically recenter map on coordinate updates
function RecenterMap({ center }) {
  const map = useMap();
  useEffect(() => {
    if (center && center[0] && center[1]) {
      map.setView(center, 15);
    }
  }, [center, map]);
  return null;
}

// Swap tile layer when theme changes without remounting the whole map
function DynamicTileLayer({ theme }) {
  const map = useMap();

  const darkUrl  = 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';
  const lightUrl = 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';

  useEffect(() => {
    map.eachLayer(layer => {
      if (layer instanceof L.TileLayer) map.removeLayer(layer);
    });
    L.tileLayer(theme === 'dark' ? darkUrl : lightUrl, {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);
  }, [theme, map]);

  return null;
}

// Custom DivIcons
const createBinIcon = (organicFill, inorganicFill) => {
  const maxFill = Math.max(organicFill, inorganicFill);
  let colorClass = 'bg-emerald-500';
  let borderClass = 'border-white';

  if (maxFill >= 80) {
    colorClass = 'bg-rose-500 animate-pulse';
    borderClass = 'border-rose-200';
  } else if (maxFill >= 50) {
    colorClass = 'bg-amber-500';
    borderClass = 'border-amber-200';
  }

  return L.divIcon({
    className: 'custom-leaflet-icon',
    html: `
      <div class="relative flex items-center justify-center w-8 h-8 rounded-full ${colorClass} text-white font-bold shadow-lg border-2 ${borderClass}">
        <span class="text-xs">🗑️</span>
        <div class="absolute -top-1 -right-1 w-3.5 h-3.5 bg-slate-900 rounded-full border border-white flex items-center justify-center text-[7px] text-white">
          ${Math.round(maxFill)}%
        </div>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -16]
  });
};

const createWorkerIcon = (vehicleType) => {
  const isTruck = vehicleType.toLowerCase() === 'truck';
  const emoji = isTruck ? '🚚' : '🛺';
  return L.divIcon({
    className: 'custom-leaflet-icon',
    html: `
      <div class="flex items-center justify-center w-9 h-9 rounded-full bg-indigo-600 text-white font-bold shadow-lg border-2 border-indigo-200">
        <span class="text-base">${emoji}</span>
      </div>
    `,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    popupAnchor: [0, -18]
  });
};

const createDepotIcon = () => {
  return L.divIcon({
    className: 'custom-leaflet-icon',
    html: `
      <div class="flex items-center justify-center w-10 h-10 rounded-full bg-slate-700 text-white font-bold shadow-lg border-2 border-slate-400">
        <span class="text-base">🏭</span>
      </div>
    `,
    iconSize: [40, 40],
    iconAnchor: [20, 20],
    popupAnchor: [0, -20]
  });
};

// Fetch one road segment between two points via OSRM
async function fetchSegment(from, to) {
  // OSRM expects lng,lat order
  const coords = `${from[1]},${from[0]};${to[1]},${to[0]}`;
  // Use overview=full to get complete road geometry; alternatives=false for shortest path
  const url = `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson&alternatives=false&steps=false&continue_straight=false`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`OSRM HTTP ${res.status}`);
    const data = await res.json();
    if (data.code === 'Ok' && data.routes?.[0]?.geometry?.coordinates?.length > 1) {
      // OSRM returns [lng,lat] — flip to [lat,lng] for Leaflet
      return data.routes[0].geometry.coordinates.map(([lng, lat]) => [lat, lng]);
    }
    throw new Error('No route geometry returned');
  } catch (e) {
    console.warn('Segment routing failed, using straight line:', from, '->', to, e.message);
  }
  // Fallback: straight line for this segment only
  return [from, to];
}

// Build road-following path by stitching individual segments
async function fetchRoadRoute(waypoints) {
  if (waypoints.length < 2) return waypoints;
  const segments = [];
  for (let i = 0; i < waypoints.length - 1; i++) {
    const segPath = await fetchSegment(waypoints[i], waypoints[i + 1]);
    // Avoid duplicating the junction point between segments
    if (i > 0 && segments.length > 0) segPath.shift();
    segments.push(...segPath);
  }
  return segments;
}

export default function MapContainer({ bins = [], workers = [], activeRoute = null, mapCenter = [5.6516, -0.1870], theme = 'dark' }) {

  const [roadPath, setRoadPath] = useState([]);
  const [routeLoading, setRouteLoading] = useState(false);

  // Straight-line waypoints from the optimized route
  const rawPoints = activeRoute?.waypoints?.map(w => [w.latitude, w.longitude]) || [];

  // Whenever the optimized route changes, fetch real road geometry segment by segment
  useEffect(() => {
    if (rawPoints.length < 2) {
      setRoadPath([]);
      return;
    }
    setRouteLoading(true);
    // rawPoints already includes depot as the final waypoint from OR-Tools backend
    fetchRoadRoute(rawPoints).then(path => {
      setRoadPath(path);
      setRouteLoading(false);
    });
  }, [activeRoute]);

  const mapBg = theme === 'dark' ? '#0f172a' : '#f1f5f9';

  return (
    <div className="w-full h-full rounded-2xl overflow-hidden shadow-lg relative">
      <LeafletMap
        center={mapCenter}
        zoom={15}
        style={{ height: '100%', width: '100%', background: mapBg }}
        zoomControl={false}
      >
        <DynamicTileLayer theme={theme} />
        <RecenterMap center={mapCenter} />

        {/* UG Campus Waste Depot — Physical Dev & Maintenance Yard */}
        <Marker position={DEPOT} icon={createDepotIcon()}>
          <Popup>
            <div className="p-1">
              <h3 className="font-bold text-sm text-slate-900">Campus Dumpsite</h3>
              <p className="text-xs text-slate-500">Elizabeth Sey Hall — UG Legon</p>
              <p className="text-[10px] text-slate-400 mt-1">Final route destination / fleet return point</p>
            </div>
          </Popup>
        </Marker>

        {/* Dynamic Campus Bins */}
        {bins.map(bin => {
          const isMyBin = bin.mac_address === 'MY_BIN_MAC';
          return (
          <Marker
            key={bin.id}
            position={[bin.latitude, bin.longitude]}
            icon={createBinIcon(bin.organic_fill_rate, bin.inorganic_fill_rate)}
          >
            <Popup>
              <div className="text-slate-900 p-1 min-w-[180px]">
                <h3 className="font-bold text-sm border-b pb-1 mb-1 flex items-center gap-1.5">
                  {bin.location_name}
                  {isMyBin && (
                    <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 uppercase tracking-wider">🟢 Live IoT</span>
                  )}
                </h3>
                <div className="space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span>MAC Board ID:</span>
                    <span className="font-mono text-[10px] text-indigo-600 font-bold">{bin.mac_address}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Type:</span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">{bin.bin_type}</span>
                  </div>
                  {isMyBin ? (
                    <div className="flex justify-between items-center">
                      <span className="font-semibold">Fill Rate:</span>
                      <span className={`font-bold text-sm ${bin.organic_fill_rate >= 80 ? 'text-rose-600' : bin.organic_fill_rate >= 50 ? 'text-amber-600' : 'text-emerald-600'}`}>
                        {bin.organic_fill_rate.toFixed(1)}%
                      </span>
                    </div>
                  ) : (
                    <>
                      <div className="flex justify-between items-center">
                        <span>Organic:</span>
                        <span className={`font-bold ${bin.organic_fill_rate >= 80 ? 'text-rose-600' : bin.organic_fill_rate >= 50 ? 'text-amber-600' : 'text-emerald-600'}`}>
                          {bin.organic_fill_rate.toFixed(1)}%
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span>Inorganic:</span>
                        <span className={`font-bold ${bin.inorganic_fill_rate >= 80 ? 'text-rose-600' : bin.inorganic_fill_rate >= 50 ? 'text-amber-600' : 'text-emerald-600'}`}>
                          {bin.inorganic_fill_rate.toFixed(1)}%
                        </span>
                      </div>
                    </>
                  )}
                  <div className="text-[9px] text-slate-400 mt-2">
                    Updated: {new Date(bin.last_updated).toLocaleTimeString()}
                  </div>
                </div>
              </div>
            </Popup>
          </Marker>
          );
        })}

        {/* Active Collection Workers */}
        {workers.map(worker => (
          worker.current_latitude && worker.current_longitude ? (
            <Marker
              key={worker.id}
              position={[worker.current_latitude, worker.current_longitude]}
              icon={createWorkerIcon(worker.vehicle_type)}
            >
              <Popup>
                <div className="text-slate-900 p-1">
                  <h3 className="font-bold text-sm">{worker.name}</h3>
                  <p className="text-xs text-indigo-600 font-bold">{worker.vehicle_type} Operator</p>
                  <p className="text-xs mt-1 text-slate-500">
                    Status: <span className={`font-bold ${worker.is_active ? 'text-emerald-600' : 'text-rose-500'}`}>
                      {worker.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </p>
                </div>
              </Popup>
            </Marker>
          ) : null
        ))}

        {/* Road-following route polyline (from OSRM) */}
        {roadPath.length > 1 && (
          <Polyline
            positions={roadPath}
            color={theme === 'dark' ? '#38bdf8' : '#4f46e5'}
            weight={5}
            opacity={1.0}
            dashArray="10, 6"
          />
        )}

        {/* Fallback straight-line during OSRM load */}
        {routeLoading && rawPoints.length > 1 && (
          <Polyline
            positions={rawPoints}
            color={theme === 'dark' ? '#94a3b8' : '#cbd5e1'}
            weight={3}
            opacity={0.5}
            dashArray="4, 8"
          />
        )}
      </LeafletMap>

      {/* Loading indicator for road routing */}
      {routeLoading && (
        <div className={`absolute top-4 right-4 z-[1000] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-2 ${
          theme === 'dark' ? 'bg-slate-900/80 text-sky-400' : 'bg-white/80 text-indigo-600'
        }`}>
          <span className="w-2 h-2 rounded-full bg-sky-400 animate-pulse inline-block"></span>
          Fetching road route…
        </div>
      )}

      {/* Map Legend */}
      <div className={`absolute bottom-4 left-4 backdrop-blur-md px-3 py-2.5 rounded-xl z-[1000] text-xs flex flex-col gap-1.5 shadow-lg border-none ${
        theme === 'dark'
          ? 'bg-slate-900/70 text-slate-100'
          : 'bg-white/70 text-slate-800'
      }`}>
        <div className={`font-semibold pb-1 border-b ${
          theme === 'dark' ? 'text-slate-300 border-slate-800' : 'text-slate-700 border-slate-100'
        }`}>Map Legend</div>
        <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block animate-pulse"></span> Critical Fill (&ge;80%)</div>
        <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block"></span> Warning Fill (50–79%)</div>
        <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block"></span> Stable Fill (&lt;50%)</div>
        <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-indigo-600 inline-block"></span> Active Operator</div>
        <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-slate-500 inline-block"></span> Waste Depot</div>
      </div>
    </div>
  );
}
