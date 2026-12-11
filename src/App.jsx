import { useEffect, useMemo, useRef, useState } from 'react';
import Chart from 'chart.js/auto';
import {
  Landmark,
  LayoutDashboard,
  Wallet,
  HeartHandshake,
  Tags,
  FileSpreadsheet,
  LogOut,
  Menu,
  X,
  Settings,
  Calendar,
  ShieldCheck,
  Users,
  TrendingUp,
  TrendingDown,
  ArrowUpRight,
  ArrowDownRight,
  Plus,
  Minus,
  Heart,
  HandHeart,
  ChevronRight,
  ArrowRight,
  ArrowDownCircle,
  ArrowUpCircle,
  Search,
  PlusCircle,
  Pencil,
  Trash2,
  Printer,
  CheckCircle2,
  AlertCircle,
  Info,
} from 'lucide-react';
import { supabase } from './supabaseClient';
import Login from './Login';

const MOSQUE_STORAGE_KEY = 'sikasmas_mosque_info_v1';
const LOGO_IMAGE_SRC = 'images/al-huda.png';

const formatRupiah = (angka) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Number(angka || 0));

const formatDateIndo = (dateStr) => {
  if (!dateStr) return '-';
  return new Date(dateStr + 'T00:00:00').toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const toLocalIsoDate = (dateObj) => {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export default function App() {
  const isSupabaseReady = Boolean(
    import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY
  );

  const [user, setUser] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [loadingData, setLoadingData] = useState(false);
  const [activeView, setActiveView] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [logoImgError, setLogoImgError] = useState(false);

  const [categories, setCategories] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [mosqueInfo, setMosqueInfo] = useState(() => {
    const saved = localStorage.getItem(MOSQUE_STORAGE_KEY);
    return saved
      ? JSON.parse(saved)
      : {
          name: 'Masjid Anwarul Huda',
          address: 'Alamat Masjid',
          ketua: 'Ketua DKM',
          bendahara: 'Bendahara Masjid',
          city: 'Indonesia',
        };
  });

  const [toasts, setToasts] = useState([]);
  const showToast = (message, type = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  };

  // Filter & Laporan
  const [chartFilterFund, setChartFilterFund] = useState('ALL');
  const [searchMasjid, setSearchMasjid] = useState('');
  const [filterTypeMasjid, setFilterTypeMasjid] = useState('ALL');
  const [searchSosial, setSearchSosial] = useState('');
  const [filterTypeSosial, setFilterTypeSosial] = useState('ALL');
  const [filterCatFund, setFilterCatFund] = useState('ALL');

  const now = new Date();
  const maxAllowedYear = Math.max(now.getFullYear() + 1, 2035);
  const maxAllowedDate = `${maxAllowedYear}-12-31`;

  const [reportFundType, setReportFundType] = useState('ALL');
  const [reportStartDate, setReportStartDate] = useState(
    toLocalIsoDate(new Date(now.getFullYear(), now.getMonth(), 1))
  );
  const [reportEndDate, setReportEndDate] = useState(toLocalIsoDate(now));

  // Modal state
  const [trxModal, setTrxModal] = useState({ open: false, data: null });
  const [catModal, setCatModal] = useState({ open: false, data: null });
  const [mosqueModalOpen, setMosqueModalOpen] = useState(false);

  const chartCanvasRef = useRef(null);
  const chartInstanceRef = useRef(null);

  useEffect(() => {
    if (!isSupabaseReady) {
      setCheckingAuth(false);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setUser(data?.session?.user || null);
      setCheckingAuth(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setUser(session?.user || null);
      }
    );

    return () => listener.subscription.unsubscribe();
  }, [isSupabaseReady]);

  const fetchSupabaseData = async () => {
    if (!isSupabaseReady) return;
    setLoadingData(true);
    try {
      const [catRes, trxRes] = await Promise.all([
        supabase
          .from('categories')
          .select('*')
          .order('created_at', { ascending: true }),
        supabase
          .from('transactions')
          .select('*')
          .order('date', { ascending: false })
          .order('created_at', { ascending: false }),
      ]);

      if (catRes.error) throw catRes.error;
      if (trxRes.error) throw trxRes.error;

      setCategories(catRes.data || []);
      setTransactions(
        (trxRes.data || []).map((t) => ({ ...t, amount: Number(t.amount) }))
      );
    } catch (err) {
      showToast('Gagal memuat data Supabase: ' + err.message, 'error');
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchSupabaseData();
    } else {
      setCategories([]);
      setTransactions([]);
    }
  }, [user]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    showToast('Anda telah keluar.', 'info');
  };

  const dashboardStats = useMemo(() => {
    const currentMonthPrefix = `${now.getFullYear()}-${String(
      now.getMonth() + 1
    ).padStart(2, '0')}`;

    let saldoMasjid = 0;
    let saldoSosial = 0;
    let pemasukanBulanIni = 0;
    let pengeluaranBulanIni = 0;

    transactions.forEach((t) => {
      const nominal = Number(t.amount) || 0;
      if (t.fund_type === 'Kas Masjid') {
        saldoMasjid += t.type === 'Pemasukan' ? nominal : -nominal;
      } else if (t.fund_type === 'Kas Sosial') {
        saldoSosial += t.type === 'Pemasukan' ? nominal : -nominal;
      }

      if (t.date && t.date.startsWith(currentMonthPrefix)) {
        if (t.type === 'Pemasukan') pemasukanBulanIni += nominal;
        else pengeluaranBulanIni += nominal;
      }
    });

    const recent5 = transactions.slice(0, 5);

    return {
      saldoMasjid,
      saldoSosial,
      pemasukanBulanIni,
      pengeluaranBulanIni,
      totalGabungan: saldoMasjid + saldoSosial,
      recent5,
    };
  }, [transactions]);

  useEffect(() => {
    if (!user || activeView !== 'dashboard' || !chartCanvasRef.current) return;

    const months = [];
    const labels = [];
    const refDate = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(refDate.getFullYear(), refDate.getMonth() - i, 1);
      months.push(
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      );
      labels.push(
        d.toLocaleDateString('id-ID', { month: 'short', year: '2-digit' })
      );
    }

    const incomeData = months.map((m) =>
      transactions
        .filter(
          (t) =>
            t.date?.startsWith(m) &&
            t.type === 'Pemasukan' &&
            (chartFilterFund === 'ALL' || t.fund_type === chartFilterFund)
        )
        .reduce((sum, t) => sum + Number(t.amount), 0)
    );

    const expenseData = months.map((m) =>
      transactions
        .filter(
          (t) =>
            t.date?.startsWith(m) &&
            t.type === 'Pengeluaran' &&
            (chartFilterFund === 'ALL' || t.fund_type === chartFilterFund)
        )
        .reduce((sum, t) => sum + Number(t.amount), 0)
    );

    if (chartInstanceRef.current) {
      chartInstanceRef.current.destroy();
    }

    chartInstanceRef.current = new Chart(chartCanvasRef.current, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Pemasukan',
            data: incomeData,
            backgroundColor: '#059669',
            borderRadius: 6,
            barPercentage: 0.65,
          },
          {
            label: 'Pengeluaran',
            data: expenseData,
            backgroundColor: '#f59e0b',
            borderRadius: 6,
            barPercentage: 0.65,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'top',
            labels: {
              usePointStyle: true,
              font: {
                family: "'Plus Jakarta Sans', sans-serif",
                size: 11,
                weight: '600',
              },
            },
          },
          tooltip: {
            callbacks: {
              label: (ctx) => `${ctx.dataset.label}: ${formatRupiah(ctx.raw)}`,
            },
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            grid: { color: '#f1f5f9' },
            ticks: {
              font: { size: 10 },
              callback: (v) =>
                v >= 1000000
                  ? `Rp ${v / 1000000} Jt`
                  : v >= 1000
                  ? `Rp ${v / 1000} Rb`
                  : `Rp ${v}`,
            },
          },
          x: {
            grid: { display: false },
            ticks: { font: { size: 11, weight: '600' } },
          },
        },
      },
    });

    return () => {
      if (chartInstanceRef.current) chartInstanceRef.current.destroy();
    };
  }, [user, activeView, transactions, chartFilterFund]);

  const handleSaveTransaction = async (formData) => {
    const catObj = categories.find((c) => c.id === formData.category_id);
    const payload = {
      date: formData.date,
      fund_type: formData.fund_type,
      type: formData.type,
      category_id: formData.category_id || null,
      category_name: catObj ? catObj.name : 'Umum',
      description: formData.description.trim(),
      amount: Number(formData.amount),
    };

    try {
      if (formData.id) {
        const { error } = await supabase
          .from('transactions')
          .update(payload)
          .eq('id', formData.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('transactions')
          .insert([{ ...payload, created_by: user.id }]);
        if (error) throw error;
      }

      await fetchSupabaseData();
      setTrxModal({ open: false, data: null });
      showToast(
        formData.id
          ? 'Transaksi berhasil diperbarui di Supabase.'
          : 'Transaksi baru berhasil disimpan ke Supabase.'
      );
    } catch (err) {
      showToast('Gagal menyimpan transaksi: ' + err.message, 'error');
    }
  };

  const handleDeleteTransaction = async (id) => {
    try {
      const { error } = await supabase.from('transactions').delete().eq('id', id);
      if (error) throw error;
      await fetchSupabaseData();
      showToast('Transaksi dihapus dari Supabase.', 'info');
    } catch (err) {
      showToast('Gagal menghapus transaksi: ' + err.message, 'error');
    }
  };

  const handleSaveCategory = async (formData) => {
    const payload = {
      name: formData.name.trim(),
      fund_type: formData.fund_type,
      type: formData.type,
    };

    try {
      if (formData.id) {
        const { error } = await supabase
          .from('categories')
          .update(payload)
          .eq('id', formData.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('categories').insert([payload]);
        if (error) throw error;
      }

      await fetchSupabaseData();
      setCatModal({ open: false, data: null });
      showToast(
        formData.id
          ? 'Kategori diperbarui di Supabase.'
          : 'Kategori baru disimpan ke Supabase.'
      );
    } catch (err) {
      showToast('Gagal menyimpan kategori: ' + err.message, 'error');
    }
  };

  const handleDeleteCategory = async (id) => {
    try {
      const { error } = await supabase.from('categories').delete().eq('id', id);
      if (error) throw error;
      await fetchSupabaseData();
      showToast('Kategori dihapus dari Supabase.', 'info');
    } catch (err) {
      showToast('Gagal menghapus kategori: ' + err.message, 'error');
    }
  };

  const reportData = useMemo(() => {
    const fundTransactions = transactions.filter(
      (t) => reportFundType === 'ALL' || t.fund_type === reportFundType
    );

    let saldoAwal = 0;
    if (reportStartDate) {
      fundTransactions.forEach((t) => {
        if (t.date < reportStartDate) {
          saldoAwal +=
            t.type === 'Pemasukan' ? Number(t.amount) : -Number(t.amount);
        }
      });
    }

    const rows = fundTransactions
      .filter(
        (t) =>
          (!reportStartDate || t.date >= reportStartDate) &&
          (!reportEndDate || t.date <= reportEndDate)
      )
      .sort((a, b) => new Date(a.date) - new Date(b.date));

    const totalIn = rows
      .filter((t) => t.type === 'Pemasukan')
      .reduce((s, t) => s + Number(t.amount), 0);
    const totalOut = rows
      .filter((t) => t.type === 'Pengeluaran')
      .reduce((s, t) => s + Number(t.amount), 0);

    return {
      saldoAwal,
      totalIn,
      totalOut,
      saldoAkhir: saldoAwal + totalIn - totalOut,
      rows,
    };
  }, [transactions, reportFundType, reportStartDate, reportEndDate]);

  const exportReportCSV = () => {
    if (reportData.rows.length === 0) {
      showToast('Tidak ada data untuk diekspor.', 'error');
      return;
    }

    const headers = [
      'No',
      'Tanggal',
      'Jenis Kas',
      'Kategori',
      'Keterangan',
      'Tipe',
      'Nominal (Rp)',
    ];
    const csvRows = reportData.rows.map((t, idx) => [
      idx + 1,
      t.date,
      `"${t.fund_type}"`,
      `"${t.category_name}"`,
      `"${t.description.replace(/"/g, '""')}"`,
      t.type,
      t.amount,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...csvRows.map((e) => e.join(','))].join('\n');

    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute(
      'download',
      `Laporan_Keuangan_${reportFundType.replace(/\s+/g, '_')}_${
        toLocalIsoDate(new Date())
      }.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('File CSV berhasil diunduh.');
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-emerald-950 text-white">
        Memuat SI-KASMAS...
      </div>
    );
  }

  return (
    <>
      <div className="fixed top-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl shadow-xl border text-xs font-semibold ${
              t.type === 'error'
                ? 'bg-rose-700 text-white border-rose-500'
                : t.type === 'info'
                ? 'bg-slate-800 text-white border-slate-600'
                : 'bg-emerald-900 text-white border-emerald-700'
            }`}
          >
            {t.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : t.type === 'info' ? (
              <Info className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span className="flex-1">{t.message}</span>
          </div>
        ))}
      </div>

      {!user ? (
        <Login
          isSupabaseReady={isSupabaseReady}
          onLoginSuccess={(loggedUser) => setUser(loggedUser)}
          showToast={showToast}
        />
      ) : (
        <div className="min-h-screen flex bg-slate-50">
          {sidebarOpen && (
            <div
              onClick={() => setSidebarOpen(false)}
              className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-30 lg:hidden"
            />
          )}

          <aside
            className={`fixed lg:static inset-y-0 left-0 z-40 w-72 bg-emerald-950 text-white transform ${
              sidebarOpen ? 'translate-x-0' : '-translate-x-full'
            } lg:translate-x-0 transition-transform duration-300 ease-in-out flex flex-col justify-between shadow-2xl lg:shadow-none`}
          >
            <div>
              <div className="p-6 border-b border-emerald-900/80 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 to-amber-300 text-emerald-950 flex items-center justify-center shadow-md shrink-0 overflow-hidden">
                    {!logoImgError ? (
                      <img
                        src={LOGO_IMAGE_SRC}
                        alt={mosqueInfo.name}
                        onError={() => setLogoImgError(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Landmark className="w-5 h-5" />
                    )}
                  </div>
                  <div>
                    <h2 className="font-bold text-base tracking-tight text-white leading-tight">
                      SI-KASMAS
                    </h2>
                    <p className="text-[11px] text-amber-300 font-medium truncate max-w-[150px]">
                      {mosqueInfo.name}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setSidebarOpen(false)}
                  className="lg:hidden text-emerald-300 hover:text-white p-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <nav className="p-4 space-y-1.5">
                <p className="px-3 text-[10px] font-bold uppercase tracking-widest text-emerald-400/80 mb-2">
                  Menu Utama
                </p>

                {[
                  { id: 'dashboard', label: 'Dashboard Admin', Icon: LayoutDashboard },
                  { id: 'kas-masjid', label: 'Kelola Kas Masjid', Icon: Wallet },
                  { id: 'kas-sosial', label: 'Kelola Kas Sosial', Icon: HeartHandshake },
                ].map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    onClick={() => {
                      setActiveView(id);
                      setSidebarOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
                      activeView === id
                        ? 'bg-emerald-800 text-white shadow-sm border border-emerald-700/60'
                        : 'text-emerald-100 hover:bg-emerald-900/60'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{label}</span>
                  </button>
                ))}

                <p className="px-3 pt-4 text-[10px] font-bold uppercase tracking-widest text-emerald-400/80 mb-2">
                  Master & Pelaporan
                </p>

                {[
                  { id: 'kategori', label: 'Kelola Kategori', Icon: Tags },
                  { id: 'laporan', label: 'Laporan Keuangan', Icon: FileSpreadsheet },
                ].map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    onClick={() => {
                      setActiveView(id);
                      setSidebarOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
                      activeView === id
                        ? 'bg-emerald-800 text-white shadow-sm border border-emerald-700/60'
                        : 'text-emerald-100 hover:bg-emerald-900/60'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{label}</span>
                  </button>
                ))}
              </nav>
            </div>

            <div className="p-4 border-t border-emerald-900/80 space-y-3">
              <div className="flex items-center justify-between px-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-amber-500 text-emerald-950 font-bold text-xs flex items-center justify-center shrink-0">
                    AD
                  </div>
                  <div className="truncate">
                    <p className="text-xs font-semibold text-white truncate">
                      Admin Masjid
                    </p>
                    <p className="text-[10px] text-emerald-300 truncate">
                      {user.email}
                    </p>
                  </div>
                </div>
                <button
                  onClick={handleLogout}
                  title="Keluar"
                  className="p-2 text-emerald-300 hover:text-rose-400 hover:bg-emerald-900/60 rounded-lg transition cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </div>
          </aside>

          <div className="flex-1 flex flex-col min-w-0">
            <header className="bg-white border-b border-slate-200/80 sticky top-0 z-20 px-4 sm:px-8 py-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setSidebarOpen(true)}
                  className="lg:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100 transition"
                >
                  <Menu className="w-5 h-5" />
                </button>
                <div>
                  <h1 className="text-lg sm:text-xl font-bold text-slate-900">
                    {activeView === 'dashboard' && 'Dashboard Admin'}
                    {activeView === 'kas-masjid' && 'Kelola Kas Masjid'}
                    {activeView === 'kas-sosial' && 'Kelola Kas Sosial'}
                    {activeView === 'kategori' && 'Kelola Kategori'}
                    {activeView === 'laporan' && 'Laporan Keuangan'}
                  </h1>
                </div>
              </div>

              <div className="flex items-center gap-2 sm:gap-3">
                <button
                  onClick={() => setMosqueModalOpen(true)}
                  className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200/70 rounded-xl transition cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5 text-emerald-700" />
                  <span className="hidden sm:inline">Identitas Masjid</span>
                </button>
                <div className="hidden md:flex items-center gap-2 px-3 py-1.5 bg-emerald-50 text-emerald-800 rounded-xl border border-emerald-200/60 text-xs font-semibold">
                  <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                  <span>
                    {new Date().toLocaleDateString('id-ID', {
                      weekday: 'long',
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    })}
                  </span>
                </div>
              </div>
            </header>

            <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto space-y-6">
              {activeView === 'dashboard' && (
                <section className="space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5">
                    <div className="bg-gradient-to-br from-emerald-800 to-emerald-950 text-white p-5 rounded-2xl shadow-lg shadow-emerald-900/10 relative overflow-hidden">
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-semibold uppercase tracking-wider text-emerald-200">
                          Saldo Kas Masjid
                        </span>
                        <div className="w-9 h-9 rounded-xl bg-emerald-700/60 flex items-center justify-center text-amber-300">
                          <Landmark className="w-5 h-5" />
                        </div>
                      </div>
                      <h3 className="text-2xl font-extrabold tracking-tight">
                        {formatRupiah(dashboardStats.saldoMasjid)}
                      </h3>
                      <p className="text-[11px] text-emerald-300 mt-2 flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                        <span>Operasional & Pembangunan</span>
                      </p>
                    </div>

                    <div className="bg-gradient-to-br from-amber-500 to-amber-600 text-emerald-950 p-5 rounded-2xl shadow-lg shadow-amber-500/10 relative overflow-hidden">
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-bold uppercase tracking-wider text-emerald-950/80">
                          Saldo Kas Sosial
                        </span>
                        <div className="w-9 h-9 rounded-xl bg-emerald-950/15 flex items-center justify-center text-emerald-950">
                          <HeartHandshake className="w-5 h-5" />
                        </div>
                      </div>
                      <h3 className="text-2xl font-extrabold tracking-tight">
                        {formatRupiah(dashboardStats.saldoSosial)}
                      </h3>
                      <p className="text-[11px] text-emerald-950/80 font-medium mt-2 flex items-center gap-1">
                        <Users className="w-3.5 h-3.5" />
                        <span>Yatim, Dhuafa & Santunan</span>
                      </p>
                    </div>

                    <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                          Pemasukan Bulan Ini
                        </span>
                        <div className="w-9 h-9 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
                          <TrendingUp className="w-5 h-5" />
                        </div>
                      </div>
                      <h3 className="text-2xl font-extrabold text-slate-900">
                        {formatRupiah(dashboardStats.pemasukanBulanIni)}
                      </h3>
                      <p className="text-[11px] text-emerald-600 font-semibold mt-2 flex items-center gap-1">
                        <ArrowUpRight className="w-3.5 h-3.5" />
                        <span>Gabungan Kas Masjid & Sosial</span>
                      </p>
                    </div>

                    <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                          Pengeluaran Bulan Ini
                        </span>
                        <div className="w-9 h-9 rounded-xl bg-rose-50 flex items-center justify-center text-rose-600">
                          <TrendingDown className="w-5 h-5" />
                        </div>
                      </div>
                      <h3 className="text-2xl font-extrabold text-slate-900">
                        {formatRupiah(dashboardStats.pengeluaranBulanIni)}
                      </h3>
                      <p className="text-[11px] text-rose-600 font-semibold mt-2 flex items-center gap-1">
                        <ArrowDownRight className="w-3.5 h-3.5" />
                        <span>Gabungan Kas Masjid & Sosial</span>
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="lg:col-span-2 bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/80 shadow-xs">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                        <div>
                          <h3 className="font-bold text-slate-900 text-base">
                            Arus Kas Bulanan (6 Bulan Terakhir)
                          </h3>
                        </div>
                        <select
                          value={chartFilterFund}
                          onChange={(e) => setChartFilterFund(e.target.value)}
                          className="text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-700"
                        >
                          <option value="ALL">Semua Kas (Masjid + Sosial)</option>
                          <option value="Kas Masjid">Khusus Kas Masjid</option>
                          <option value="Kas Sosial">Khusus Kas Sosial</option>
                        </select>
                      </div>
                      <div className="h-72 w-full">
                        <canvas ref={chartCanvasRef} />
                      </div>
                    </div>

                    <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col justify-between">
                      <div>
                        <h3 className="font-bold text-slate-900 text-base mb-1">
                          Aksi Cepat Bendahara
                        </h3>
                        <p className="text-xs text-slate-500 mb-4">
                          Catat transaksi harian langsung ke database
                        </p>

                        <div className="space-y-2.5">
                          <button
                            onClick={() =>
                              setTrxModal({
                                open: true,
                                data: { fund_type: 'Kas Masjid', type: 'Pemasukan' },
                              })
                            }
                            className="w-full p-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/70 text-emerald-900 flex items-center justify-between transition group cursor-pointer"
                          >
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
                                <Plus className="w-4 h-4" />
                              </div>
                              <div className="text-left">
                                <p className="text-xs font-bold">Pemasukan Kas Masjid</p>
                                <p className="text-[10px] text-emerald-700">
                                  Infaq Jumat, Kotak Amal, Donasi
                                </p>
                              </div>
                            </div>
                            <ChevronRight className="w-4 h-4 text-emerald-600" />
                          </button>

                          <button
                            onClick={() =>
                              setTrxModal({
                                open: true,
                                data: { fund_type: 'Kas Masjid', type: 'Pengeluaran' },
                              })
                            }
                            className="w-full p-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/80 text-slate-800 flex items-center justify-between transition group cursor-pointer"
                          >
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-lg bg-rose-600 text-white flex items-center justify-center">
                                <Minus className="w-4 h-4" />
                              </div>
                              <div className="text-left">
                                <p className="text-xs font-bold">Pengeluaran Kas Masjid</p>
                                <p className="text-[10px] text-slate-500">
                                  Listrik, Air, Kebersihan, Imam
                                </p>
                              </div>
                            </div>
                            <ChevronRight className="w-4 h-4 text-slate-400" />
                          </button>

                          <button
                            onClick={() =>
                              setTrxModal({
                                open: true,
                                data: { fund_type: 'Kas Sosial', type: 'Pemasukan' },
                              })
                            }
                            className="w-full p-3 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200/70 text-amber-950 flex items-center justify-between transition group cursor-pointer"
                          >
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-lg bg-amber-500 text-emerald-950 flex items-center justify-center">
                                <Heart className="w-4 h-4" />
                              </div>
                              <div className="text-left">
                                <p className="text-xs font-bold">Pemasukan Kas Sosial</p>
                                <p className="text-[10px] text-amber-800">
                                  Donasi Yatim, Zakat, Bencana
                                </p>
                              </div>
                            </div>
                            <ChevronRight className="w-4 h-4 text-amber-700" />
                          </button>

                          <button
                            onClick={() =>
                              setTrxModal({
                                open: true,
                                data: { fund_type: 'Kas Sosial', type: 'Pengeluaran' },
                              })
                            }
                            className="w-full p-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/80 text-slate-800 flex items-center justify-between transition group cursor-pointer"
                          >
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-lg bg-slate-700 text-white flex items-center justify-center">
                                <HandHeart className="w-4 h-4" />
                              </div>
                              <div className="text-left">
                                <p className="text-xs font-bold">Penyaluran Kas Sosial</p>
                                <p className="text-[10px] text-slate-500">
                                  Santunan Duka, Sembako Dhuafa
                                </p>
                              </div>
                            </div>
                            <ChevronRight className="w-4 h-4 text-slate-400" />
                          </button>
                        </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                        <span className="text-slate-500">Total Saldo Gabungan</span>
                        <span className="font-extrabold text-emerald-800 text-sm">
                          {formatRupiah(dashboardStats.totalGabungan)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
                    <div className="p-5 sm:px-6 border-b border-slate-100 flex items-center justify-between">
                      <div>
                        <h3 className="font-bold text-slate-900 text-base">
                          5 Transaksi Terbaru
                        </h3>
                      </div>
                      <button
                        onClick={() => setActiveView('laporan')}
                        className="text-xs font-semibold text-emerald-700 hover:text-emerald-900 flex items-center gap-1 cursor-pointer"
                      >
                        <span>Lihat Semua</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200/70">
                            <th className="py-3.5 px-6">Tanggal</th>
                            <th className="py-3.5 px-4">Jenis Kas</th>
                            <th className="py-3.5 px-4">Kategori</th>
                            <th className="py-3.5 px-4">Keterangan</th>
                            <th className="py-3.5 px-6 text-right">Nominal</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-sm">
                          {dashboardStats.recent5.length === 0 ? (
                            <tr>
                              <td
                                colSpan={5}
                                className="py-8 text-center text-xs text-slate-400"
                              >
                                Belum ada transaksi tercatat di database.
                              </td>
                            </tr>
                          ) : (
                            dashboardStats.recent5.map((t) => {
                              const isMasjid = t.fund_type === 'Kas Masjid';
                              const isIn = t.type === 'Pemasukan';
                              return (
                                <tr key={t.id} className="hover:bg-slate-50/80 transition">
                                  <td className="py-3.5 px-6 text-xs font-medium text-slate-600 whitespace-nowrap">
                                    {formatDateIndo(t.date)}
                                  </td>
                                  <td className="py-3.5 px-4 whitespace-nowrap">
                                    <span
                                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                                        isMasjid
                                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200/70'
                                          : 'bg-amber-50 text-amber-900 border border-amber-200/70'
                                      }`}
                                    >
                                      {t.fund_type}
                                    </span>
                                  </td>
                                  <td className="py-3.5 px-4 text-xs font-semibold text-slate-800">
                                    {t.category_name}
                                  </td>
                                  <td className="py-3.5 px-4 text-xs text-slate-600 max-w-xs truncate">
                                    {t.description}
                                  </td>
                                  <td
                                    className={`py-3.5 px-6 text-right text-xs font-extrabold whitespace-nowrap ${
                                      isIn ? 'text-emerald-600' : 'text-rose-600'
                                    }`}
                                  >
                                    {isIn ? '+' : '-'} {formatRupiah(t.amount)}
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </section>
              )}

              {(activeView === 'kas-masjid' || activeView === 'kas-sosial') && (
                <FundManagerView
                  fundType={activeView === 'kas-masjid' ? 'Kas Masjid' : 'Kas Sosial'}
                  transactions={transactions}
                  search={activeView === 'kas-masjid' ? searchMasjid : searchSosial}
                  setSearch={
                    activeView === 'kas-masjid' ? setSearchMasjid : setSearchSosial
                  }
                  typeFilter={
                    activeView === 'kas-masjid' ? filterTypeMasjid : filterTypeSosial
                  }
                  setTypeFilter={
                    activeView === 'kas-masjid'
                      ? setFilterTypeMasjid
                      : setFilterTypeSosial
                  }
                  onAdd={() =>
                    setTrxModal({
                      open: true,
                      data: {
                        fund_type:
                          activeView === 'kas-masjid' ? 'Kas Masjid' : 'Kas Sosial',
                        type: 'Pemasukan',
                      },
                    })
                  }
                  onEdit={(trx) => setTrxModal({ open: true, data: trx })}
                  onDelete={handleDeleteTransaction}
                />
              )}

              {activeView === 'kategori' && (
                <section className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
                  <div className="p-5 sm:p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h3 className="font-bold text-slate-900 text-base">
                        Daftar Kategori Transaksi
                      </h3>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={filterCatFund}
                        onChange={(e) => setFilterCatFund(e.target.value)}
                        className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700"
                      >
                        <option value="ALL">Semua Jenis Kas</option>
                        <option value="Kas Masjid">Kas Masjid</option>
                        <option value="Kas Sosial">Kas Sosial</option>
                      </select>
                      <button
                        onClick={() => setCatModal({ open: true, data: null })}
                        className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-xl shadow-sm transition flex items-center gap-2 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Tambah Kategori</span>
                      </button>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200/70">
                          <th className="py-3.5 px-6">Nama Kategori</th>
                          <th className="py-3.5 px-4">Jenis Kas</th>
                          <th className="py-3.5 px-4">Tipe Arus</th>
                          <th className="py-3.5 px-6 text-center">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {categories.filter(
                          (c) => filterCatFund === 'ALL' || c.fund_type === filterCatFund
                        ).length === 0 ? (
                          <tr>
                            <td
                              colSpan={4}
                              className="py-8 text-center text-xs text-slate-400"
                            >
                              Belum ada kategori. Klik “Tambah Kategori” untuk memulai.
                            </td>
                          </tr>
                        ) : (
                          categories
                            .filter(
                              (c) =>
                                filterCatFund === 'ALL' || c.fund_type === filterCatFund
                            )
                            .map((c) => (
                              <tr key={c.id} className="hover:bg-slate-50/80 transition">
                                <td className="py-3.5 px-6 text-xs font-bold text-slate-800">
                                  {c.name}
                                </td>
                                <td className="py-3.5 px-4">
                                  <span
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                                      c.fund_type === 'Kas Masjid'
                                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                        : 'bg-amber-50 text-amber-900 border border-amber-200'
                                    }`}
                                  >
                                    {c.fund_type}
                                  </span>
                                </td>
                                <td className="py-3.5 px-4">
                                  <span
                                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                                      c.type === 'Pemasukan'
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : 'bg-rose-100 text-rose-800'
                                    }`}
                                  >
                                    {c.type}
                                  </span>
                                </td>
                                <td className="py-3.5 px-6 text-center">
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      onClick={() => setCatModal({ open: true, data: c })}
                                      className="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition cursor-pointer"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      onClick={() => handleDeleteCategory(c.id)}
                                      className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              {activeView === 'laporan' && (
                <section className="space-y-6">
                  <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4 no-print">
                    <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 flex-1">
                        <div>
                          <label
                            htmlFor="report-fund-type"
                            className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5"
                          >
                            Jenis Kas
                          </label>
                          <select
                            id="report-fund-type"
                            value={reportFundType}
                            onChange={(e) => setReportFundType(e.target.value)}
                            className="relative z-10 w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 cursor-pointer"
                          >
                            <option value="ALL">Semua Kas (Gabungan)</option>
                            <option value="Kas Masjid">Kas Masjid</option>
                            <option value="Kas Sosial">Kas Sosial</option>
                          </select>
                          <p className="text-[10px] text-slate-400 mt-1">
                            Pilih jenis kas yang ingin ditampilkan
                          </p>
                        </div>

                        <div>
                          <label
                            htmlFor="report-start-date"
                            className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5"
                          >
                            Dari Tanggal
                          </label>
                          <div className="relative">
                            <input
                              id="report-start-date"
                              type="date"
                              value={reportStartDate || ''}
                              max={
                                reportEndDate && reportEndDate > maxAllowedDate
                                  ? reportEndDate
                                  : maxAllowedDate
                              }
                              onClick={(e) => e.currentTarget.showPicker?.()}
                              onChange={(e) => setReportStartDate(e.target.value)}
                              className="relative z-10 w-full pr-9 pl-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-600"
                            />
                            <Calendar className="w-4 h-4 text-emerald-700 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 z-20" />
                          </div>
                          <p className="text-[10px] text-slate-400 mt-1">
                            Klik kotak atau ikon kalender untuk pilih tanggal awal
                          </p>
                        </div>

                        <div>
                          <label
                            htmlFor="report-end-date"
                            className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5"
                          >
                            Sampai Tanggal
                          </label>
                          <div className="relative">
                            <input
                              id="report-end-date"
                              type="date"
                              value={reportEndDate || ''}
                              min={reportStartDate || undefined}
                              max={maxAllowedDate}
                              onClick={(e) => e.currentTarget.showPicker?.()}
                              onChange={(e) => setReportEndDate(e.target.value)}
                              className="relative z-10 w-full pr-9 pl-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-600"
                            />
                            <Calendar className="w-4 h-4 text-emerald-700 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 z-20" />
                          </div>
                          <p className="text-[10px] text-slate-400 mt-1">
                            Klik kotak atau ikon kalender untuk pilih tanggal akhir
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <button
                          onClick={exportReportCSV}
                          className="px-4 py-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold rounded-xl transition flex items-center gap-2 cursor-pointer"
                        >
                          <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                          <span>Export CSV / Excel</span>
                        </button>
                        <button
                          onClick={() => window.print()}
                          className="px-4 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold rounded-xl shadow-sm transition flex items-center gap-2 cursor-pointer"
                        >
                          <Printer className="w-4 h-4" />
                          <span>Cetak / PDF</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  <div
                    id="print-area"
                    className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200/80 shadow-xs space-y-6"
                  >
                    <div className="border-b-2 border-emerald-900 pb-4 flex flex-col sm:flex-row items-center sm:items-start gap-4">
                      <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center overflow-hidden shrink-0">
                        {!logoImgError ? (
                          <img
                            src={LOGO_IMAGE_SRC}
                            alt={`Logo ${mosqueInfo.name}`}
                            onError={() => setLogoImgError(true)}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Landmark className="w-8 h-8 text-emerald-800" />
                        )}
                      </div>

                      <div className="flex-1 text-center space-y-1">
                        <p className="text-emerald-800 text-lg font-semibold">
                          السَّلاَمُ عَلَيْكُمْ وَرَحْمَةُ اللهِ وَبَرَكَاتُهُ
                        </p>
                        <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 uppercase tracking-tight">
                          DEWAN KEMAKMURAN {mosqueInfo.name.toUpperCase()}
                        </h2>
                        <p className="text-xs text-slate-600">{mosqueInfo.address}</p>
                        <div className="pt-2">
                          <span className="inline-block px-4 py-1 bg-emerald-50 border border-emerald-200 rounded-full text-xs font-bold text-emerald-900 uppercase tracking-wider">
                            {reportFundType === 'ALL'
                              ? 'LAPORAN KEUANGAN KAS MASJID & KAS SOSIAL'
                              : `LAPORAN KEUANGAN ${reportFundType.toUpperCase()}`}
                          </span>
                          <p className="text-xs text-slate-500 mt-1.5 font-medium">
                            Periode: {formatDateIndo(reportStartDate)} s/d{' '}
                            {formatDateIndo(reportEndDate)}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                        <p className="text-[11px] font-semibold text-slate-500">
                          Saldo Awal Periode
                        </p>
                        <p className="text-base sm:text-lg font-extrabold text-slate-800 mt-1">
                          {formatRupiah(reportData.saldoAwal)}
                        </p>
                      </div>
                      <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80">
                        <p className="text-[11px] font-semibold text-emerald-700">
                          Total Pemasukan
                        </p>
                        <p className="text-base sm:text-lg font-extrabold text-emerald-700 mt-1">
                          {formatRupiah(reportData.totalIn)}
                        </p>
                      </div>
                      <div className="p-3.5 rounded-xl bg-rose-50/70 border border-rose-200/80">
                        <p className="text-[11px] font-semibold text-rose-700">
                          Total Pengeluaran
                        </p>
                        <p className="text-base sm:text-lg font-extrabold text-rose-600 mt-1">
                          {formatRupiah(reportData.totalOut)}
                        </p>
                      </div>
                      <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300/80">
                        <p className="text-[11px] font-bold text-amber-900">
                          Saldo Akhir Periode
                        </p>
                        <p className="text-base sm:text-lg font-extrabold text-emerald-950 mt-1">
                          {formatRupiah(reportData.saldoAkhir)}
                        </p>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-emerald-900 text-white text-[11px] font-bold uppercase tracking-wider">
                            <th className="py-3 px-3">No</th>
                            <th className="py-3 px-3">Tanggal</th>
                            <th className="py-3 px-3">Jenis Kas</th>
                            <th className="py-3 px-3">Kategori</th>
                            <th className="py-3 px-3">Uraian Transaksi</th>
                            <th className="py-3 px-3 text-right">Pemasukan</th>
                            <th className="py-3 px-3 text-right">Pengeluaran</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 text-xs sm:text-sm">
                          {reportData.rows.length === 0 ? (
                            <tr>
                              <td
                                colSpan={7}
                                className="py-8 text-center text-xs text-slate-400"
                              >
                                Tidak ada transaksi pada periode yang dipilih.
                              </td>
                            </tr>
                          ) : (
                            <>
                              {reportData.rows.map((t, index) => {
                                const isIn = t.type === 'Pemasukan';
                                return (
                                  <tr key={t.id}>
                                    <td className="py-2.5 px-3 text-slate-600">
                                      {index + 1}
                                    </td>
                                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-700">
                                      {formatDateIndo(t.date)}
                                    </td>
                                    <td className="py-2.5 px-3 whitespace-nowrap font-semibold text-slate-800">
                                      {t.fund_type}
                                    </td>
                                    <td className="py-2.5 px-3 font-medium text-slate-800">
                                      {t.category_name}
                                    </td>
                                    <td className="py-2.5 px-3 text-slate-600">
                                      {t.description}
                                    </td>
                                    <td className="py-2.5 px-3 text-right font-semibold text-emerald-700 whitespace-nowrap">
                                      {isIn ? formatRupiah(t.amount) : '-'}
                                    </td>
                                    <td className="py-2.5 px-3 text-right font-semibold text-rose-600 whitespace-nowrap">
                                      {!isIn ? formatRupiah(t.amount) : '-'}
                                    </td>
                                  </tr>
                                );
                              })}
                              <tr className="bg-slate-100 font-extrabold text-slate-900">
                                <td
                                  colSpan={5}
                                  className="py-3 px-3 text-right uppercase text-xs"
                                >
                                  Total Mutasi Periode Ini
                                </td>
                                <td className="py-3 px-3 text-right text-emerald-800 whitespace-nowrap">
                                  {formatRupiah(reportData.totalIn)}
                                </td>
                                <td className="py-3 px-3 text-right text-rose-700 whitespace-nowrap">
                                  {formatRupiah(reportData.totalOut)}
                                </td>
                              </tr>
                            </>
                          )}
                        </tbody>
                      </table>
                    </div>

                    <div className="pt-8 grid grid-cols-2 gap-8 text-center text-xs text-slate-700">
                      <div>
                        <p className="mb-16">
                          Mengetahui,
                          <br />
                          <span className="font-bold text-slate-900">Ketua DKM</span>
                        </p>
                        <p className="font-bold underline text-slate-900">
                          {mosqueInfo.ketua}
                        </p>
                      </div>
                      <div>
                        <p className="mb-16">
                          {mosqueInfo.city},{' '}
                          {new Date().toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'long',
                            year: 'numeric',
                          })}
                          <br />
                          <span className="font-bold text-slate-900">
                            Bendahara Masjid
                          </span>
                        </p>
                        <p className="font-bold underline text-slate-900">
                          {mosqueInfo.bendahara}
                        </p>
                      </div>
                    </div>
                  </div>
                </section>
              )}
            </main>
          </div>
        </div>
      )}

      {trxModal.open && (
        <TransactionModal
          initialData={trxModal.data}
          categories={categories}
          onClose={() => setTrxModal({ open: false, data: null })}
          onSave={handleSaveTransaction}
        />
      )}

      {catModal.open && (
        <CategoryModal
          initialData={catModal.data}
          onClose={() => setCatModal({ open: false, data: null })}
          onSave={handleSaveCategory}
        />
      )}

      {mosqueModalOpen && (
        <MosqueModal
          info={mosqueInfo}
          onClose={() => setMosqueModalOpen(false)}
          onSave={(updated) => {
            setMosqueInfo(updated);
            localStorage.setItem(MOSQUE_STORAGE_KEY, JSON.stringify(updated));
            setMosqueModalOpen(false);
            showToast('Identitas masjid diperbarui.');
          }}
        />
      )}
    </>
  );
}

function FundManagerView({
  fundType,
  transactions,
  search,
  setSearch,
  typeFilter,
  setTypeFilter,
  onAdd,
  onEdit,
  onDelete,
}) {
  const isMasjid = fundType === 'Kas Masjid';
  const fundTrx = transactions.filter((t) => t.fund_type === fundType);
  const totalIn = fundTrx
    .filter((t) => t.type === 'Pemasukan')
    .reduce((s, t) => s + Number(t.amount), 0);
  const totalOut = fundTrx
    .filter((t) => t.type === 'Pengeluaran')
    .reduce((s, t) => s + Number(t.amount), 0);

  const filtered = fundTrx
    .filter((t) => typeFilter === 'ALL' || t.type === typeFilter)
    .filter(
      (t) =>
        t.description.toLowerCase().includes(search.toLowerCase()) ||
        t.category_name.toLowerCase().includes(search.toLowerCase())
    );

  return (
    <section className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <ArrowDownCircle className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">
              Total Pemasukan {fundType}
            </p>
            <h4 className="text-xl font-extrabold text-emerald-700 mt-0.5">
              {formatRupiah(totalIn)}
            </h4>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <ArrowUpCircle className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">
              Total Pengeluaran {fundType}
            </p>
            <h4 className="text-xl font-extrabold text-rose-600 mt-0.5">
              {formatRupiah(totalOut)}
            </h4>
          </div>
        </div>

        <div
          className={`p-5 rounded-2xl shadow-md flex items-center gap-4 ${
            isMasjid
              ? 'bg-gradient-to-r from-emerald-800 to-emerald-900 text-white'
              : 'bg-gradient-to-r from-amber-500 to-amber-600 text-emerald-950'
          }`}
        >
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
              isMasjid
                ? 'bg-white/10 text-amber-300'
                : 'bg-emerald-950/15 text-emerald-950'
            }`}
          >
            {isMasjid ? (
              <Wallet className="w-6 h-6" />
            ) : (
              <HeartHandshake className="w-6 h-6" />
            )}
          </div>
          <div>
            <p
              className={`text-xs font-semibold ${
                isMasjid ? 'text-emerald-200' : 'text-emerald-950/80 font-bold'
              }`}
            >
              Saldo Akhir {fundType}
            </p>
            <h4 className="text-xl font-extrabold mt-0.5">
              {formatRupiah(totalIn - totalOut)}
            </h4>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row gap-3 flex-1">
            <div className="relative flex-1 max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari keterangan / kategori..."
                className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700"
            >
              <option value="ALL">Semua Tipe Transaksi</option>
              <option value="Pemasukan">Pemasukan Saja</option>
              <option value="Pengeluaran">Pengeluaran Saja</option>
            </select>
          </div>

          <button
            onClick={onAdd}
            className={`px-4 py-2.5 text-xs font-bold rounded-xl shadow-sm transition flex items-center justify-center gap-2 shrink-0 cursor-pointer ${
              isMasjid
                ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                : 'bg-amber-500 hover:bg-amber-600 text-emerald-950'
            }`}
          >
            <PlusCircle className="w-4 h-4" />
            <span>Catat Transaksi {fundType}</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200/70">
                <th className="py-3.5 px-6">Tanggal</th>
                <th className="py-3.5 px-4">Kategori</th>
                <th className="py-3.5 px-4">Keterangan / Uraian</th>
                <th className="py-3.5 px-4">Tipe</th>
                <th className="py-3.5 px-4 text-right">Nominal (Rp)</th>
                <th className="py-3.5 px-6 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-slate-400">
                    Belum ada transaksi pada {fundType}.
                  </td>
                </tr>
              ) : (
                filtered.map((t) => {
                  const isIn = t.type === 'Pemasukan';
                  return (
                    <tr key={t.id} className="hover:bg-slate-50/80 transition">
                      <td className="py-3.5 px-6 text-xs font-medium text-slate-600 whitespace-nowrap">
                        {formatDateIndo(t.date)}
                      </td>
                      <td className="py-3.5 px-4 text-xs font-bold text-slate-800">
                        {t.category_name}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 max-w-sm">
                        {t.description}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                            isIn
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {t.type}
                        </span>
                      </td>
                      <td
                        className={`py-3.5 px-4 text-right text-xs font-extrabold whitespace-nowrap ${
                          isIn ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {isIn ? '+' : '-'} {formatRupiah(t.amount)}
                      </td>
                      <td className="py-3.5 px-6 text-center whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => onEdit(t)}
                            className="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onDelete(t.id)}
                            className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function TransactionModal({ initialData, categories, onClose, onSave }) {
  const fundType = initialData?.fund_type || 'Kas Masjid';
  const [date, setDate] = useState(
    initialData?.date || toLocalIsoDate(new Date())
  );
  const [type, setType] = useState(initialData?.type || 'Pemasukan');
  const filteredCats = categories.filter(
    (c) => c.fund_type === fundType && c.type === type
  );
  const [categoryId, setCategoryId] = useState(
    initialData?.category_id || filteredCats[0]?.id || ''
  );
  const [amount, setAmount] = useState(initialData?.amount || '');
  const [description, setDescription] = useState(initialData?.description || '');

  useEffect(() => {
    if (!filteredCats.some((c) => c.id === categoryId)) {
      setCategoryId(filteredCats[0]?.id || '');
    }
  }, [type, categories]);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave({
      id: initialData?.id || null,
      fund_type: fundType,
      date,
      type,
      category_id: categoryId,
      amount,
      description,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        <div
          className={`px-6 py-4 text-white flex items-center justify-between ${
            fundType === 'Kas Masjid' ? 'bg-emerald-800' : 'bg-amber-600'
          }`}
        >
          <h3 className="font-bold text-base">
            {initialData?.id
              ? `Edit Transaksi ${fundType}`
              : `Catat Transaksi ${fundType}`}
          </h3>
          <button onClick={onClose} className="text-white/80 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Tanggal
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Tipe Arus Kas
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold"
              >
                <option value="Pemasukan">Pemasukan (+)</option>
                <option value="Pengeluaran">Pengeluaran (-)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Kategori
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold"
            >
              {filteredCats.length === 0 ? (
                <option value="">Umum (Buat kategori di menu Kelola Kategori)</option>
              ) : (
                filteredCats.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Nominal (Rupiah)
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                Rp
              </span>
              <input
                type="number"
                min="1"
                step="1"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="500000"
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Keterangan / Uraian
            </label>
            <textarea
              rows={2}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Contoh: Infaq kotak amal shalat Jumat"
              className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-xl shadow-sm cursor-pointer"
            >
              Simpan Transaksi
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function CategoryModal({ initialData, onClose, onSave }) {
  const [name, setName] = useState(initialData?.name || '');
  const [fundType, setFundType] = useState(initialData?.fund_type || 'Kas Masjid');
  const [type, setType] = useState(initialData?.type || 'Pemasukan');

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave({
      id: initialData?.id || null,
      name,
      fund_type: fundType,
      type,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 bg-emerald-800 text-white flex items-center justify-between">
          <h3 className="font-bold text-base">
            {initialData ? 'Edit Kategori' : 'Tambah Kategori Baru'}
          </h3>
          <button onClick={onClose} className="text-white/80 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Nama Kategori
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Infaq Jumat"
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Jenis Kas
              </label>
              <select
                value={fundType}
                onChange={(e) => setFundType(e.target.value)}
                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold"
              >
                <option value="Kas Masjid">Kas Masjid</option>
                <option value="Kas Sosial">Kas Sosial</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Tipe Transaksi
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold"
              >
                <option value="Pemasukan">Pemasukan</option>
                <option value="Pengeluaran">Pengeluaran</option>
              </select>
            </div>
          </div>
          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-xl shadow-sm cursor-pointer"
            >
              Simpan Kategori
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function MosqueModal({ info, onClose, onSave }) {
  const [form, setForm] = useState(info);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(form);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 bg-emerald-800 text-white flex items-center justify-between">
          <h3 className="font-bold text-base">Identitas Masjid & Kop Laporan</h3>
          <button onClick={onClose} className="text-white/80 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Nama Masjid / DKM
            </label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Alamat Lengkap Masjid
            </label>
            <input
              type="text"
              required
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Nama Ketua DKM
              </label>
              <input
                type="text"
                required
                value={form.ketua}
                onChange={(e) => setForm({ ...form, ketua: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Nama Bendahara
              </label>
              <input
                type="text"
                required
                value={form.bendahara}
                onChange={(e) => setForm({ ...form, bendahara: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Kota (Untuk Tanggal Tanda Tangan)
            </label>
            <input
              type="text"
              required
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
            />
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-xl cursor-pointer"
            >
              Simpan Identitas
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
