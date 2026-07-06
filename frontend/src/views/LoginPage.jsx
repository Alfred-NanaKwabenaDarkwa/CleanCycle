import React, { useState } from 'react';
import { GraduationCap, ShieldCheck, Truck, Eye, EyeOff, ArrowRight, Loader2 } from 'lucide-react';

const ROLES = [
  {
    id: 'student',
    label: 'Student',
    description: 'Report rubbish & find clean bins',
    icon: GraduationCap,
    accent: 'violet',
    gradient: 'from-violet-600 to-indigo-600',
    glow: 'shadow-violet-600/30',
    bg: 'bg-violet-600',
    ring: 'ring-violet-500',
    emoji: '🎓',
  },
  {
    id: 'admin',
    label: 'Admin',
    description: 'Supervisor dashboard & dispatch',
    icon: ShieldCheck,
    accent: 'indigo',
    gradient: 'from-indigo-600 to-cyan-600',
    glow: 'shadow-indigo-600/30',
    bg: 'bg-indigo-600',
    ring: 'ring-indigo-500',
    emoji: '🔧',
  },
  {
    id: 'driver',
    label: 'Driver',
    description: 'Live bin map & collection status',
    icon: Truck,
    accent: 'emerald',
    gradient: 'from-emerald-600 to-teal-600',
    glow: 'shadow-emerald-600/30',
    bg: 'bg-emerald-600',
    ring: 'ring-emerald-500',
    emoji: '🚛',
  },
];

const ROUTE_MAP = {
  student: '/student',
  admin: '/admin',
  driver: '/driver',
};

export default function LoginPage({ navigate }) {
  const [selectedRole, setSelectedRole] = useState(null);
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [shake, setShake] = useState(false);

  const role = ROLES.find(r => r.id === selectedRole);

  const handleLogin = (e) => {
    e.preventDefault();
    if (!userId.trim() || !password.trim()) {
      setShake(true);
      setTimeout(() => setShake(false), 600);
      return;
    }
    setLoading(true);
    // Simulate brief auth delay for UX realism
    setTimeout(() => {
      // Store session in localStorage
      localStorage.setItem('cc_role', selectedRole);
      localStorage.setItem('cc_user', userId.trim());
      navigate(ROUTE_MAP[selectedRole]);
    }, 800);
  };

  return (
    <div className="min-h-screen bg-[#060b14] text-white font-sans flex flex-col items-center justify-center p-4 relative overflow-hidden">

      {/* Background aurora blobs */}
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-violet-900/20 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-indigo-900/15 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute top-1/2 left-0 w-64 h-64 bg-emerald-900/10 rounded-full blur-[100px] pointer-events-none" />

      <div className="w-full max-w-md z-10">

        {/* Logo */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 shadow-2xl shadow-indigo-600/30 mb-4">
            <span className="text-3xl">♻️</span>
          </div>
          <h1 className="text-4xl font-black tracking-tight">
            Clean<span className="text-indigo-400">Cycle</span>
          </h1>
          <p className="text-sm text-slate-400 mt-1.5 font-medium">Smart Campus Waste Management</p>
        </div>

        {/* Step 1: Role Selection */}
        {!selectedRole ? (
          <div>
            <p className="text-sm font-bold uppercase tracking-widest text-slate-500 mb-4 text-center">
              Select your role to continue
            </p>
            <div className="flex flex-col gap-3">
              {ROLES.map((r) => {
                const Icon = r.icon;
                return (
                  <button
                    key={r.id}
                    onClick={() => setSelectedRole(r.id)}
                    className={`group flex items-center gap-4 p-4 rounded-2xl border border-slate-800 bg-slate-900/50 hover:bg-slate-800/70 hover:border-slate-700 transition-all duration-200 cursor-pointer text-left active:scale-[0.98] hover:shadow-xl hover:${r.glow}`}
                  >
                    <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${r.gradient} flex items-center justify-center shadow-lg flex-shrink-0`}>
                      <Icon className="w-6 h-6 text-white" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-base text-white">{r.emoji} {r.label}</span>
                      </div>
                      <p className="text-sm text-slate-400 mt-0.5">{r.description}</p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-600 group-hover:text-slate-300 group-hover:translate-x-0.5 transition-all" />
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          /* Step 2: Login Form */
          <div>
            {/* Back + role label */}
            <div className="flex items-center gap-3 mb-6">
              <button
                onClick={() => { setSelectedRole(null); setUserId(''); setPassword(''); }}
                className="text-sm font-bold text-slate-400 hover:text-white cursor-pointer bg-transparent border-none transition flex items-center gap-1"
              >
                ← Back
              </button>
              <div className="flex items-center gap-2">
                <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${role.gradient} flex items-center justify-center`}>
                  <role.icon className="w-4 h-4 text-white" />
                </div>
                <span className="text-base font-bold text-white">{role.label} Login</span>
              </div>
            </div>

            {/* Card */}
            <div className={`bg-slate-900/60 backdrop-blur-xl border border-slate-800 rounded-2xl p-6 shadow-2xl ${shake ? 'animate-[shake_0.5s_ease]' : ''}`}>
              <form onSubmit={handleLogin} className="flex flex-col gap-4">

                {/* ID Field */}
                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-widest text-slate-405 text-slate-400 mb-1.5">
                    {role.id === 'student' ? 'Student ID' : role.id === 'admin' ? 'Admin ID' : 'Driver ID'}
                  </label>
                  <input
                    type="text"
                    placeholder={
                      role.id === 'student' ? 'e.g. UG/CS/0001' :
                      role.id === 'admin'   ? 'e.g. ADM-001' :
                                              'e.g. DRV-042'
                    }
                    value={userId}
                    onChange={e => setUserId(e.target.value)}
                    autoFocus
                    className="w-full bg-slate-950/80 border border-slate-800 rounded-xl px-4 py-3 text-base text-slate-100 placeholder-slate-600 outline-none transition focus:border-slate-600 focus:bg-slate-900"
                  />
                </div>

                {/* Password Field */}
                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-widest text-slate-405 text-slate-400 mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      placeholder="••••••••"
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      className="w-full bg-slate-950/80 border border-slate-800 rounded-xl px-4 py-3 text-base text-slate-100 placeholder-slate-600 outline-none transition focus:border-slate-600 focus:bg-slate-900 pr-12"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(v => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 cursor-pointer border-none bg-transparent transition"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Submit */}
                <button
                  type="submit"
                  disabled={loading}
                  className={`mt-1 w-full flex items-center justify-center gap-2 py-3.5 rounded-xl text-base font-black text-white cursor-pointer border-none transition-all active:scale-[0.98] disabled:opacity-70 disabled:cursor-not-allowed bg-gradient-to-r ${role.gradient} shadow-xl ${role.glow}`}
                >
                  {loading
                    ? <><Loader2 className="w-4 h-4 animate-spin" /> Signing in…</>
                    : <><ArrowRight className="w-4 h-4" /> Sign In as {role.label}</>
                  }
                </button>
              </form>

              {/* Demo credentials hint */}
              <div className="mt-4 p-3 rounded-xl bg-slate-950/60 border border-slate-800/60">
                <p className="text-xs text-slate-500 text-center leading-relaxed">
                  <span className="text-slate-400 font-semibold">Demo mode</span> — Enter any ID &amp; password to continue
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <p className="text-center text-xs text-slate-600 mt-8">
          © 2026 CleanCycle • University of Ghana, Legon
        </p>
      </div>

      <style>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          15% { transform: translateX(-8px); }
          30% { transform: translateX(8px); }
          45% { transform: translateX(-6px); }
          60% { transform: translateX(6px); }
          75% { transform: translateX(-3px); }
          90% { transform: translateX(3px); }
        }
      `}</style>
    </div>
  );
}
