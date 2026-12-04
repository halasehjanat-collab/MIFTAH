import { Building2, MapPin, UserRound } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { DemoNote, PageHeading, PropertyCard } from './darna-shared';
import { useDarna } from './darna-context';
import { demoAgents, neighborhoods, properties } from '@/lib/darna-data';

export function AgentPublicProfilePage({ id }: { id: string }) {
  const { t, l } = useDarna();
  const agent = demoAgents.find(item => item.id === id);
  if (!agent) return <><PageHeading title={t('الملف غير متاح','Profile unavailable','הפרופיל אינו זמין')}/><div className="container page-body"><Button asChild variant="outline"><Link to="/agents">{t('العودة إلى الدليل','Back to directory','חזרה לרשימה')}</Link></Button></div></>;
  const neighborhood = neighborhoods.find(item => item.id === agent.neighborhood);
  const listings = properties.filter(property => agent.listingIds.includes(property.id));
  return <>
    <PageHeading title={l(agent.name)} subtitle={t('ملف وسيط توضيحي','Illustrative agent profile','פרופיל סוכן להמחשה')}/>
    <div className="container page-body public-profile-page"><DemoNote/>
      <section className="public-profile-card"><div className="public-profile-avatar"><UserRound size={36}/></div><div><span className="tag">Demo agency · identity not verified</span><h2>{l(agent.name)}</h2><p>{l(agent.agency)}</p><p>{l(agent.specialty)}{neighborhood&&<> · <MapPin size={14}/>{l(neighborhood.name)}</>}</p></div></section>
      <div className="public-profile-stats"><article><strong>{listings.length}</strong><span>{t('إعلانات تجريبية نشطة','Illustrative active listings','מודעות הדגמה פעילות')}</span></article><article><strong>{t('غير متاح','Not provided','לא נמסר')}</strong><span>{t('السيرة الذاتية','Biography','ביוגרפיה')}</span></article><article><strong>{t('لا توجد','None','אין')}</strong><span>{t('مراجعات عامة موثقة','Verified public reviews','ביקורות ציבוריות מאומתות')}</span></article></div>
      <section className="detail-section"><h2><Building2 size={19}/> {t('عقارات مرتبطة بهذا الملف التجريبي','Listings linked to this demo profile','נכסים המשויכים לפרופיל הדגמה זה')}</h2><p>{t('الربط توضيحي ويعرض بيانات الكتالوج فقط. لا توجد معلومات اتصال مصرح بها.','This illustrative association uses catalog records only. No authorized contact details are available.','הקישור להמחשה ומבוסס על נתוני קטלוג בלבד. אין פרטי קשר מורשים.')}</p><div className="property-grid">{listings.map(property=><PropertyCard key={property.id} property={property}/>)}</div></section>
      <Button asChild variant="outline"><Link to="/agents">{t('كل الوسطاء','All agents','כל הסוכנים')}</Link></Button>
    </div>
  </>;
}
