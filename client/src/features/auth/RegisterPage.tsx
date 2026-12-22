import { RegisterInputSchema } from '@nexcv/shared';
import { Mail, User, UserPlus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import toast from 'react-hot-toast';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Button, Input } from '../../components/ui';
import { AuthLayout } from './AuthLayout';
import { buildAuthPath, resolveAuthReturnTo } from './authRedirect';
import { useAuth } from './useAuth';

export function RegisterPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const returnTo = resolveAuthReturnTo(location.search, location.state);
  const { isAuthenticated, registerMutation } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  if (isAuthenticated) {
    return <Navigate to={returnTo} replace />;
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const parsed = RegisterInputSchema.safeParse({ name, email, password });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Check your account details.');
      return;
    }

    try {
      await registerMutation.mutateAsync(parsed.data);
      toast.success('Account created! Welcome to NexCV Studio.');
      navigate(returnTo, { replace: true });
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Unable to create account. Please try again.';
      setFormError(message);
    }
  };

  return (
    <AuthLayout
      title="Create your Studio account"
      subtitle="Save unlimited structured resumes in MongoDB and switch templates dynamically."
      footer={
        <span>
          Already have an account?{' '}
          <Link
            to={buildAuthPath('/login', returnTo)}
            className="font-medium text-accent hover:underline"
          >
            Sign in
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
          label="Full name"
          type="text"
          autoComplete="name"
          placeholder="Kasun Perera"
          value={name}
          onChange={(e) => setName(e.target.value)}
          leftAddon={<User className="h-4 w-4" />}
          maxLength={100}
          required
        />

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
          autoComplete="new-password"
          placeholder="Minimum 8 characters"
          helperText="Use at least 8 characters."
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          maxLength={128}
          required
        />

        <Button
          type="submit"
          variant="primary"
          className="w-full"
          loading={registerMutation.isPending}
          leftIcon={<UserPlus className="h-4 w-4" />}
        >
          Create account
        </Button>
      </form>
    </AuthLayout>
  );
}
