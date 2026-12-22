import { LoginInputSchema } from '@nexcv/shared';
import { LogIn, Mail } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import toast from 'react-hot-toast';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Button, Input } from '../../components/ui';
import { AuthLayout } from './AuthLayout';
import { buildAuthPath, resolveAuthReturnTo } from './authRedirect';
import { useAuth } from './useAuth';

export function LoginPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const returnTo = resolveAuthReturnTo(location.search, location.state);
  const { isAuthenticated, loginMutation } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  if (isAuthenticated) {
    return <Navigate to={returnTo} replace />;
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const parsed = LoginInputSchema.safeParse({ email, password });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Enter a valid email and password.');
      return;
    }

    try {
      await loginMutation.mutateAsync(parsed.data);
      toast.success('Signed in to NexCV Studio.');
      navigate(returnTo, { replace: true });
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Unable to sign in. Please try again.';
      setFormError(message);
    }
  };

  return (
    <AuthLayout
      title="Sign in to NexCV"
      subtitle="Access your MongoDB-synced resumes and dynamic studio templates."
      footer={
        <span>
          New to NexCV?{' '}
          <Link
            to={buildAuthPath('/register', returnTo)}
            className="font-medium text-accent hover:underline"
          >
            Create an account
          </Link>
        </span>
      }
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
        {formError && (
          <div
            role="alert"
            className="rounded-md border border-danger/30 bg-danger/5 px-3 py-2 text-xs text-danger"
          >
            {formError}
          </div>
        )}

        <Input
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          leftAddon={<Mail className="h-4 w-4" />}
          maxLength={255}
          required
        />

        <Input
          label="Password"
          type="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          maxLength={128}
          required
        />

        <Button
          type="submit"
          variant="primary"
          className="w-full"
          loading={loginMutation.isPending}
          leftIcon={<LogIn className="h-4 w-4" />}
        >
          Sign in
        </Button>
      </form>
    </AuthLayout>
  );
}
