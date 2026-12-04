import { createFileRoute } from '@tanstack/react-router';
import { AuthPage } from '@/components/darna-accounts';
export const Route = createFileRoute('/auth')({ component: AuthPage });
