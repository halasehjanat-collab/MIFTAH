import {createContext,useContext,useEffect,useState,type ReactNode} from 'react';
import {useNavigate} from '@tanstack/react-router';
import type {User} from '@supabase/supabase-js';
import {supabase} from '@/integrations/supabase/client';
import {local,type Lang,type Localized} from '@/lib/darna-data';
import {toast} from 'sonner';
import {accountHome,readAccountType,readPendingAccountType,takePostAuthRedirect,writePendingAccountType,type AccountType} from '@/lib/darna-account';
type State={lang:Lang;setLang:(l:Lang)=>void;t:(ar:string,en:string,he:string)=>string;l:(v:Localized)=>string;user:User|null;authReady:boolean;accountType:AccountType|null;accountHome:'/dashboard'|'/profile';favorites:string[];toggleFavorite:(id:string)=>Promise<void>;compare:string[];toggleCompare:(id:string)=>void;money:(n:number)=>string};
const Context=createContext<State|null>(null);
const COMPARE_KEY='darna-demo-compare-v1';
function readIds(key:string){try{const value=JSON.parse(localStorage.getItem(key)||'[]') as unknown;return Array.isArray(value)?value.filter((item):item is string=>typeof item==='string'):[]}catch{return[]}}
function writeIds(key:string,ids:string[]){try{localStorage.setItem(key,JSON.stringify(ids))}catch{/* Demo state remains active for this session if storage is disabled. */}}
export function DarnaProvider({children}:{children:ReactNode}){const navigate=useNavigate();const [lang,setLang]=useState<Lang>('ar');const [user,setUser]=useState<User|null>(null);const [authReady,setAuthReady]=useState(false);const [favorites,setFavorites]=useState<string[]>([]);const [compare,setCompare]=useState<string[]>(()=>typeof window==='undefined'?[]:readIds(COMPARE_KEY));const t=(ar:string,en:string,he:string)=>local([ar,en,he],lang);
useEffect(()=>{document.documentElement.lang=lang;document.documentElement.dir=lang==='en'?'ltr':'rtl';},[lang]);
useEffect(()=>{let active=true;supabase.auth.getUser().then(({data})=>{if(active){setUser(data.user);setAuthReady(true);}});const {data:{subscription}}=supabase.auth.onAuthStateChange((event,session)=>{if(['INITIAL_SESSION','SIGNED_IN','SIGNED_OUT','USER_UPDATED'].includes(event))setUser(session?.user??null);});return()=>{active=false;subscription.unsubscribe();};},[]);
useEffect(()=>{if(!user||readAccountType(user.user_metadata))return;const pending=readPendingAccountType();if(!pending)return;void supabase.auth.updateUser({data:{account_type:pending}}).then(({data,error})=>{if(error)return;writePendingAccountType(null);if(data.user)setUser(data.user);});},[user]);
// After signing in or up (password, email link or Google), open the user's own page.
useEffect(()=>{if(!user||!takePostAuthRedirect())return;void navigate({to:accountHome(readAccountType(user.user_metadata)??readPendingAccountType()),replace:true});},[user]);
useEffect(()=>{if(!user){setFavorites([]);return;}supabase.from('favorites').select('property_id').eq('user_id',user.id).limit(200).then(({data,error})=>{if(error)toast.error(t('تعذر تحميل المفضلة','Could not load favorites','טעינת המועדפים נכשלה'));else setFavorites(data?.map(x=>x.property_id)??[]);});},[user]);
async function toggleFavorite(id:string){if(!user){toast(t('سجّل الدخول لحفظ العقارات في المفضلة.','Sign in to save homes to your favourites.','היכנסו כדי לשמור נכסים במועדפים.'),{action:{label:t('تسجيل الدخول','Sign in','כניסה'),onClick:()=>void navigate({to:'/auth'})}});return;}const saved=favorites.includes(id);const result=saved?await supabase.from('favorites').delete().eq('user_id',user.id).eq('property_id',id):await supabase.from('favorites').insert({user_id:user.id,property_id:id});if(result.error){toast.error(t('تعذّر الحفظ','Could not save','השמירה נכשלה'));return;}setFavorites(prev=>saved?prev.filter(x=>x!==id):[...prev,id]);}
function toggleCompare(id:string){if(!compare.includes(id)&&compare.length>=3){toast(t('يمكنك مقارنة ثلاثة عقارات كحد أقصى','You can compare up to three properties','אפשר להשוות עד שלושה נכסים'));return;}const next=compare.includes(id)?compare.filter(x=>x!==id):[...compare,id];setCompare(next);writeIds(COMPARE_KEY,next);}
const accountType=readAccountType(user?.user_metadata);
return <Context.Provider value={{lang,setLang,t,l:v=>local(v,lang),user,authReady,accountType,accountHome:accountHome(accountType),favorites,toggleFavorite,compare,toggleCompare,money:n=>`${new Intl.NumberFormat(lang==='ar'?'ar-EG':lang==='he'?'he-IL':'en-US').format(n)} ₪`}}>{children}</Context.Provider>;}
export function useDarna(){const state=useContext(Context);if(!state)throw new Error('DarnaProvider missing');return state;}
