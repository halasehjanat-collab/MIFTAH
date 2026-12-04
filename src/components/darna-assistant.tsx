import { useState } from 'react';
import { ArrowRightLeft, Info, Send, Sparkles } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { useDarna } from './darna-context';
import { PageHeading, PropertyCard } from './darna-shared';
import { neighborhoods, parseRequest, properties, rankDemoProperties, type Filters, emptyFilters } from '@/lib/darna-data';

type Message = { user: boolean; text: string };

export function AssistantPage() {
  const { t, l, money, compare } = useDarna();
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [results, setResults] = useState<typeof properties>([]);
  const [searched, setSearched] = useState(false);
  const [exact, setExact] = useState(false);
  const [comparison, setComparison] = useState(false);

  const suggestions = [
    t('بدي شقة للإيجار، غرفتين، ميزانيتي 5000 شيكل، وفيها مصعد وموقف سيارة.', 'Rent a two-bedroom apartment under ₪5,000 with an elevator and parking.', 'דירת שני חדרים להשכרה עד 5,000 ₪ עם מעלית וחניה.'),
    t('أريد بيتاً للبيع مع حديقة في الشيخ جراح', 'I want to buy a house with a garden in Sheikh Jarrah', 'אני מחפש בית לקנייה עם גינה בשייח׳ ג׳ראח'),
    t('ما المعلومات التي يجب أن أتأكد منها قبل الاستئجار؟', 'What should I verify before renting?', 'מה כדאי לוודא לפני שכירות?'),
    t('قارن العقارات التي أضفتها للمقارنة', 'Compare the properties I selected', 'השוו בין הנכסים שבחרתי'),
  ];

  function respond(text: string, answer: string, found: typeof properties = [], isExact = false, isComparison = false) {
    setMessages(current => [...current, { user: true, text }, { user: false, text: answer }]);
    setResults(found);
    setExact(isExact);
    setComparison(isComparison);
    setSearched(found.length > 0);
    setInput('');
  }

  function send(raw = input) {
    const text = raw.trim();
    if (!text) return;
    const normalized = text.toLocaleLowerCase();

    if (/قارن|مقارنة|compare|השוו|השוואה/.test(normalized)) {
      const selected = properties.filter(property => compare.includes(property.id));
      if (selected.length >= 2) {
        const ordered = [...selected].sort((a, b) => a.price - b.price);
        const lowest = ordered[0]!;
        const answer = t(
          `هذه مقارنة بين ${selected.length} عقارات تجريبية اخترتها. الأقل سعراً في بيانات المثال هو ${l(lowest.title)} بسعر ${money(lowest.price)}. الأسعار والبيانات توضيحية.`,
          `Here are the ${selected.length} sample properties you selected. The lowest sample price is ${l(lowest.title)} at ${money(lowest.price)}. All listing data is illustrative.`,
          `הנה השוואה בין ${selected.length} נכסי הדגמה שבחרתם. המחיר הנמוך בדוגמאות הוא ${l(lowest.title)}: ${money(lowest.price)}. כל נתוני הנכסים להמחשה.`,
        );
        respond(text, answer, selected, true, true);
      } else {
        respond(text, t('للمقارنة، أضف عقارين على الأقل من نتائج البحث باستخدام زر «قارن».','Select at least two properties with the Compare button in search results first.','בחרו לפחות שני נכסים מתוצאות החיפוש באמצעות כפתור ההשוואה.'));
      }
      return;
    }

    if (/مصاريف|تكاليف|expenses|costs|הוצאות|עלויות/.test(normalized)) {
      respond(text, t(
        'اسأل عن الأرنونا ورسوم العمارة والكهرباء والماء والإنترنت. يعرض حاسبة العقار تقديرات قابلة للتعديل، وليست تكاليف مؤكدة أو بيانات سوق.',
        'Ask about municipal tax, building fees, utilities, and internet. The property page has editable estimates; they are not confirmed costs or market data.',
        'שאלו על ארנונה, ועד בית, חשמל, מים ואינטרנט. בדף הנכס יש הערכות לעריכה; אלו אינן עלויות מאומתות או נתוני שוק.',
      ));
      return;
    }

    if (/أفحص|أتأكد|تحقق|check|verify|לבדוק|לוודא/.test(normalized)) {
      respond(text, t(
        'تحقق من هوية المعلن وصلاحيته للتأجير أو البيع، حالة العقار، المصاريف المشمولة، الضوضاء، والمرافق. بيانات هذه المنصة تجريبية ولا تثبت حالة أو ملكية أي عقار.',
        'Verify the advertiser’s authority, property condition, included costs, noise, and amenities. This demo platform does not verify ownership or property condition.',
        'ודאו את סמכות המפרסם, מצב הנכס, העלויות הכלולות, רעש והמתקנים. הפלטפורמה אינה מאמתת בעלות או מצב נכס.',
      ));
      return;
    }

    if (/ناقصة|مفقود|missing|חסר/.test(normalized)) {
      respond(text, t(
        'لا تعرض أمثلة المنصة عنواناً دقيقاً أو إثبات هوية أو توفر مؤكد. اطلب هذه المعلومات مباشرةً، إضافة إلى شروط العقد والرسوم.',
        'These sample listings do not provide an exact address, identity evidence, or confirmed availability. Ask the advertiser directly about those details, contract terms, and fees.',
        'בדוגמאות חסרים כתובת מדויקת, אימות זהות וזמינות מאומתת. בקשו מהמפרסם פרטים אלה, תנאי חוזה ועלויות.',
      ));
      return;
    }

    const parsed = parseRequest(text);
    const intent = Boolean(parsed.operation || parsed.type || parsed.max || parsed.min || parsed.rooms || parsed.neighborhood || parsed.amenities?.length);
    if (!intent) {
      const matchedNeighborhood = neighborhoods.find(n => n.name.some(name => name.length > 2 && normalized.includes(name.toLocaleLowerCase())));
      if (matchedNeighborhood) {
        const listings = properties.filter(p => p.neighborhood === matchedNeighborhood.id);
        respond(text, t(
          `${l(matchedNeighborhood.description)} لدينا ${listings.length} عقارات تجريبية في كتالوج هذا الحي. لا تتوفر بيانات موثوقة عن الخدمات أو المسافات هنا.`,
          `${l(matchedNeighborhood.description)} The demo catalog has ${listings.length} sample listings for this neighborhood. Verified service and distance data is not available here.`,
          `${l(matchedNeighborhood.description)} בקטלוג ההדגמה יש ${listings.length} נכסים בשכונה. אין כאן מידע מאומת על שירותים או מרחקים.`,
        ));
      } else {
        respond(text, t('أستطيع البحث في أمثلة العقارات ومقارنة الخيارات. اذكر نوع العملية والحي والميزانية والغرف أو المرافق التي تهمك.','I can search sample listings and compare options. Tell me the operation, neighborhood, budget, rooms, or amenities you need.','אפשר לחפש בדוגמאות ולהשוות. ציינו עסקה, שכונה, תקציב, חדרים או מתקנים חשובים.'));
      }
      return;
    }

    const next = { ...emptyFilters, ...filters, ...parsed };
    const exactMatches = properties.filter(p =>
      (next.operation === 'all' || p.operation === next.operation) &&
      (next.neighborhood === 'all' || p.neighborhood === next.neighborhood) &&
      (next.type === 'all' || p.type === next.type) &&
      (!next.max || p.price <= next.max) && p.price >= next.min &&
      (!next.rooms || p.rooms >= next.rooms) && next.amenities.every(a => p.amenities.includes(a)),
    );
    const ranked = exactMatches.length ? exactMatches.map(property => ({ property, score: 0, reasons: [] as string[] })) : rankDemoProperties(properties, next);
    const matches = ranked.slice(0, 3).map(item => item.property);
    setFilters(next);
    const answer = exactMatches.length
      ? t(`وجدت ${exactMatches.length} خيارات تجريبية تطابق الشروط المذكورة. سأوضح أسباب المطابقة، لكن التوفر والموقع الدقيق غير مؤكدين.`, `Found ${exactMatches.length} sample matches. I’ll show which filters each one meets; availability and exact location are unverified.`, `נמצאו ${exactMatches.length} התאמות לדוגמה. אציג אילו תנאים כל נכס עומד בהם; הזמינות והמיקום המדויק אינם מאומתים.`)
      : matches.length
        ? t('لم أجد تطابقاً كاملاً. هذه أقرب البدائل في بيانات הדוגמה، مع توضيح ما يطابق طلبك.', 'No exact match. These are the closest options in the sample catalog, with the matching details shown.', 'לא נמצאה התאמה מלאה. אלו החלופות הקרובות ביותר בקטלוג ההדגמה, עם פירוט ההתאמות.')
        : t('لم أجد نتائج في كتالوج الأمثلة. جرّب ميزانية أو حياً أو مرافق أخرى.', 'No results in the sample catalog. Try another budget, neighborhood, or amenity.', 'לא נמצאו תוצאות בקטלוג ההדגמה. נסו תקציב, שכונה או מתקנים אחרים.');
    respond(text, answer, matches, exactMatches.length > 0);
  }

  function reasonsFor(property: (typeof properties)[number]) {
    const reasons: string[] = [];
    if (filters.operation === 'all' || property.operation === filters.operation) reasons.push(t('نوع العملية','Operation','עסקה'));
    if ((!filters.max || property.price <= filters.max) && property.price >= filters.min && (filters.max || filters.min)) reasons.push(t('الميزانية','Budget','תקציב'));
    if (!filters.rooms || property.rooms >= filters.rooms) if (filters.rooms) reasons.push(t('عدد الغرف','Room count','מספר חדרים'));
    if (filters.neighborhood !== 'all' && property.neighborhood === filters.neighborhood) reasons.push(t('الحي','Neighborhood','שכונה'));
    if (filters.type !== 'all' && property.type === filters.type) reasons.push(t('نوع العقار','Property type','סוג נכס'));
    for (const amenity of filters.amenities) if (property.amenities.includes(amenity)) reasons.push(t('مرفق مطلوب','Requested amenity','מתקן מבוקש'));
    return reasons;
  }

  return <>
    <PageHeading title={t('بيت يناسبك، يبدأ بمحادثة','A home that fits starts with a conversation','בית שמתאים מתחיל בשיחה')} subtitle={t('مساعد محلي لبيانات تجريبية · لا يستخدم نموذج ذكاء اصطناعي مباشر','Local demo assistant · No live AI model is connected','עוזר הדגמה מקומי · לא מחובר למודל AI חי')} />
    <div className="container page-body"><div className="chat-layout">
      <aside className="chat-sidebar"><h3>{t('من أين نبدأ؟','Try a prompt','נסו בקשה')}</h3>{suggestions.map(s=><Button key={s} variant="outline" onClick={()=>send(s)}>{s}</Button>)}<p className="demo-note"><Info size={14}/>{t('يعتمد على بيانات العقارات التجريبية فقط','Uses sample listings only','מבוסס על נכסי הדגמה בלבד')}</p></aside>
      <div className="chat-main">
        {messages.length===0&&<div className="chat-welcome"><Sparkles/><h2>{t('أهلاً، شو مواصفات بيتك القادم؟','What should your next home include?','מה חשוב בבית הבא שלכם?')}</h2><p>{t('اذكر الميزانية والحي والغرف والمرافق المطلوبة.','Mention your budget, neighborhood, rooms, and amenities.','ציינו תקציב, שכונה, חדרים ומתקנים.')}</p></div>}
        {messages.map((m,i)=><div key={i} className={`chat-message ${m.user?'user':''}`}>{m.text}</div>)}
        {searched&&results.length>0&&<><h3 className="text-xl mb-3">{comparison?t('مقارنة اختياراتك','Your comparison','ההשוואה שלכם'):exact?t('مطابقات تجريبية','Sample matches','התאמות לדוגמה'):t('أقرب البدائل التجريبية','Closest sample alternatives','החלופות הקרובות בדוגמאות')}</h3>{comparison&&<p className="demo-note mb-3"><ArrowRightLeft size={14}/>{t('مقارنة توضيحية فقط؛ الأسعار ليست مؤشرات سوقية.','Illustrative comparison only; prices are not market indicators.','השוואה להמחשה בלבד; המחירים אינם נתוני שוק.')}</p>}<div className="property-grid">{results.map(property=><div key={property.id}><PropertyCard property={property}/><div className="match-reasons">{(exact?reasonsFor(property):reasonsFor(property).slice(0,3)).map((reason,i)=><span key={`${property.id}-${i}`} className="tag">{reason}</span>)}</div></div>)}</div><Button asChild variant="outline" className="mt-4"><Link to="/compare">{t('فتح صفحة المقارنة','Open comparison page','פתיחת ההשוואה')}<ArrowRightLeft/></Link></Button></>}
        {searched&&results.length===0&&<p className="empty">{t('لم نجد خيارات في بيانات الأمثلة.','No sample options found.','לא נמצאו אפשרויות בדוגמאות.')}</p>}
        <form className="chat-input" onSubmit={e=>{e.preventDefault();send();}}><textarea className="control" aria-label={t('طلبك العقاري','Your property request','בקשת הנכס שלכם')} placeholder={t('اكتب طلبك هنا...','Describe what you’re looking for...','תארו מה אתם מחפשים...')} value={input} onChange={e=>setInput(e.target.value)} /><Button type="submit" disabled={!input.trim()} aria-label={t('إرسال','Send','שליחה')}><Send/></Button></form>
      </div>
    </div></div>
  </>;
}
