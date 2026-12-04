import { createFileRoute, Link } from '@tanstack/react-router';
import { Building2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { HomePage } from '@/components/darna-home';
import { metadata } from '@/lib/darna-data';

function HomeRoute() {
  return <>
    <section className="owner-band">
      <div className="container owner-inner">
        <div>
          <h2>تملك عمارة أو بيتاً؟</h2>
          <p>استكشف لوحة إدارة العقارات ثلاثية الأبعاد.</p>
        </div>
        <Button asChild variant="secondary">
          <Link to="/building-dashboard"><Building2 />إدارة العمارات والبيوت</Link>
        </Button>
      </div>
    </section>
    <HomePage />
  </>;
}

export const Route = createFileRoute('/')({
  head: () => metadata('Your next home in Jerusalem', 'Discover homes and neighborhoods in Jerusalem with MIFTAH.'),
  component: HomeRoute,
});
