import { useRef, useState } from 'react';
import { Landmark, Mail, Lock, LogIn } from 'lucide-react';
import { supabase } from './supabaseClient';

const LOGO_IMAGE_SRC = '/images/al-huda.png';

export default function Login({ isSupabaseReady, onLoginSuccess, showToast }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [logoImgError, setLogoImgError] = useState(false);
  const [logoTilt, setLogoTilt] = useState({ x: 0, y: 0 });

  const patternRef = useRef(null);

  const handlePointerMove = (e) => {
    if (!patternRef.current) return;
    const { innerWidth, innerHeight } = window;
    const normX = (e.clientX / innerWidth - 0.5) * 2;
    const normY = (e.clientY / innerHeight - 0.5) * 2;
    patternRef.current.style.transform = `translate3d(${(-normX * 10).toFixed(1)}px, ${(-normY * 10).toFixed(1)}px, 0) scale(1.03)`;
  };

  const handlePointerLeave = () => {
    if (!patternRef.current) return;
    patternRef.current.style.transform = 'translate3d(0px, 0px, 0) scale(1.03)';
  };

  const handleLogoMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setLogoTilt({
      x: Number((-py * 16).toFixed(1)),
      y: Number((px * 16).toFixed(1)),
    });
  };

  const handleLogoMouseLeave = () => {
    setLogoTilt({ x: 0, y: 0 });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isSupabaseReady) {
      showToast(
        'VITE_SUPABASE_URL atau VITE_SUPABASE_ANON_KEY belum terbaca di file .env.',
        'error'
      );
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) throw error;

      onLoginSuccess(data.user);
      showToast('Berhasil masuk ke SI-KASMAS.');
    } catch (err) {
      let message = err.message;
      if (err.message === 'Invalid login credentials') {
        message = 'Email atau kata sandi salah.';
      } else if (err.message === 'Email not confirmed') {
        message = 'Email belum dikonfirmasi di Supabase Auth.';
      }
      showToast(message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      onMouseMove={handlePointerMove}
      onMouseLeave={handlePointerLeave}
      className="w-full min-h-screen flex items-center justify-center bg-emerald-950 p-4 relative overflow-hidden"
    >
      <div
        ref={patternRef}
        aria-hidden="true"
        className="islamic-star-bg fixed -inset-6 pointer-events-none"
      />

      <div className="bg-white/95 backdrop-blur-md w-full max-w-md rounded-3xl shadow-2xl border border-amber-300/35 overflow-hidden z-10 transition-shadow duration-300 hover:shadow-[0_24px_60px_-15px_rgba(0,0,0,0.5)]">
        <div className="bg-gradient-to-br from-emerald-900 via-emerald-800 to-emerald-950 p-8 text-center text-white border-b border-amber-400/30">
          <div
            onMouseMove={handleLogoMouseMove}
            onMouseLeave={handleLogoMouseLeave}
            style={{
              transform: `perspective(600px) rotateX(${logoTilt.x}deg) rotateY(${logoTilt.y}deg) ${
                loading ? 'scale(0.97)' : 'scale(1)'
              }`,
            }}
            className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-tr from-amber-500 to-amber-300 text-emerald-950 ring-2 ring-amber-200/70 shadow-lg mb-4 overflow-hidden transition-transform duration-200 ease-out cursor-pointer"
          >
            {!logoImgError ? (
              <img
                src={LOGO_IMAGE_SRC}
                alt="Logo Masjid"
                onError={() => setLogoImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <Landmark className="w-8 h-8" />
            )}
          </div>

          <div className="animate-panel-reveal">
            <p className="text-amber-300 text-xl font-semibold mb-1.5 tracking-wide">
              بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيم
            </p>
            <div className="flex items-center justify-center gap-2.5 my-2">
              <span className="h-px w-10 bg-amber-300/40" />
              <span className="w-1.5 h-1.5 rotate-45 bg-amber-300/80" />
              <span className="h-px w-10 bg-amber-300/40" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight">SI-KASMAS</h1>
            <p className="text-emerald-200 text-xs mt-1">
              Sistem Informasi Manajemen Keuangan Kas Masjid
            </p>
          </div>
        </div>

        <div className="p-6 sm:p-8 bg-gradient-to-b from-emerald-50/40 to-white">
          <form onSubmit={handleSubmit} className="space-y-4 animate-panel-reveal">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-emerald-950/80 mb-1.5">
                Email Pengurus / Bendahara
              </label>
              <div className="relative group">
                <Mail className="w-4 h-4 text-slate-400 group-focus-within:text-emerald-700 transition-colors absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@masjid.id"
                  className="w-full pl-10 pr-4 py-2.5 bg-white border border-emerald-900/15 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:border-transparent transition-all duration-200"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-emerald-950/80 mb-1.5">
                Kata Sandi
              </label>
              <div className="relative group">
                <Lock className="w-4 h-4 text-slate-400 group-focus-within:text-emerald-700 transition-colors absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-4 py-2.5 bg-white border border-emerald-900/15 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:border-transparent transition-all duration-200"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-gradient-to-r from-emerald-800 to-emerald-700 hover:from-emerald-900 hover:to-emerald-800 active:scale-[0.99] text-white font-semibold rounded-xl shadow-md shadow-emerald-900/20 border border-amber-300/20 transition-all duration-150 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <LogIn className="w-4 h-4 text-amber-300" />
              <span>{loading ? 'Memverifikasi...' : 'Masuk'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}