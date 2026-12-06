import {useRef,useState} from "react"; import {FolderOpen,Trash2} from "lucide-react";
import {api,errMsg} from "../lib/api"; import {pad} from "../lib/dates"; import {PLATFORMS,STATUSES} from "../types"; import type {Game,GameStatus,Session} from "../types"; import {Modal,Stars} from "./ui";
const numStr=(n:number|null)=>n==null?"":String(n);

function parseHours(s:string,name:string):number|null{const t=s.trim();if(!t)return null;const n=Number(t);if(!Number.isFinite(n)||n<0||n>10000)throw new Error(`${name} must be a number between 0 and 10000`);return n}
const parseExes=(s:string)=>s.split(/[,;\n]/).map(x=>x.trim()).filter(Boolean);
export default function GameForm({game,sessions,titles,knownLabels,onClose,onSaved,onChanged}:{game:Game|null;sessions:Session[];titles:Map<number,string>;knownLabels:string[];onClose:()=>void;onSaved:(msg:string)=>void;onChanged:()=>Promise<void>}){
 const [title,setTitle]=useState(game?.title??""),[platform,setPlatform]=useState(game?.platform??""),[status,setStatus]=useState<GameStatus>(game?.status??"Not Started"),[priority,setPriority]=useState(game?.priority??3);
 const [rating,setRating]=useState<number|null>(game?.rating??null),[favorite,setFavorite]=useState(game?.favorite??false),[labels,setLabels]=useState<string[]>(game?.labels??[]),[labelText,setLabelText]=useState("");
 const [exeText,setExeText]=useState((game?.executables??[]).join(", ")),[main,setMain]=useState(numStr(game?.main_story_hours??null)),[extras,setExtras]=useState(numStr(game?.main_extras_hours??null)),[comp,setComp]=useState(numStr(game?.completionist_hours??null));
 const [remaining,setRemaining]=useState(numStr(game?.remaining_override??null)),[target,setTarget]=useState(game?.preferred_finish??""),[cover,setCover]=useState(game?.cover_url??""),[notes,setNotes]=useState(game?.notes??"");
 const [played,setPlayed]=useState(String(+(game?.played_hours??0).toFixed(2))),[playedBase,setPlayedBase]=useState(game?.played_hours??0);
 const now=new Date(),[sDate,setSDate]=useState(`${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}`),[sTime,setSTime]=useState(`${pad(now.getHours())}:${pad(now.getMinutes())}`),[sMin,setSMin]=useState("60");
 const [err,setErr]=useState(""),[busy,setBusy]=useState(false),[confirmDel,setConfirmDel]=useState(false);
 const file=useRef<HTMLInputElement>(null); const mine=game?sessions.filter(s=>s.game_id===game.id).slice(0,12):[];
 function addLabels(raw:string){const add=raw.split(",").map(x=>x.trim()).filter(Boolean);if(!add.length)return labels;const next=[...labels];for(const a of add)if(!next.some(x=>x.toLowerCase()===a.toLowerCase()))next.push(a);setLabels(next);setLabelText("");return next}
 function browse(e:React.ChangeEvent<HTMLInputElement>){const f=e.target.files?.[0];e.target.value="";if(!f)return;const name=f.name.toLowerCase();const cur=parseExes(exeText);if(!cur.includes(name))cur.push(name);setExeText(cur.join(", "));if(!title.trim())setTitle(f.name.replace(/\.exe$/i,"").replace(/[_-]+/g," ").trim())}
 async function save(){setErr("");setBusy(true);try{
  if(!title.trim())throw new Error("Title is required");
  const base={title:title.trim(),executables:parseExes(exeText),platform,labels:addLabels(labelText),rating,favorite,priority,status,notes,cover_url:cover.trim()||null,preferred_finish:target||null,main_story_hours:parseHours(main,"Main story hours"),main_extras_hours:parseHours(extras,"Main + extras hours"),completionist_hours:parseHours(comp,"Completionist hours")};
  const pv=parseHours(played,"Played hours")??0;
  if(game){await api.updateGame({...game,...base,remaining_override:parseHours(remaining,"Remaining hours")});if(Math.abs(pv-playedBase)>0.005)await api.adjustPlayed(game.id,pv);onSaved(`Saved ${base.title}`)}
  else{await api.addGame({...base,played_hours:pv});onSaved(`Added ${base.title}`)}
 }catch(e){setErr(errMsg(e))}finally{setBusy(false)}}
 async function logSession(){if(!game)return;setErr("");try{const min=Number(sMin);if(!Number.isFinite(min)||min<1||min>1440)throw new Error("Minutes must be between 1 and 1440");const start=new Date(`${sDate}T${sTime}`);if(Number.isNaN(start.getTime()))throw new Error("Pick a valid date and time");await api.addSession(game.id,start.toISOString(),Math.round(min*60));const add=Math.round(min*60)/3600;setPlayedBase(b=>b+add);setPlayed(p=>String(+((Number(p)||0)+add).toFixed(2)));await onChanged()}catch(e){setErr(errMsg(e))}}
 async function removeSession(s:Session){setErr("");try{await api.deleteSession(s.id);const sub=s.duration_seconds/3600;setPlayedBase(b=>Math.max(0,b-sub));setPlayed(p=>String(+Math.max(0,(Number(p)||0)-sub).toFixed(2)));await onChanged()}catch(e){setErr(errMsg(e))}}
 async function remove(){if(!game)return;setBusy(true);try{await api.deleteGame(game.id);onSaved(`Deleted ${game.title}`)}catch(e){setErr(errMsg(e));setBusy(false)}}
 const L=(t:string,c:React.ReactNode,span?:boolean)=><label className={`f ${span?"span2":""}`}><span>{t}</span>{c}</label>;
 return <Modal wide title={game?"Edit game":"Add a game"} eyebrow={game?"GAME DETAILS":"EXPAND YOUR LIBRARY"} onClose={onClose}>
  <div className="form-grid">
   {L("Title",<input autoFocus value={title} maxLength={200} onChange={e=>setTitle(e.target.value)} placeholder="e.g. Elden Ring"/>,true)}
   {L("Platform",<select value={platform} onChange={e=>setPlatform(e.target.value)}><option value="">Unspecified</option>{platform&&!(PLATFORMS as readonly string[]).includes(platform)&&<option value={platform}>{platform}</option>}{PLATFORMS.map(p=><option key={p}>{p}</option>)}</select>)}
   {L("Status",<select value={status} onChange={e=>setStatus(e.target.value as GameStatus)}>{STATUSES.map(s=><option key={s}>{s}</option>)}</select>)}
   {L("Priority (1 = first)",<select value={priority} onChange={e=>setPriority(Number(e.target.value))}>{[1,2,3,4,5].map(p=><option key={p} value={p}>{p}</option>)}</select>)}
   <div className="f"><span>Rating</span><div className="inline"><Stars value={rating} onChange={setRating} size={18}/><label className="check"><input type="checkbox" checked={favorite} onChange={e=>setFavorite(e.target.checked)}/> Favorite</label></div></div>
   <div className="f span2"><span>Labels</span><div className="chips-edit">{labels.map(l=><span key={l} className="chip removable" onClick={()=>setLabels(labels.filter(x=>x!==l))} title="Remove">{l} ×</span>)}<input list="known-labels" value={labelText} placeholder="Type a label, press Enter" onChange={e=>setLabelText(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"||e.key===","){e.preventDefault();addLabels(labelText)}}} onBlur={()=>addLabels(labelText)}/><datalist id="known-labels">{knownLabels.map(l=><option key={l} value={l}/>)}</datalist></div></div>

   {L("Main story (h)",<input inputMode="decimal" value={main} onChange={e=>setMain(e.target.value)} placeholder="unknown"/>)}
   {L("Main + extras (h)",<input inputMode="decimal" value={extras} onChange={e=>setExtras(e.target.value)} placeholder="optional"/>)}
   {L("Completionist (h)",<input inputMode="decimal" value={comp} onChange={e=>setComp(e.target.value)} placeholder="optional"/>)}
   {L("Target finish date",<input type="date" value={target} onChange={e=>setTarget(e.target.value)}/>)}
   {L(game?"Played hours (correct only if wrong)":"Hours already played",<input inputMode="decimal" value={played} onChange={e=>setPlayed(e.target.value)}/>)}
   {game&&L("Remaining story hours (override)",<input inputMode="decimal" value={remaining} onChange={e=>setRemaining(e.target.value)} placeholder="automatic"/>)}
   <div className="f span2"><span>Game executables (for automatic tracking)</span><div className="inline"><input className="grow" value={exeText} onChange={e=>setExeText(e.target.value)} placeholder="eldenring.exe, launcher.exe"/><button type="button" className="secondary" onClick={()=>file.current?.click()}><FolderOpen size={14}/> Browse .exe…</button><input ref={file} type="file" accept=".exe" hidden onChange={browse}/></div></div>
   {L("Cover image URL",<input value={cover} onChange={e=>setCover(e.target.value)} placeholder="https://…"/>,true)}
   {L("Notes",<textarea rows={3} value={notes} maxLength={5000} onChange={e=>setNotes(e.target.value)} placeholder="Where you left off, goals, thoughts…"/>,true)}
  </div>
  {game&&<div className="sessions-box"><div className="eyebrow">LOG A SESSION MANUALLY</div><div className="inline wrap"><input type="date" value={sDate} onChange={e=>setSDate(e.target.value)}/><input type="time" value={sTime} onChange={e=>setSTime(e.target.value)}/><input className="narrow" inputMode="numeric" value={sMin} onChange={e=>setSMin(e.target.value)} aria-label="Minutes"/><span className="muted">minutes</span><button type="button" className="secondary" onClick={logSession}>Add session</button></div>
   {mine.length>0&&<div className="session-list">{mine.map(s=><div key={s.id}><span>{new Date(s.started_at).toLocaleString()}</span><b>{s.ended_at?`${Math.round(s.duration_seconds/60)} min`:"running…"}</b>{s.ended_at&&<button type="button" className="iconbtn tiny" onClick={()=>removeSession(s)} aria-label="Delete session"><Trash2 size={12}/></button>}</div>)}</div>}</div>}
  {err&&<div className="form-error">{err}</div>}
  <div className="form-actions">
   {game&&(confirmDel?<><span className="muted">Delete “{titles.get(game.id)??game.title}” and its sessions?</span><button type="button" className="danger" disabled={busy} onClick={remove}>Yes, delete</button><button type="button" className="secondary" onClick={()=>setConfirmDel(false)}>Keep</button></>:<button type="button" className="danger ghost" onClick={()=>setConfirmDel(true)}><Trash2 size={13}/> Delete</button>)}
   <span className="grow"/><button type="button" className="secondary" onClick={onClose}>Cancel</button><button type="button" className="addbtn" disabled={busy} onClick={save}>{game?"Save changes":"Add game"}</button>
  </div>
 </Modal>
}