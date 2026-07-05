import React from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';

export default function BinMetricsChart({ logs = [], theme = 'dark' }) {
  // Sort logs by time (ascending) to show the chronological graph
  const chartData = [...logs]
    .reverse()
    .map(log => ({
      time: new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      Organic: Math.round(log.organic_fill_rate),
      Inorganic: Math.round(log.inorganic_fill_rate),
      rawTime: new Date(log.timestamp).getTime()
    }));

  return (
    <div className={`w-full h-full rounded-2xl p-5 shadow-lg flex flex-col justify-between backdrop-blur-md transition-colors duration-300 ${
      theme === 'dark' 
        ? 'bg-slate-900/60 text-slate-100' 
        : 'bg-white/70 text-slate-800'
    }`}>
      <div className="mb-4">
        <h3 className={`text-lg font-bold ${theme === 'dark' ? 'text-slate-100' : 'text-slate-800'}`}>Live Campus Waste Accumulation</h3>
        <p className={`text-xs ${theme === 'dark' ? 'text-slate-400' : 'text-slate-500'}`}>Chronological sensor readings across dual compartments (%)</p>
      </div>

      <div className="flex-1 w-full min-h-[220px]">
        {chartData.length === 0 ? (
          <div className="w-full h-full flex items-center justify-center text-slate-500 text-sm">
            Waiting for telemetry payloads from IoT nodes...
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={chartData}
              margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
            >
              <defs>
                <linearGradient id="colorOrganic" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.4}/>
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0.0}/>
                </linearGradient>
                <linearGradient id="colorInorganic" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.4}/>
                  <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#334155' : '#cbd5e1'} opacity={0.3} />
              <XAxis 
                dataKey="time" 
                stroke={theme === 'dark' ? '#94a3b8' : '#475569'} 
                fontSize={10}
                tickLine={false} 
              />
              <YAxis 
                stroke={theme === 'dark' ? '#94a3b8' : '#475569'} 
                fontSize={10} 
                domain={[0, 100]}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: theme === 'dark' ? '#1e293b' : '#ffffff', 
                  borderColor: theme === 'dark' ? '#475569' : '#e2e8f0', 
                  borderRadius: '12px',
                  color: theme === 'dark' ? '#f8fafc' : '#0f172a',
                  fontSize: '12px',
                  boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)'
                }}
              />
              <Legend 
                verticalAlign="top" 
                height={36} 
                iconType="circle"
                iconSize={8}
                wrapperStyle={{ fontSize: '11px', color: theme === 'dark' ? '#94a3b8' : '#475569' }}
              />
              <Area 
                type="monotone" 
                dataKey="Organic" 
                stroke="#10b981" 
                strokeWidth={2}
                fillOpacity={1} 
                fill="url(#colorOrganic)" 
                name="Organic Waste"
              />
              <Area 
                type="monotone" 
                dataKey="Inorganic" 
                stroke="#f59e0b" 
                strokeWidth={2}
                fillOpacity={1} 
                fill="url(#colorInorganic)" 
                name="Inorganic Waste"
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
