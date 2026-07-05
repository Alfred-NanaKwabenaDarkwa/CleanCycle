import React from 'react';
import { MapPin, Navigation, Award, CheckCircle } from 'lucide-react';

export default function RouteList({ activeRoute = null, onSelectWaypoint = null, theme = 'dark' }) {
  if (!activeRoute) {
    return (
      <div className={`rounded-2xl p-6 text-center shadow-lg h-full flex flex-col justify-center items-center backdrop-blur-md transition-colors duration-300 border-none ${
        theme === 'dark' ? 'bg-slate-900/60 text-slate-500' : 'bg-white/70 text-slate-400'
      }`}>
        <Navigation className={`w-12 h-12 mb-3 animate-pulse ${theme === 'dark' ? 'text-slate-700' : 'text-slate-300'}`} />
        <h3 className={`text-base font-semibold mb-1 ${theme === 'dark' ? 'text-slate-300' : 'text-slate-600'}`}>No Collection Route Active</h3>
        <p className={`text-xs max-w-[240px] ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`}>
          Select an active collection operator above and click "Generate Route" to optimize paths.
        </p>
      </div>
    );
  }

  const { waypoints, total_distance_meters, worker_name, vehicle_type } = activeRoute;

  return (
    <div className={`rounded-2xl p-5 shadow-lg flex flex-col h-full max-h-[500px] backdrop-blur-md transition-colors duration-300 border-none ${
      theme === 'dark' ? 'bg-slate-900/60 text-slate-100' : 'bg-white/70 text-slate-800'
    }`}>
      <div className={`border-b pb-3 mb-4 ${theme === 'dark' ? 'border-slate-800' : 'border-slate-100'}`}>
        <div className="flex justify-between items-center">
          <h3 className={`font-bold text-base ${theme === 'dark' ? 'text-slate-100' : 'text-slate-800'}`}>Optimized Dispatch</h3>
          <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
            {vehicle_type}
          </span>
        </div>
        <p className={`text-xs mt-0.5 ${theme === 'dark' ? 'text-slate-400' : 'text-slate-500'}`}>Assigned to <span className={`font-semibold ${theme === 'dark' ? 'text-slate-200' : 'text-slate-700'}`}>{worker_name}</span></p>
        <div className={`flex gap-4 mt-2.5 text-xs ${theme === 'dark' ? 'text-slate-300' : 'text-slate-600'}`}>
          <div>
            Total Stops: <span className="font-bold text-indigo-400">{waypoints.length}</span>
          </div>
          <div>
            Total Distance: <span className="font-bold text-indigo-400">{(total_distance_meters / 1000).toFixed(2)} km</span>
          </div>
        </div>
      </div>

      {/* Waypoints loop */}
      <div className={`flex-1 overflow-y-auto space-y-3 pr-1 scrollbar-thin scrollbar-track-transparent ${
        theme === 'dark' ? 'scrollbar-thumb-slate-800' : 'scrollbar-thumb-slate-200'
      }`}>
        {waypoints.map((waypoint, index) => {
          const isStart = waypoint.type === 'worker_start';
          const isDepot = waypoint.type === 'depot';
          const isBin = waypoint.type === 'bin';

          // Color markers according to stop type
          let stepBadgeColor = theme === 'dark' ? 'bg-slate-800 border-slate-700 text-slate-400' : 'bg-slate-200 border-slate-300 text-slate-655 text-slate-600';
          let borderHighlight = theme === 'dark' ? 'border-slate-800/40 bg-slate-950/30 text-slate-400' : 'border-slate-100 bg-slate-50/50 text-slate-500';

          if (isStart) {
            stepBadgeColor = 'bg-indigo-650 border-indigo-500 text-white';
            borderHighlight = theme === 'dark' ? 'border-indigo-500/20 bg-indigo-950/10' : 'border-indigo-100 bg-indigo-50/30';
          } else if (isDepot) {
            stepBadgeColor = 'bg-emerald-700 border-emerald-600 text-white';
            borderHighlight = theme === 'dark' ? 'border-emerald-500/20 bg-emerald-950/10' : 'border-emerald-100 bg-emerald-50/30';
          } else if (isBin) {
            const maxFill = Math.max(waypoint.organic_fill || 0, waypoint.inorganic_fill || 0);
            if (maxFill >= 80) {
              stepBadgeColor = 'bg-rose-600 border-rose-500 text-white';
              borderHighlight = theme === 'dark' ? 'border-rose-900/20 hover:border-rose-700 bg-rose-950/5' : 'border-rose-100 hover:border-rose-200 bg-rose-50/30';
            } else {
              stepBadgeColor = 'bg-amber-600 border-amber-500 text-white';
              borderHighlight = theme === 'dark' ? 'border-amber-900/20 hover:border-amber-700 bg-amber-950/5' : 'border-amber-100 hover:border-amber-200 bg-amber-50/30';
            }
          }

          return (
            <div 
              key={index}
              onClick={() => onSelectWaypoint && onSelectWaypoint([waypoint.latitude, waypoint.longitude])}
              className={`flex items-start gap-3 p-3 rounded-xl border transition-all cursor-pointer hover:-translate-y-[1px] ${borderHighlight}`}
            >
              <div className={`w-6 h-6 rounded-full border flex items-center justify-center font-bold text-[10px] shrink-0 ${stepBadgeColor}`}>
                {index + 1}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex justify-between items-start gap-1">
                  <h4 className={`font-semibold text-xs truncate ${theme === 'dark' ? 'text-slate-200' : 'text-slate-700'}`}>{waypoint.location_name}</h4>
                  {isBin && (
                    <span className={`text-[9px] shrink-0 font-mono ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`}>ID: {waypoint.bin_id}</span>
                  )}
                </div>

                {isBin && (
                  <div className="flex gap-3 mt-1.5 text-[10px]">
                    <div className="flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                      <span className={theme === 'dark' ? 'text-slate-400' : 'text-slate-500'}>Org:</span>
                      <span className="font-bold text-emerald-500">{Math.round(waypoint.organic_fill)}%</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                      <span className={theme === 'dark' ? 'text-slate-400' : 'text-slate-500'}>Inorg:</span>
                      <span className="font-bold text-amber-500">{Math.round(waypoint.inorganic_fill)}%</span>
                    </div>
                  </div>
                )}

                {!isBin && (
                  <div className={`text-[10px] mt-1 italic ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`}>
                    {isStart ? "Collection route origin coordinate" : "Disposal & offloading bay"}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
