import { createFileRoute } from '@tanstack/react-router';
import { AuthPage } from '@/components/darna-accounts';
export const Route = createFileRoute('/auth')({
  validateSearch: (search: Record<string, unknown>) => ({
    mode: search['mode'] === 'signup' ? 'signup' as const : undefined,
  }),
  component: AuthRoute,
});

function AuthRoute() {
  const { mode } = Route.useSearch();
  return <AuthPage key={mode} initialMode={mode === 'signup' ? 'signup' : 'login'} />;
}
