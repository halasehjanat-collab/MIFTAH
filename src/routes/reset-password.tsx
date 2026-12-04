import { createFileRoute } from '@tanstack/react-router';
import { ResetPasswordPage } from '@/components/darna-accounts';
export const Route = createFileRoute('/reset-password')({ component: ResetPasswordPage });
