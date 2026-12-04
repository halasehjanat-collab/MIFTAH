import { createFileRoute } from '@tanstack/react-router';
import { PricingPage } from '@/components/darna-accounts';
export const Route = createFileRoute('/pricing')({ component: PricingPage });
