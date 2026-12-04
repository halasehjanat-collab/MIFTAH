import { createFileRoute } from '@tanstack/react-router';
import { AssistantPage } from '@/components/darna-assistant';
export const Route = createFileRoute('/assistant')({ component: AssistantPage });
