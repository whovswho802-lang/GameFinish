import {useCallback,useEffect,useMemo,useState} from "react"; import {listen} from "@tauri-apps/api/event";
import {CalendarDays,ChartNoAxesCombined,Gamepad2,LayoutDashboard,Library as LibraryIcon,Plus,RefreshCw,Settings as SettingsIcon,Target,Trophy,User} from "lucide-react";
import {api,errMsg} from "./lib/api"; import {APP_VERSION,defaultSettings} from "./lib/defaults"; import type {Ctx,Tab} from "./ctx"; import type {ActiveGame,Claim,Game,Session,Settings} from "./types"; import {facets} from "./lib/library";
import GameForm from "./components/GameForm"; import {Overview} from "./pages/Overview"; import {Library} from "./pages/Library"; import {CalendarPage} from "./pages/Calendar"; import {Quests} from "./pages/Quests"; import {Profile} from "./pages/Profile"; import {Insight} from "./pages/Insight"; import {SettingsPage} from "./pages/Settings";
interface Data{games:Game[];sessions:Session[];settings:Settings;claims:Claim[];active:ActiveGame[]}
const empty:Data={games:[],sessions:[],settings:defaultSettings,claims:[],active:[]};
const NAV:[Tab,typeof Gamepad2][]=[["Overview",LayoutDashboard],["Library",LibraryIcon],["Calendar",CalendarDays],["Quests",Trophy],["Profile",User],["Insight",ChartNoAxesCombined],["Settings",SettingsIcon]];
export default function App(){
 const [tab,setTab]=useState<Tab>("Overview"),[data,setData]=useState<Data>(empty),[loading,setLoading]=useState(true),[offline,setOffline]=useState(false),[now,setNow]=useState(Date.now()),[toast,setToast]=useState<{kind:"ok"|"err";text:string}|null>(null),[form,setForm]=useState<{id:number|null}|null>(null);
 const notify=useCallback((kind:"ok"|"err",text:string)=>setToast({kind,text}),[]);
 useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(null),toast.kind==="err"?8000:5000);return()=>clearTimeout(t)},[toast]);
 const refresh=useCallback(async()=>{try{const [games,sessions,settings,claims,active]=await Promise.all([api.games(),api.sessions(),api.settings(),api.claims(),api.active()]);setData({games,sessions,settings,claims,active});setOffline(false)}catch(e){console.error(e);setOffline(true)}finally{setNow(Date.now());setLoading(false)}},[]);
 useEffect(()=>{let dead=false;const un:(()=>void)[]=[];refresh();const t=setInterval(refresh,3000);for(const ev of ["game-session-started","game-session-ended"])listen(ev,()=>{refresh()}).then(u=>{if(dead)u();else un.push(u)}).catch(()=>{});return()=>{dead=true;clearInterval(t);un.forEach(u=>u())}},[refresh]);
 const run=useCallback(async(fn:()=>Promise<unknown>,ok?:string)=>{try{await fn();await refresh();if(ok)notify("ok",ok);return true}catch(e){notify("err",errMsg(e));return false}},[refresh,notify]);
 const games=useMemo(()=>{const st=new Map(data.active.map(a=>[a.game_id,a.started_at]));return data.games.map(g=>{const s=st.get(g.id);return s?{...g,played_hours:g.played_hours+Math.max(0,(now-new Date(s).getTime())/3600000)}:g})},[data.games,data.active,now]);
 const ctx:Ctx={games,raw:data.games,sessions:data.sessions,settings:data.settings,claims:data.claims,active:data.active,now,add:()=>setForm({id:null}),edit:id=>setForm({id}),run,notify,go:setTab,refresh};
 const editing=form&&form.id!==null?data.games.find(g=>g.id===form.id)??null:null,titles=useMemo(()=>new Map(data.games.map(g=>[g.id,g.title])),[data.games]);
 return <div className="shell"><aside className="sidebar"><div className="brand"><div className="brandmark"><Gamepad2 size={21}/></div><div><b>GAMEFINISH</b><small>STORY TRACKER</small></div></div><div className="navlabel">WORKSPACE</div>
  {NAV.map(([name,Icon])=><button key={name} onClick={()=>setTab(name)} className={`navitem ${tab===name?"active":""}`}><Icon size={17}/>{name}{name==="Library"&&<span className="count">{data.games.length}</span>}</button>)}
  <div className="sidebar-bottom"><div className="local-pill"><span/> LOCAL DATABASE <b>{offline?"OFF":"ON"}</b></div><small>GAMEFINISH v{APP_VERSION}</small></div></aside>
  <main className="main"><header className="topbar"><div><div className="eyebrow">YOUR GAMING JOURNEY</div><h1>{tab}</h1></div><div className="top-actions"><div className="target-chip"><Target size={15}/><span>Daily target</span><b>{data.settings.daily_hours}h</b></div><button className="iconbtn" onClick={()=>refresh()} aria-label="Refresh"><RefreshCw size={17}/></button><button className="addbtn" onClick={ctx.add}><Plus size={16}/> Add game</button></div></header>
   {toast&&<div className={`notice ${toast.kind}`}>{toast.text}<button onClick={()=>setToast(null)} aria-label="Dismiss">×</button></div>}
   {offline&&<div className="notice err">Can’t reach the GameFinish desktop runtime, so no data is loaded. Open the installed app, or run <code>npm run tauri dev</code>.</div>}
   {loading?<div className="empty">Loading your local gaming library…</div>:<>
    {tab==="Overview"&&<Overview c={ctx}/>}{tab==="Library"&&<Library c={ctx}/>}{tab==="Calendar"&&<CalendarPage c={ctx}/>}{tab==="Quests"&&<Quests c={ctx}/>}{tab==="Profile"&&<Profile c={ctx}/>}{tab==="Insight"&&<Insight c={ctx}/>}{tab==="Settings"&&<SettingsPage c={ctx}/>}</>}
  </main>
  {form&&(form.id===null||editing)&&<GameForm key={form.id??"new"} game={editing} sessions={data.sessions} titles={titles} knownLabels={facets(data.games).labels} onClose={()=>setForm(null)} onChanged={refresh} onSaved={msg=>{setForm(null);refresh();notify("ok",msg)}}/>}
 </div>
}