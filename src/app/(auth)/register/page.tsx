import { Suspense } from 'react';
import { RegisterForm } from '@/components/auth/Register';
import { Spinner } from '@/components/ui/Spinner';

// RegisterForm reads useSearchParams(), so it needs a Suspense boundary for static prerendering.
export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-64 items-center justify-center">
          <Spinner size="lg" />
        </div>
      }
    >
      <RegisterForm />
    </Suspense>
  );
}
