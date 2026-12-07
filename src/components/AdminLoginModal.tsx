import React, { useState } from 'react';
import { Lock, Eye, EyeOff, ShieldCheck, X, AlertCircle } from 'lucide-react';
import { loginAdmin } from '../utils/adminAuth';

interface AdminLoginModalProps {
  language: 'si' | 'en';
  onClose: () => void;
  onSuccess: () => void;
}

export const AdminLoginModal: React.FC<AdminLoginModalProps> = ({
  language,
  onClose,
  onSuccess
}) => {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) {
      setError(language === 'si' ? 'කරුණාකර පරිපාලක මුරපදය ඇතුළත් කරන්න.' : 'Please enter the admin password.');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const res = await loginAdmin(password);
      if (res.success) {
        onSuccess();
      } else {
        setError(
          language === 'si'
            ? 'මුරපදය වැරදියි. කරුණාකර නැවත උත්සාහ කරන්න.'
            : 'Incorrect admin password. Please try again.'
        );
      }
    } catch (err) {
      setError(language === 'si' ? 'දෝෂයක් සිදුවිය. නැවත උත්සාහ කරන්න.' : 'Authentication error. Please retry.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#050806]/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-md bg-white dark:bg-[#0B110E] rounded-2xl shadow-2xl border border-slate-200 dark:border-[#1B2B21] overflow-hidden">
        {/* Header Bar */}
        <div className="flex items-center justify-between p-5 border-b border-slate-100 dark:border-[#1B2B21] bg-slate-50/50 dark:bg-[#111A15]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-600/10 dark:bg-[#00E676]/15 text-emerald-600 dark:text-[#00E676] flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-[#F2F7F4]">
                {language === 'si' ? 'පරිපාලක පිවිසුම' : 'Admin Security Access'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-[#8FA899]">
                {language === 'si' ? 'ආරක්ෂිත පරිපාලන පද්ධතිය' : 'Password Protected Admin Portal'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#17251D] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <p className="text-xs text-slate-600 dark:text-[#C5D8CD] leading-relaxed">
            {language === 'si'
              ? 'මාර්ග දත්ත සංස්කරණය, නව බස් රථ ඇතුළත් කිරීම සහ දත්ත සමුදාය කළමනාකරණය සඳහා ඔබේ පරිපාලක මුරපදය යොදන්න.'
              : 'Enter your verified administrator password to manage bus routes, modify intermediate stops, and access the database registry.'}
          </p>

          {/* Password Input */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 dark:text-[#F2F7F4] flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-[#00E676]" />
              <span>{language === 'si' ? 'පරිපාලක මුරපදය (Admin Password)' : 'Master Password'}</span>
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError(null);
                }}
                autoFocus
                placeholder="••••••••••••"
                className="w-full h-11 pl-3.5 pr-10 text-sm font-mono bg-slate-50 dark:bg-[#111A15] border border-slate-300 dark:border-[#1E3126] rounded-xl focus:ring-2 focus:ring-emerald-600 dark:focus:ring-[#00E676] outline-none text-slate-900 dark:text-[#F2F7F4]"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-white"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Forgot Password Guidance */}
          <p className="text-[11px] text-slate-500 dark:text-[#8FA899] leading-relaxed">
            {language === 'si'
              ? 'මුරපදය අමතක වී ඇත්නම්, සේවාදායකයේ සැකසූ මූලික මුරපදය (ADMIN_INITIAL_PASSWORD) භාවිත කර පිවිසීමෙන් පසු Admin Dashboard තුළින් නව මුරපදයක් සකසා ගත හැක.'
              : 'Forgot your password? Sign in with your configured server initial password (ADMIN_INITIAL_PASSWORD) and update it anytime from the Admin Dashboard.'}
          </p>

          {/* Error Message */}
          {error && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-600 dark:text-red-400 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-[#1E3126] text-xs font-semibold text-slate-700 dark:text-[#C5D8CD] hover:bg-slate-100 dark:hover:bg-[#111A15] transition-colors"
            >
              {language === 'si' ? 'අවලංගු කරන්න' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="px-5 py-2 rounded-xl bg-emerald-600 dark:bg-[#00E676] hover:bg-emerald-700 dark:hover:bg-[#33EB91] text-white dark:text-[#04140A] text-xs font-extrabold transition-all shadow-md shadow-emerald-600/20 dark:shadow-[#00E676]/20 disabled:opacity-50"
            >
              {isLoading
                ? language === 'si'
                  ? 'තහවුරු කරමින්...'
                  : 'Authenticating...'
                : language === 'si'
                ? 'පිවිසෙන්න'
                : 'Unlock Dashboard'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
