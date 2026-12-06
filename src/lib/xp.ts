import type {Game} from "../types";
export const xpToReach=(level:number)=>50*level*(level-1);
export function levelFromXp(xp:number){let l=1;while(xpToReach(l+1)<=xp)l++;return l}
export const TITLES:[number,string][]=[[1,"Newcomer"],[3,"Adventurer"],[5,"Story Seeker"],[8,"Backlog Slayer"],[12,"Completionist"],[18,"Legend"],[25,"Mythic"]];
export const ACCENTS=[{id:"lime",name:"Lime",color:"#b6f36b",level:1},{id:"teal",name:"Teal",color:"#5eead4",level:3},{id:"violet",name:"Violet",color:"#a78bfa",level:5},{id:"amber",name:"Amber",color:"#fbbf24",level:8},{id:"rose",name:"Rose",color:"#fb7185",level:12},{id:"sky",name:"Sky",color:"#60a5fa",level:18}];
export const titleFor=(level:number)=>[...TITLES].reverse().find(([l])=>level>=l)![1];

export interface Profile{xp:number;level:number;into:number;needed:number;title:string;next:{level:number;title:string}|null;breakdown:{label:string;xp:number}[]}
export function computeProfile(games:Game[],questXp:number):Profile{
 const hours=games.reduce((a,g)=>a+g.played_hours,0);
 const breakdown=[{label:"Hours played",xp:Math.floor(hours*10)},{label:"Stories finished",xp:games.filter(g=>g.status==="Completed").length*250},{label:"Games added",xp:games.length*5},{label:"Quests claimed",xp:questXp}];
 const xp=breakdown.reduce((a,b)=>a+b.xp,0),level=levelFromXp(xp),base=xpToReach(level);
 const next=TITLES.find(([l])=>l>level);
 return {xp,level,into:xp-base,needed:xpToReach(level+1)-base,title:titleFor(level),next:next?{level:next[0],title:next[1]}:null,breakdown};
}