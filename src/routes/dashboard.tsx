import { createFileRoute, Link } from '@tanstack/react-router';
import { Building2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DashboardPage } from '@/components/darna-accounts';

function OwnerDashboardRoute() {
  return <>
    <section className="owner-band">
      <div className="container owner-inner">
        <div>
          <h2>إدارة العمارات والبيوت</h2>
          <p>استعرض النماذج ثلاثية الأبعاد للعمارات والبيوت من مكان واحد.</p>
        </div>
        <Button asChild variant="secondary">
          <Link to="/building-dashboard"><Building2 />فتح إدارة العقارات</Link>
        </Button>
      </div>
    </section>
    <DashboardPage />
  </>;
}

export const Route = createFileRoute('/dashboard')({ component: OwnerDashboardRoute });
