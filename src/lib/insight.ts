import type {Game,Session} from "../types"; import {addDays,dayKey} from "./dates";
const hrs=(s:Session)=>s.duration_seconds/3600;
export const WEEKDAYS=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
export function dailyHours(sessions:Session[],days:number,now:Date){return Array.from({length:days},(_,i)=>{const d=addDays(now,i-(days-1)),k=dayKey(d);return {key:k,label:days<=7?d.toLocaleDateString("en",{weekday:"short"}):`${d.getDate()}/${d.getMonth()+1}`,hours:+sessions.filter(s=>dayKey(new Date(s.started_at))===k).reduce((a,s)=>a+hrs(s),0).toFixed(2)}})}
export function weekdayHours(sessions:Session[]){const out=WEEKDAYS.map(day=>({day,hours:0}));for(const s of sessions)out[(new Date(s.started_at).getDay()+6)%7].hours+=hrs(s);return out.map(o=>({...o,hours:+o.hours.toFixed(2)}))}
export function startHourCounts(sessions:Session[]){const out=Array.from({length:24},(_,h)=>({hour:h,sessions:0}));for(const s of sessions)out[new Date(s.started_at).getHours()].sessions++;return out}
export function breakdown(games:Game[],keys:(g:Game)=>string[]){const m=new Map<string,number>();for(const g of games)for(const k of keys(g))m.set(k,(m.get(k)||0)+g.played_hours);return [...m].map(([name,hours])=>({name,hours:+hours.toFixed(2)})).filter(x=>x.hours>0).sort((a,b)=>b.hours-a.hours)}
export const byPlatform=(g:Game[])=>breakdown(g,x=>[x.platform||"Unspecified"]);
export const byLabel=(g:Game[])=>breakdown(g,x=>x.labels);
export const topGames=(games:Game[],n=8)=>[...games].filter(g=>g.played_hours>0).sort((a,b)=>b.played_hours-a.played_hours).slice(0,n).map(g=>({name:g.title,hours:+g.played_hours.toFixed(2)}));
export function median(v:number[]){if(!v.length)return 0;const s=[...v].sort((a,b)=>a-b),m=Math.floor(s.length/2);return s.length%2?s[m]:(s[m-1]+s[m])/2}
export function streaks(sessions:Session[],now:Date){const days=new Set(sessions.map(s=>dayKey(new Date(s.started_at))));let cur=0,d=new Date(now);if(!days.has(dayKey(d)))d=addDays(d,-1);while(days.has(dayKey(d))){cur++;d=addDays(d,-1)}
 const sorted=[...days].sort();let best=0,run=0,prev:Date|null=null;for(const k of sorted){const [y,m,dd]=k.split("-").map(Number),dt=new Date(y,m-1,dd);run=prev&&dayKey(addDays(prev,1))===k?run+1:1;best=Math.max(best,run);prev=dt}return {current:cur,longest:best}}
export function summary(games:Game[],sessions:Session[],daily:number){
 const played=games.filter(g=>g.played_hours>0),done=games.filter(g=>g.status==="Completed");
 const pending=games.filter(g=>g.status!=="Completed"&&g.main_story_hours&&g.main_story_hours>0);
 const backlogHours=pending.reduce((a,g)=>a+Math.max(0,g.remaining_override??(g.main_story_hours as number)-g.played_hours),0);
 const total=games.reduce((a,g)=>a+g.played_hours,0),done_s=sessions.filter(s=>s.ended_at);
 return {total,sessions:done_s.length,avgSessionMin:done_s.length?done_s.reduce((a,s)=>a+s.duration_seconds,0)/done_s.length/60:0,longestSessionH:done_s.reduce((a,s)=>Math.max(a,hrs(s)),0),medianGameH:median(played.map(g=>g.played_hours)),completionRate:games.length?done.length/games.length*100:0,backlogHours,backlogDays:daily>0?backlogHours/daily:Infinity,rated:games.filter(g=>g.rating!=null).length,avgRating:games.filter(g=>g.rating!=null).reduce((a,g,_,l)=>a+(g.rating as number)/l.length,0)};
}