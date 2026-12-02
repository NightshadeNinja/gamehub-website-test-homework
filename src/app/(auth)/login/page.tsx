import { Suspense } from 'react';
import { LoginForm } from '@/components/auth/Login';
import { Spinner } from '@/components/ui/Spinner';

// LoginForm reads useSearchParams(), so it needs a Suspense boundary for static prerendering.
export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-64 items-center justify-center">
          <Spinner size="lg" />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
