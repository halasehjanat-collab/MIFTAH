import { createFileRoute } from '@tanstack/react-router';
import { CustomerProfilePage } from '@/components/darna-profile';

export const Route = createFileRoute('/profile')({ component: CustomerProfilePage });
