import type {Deadline} from "../types"; import {addDays,dayKey} from "./dates";
export function calculateDeadline(mainStory:number|null,played:number,daily:number,remainingOverride:number|null=null,finishBy:string|null=null,now:number=Date.now()):Deadline{
 const known=remainingOverride!=null||(mainStory!=null&&mainStory>0);
 if(!known)return {remaining:0,days:Infinity,finishDate:null,progress:0,requiredDaily:0,onSchedule:true,known:false};
 const remaining=Math.max(0,remainingOverride??((mainStory as number)-played));
 const days=daily>0?remaining/daily:Infinity;
 const finishDate=Number.isFinite(days)?dayKey(addDays(new Date(now),Math.max(0,Math.ceil(days)-1))):null;
 const requiredDaily=finishBy?remaining/Math.max(1,(new Date(finishBy+"T23:59:59").getTime()-now)/86400000):0;
 const progress=mainStory&&mainStory>0?Math.min(100,Math.max(0,((mainStory-remaining)/mainStory)*100)):0;
 return {remaining,days,finishDate,progress,requiredDaily,onSchedule:!finishBy||requiredDaily<=daily,known:true};
}