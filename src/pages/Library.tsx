import {useMemo,useState} from "react"; import {CheckCircle2,Pencil,Search,Star} from "lucide-react";
import type {Ctx} from "../ctx"; import {api} from "../lib/api"; import {calculateDeadline} from "../lib/deadline"; import {defaultFilters,facets,filterGames,lastPlayedMap} from "../lib/library"; import type {Filters,SortKey} from "../lib/library"; import {STATUSES} from "../types"; import type {GameStatus} from "../types"; import {Chips,Cover,Stars} from "../components/ui";
const SORTS:[SortKey,string][]=[["priority","Priority"],["title","Title"],["played","Most played"],["remaining","Shortest remaining"],["rating","Rating"],["added","Recently added"],["recent","Recently played"]];
function Select({value,options,onChange,label}:{value:string;options:string[];onChange:(v:string)=>void;label:string}){const opts=options.includes(value)||value==="All"?options:[...options,value];return <select aria-label={label} value={value} onChange={e=>onChange(e.target.value)}><option value="All">{label}: All</option>{opts.map(o=><option key={o} value={o}>{o}</option>)}</select>}
export function Library({c}:{c:Ctx}){
 const [f,setF]=useState<Filters>(defaultFilters);
 const last=useMemo(()=>lastPlayedMap(c.sessions),[c.sessions]),fac=useMemo(()=>facets(c.games),[c.games]);
 const list=useMemo(()=>filterGames(c.games,f,last),[c.games,f,last]);
 const activeIds=new Set(c.active.map(a=>a.game_id));
 const set=<K extends keyof Filters>(k:K,v:Filters[K])=>setF(p=>({...p,[k]:v}));
 const filtered=f.search.trim()!==""||f.status!=="All"||f.platform!=="All"||f.label!=="All"||f.favorites;
 const raw=(id:number)=>c.raw.find(g=>g.id===id);
 return <>
  <div className="toolbar wrap"><div className="search"><Search size={16}/><input value={f.search} onChange={e=>set("search",e.target.value)} placeholder="Search title, label or platform…"/></div>
   <select aria-label="Status" value={f.status} onChange={e=>set("status",e.target.value as "All"|GameStatus)}><option value="All">Status: All</option>{STATUSES.map(s=><option key={s}>{s}</option>)}</select>
   <Select label="Platform" value={f.platform} options={fac.platforms} onChange={v=>set("platform",v)}/><Select label="Label" value={f.label} options={fac.labels} onChange={v=>set("label",v)}/>
   <select aria-label="Sort" value={f.sort} onChange={e=>set("sort",e.target.value as SortKey)}>{SORTS.map(([k,n])=><option key={k} value={k}>Sort: {n}</option>)}</select>
   <button className={`secondary ${f.favorites?"on":""}`} onClick={()=>set("favorites",!f.favorites)}><Star size={13} fill={f.favorites?"currentColor":"none"}/> Favorites</button>
   {filtered&&<button className="secondary" onClick={()=>setF(defaultFilters)}>Clear filters</button>}
   <span className="muted push">{filtered?`${list.length} of ${c.games.length}`:`${c.games.length}`} games</span></div>
  <div className="library">{list.map(g=>{const d=calculateDeadline(g.main_story_hours,g.played_hours,c.settings.daily_hours,g.remaining_override),r=raw(g.id);
   return <div key={g.id} className="game-row"><Cover game={g} className="row-cover"/><div className="grow"><b>{g.favorite&&<Star size={11} className="fav" fill="currentColor"/>} {g.title}{activeIds.has(g.id)&&<span className="live-dot">LIVE</span>}</b><small>{[g.platform,g.executables.join(", ")||"No executable registered"].filter(Boolean).join(" · ")}</small>{g.labels.length>0&&<div className="chiprow"><Chips items={g.labels} onClick={l=>set("label",l)}/></div>}</div>
    <div className="row-stat"><Stars value={g.rating}/></div><div className="row-stat"><b>{g.main_story_hours?g.main_story_hours+"h":"—"}</b><small>MAIN STORY</small></div><div className="row-stat"><b>{g.played_hours.toFixed(1)}h</b><small>PLAYED</small></div><div className="row-stat"><b>{d.known?d.remaining.toFixed(1)+"h":"—"}</b><small>REMAINING</small></div>
    <span className={`status ${g.status.toLowerCase().replace(/ /g,"-")}`}>{g.status}</span>
    <button className="iconbtn" title={g.favorite?"Remove favorite":"Favorite"} onClick={()=>r&&c.run(()=>api.updateGame({...r,favorite:!r.favorite}))}><Star size={14} fill={g.favorite?"currentColor":"none"}/></button>
    {g.status!=="Completed"&&<button className="iconbtn" title="Mark main story finished" onClick={()=>r&&c.run(()=>api.updateGame({...r,status:"Completed"}),`Finished ${g.title}`)}><CheckCircle2 size={14}/></button>}
    <button className="secondary small" onClick={()=>c.edit(g.id)}><Pencil size={12}/> Edit</button></div>})}</div>
  {!c.games.length&&<div className="empty-card">Your library is waiting. Add a game to begin.</div>}

  {c.games.length>0&&!list.length&&<div className="empty-card">No games match these filters.</div>}
 </>
}