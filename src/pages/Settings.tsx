import {useEffect,useRef,useState} from "react"; import {HardDriveDownload,Upload} from "lucide-react";
import type {Ctx} from "../ctx"; import {api} from "../lib/api"; import {APP_VERSION} from "../lib/defaults"; import type {Settings} from "../types"; import {Toggle} from "../components/ui";

export function SettingsPage({c}:{c:Ctx}){
 const sig=JSON.stringify(c.settings);
 const [draft,setDraft]=useState<Settings>(c.settings),[daily,setDaily]=useState(String(c.settings.daily_hours)),[weekly,setWeekly]=useState(String(c.settings.weekly_hours)),[err,setErr]=useState(""),[pending,setPending]=useState<{name:string;content:string}|null>(null);
 const file=useRef<HTMLInputElement>(null);
 useEffect(()=>{setDraft(c.settings);setDaily(String(c.settings.daily_hours));setWeekly(String(c.settings.weekly_hours))},[sig]);
 const dirty=JSON.stringify({...draft,daily_hours:Number(daily),weekly_hours:Number(weekly)})!==sig;
 async function save(){setErr("");const d=Number(daily),w=Number(weekly);
  if(!daily.trim()||!Number.isFinite(d)||d<0.25||d>24){setErr("Daily hours must be between 0.25 and 24");return}
  if(!weekly.trim()||!Number.isFinite(w)||w<0.25||w>168){setErr("Weekly hours must be between 0.25 and 168");return}
  if(!draft.hotkey.trim()){setErr("Enter a hotkey such as CTRL+SHIFT+G");return}
  const ok=await c.run(()=>api.saveSettings({...draft,daily_hours:d,weekly_hours:w}),"Settings saved");if(!ok)setErr("Could not save — see the message above")}
 async function pick(e:React.ChangeEvent<HTMLInputElement>){const f=e.target.files?.[0];e.target.value="";if(!f)return;try{setPending({name:f.name,content:await f.text()})}catch{c.notify("err","Could not read that file")}}
 return <div className="settings">
  <div className="panel"><h3>Gaming allowance</h3><p className="muted">Used for all main-story deadline calculations.</p>
   <label>Daily gaming hours<input inputMode="decimal" value={daily} onChange={e=>setDaily(e.target.value)}/></label><label>Weekly gaming hours<input inputMode="decimal" value={weekly} onChange={e=>setWeekly(e.target.value)}/></label></div>
  <div className="panel"><h3>Automatic tracking</h3>
   <Toggle label="Detect registered game processes" checked={draft.auto_detection} change={v=>setDraft({...draft,auto_detection:v})}/><Toggle label="Enable gaming overlay" checked={draft.overlay_enabled} change={v=>setDraft({...draft,overlay_enabled:v})}/><Toggle label="Desktop notifications" checked={draft.notifications} change={v=>setDraft({...draft,notifications:v})}/>
   <label>Overlay hotkey<input style={{width:150}} value={draft.hotkey} onChange={e=>setDraft({...draft,hotkey:e.target.value})} placeholder="CTRL+SHIFT+G"/></label>
   <label>Overlay opacity <input type="range" min=".3" max="1" step=".05" value={draft.overlay_opacity} onChange={e=>setDraft({...draft,overlay_opacity:Number(e.target.value)})}/></label></div>
  <div className="panel wide2"><div className="inline">{err&&<span className="form-error flat">{err}</span>}<span className="grow"/>{dirty&&<span className="muted">Unsaved changes</span>}<button className="addbtn" disabled={!dirty} onClick={save}>Save settings</button></div></div>
  <div className="panel"><h3>Online game details (RAWG)</h3><p className="muted">Paste a free RAWG API key to auto-fill cover art, title and playtime when adding a game. The key is stored locally and never sent anywhere except RAWG.</p><label>RAWG API key<input value={draft.rawg_key} onChange={e=>setDraft({...draft,rawg_key:e.target.value})} placeholder="paste key from rawg.io/apidocs"/></label><p className="muted">Get a free key at <b>rawg.io/apidocs</b>. Leave blank to disable online lookup.</p></div>
  <div className="panel"><h3>Backup & restore</h3><p className="muted">Your library, sessions, quest claims and settings stay in a local database. Backups are saved to your Downloads folder.</p>
   <div className="stackbtn"><button className="secondary" onClick={()=>c.run(async()=>{c.notify("ok",`Backup saved: ${await api.exportJson()}`)})}><HardDriveDownload size={15}/> Export backup (JSON)</button><button className="secondary" onClick={()=>c.run(async()=>{c.notify("ok",`Database snapshot saved: ${await api.exportDb()}`)})}><HardDriveDownload size={15}/> Export raw database</button><button className="secondary" onClick={()=>file.current?.click()}><Upload size={15}/> Import backup (JSON)…</button><input ref={file} type="file" accept=".json,application/json" hidden onChange={pick}/></div>
   {pending&&<div className="confirm"><b>Replace all current data with “{pending.name}”?</b><span className="muted">Games, sessions and quest claims will be overwritten. Export a backup first if unsure.</span><div className="inline"><button className="danger" onClick={async()=>{const p=pending;setPending(null);await c.run(async()=>{c.notify("ok",`Imported ${await api.importJson(p.content)} games`)})}}>Yes, replace</button><button className="secondary" onClick={()=>setPending(null)}>Cancel</button></div></div>}</div>
  <div className="panel"><h3>About</h3><p className="muted">GameFinish v{APP_VERSION}. Everything is stored locally — nothing leaves your computer. Process detection never injects into games.</p></div>
 </div>
}
