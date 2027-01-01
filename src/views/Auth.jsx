import { useState } from 'react';
import { supabase } from '../lib/supabase.js';
import { Icon } from '../components/ui.jsx';
import { useStore } from '../lib/store.jsx';

export default function Auth({ onDone, compact }) {
  const { toast } = useStore();
  const [mode, setMode] = useState('signup');
  const home = !!supabase.home;
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setErr(''); setInfo(''); setBusy(true);
    try {
      if (mode === 'reset') {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/?view=me:settings' });
        if (error) throw error;
        setInfo('Check your email for a reset link.');
      } else if (mode === 'move') {
        const { data, error } = await supabase.auth.moveAccount({ email, password: pw });
        if (error) throw error;
        const m = data.moved;
        toast(`Your account is here: ${m.meals} meals, ${m.workouts} workouts, ${m.journal} journal entries`);
        onDone?.();
      } else if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({ email, password: pw, options: { emailRedirectTo: location.origin } });
        if (error) throw error;
        if (!data.session) setInfo('Check your email to confirm your account, then sign in.');
        else onDone?.();
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password: pw });
        if (error) throw error;
        onDone?.();
      }
    } catch (e2) {
      setErr(e2.message || 'Something went wrong');
    } finally { setBusy(false); }
  };

  return (
    <form onSubmit={submit} className={compact ? '' : 'form-box'}>
      {!compact && <div className="card-title mb8">{mode === 'signin' ? 'Welcome back' : mode === 'reset' ? 'Reset password' : mode === 'move' ? 'Bring over your account' : 'Create your account'}</div>}
      <div className="small muted mb12">{mode === 'move' ? 'Use the email and password from the old site. Your meals, workouts, journal and profile are copied here, and the old account stays as it is.' : 'Sync across phone, PC and tablet, build your profile, message friends and get phone notifications.'}</div>
      <div className="f-row"><label className="f-label" htmlFor="au-email">Email</label>
        <input id="au-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></div>
      {mode !== 'reset' && (
        <div className="f-row"><label className="f-label" htmlFor="au-pw">Password</label>
          <input id="au-pw" type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} required minLength={8}
            value={pw} onChange={(e) => setPw(e.target.value)} placeholder="At least 8 characters" /></div>
      )}
      {err && <div className="err">{err}</div>}
      {info && <div className="notice"><Icon n="mail" />{info}</div>}
      <button className="btn-primary btn-block" disabled={busy}>
        {busy ? 'One moment…' : mode === 'signup' ? 'Create account' : mode === 'signin' ? 'Sign in' : mode === 'move' ? 'Copy my account here' : 'Send reset link'}
      </button>
      <div className="row between mt12 small">
        {mode === 'signup'
          ? <button type="button" className="link" onClick={() => setMode('signin')}>Have an account? Sign in</button>
          : <button type="button" className="link" onClick={() => setMode('signup')}>New here? Create account</button>}
        {mode === 'signin' && !home && <button type="button" className="link" onClick={() => setMode('reset')}>Forgot password?</button>}
      </div>
      {home && mode !== 'move' && <button type="button" className="btn-ghost btn-block mt12" onClick={() => { setErr(''); setMode('move'); }}>Bring over my account from the old site</button>}
    </form>
  );
}
