import {useEffect,useState} from "react"; import {api} from "../lib/api"; import {calculateDeadline} from "../lib/deadline"; import {defaultSettings} from "../lib/defaults"; import type {ActiveGame,Game,Settings} from "../types";
const clock=(s:number)=>{const t=Math.floor(s);return `${String(Math.floor(t/3600)).padStart(2,"0")}:${String(Math.floor(t%3600/60)).padStart(2,"0")}:${String(t%60).padStart(2,"0")}`};
export default function Overlay(){
 const [games,setGames]=useState<Game[]>([]),[active,setActive]=useState<ActiveGame[]>([]),[settings,setSettings]=useState<Settings>(defaultSettings),[now,setNow]=useState(Date.now());
 useEffect(()=>{let dead=false;const load=async()=>{try{const [g,a,s]=await Promise.all([api.games(),api.active(),api.settings()]);if(!dead){setGames(g);setActive(a);setSettings(s)}}catch{/* not running inside the desktop runtime */}};load();const t=setInterval(load,2000),k=setInterval(()=>setNow(Date.now()),1000);return()=>{dead=true;clearInterval(t);clearInterval(k)}},[]);
 const cur=active[0],g=cur?games.find(x=>x.id===cur.game_id):undefined,session=cur?Math.max(0,(now-new Date(cur.started_at).getTime())/1000):0,played=g?g.played_hours+session/3600:0;
 const d=g?calculateDeadline(g.main_story_hours,played,settings.daily_hours,g.remaining_override):null;
 return <div className="overlay-shell" style={{opacity:settings.overlay_opacity}}>
  <div className="overlay-top"><span><i/> GAMEFINISH LIVE</span><span>{g?"TRACKING":"IDLE"}</span></div>
  {g&&d?<><div className="overlay-game">{g.title}</div><div className="overlay-grid">
   <div><small>THIS SESSION</small><b>{clock(session)}</b></div><div><small>PLAYED</small><b>{played.toFixed(1)}h</b></div>

   <div><small>REMAINING</small><b>{d.known?`${d.remaining.toFixed(1)}h`:"—"}</b></div><div><small>FINISH DATE</small><b>{d.finishDate??"—"}</b></div>
  </div><div className="overlay-progress"><i style={{width:d.progress+"%"}}/></div><div className="overlay-foot"><span>{d.known?`${d.progress.toFixed(0)}% estimated progress`:"No main-story estimate"}</span><span>DAILY TARGET {settings.daily_hours}h</span></div></>:<div className="overlay-idle">No registered game detected</div>}
 </div>
}