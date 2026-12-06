import type {Game,Session} from "../types"; import {addDays,dayKey,startOfMonth,startOfWeek} from "./dates";
export interface Quest{id:string;kind:"weekly"|"monthly"|"lifetime";title:string;description:string;progress:number;target:number;xp:number;unit:string}
export const MYSTERY_EVERY=7;
const inRange=(iso:string|null,from:Date,to:Date)=>{if(!iso)return false;const t=new Date(iso).getTime();return t>=from.getTime()&&t<to.getTime()};
export function buildQuests(games:Game[],sessions:Session[],now:Date):Quest[]{
 const ws=startOfWeek(now),we=addDays(ws,7),ms=startOfMonth(now),me=new Date(now.getFullYear(),now.getMonth()+1,1);
 const wk=dayKey(ws),mk=`${now.getFullYear()}-${now.getMonth()+1}`;
 const w=sessions.filter(s=>inRange(s.started_at,ws,we)),m=sessions.filter(s=>inRange(s.started_at,ms,me));
 const hrs=(l:Session[])=>l.reduce((a,s)=>a+s.duration_seconds/3600,0);
 const q=(kind:Quest["kind"],key:string,title:string,description:string,progress:number,target:number,xp:number,unit:string):Quest=>({id:`${kind[0]}-${key}-x${xp}`,kind,title,description,progress,target,xp,unit});
 return [
  q("weekly",`${wk}-hours`,"Weekly grind","Play 5 hours this week",hrs(w),5,100,"h"),
  q("weekly",`${wk}-games`,"Variety pack","Play 3 different games this week",new Set(w.map(s=>s.game_id)).size,3,100,"games"),
  q("weekly",`${wk}-days`,"Show up","Play on 4 different days this week",new Set(w.map(s=>dayKey(new Date(s.started_at)))).size,4,150,"days"),
  q("monthly",`${mk}-hours`,"Marathon","Play 20 hours this month",hrs(m),20,300,"h"),
  q("monthly",`${mk}-finish`,"Roll credits","Finish a game this month",games.filter(g=>inRange(g.completed_at,ms,me)).length,1,300,"games"),
  q("monthly",`${mk}-sessions`,"Regular","Log 10 sessions this month",m.length,10,200,"sessions"),
  q("lifetime","finish5","Storyteller","Finish 5 stories",games.filter(g=>g.status==="Completed").length,5,500,"games"),
  q("lifetime","rate5","Critic","Rate 5 games",games.filter(g=>g.rating!=null).length,5,250,"games"),
  q("lifetime","library10","Collector","Add 10 games to your library",games.length,10,250,"games"),
  q("lifetime","hours100","Centurion","Reach 100 hours played",games.reduce((a,g)=>a+g.played_hours,0),100,500,"h"),
 ];

}
export const questDone=(q:Quest)=>q.progress>=q.target;
export function claimedXp(ids:string[]){return ids.reduce((a,id)=>{const m=/-x(\d+)$/.exec(id);return a+(m?Number(m[1]):0)},0)}
export function mystery(ids:string[]){const regular=ids.filter(i=>!i.startsWith("mystery-")).length,used=ids.filter(i=>i.startsWith("mystery-")).length;const earned=Math.floor(regular/MYSTERY_EVERY);return {earned,used,available:Math.max(0,earned-used),nextId:`mystery-${used+1}`,toNext:MYSTERY_EVERY-(regular%MYSTERY_EVERY)}}
export function pickMystery(games:Game[],rand:()=>number=Math.random):Game|null{const pool=games.filter(g=>g.status==="Not Started"||g.status==="On Hold");return pool.length?pool[Math.min(pool.length-1,Math.floor(rand()*pool.length))]:null}