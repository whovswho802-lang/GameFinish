import type {Deadline} from "../types";
export function calculateDeadline(mainStory:number|null, played:number, daily:number, remainingOverride:number|null=null, finishBy:string|null=null):Deadline {
 const remaining=Math.max(0, remainingOverride ?? ((mainStory ?? 0)-played));
 const days=daily>0?remaining/daily:Infinity;
 const finishDate=Number.isFinite(days)?new Date(Date.now()+days*86400000).toISOString().slice(0,10):null;
 const requiredDaily=finishBy?remaining/Math.max(1,(new Date(finishBy+"T23:59:59").getTime()-Date.now())/86400000):0;
 return {remaining,days,finishDate,progress:mainStory&&mainStory>0?Math.min(100,Math.max(0,((mainStory-remaining)/mainStory)*100)):0,requiredDaily,onSchedule:!finishBy||requiredDaily<=daily};
}