import { useEffect, useState, type FormEvent, type ReactNode } from 'react';

export default function DemoGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<'checking' | 'locked' | 'open'>('checking');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/wxo-token?status=1', { signal: controller.signal, cache: 'no-store' })
      .then(response => { setState(response.ok ? 'open' : 'locked'); if (response.status === 503) setError('The live demo is being configured. Please try again later.'); })
      .catch(() => { if (!controller.signal.aborted) { setState('locked'); setError('Unable to connect. Please retry.'); } });
    return () => controller.abort();
  }, []);
  async function unlock(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/wxo-token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) });
      if (response.ok) { setCode(''); setState('open'); }
      else { setError(response.status === 401 ? 'Incorrect access code.' : 'Live demo unavailable. Please try again later.'); }
    } catch { setError('Unable to connect. Please retry.'); }
    finally { setBusy(false); }
  }
  if (state === 'open') return children;
  return (
    <main className="min-h-screen grid place-items-center p-6 bg-gradient-to-br from-slate-100 via-blue-50 to-slate-200 text-slate-800">
      <section className="w-full max-w-md rounded-[32px] border border-white/80 bg-white/55 p-8 shadow-xl backdrop-blur-2xl">
        <p className="text-sm font-semibold text-blue-700">EduSimplify AI</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">Learn smarter.</h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-600">AI tutoring, document simplification, interactive quizzes and revision notes powered by IBM watsonx Orchestrate.</p>
        {state === 'checking' ? <p className="mt-6 text-sm" role="status">Checking demo access…</p> :
          <form className="mt-7 space-y-3" onSubmit={unlock}>
            <label className="block font-medium text-sm" htmlFor="demo-code">Demo access code</label>
            <input className="w-full rounded-xl border border-slate-300 bg-white/75 px-4 py-3 focus:outline-2 focus:outline-blue-600" id="demo-code" type="password" value={code} onChange={event => setCode(event.target.value)} autoComplete="off" required maxLength={128} />
            {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
            <button type="submit" disabled={busy || !code} className="w-full rounded-xl bg-blue-700 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Checking…' : 'Open live demo'}</button>
            <p className="text-xs text-slate-500">Ask the project owner for an access code. This protects the internship AI service from unrestricted use.</p>
          </form>}
      </section>
    </main>
  );
}
