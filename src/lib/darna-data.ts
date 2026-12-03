import living from '@/assets/living.asset.json';
import apartment from '@/assets/apartment.asset.json';
import house from '@/assets/house.asset.json';
import interior from '@/assets/interior.asset.json';
import city from '@/assets/city.asset.json';
export const photos = { living: living.url, apartment: apartment.url, house: house.url, interior: interior.url, city: city.url };
export type Lang = 'ar' | 'en' | 'he';
export type Localized = [string,string,string];
export const local = (value: Localized, lang: Lang) => value[lang === 'ar' ? 0 : lang === 'en' ? 1 : 2];
export type Property = { id:string; title:Localized; neighborhood:string; operation:'rent'|'buy'; price:number; rooms:number; bathrooms:number; area:number; image:string; type:'apartment'|'house'; amenities:string[]; building:string; floor:number };
export const neighborhoods: {id:string;name:Localized;description:Localized;image:string}[] = [
{id:'beit-hanina',name:['بيت حنينا','Beit Hanina','בית חנינא'],description:['حي سكني في شمال القدس يجمع بين الحياة اليومية والطابع العائلي.','A residential neighborhood in northern Jerusalem with a family-oriented character.','שכונת מגורים בצפון ירושלים בעלת אופי משפחתי.'],image:photos.house},
{id:'shuafat',name:['شعفاط','Shuafat','שועפאט'],description:['حي مقدسي بتنوع سكني وحياة مجتمعية نشطة.','A Jerusalem neighborhood with varied housing and an active community.','שכונה ירושלמית עם דיור מגוון וקהילה פעילה.'],image:photos.apartment},
{id:'sheikh-jarrah',name:['الشيخ جراح','Sheikh Jarrah','שייח׳ ג׳ראח'],description:['حي قريب من مركز القدس ذو طابع عمراني تاريخي.','A neighborhood near central Jerusalem with historic architecture.','שכונה סמוכה למרכז ירושלים עם אדריכלות היסטורית.'],image:photos.city},
{id:'mount-olives',name:['الطور','At-Tur','א-טור'],description:['حي على جبل الزيتون يتميز بإطلالاته على القدس.','A neighborhood on the Mount of Olives overlooking Jerusalem.','שכונה בהר הזיתים המשקיפה על ירושלים.'],image:photos.interior},
];
export const properties: Property[] = [
{id:'d1',title:['شقة عصرية مع شرفة واسعة','Modern apartment with a spacious balcony','דירה מודרנית עם מרפסת מרווחת'],neighborhood:'beit-hanina',operation:'rent',price:4800,rooms:3,bathrooms:2,area:120,image:photos.living,type:'apartment',amenities:['elevator','parking','balcony','ac'],building:'b1',floor:2},
{id:'d2',title:['شقة مشرقة بإطلالة مفتوحة','Bright apartment with an open view','דירה מוארת עם נוף פתוח'],neighborhood:'shuafat',operation:'buy',price:1850000,rooms:4,bathrooms:2,area:145,image:photos.apartment,type:'apartment',amenities:['elevator','balcony','ac'],building:'b2',floor:3},
{id:'d3',title:['بيت عائلي مع حديقة خاصة','Family home with a private garden','בית משפחתי עם גינה פרטית'],neighborhood:'sheikh-jarrah',operation:'buy',price:3200000,rooms:5,bathrooms:3,area:210,image:photos.house,type:'house',amenities:['parking','garden','ac','accessible'],building:'b3',floor:0},
{id:'d4',title:['شقة هادئة بتصميم أنيق','Quiet apartment with elegant interiors','דירה שקטה עם עיצוב אלגנטי'],neighborhood:'beit-hanina',operation:'rent',price:4200,rooms:2,bathrooms:1,area:85,image:photos.interior,type:'apartment',amenities:['elevator','parking','furnished'],building:'b1',floor:1},
{id:'d5',title:['شقة واسعة للعائلة','Spacious family apartment','דירה מרווחת למשפחה'],neighborhood:'mount-olives',operation:'rent',price:5700,rooms:4,bathrooms:2,area:135,image:photos.apartment,type:'apartment',amenities:['parking','balcony','ac'],building:'b2',floor:2},
{id:'d6',title:['شقة مميزة بضوء طبيعي','Distinctive light-filled apartment','דירה מיוחדת מלאה באור טבעי'],neighborhood:'shuafat',operation:'rent',price:3500,rooms:2,bathrooms:1,area:75,image:photos.living,type:'apartment',amenities:['ac','furnished'],building:'b2',floor:1},
];
export const amenityNames: Record<string,Localized>={elevator:['مصعد','Elevator','מעלית'],parking:['موقف سيارة','Parking','חניה'],balcony:['شرفة','Balcony','מרפסת'],ac:['تكييف','Air conditioning','מיזוג'],garden:['حديقة','Garden','גינה'],accessible:['إمكانية الوصول','Accessible','נגיש'],furnished:['مفروش','Furnished','מרוהט']};
export type Filters = {operation:string;neighborhood:string;max:number;min:number;rooms:number;type:string;amenities:string[]};
export const emptyFilters:Filters={operation:'all',neighborhood:'all',max:0,min:0,rooms:0,type:'all',amenities:[]};
export function filterProperties(data:Property[], f:Filters){return data.filter(p=>(f.operation==='all'||p.operation===f.operation)&&(f.neighborhood==='all'||p.neighborhood===f.neighborhood)&&(!f.max||p.price<=f.max)&&p.price>=f.min&&(!f.rooms||p.rooms>=f.rooms)&&(f.type==='all'||p.type===f.type)&&f.amenities.every(a=>p.amenities.includes(a)));}
export function parseRequest(text:string):Partial<Filters>{const normalized=text.replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));const budget=normalized.match(/(?:ميزاني\S*|budget|תקציב)\D*(\d[\d,]*)/i);return {operation:/شراء|buy|קני/i.test(text)?'buy':'rent',...(budget?{max:Number(budget[1]?.replaceAll(',',''))}:{}),...(/غرفتين|غرفتان|two|2 rooms|שני/i.test(text)?{rooms:2}:{}),amenities:[...(/مصعد|elevator|מעלית/i.test(text)?['elevator']:[]),...(/موقف|parking|חניה/i.test(text)?['parking']:[])]};}
export function monthlyTotal(costs:number[]){return costs.reduce((a,b)=>a+Math.max(0,Number.isFinite(b)?b:0),0);}
export function metadata(title:string,description:string){return {meta:[{title:`${title} | دارنا`},{name:'description',content:description},{property:'og:title',content:`${title} | دارنا`},{property:'og:description',content:description},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]};}
