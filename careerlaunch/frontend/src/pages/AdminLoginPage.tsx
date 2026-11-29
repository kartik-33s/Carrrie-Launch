import {AlertCircle, Lock, Mail, ShieldCheck} from 'lucide-react';
import {useState, type FormEvent} from 'react';
import {adminLogin} from '../services/adminService';
import {ApiError} from '../services/apiClient';
import type {PageRoute} from '../types/navigation';

interface AdminLoginPageProps {
  onLoginSuccess: () => void;
  onNavigate: (route: PageRoute) => void;
}

export function AdminLoginPage({onLoginSuccess, onNavigate}: AdminLoginPageProps) {
  const [usernameOrEmail, setUsernameOrEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmedUser = usernameOrEmail.trim();
    if (!trimmedUser || !password) {
      setError('Please provide both username/email and password.');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      await adminLogin(trimmedUser, password);
      onLoginSuccess();
      onNavigate({name: 'admin'});
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.detail);
      } else if (err instanceof Error) {
        setError(`Login failed: ${err.message}`);
      } else {
        setError('An unexpected error occurred during login.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-[80vh] flex-col items-center justify-center bg-slate-50 px-6 py-12">
      <div className="w-full max-w-md space-y-8 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-purple-50 text-purple-700">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold tracking-tight text-slate-900">
            Administrator Portal
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Sign in with your administrator credentials to access student registrations and platform analytics.
          </p>
        </div>

        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
            <p>{error}</p>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label
              htmlFor="username-input"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-700"
            >
              Username or Email
            </label>
            <div className="relative mt-1.5">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                <Mail className="h-4 w-4 text-slate-400" aria-hidden="true" />
              </div>
              <input
                id="username-input"
                type="text"
                required
                value={usernameOrEmail}
                onChange={(e) => setUsernameOrEmail(e.target.value)}
                placeholder="admin or admin@careerlaunch.local"
                autoComplete="username"
                className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-purple-600 focus:outline-none focus:ring-2 focus:ring-purple-600/15"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="password-input"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-700"
            >
              Password
            </label>
            <div className="relative mt-1.5">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                <Lock className="h-4 w-4 text-slate-400" aria-hidden="true" />
              </div>
              <input
                id="password-input"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                autoComplete="current-password"
                className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-purple-600 focus:outline-none focus:ring-2 focus:ring-purple-600/15"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full rounded-lg bg-purple-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-purple-800 disabled:opacity-60 cursor-pointer"
          >
            {isLoading ? 'Authenticating...' : 'Sign In as Administrator'}
          </button>
        </form>

        <div className="border-t border-slate-200 pt-6 text-center">
          <button
            type="button"
            onClick={() => onNavigate({name: 'home'})}
            className="text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            ← Return to CareerLaunch Home
          </button>
        </div>
      </div>
    </div>
  );
}
