import {createContext,useContext,useEffect,useState,type ReactNode} from 'react';
import type {User} from '@supabase/supabase-js';
import {supabase} from '@/integrations/supabase/client';
import {local,type Lang,type Localized} from '@/lib/darna-data';
import {toast} from 'sonner';
type State={lang:Lang;setLang:(l:Lang)=>void;t:(ar:string,en:string,he:string)=>string;l:(v:Localized)=>string;user:User|null;favorites:string[];toggleFavorite:(id:string)=>Promise<void>;compare:string[];toggleCompare:(id:string)=>void;money:(n:number)=>string};
const Context=createContext<State|null>(null);
export function DarnaProvider({children}:{children:ReactNode}){const [lang,setLang]=useState<Lang>('ar');const [user,setUser]=useState<User|null>(null);const [favorites,setFavorites]=useState<string[]>([]);const [compare,setCompare]=useState<string[]>([]);const t=(ar:string,en:string,he:string)=>local([ar,en,he],lang);
useEffect(()=>{document.documentElement.lang=lang;document.documentElement.dir=lang==='en'?'ltr':'rtl';},[lang]);
useEffect(()=>{let active=true;supabase.auth.getUser().then(({data})=>{if(active)setUser(data.user)});const {data:{subscription}}=supabase.auth.onAuthStateChange((event,session)=>{if(['INITIAL_SESSION','SIGNED_IN','SIGNED_OUT','USER_UPDATED'].includes(event))setUser(session?.user??null);});return()=>{active=false;subscription.unsubscribe();};},[]);
useEffect(()=>{if(!user){setFavorites([]);return;}supabase.from('favorites').select('property_id').eq('user_id',user.id).limit(200).then(({data,error})=>{if(error)toast.error(t('تعذر تحميل المفضلة','Could not load favorites','טעינת המועדפים נכשלה'));else setFavorites(data?.map(x=>x.property_id)??[]);});},[user]);
async function toggleFavorite(id:string){if(!user){setFavorites(prev=>prev.includes(id)?prev.filter(x=>x!==id):[...prev,id]);toast(t('تم تحديث المفضلة لهذه الجلسة فقط. سجّل الدخول لحفظها.','Updated for this session only. Sign in to save permanently.','עודכן לפגישה זו בלבד. היכנסו לשמירה קבועה.'));return;}const saved=favorites.includes(id);const result=saved?await supabase.from('favorites').delete().eq('user_id',user.id).eq('property_id',id):await supabase.from('favorites').insert({user_id:user.id,property_id:id});if(result.error){toast.error(t('تعذّر الحفظ','Could not save','השמירה נכשלה'));return;}setFavorites(prev=>saved?prev.filter(x=>x!==id):[...prev,id]);}
function toggleCompare(id:string){setCompare(prev=>prev.includes(id)?prev.filter(x=>x!==id):prev.length<3?[...prev,id]:prev);}
return <Context.Provider value={{lang,setLang,t,l:v=>local(v,lang),user,favorites,toggleFavorite,compare,toggleCompare,money:n=>`${new Intl.NumberFormat(lang==='ar'?'ar-EG':lang==='he'?'he-IL':'en-US').format(n)} ₪`}}>{children}</Context.Provider>;}
export function useDarna(){const state=useContext(Context);if(!state)throw new Error('DarnaProvider missing');return state;}
