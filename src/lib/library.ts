import type {Game,GameStatus,Session} from "../types"; import {calculateDeadline} from "./deadline";
export type SortKey="priority"|"title"|"played"|"remaining"|"rating"|"added"|"recent";
export interface Filters{search:string;status:"All"|GameStatus;platform:string;label:string;favorites:boolean;sort:SortKey}

export const defaultFilters:Filters={search:"",status:"All",platform:"All",label:"All",favorites:false,sort:"priority"};
export function lastPlayedMap(sessions:Session[]){const m=new Map<number,number>();for(const s of sessions){const t=new Date(s.started_at).getTime();if(t>(m.get(s.game_id)??0))m.set(s.game_id,t)}return m}
export function filterGames(games:Game[],f:Filters,last:Map<number,number>=new Map()){
 const q=f.search.trim().toLowerCase();
 const list=games.filter(g=>(!q||g.title.toLowerCase().includes(q)||g.labels.some(l=>l.toLowerCase().includes(q))||g.platform.toLowerCase().includes(q))&&(f.status==="All"||g.status===f.status)&&(f.platform==="All"||(g.platform||"Unspecified")===f.platform)&&(f.label==="All"||g.labels.includes(f.label))&&(!f.favorites||g.favorite));
 const rem=(g:Game)=>{const d=calculateDeadline(g.main_story_hours,g.played_hours,1,g.remaining_override);return d.known?d.remaining:Infinity};
 const t=(a:Game,b:Game)=>a.title.localeCompare(b.title,undefined,{sensitivity:"base"});
 const cmp:Record<SortKey,(a:Game,b:Game)=>number>={priority:(a,b)=>a.priority-b.priority||t(a,b),title:t,played:(a,b)=>b.played_hours-a.played_hours||t(a,b),remaining:(a,b)=>(rem(a)===rem(b)?0:rem(a)<rem(b)?-1:1)||t(a,b),rating:(a,b)=>(b.rating??0)-(a.rating??0)||t(a,b),added:(a,b)=>(b.added_at||"").localeCompare(a.added_at||"")||t(a,b),recent:(a,b)=>(last.get(b.id)??0)-(last.get(a.id)??0)||t(a,b)};
 return [...list].sort(cmp[f.sort]);
}
export function facets(games:Game[]){const l=new Map<string,number>(),p=new Set<string>();for(const g of games){p.add(g.platform||"Unspecified");for(const x of g.labels)l.set(x,(l.get(x)||0)+1)}return {labels:[...l].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).map(x=>x[0]),platforms:[...p].sort()}}