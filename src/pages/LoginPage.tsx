import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { useAuth, isAdmin } from '@/auth/AuthContext';
import { authApi } from '@/services/api';
import { setTokens } from '@/services/apiClient';
import { Spinner } from '@/components/ui';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      // Verify admin rights before establishing the session.
      const res = await authApi.login(email.trim(), password);
      if (!res.user.roles?.includes('admin')) {
        throw new Error('This account does not have admin access.');
      }
      await login(email.trim(), password);
      // login() re-authenticates; guard against a non-admin slipping through.
      if (!isAdmin(res.user)) setTokens(null);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen place-items-center bg-gradient-to-br from-primary to-primaryDark p-4">
      <div className="w-full max-w-md rounded-3xl bg-white p-8 shadow-xl">
        <div className="mb-6 flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-2xl bg-primary text-white">
            <Lock size={20} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-ink">Admin sign in</h1>
            <p className="text-sm text-muted">Good &amp; Green Agro Farms</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block">
            <span className="label">Email or phone</span>
            <input
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@nextgen.local"
              autoComplete="username"
            />
          </label>
          <label className="block">
            <span className="label">Password</span>
            <input
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete="current-password"
            />
          </label>

          {error ? <p className="text-sm text-danger">{error}</p> : null}

          <button type="submit" disabled={loading || !email || !password} className="btn-primary w-full">
            {loading ? <Spinner /> : null} Sign in
          </button>
        </form>
      </div>
    </div>
  );
}
