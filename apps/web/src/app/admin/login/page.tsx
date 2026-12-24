'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ApiError, adminLogin } from '@/lib/api';

export default function AdminLoginPage() {
  const router = useRouter();
  const [nextPath, setNextPath] = useState('/admin');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const next = new URLSearchParams(window.location.search).get('next');
    if (next?.startsWith('/admin')) setNextPath(next);
  }, []);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await adminLogin(username, password);
      router.replace(nextPath);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'ورود مدیر انجام نشد');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="ad-page" dir="rtl">
      <section className="auth-card">
        <h1>ورود مدیریت شهرجو</h1>
        <p className="muted">این بخش فقط برای مدیر سامانه است.</p>
        <form onSubmit={submit} className="stack-form">
          <label>نام کاربری<input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" dir="ltr" required /></label>
          <label>رمز عبور<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" dir="ltr" required /></label>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="btn btn-primary" disabled={busy}>{busy ? 'در حال بررسی…' : 'ورود به پنل مدیریت'}</button>
        </form>
      </section>
    </main>
  );
}
