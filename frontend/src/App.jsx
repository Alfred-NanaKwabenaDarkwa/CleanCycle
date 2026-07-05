import React, { useState, useEffect } from 'react';
import AdminDashboard from './views/AdminDashboard';
import WorkerPWA from './views/WorkerPWA';

export default function App() {
  const [path, setPath] = useState(window.location.pathname);
  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'dark');

  // Handle path change listeners for client-side routing
  useEffect(() => {
    const handlePopState = () => {
      setPath(window.location.pathname);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Update root element HTML classes for theme modifications
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
      root.classList.remove('light');
    } else {
      root.classList.add('light');
      root.classList.remove('dark');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  const navigate = (newPath) => {
    window.history.pushState({}, '', newPath);
    setPath(newPath);
  };

  const toggleTheme = () => {
    setTheme(prev => prev === 'dark' ? 'light' : 'dark');
  };

  const wrapperClass = theme === 'dark' 
    ? 'min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans transition-colors duration-300' 
    : 'min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans transition-colors duration-300';

  // Standalone Worker PWA Route
  if (path === '/pwa' || path === '/worker') {
    return (
      <div className={wrapperClass}>
        <main className="flex-1 flex flex-col">
          <WorkerPWA navigate={navigate} theme={theme} isStandalone={true} />
        </main>
      </div>
    );
  }

  // Standalone Supervisor Admin Dashboard Route
  return (
    <div className={wrapperClass}>
      <main className="flex-1 flex flex-col">
        <AdminDashboard navigate={navigate} theme={theme} toggleTheme={toggleTheme} />
      </main>
    </div>
  );
}

