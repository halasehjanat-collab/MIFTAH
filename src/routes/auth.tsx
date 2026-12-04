import { createFileRoute } from '@tanstack/react-router';
import { AuthPage } from '@/components/darna-accounts';
export const Route = createFileRoute('/auth')({
  // ?mode=signup opens the create-account tab (with the tenant / landlord choice) directly.
  validateSearch: (search: Record<string, unknown>): { mode?: 'signup' | undefined } => (search['mode'] === 'signup' ? { mode: 'signup' } : {}),
  component: AuthPage,
});
