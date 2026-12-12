'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import { Compass } from 'lucide-react';
import api from '@/lib/axios';

export default function AdminLoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await api.post('/api/admin/login', { username, password });
      localStorage.setItem('admin_token', res.data.token);
      router.push('/admin');
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setError((err.response?.data as { error?: string } | undefined)?.error || 'Login failed');
      } else {
        setError('Login failed');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-[#f2f8f7] bg-[radial-gradient(circle_at_12%_16%,rgba(13,148,136,0.16),transparent_36%),radial-gradient(circle_at_88%_10%,rgba(234,88,12,0.11),transparent_34%)]">
      <div className="max-w-md w-full elevated-card p-8 md:p-9 fade-up">
        <div className="flex flex-col items-center text-center mb-8">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0d9488] text-white shadow-[0_14px_28px_-14px_rgba(13,148,136,0.75)] mb-4">
            <Compass size={22} />
          </div>
          <span className="inline-flex items-center rounded-full border border-[#99f6e4] bg-[#f0fdfa] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#0f766e]">
            TourJanet Admin
          </span>
          <h1 className="font-display text-3xl font-bold text-slate-950 mt-4 mb-2">Admin Login</h1>
          <p className="text-slate-500 text-sm">Manage tours, posts, reviews and contacts</p>
        </div>

        {error && (
          <div className="bg-red-50 text-red-600 p-3 rounded-xl mb-6 text-sm text-center border border-red-200/80">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="admin-username" className="block text-sm font-medium text-slate-700 mb-2">Username</label>
            <input
              id="admin-username"
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="field-input"
              placeholder="admin"
            />
          </div>
          <div>
            <label htmlFor="admin-password" className="block text-sm font-medium text-slate-700 mb-2">Password</label>
            <input
              id="admin-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="field-input"
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 btn-primary disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {loading ? 'Logging in...' : 'Login'}
          </button>
        </form>
      </div>
    </div>
  );
}
