import {describe,it,expect} from "vitest";
import type {Game,Session} from "../types";
import {calculateDeadline} from "./deadline";
import {levelFromXp,xpToReach,computeProfile,titleFor} from "./xp";
import {buildQuests,claimedXp,mystery,pickMystery,questDone} from "./quests";
import {dailyHours,weekdayHours,startHourCounts,streaks,median,byPlatform,byLabel,topGames,summary} from "./insight";
import {filterGames,defaultFilters,facets,lastPlayedMap} from "./library";

const g=(o:Partial<Game>={}):Game=>({id:1,title:"G",executables:[],main_story_hours:null,main_extras_hours:null,completionist_hours:null,played_hours:0,priority:3,status:"Not Started",cover_url:null,preferred_finish:null,remaining_override:null,platform:"",labels:[],rating:null,notes:"",favorite:false,added_at:null,completed_at:null,...o});
const s=(id:number,game_id:number,when:Date,hours:number):Session=>({id,game_id,started_at:when.toISOString(),ended_at:new Date(when.getTime()+hours*3600000).toISOString(),duration_seconds:Math.round(hours*3600)});
const NOW=new Date(2026,11,9,12,0,0); // Wednesday 2026-12-09

describe("deadline",()=>{
 const now=new Date(2026,11,6,12).getTime();
 it("computes remaining, progress and finish date",()=>{const d=calculateDeadline(10,4,2,null,null,now);expect(d.known).toBe(true);expect(d.remaining).toBe(6);expect(d.progress).toBe(40);expect(d.finishDate).toBe("2026-12-08")});
 it("unknown estimate is not reported as finished",()=>{const d=calculateDeadline(null,5,2,null,null,now);expect(d.known).toBe(false);expect(d.finishDate).toBeNull();const z=calculateDeadline(0,5,2,null,null,now);expect(z.known).toBe(false)});
 it("override wins and overplaying clamps to zero",()=>{expect(calculateDeadline(10,4,2,1,null,now).finishDate).toBe("2026-12-06");const o=calculateDeadline(10,12,2,null,null,now);expect(o.remaining).toBe(0);expect(o.progress).toBe(100);expect(o.finishDate).toBe("2026-12-06")});
 it("zero daily hours gives no finish date",()=>{const d=calculateDeadline(10,0,0,null,null,now);expect(d.finishDate).toBeNull()});
 it("required daily pace and schedule check",()=>{const a=calculateDeadline(10,4,2,null,"2026-12-16",now);expect(a.requiredDaily).toBeCloseTo(0.571,2);expect(a.onSchedule).toBe(true);expect(calculateDeadline(10,4,0.25,null,"2026-12-16",now).onSchedule).toBe(false)});
});

describe("xp",()=>{
 it("level thresholds",()=>{expect([1,2,3,4].map(xpToReach)).toEqual([0,100,300,600]);expect(levelFromXp(0)).toBe(1);expect(levelFromXp(99)).toBe(1);expect(levelFromXp(100)).toBe(2);expect(levelFromXp(299)).toBe(2);expect(levelFromXp(300)).toBe(3)});
 it("profile breakdown",()=>{const p=computeProfile([g({id:1,played_hours:3.5,status:"Completed"}),g({id:2,played_hours:1})],100);expect(p.xp).toBe(45+250+10+100);expect(p.level).toBe(3);expect(p.into).toBe(105);expect(p.needed).toBe(300);expect(p.title).toBe("Adventurer");expect(p.next).toEqual({level:5,title:"Story Seeker"})});
 it("titles",()=>{expect(titleFor(1)).toBe("Newcomer");expect(titleFor(30)).toBe("Mythic")});
 it("empty library",()=>{const p=computeProfile([],0);expect(p.xp).toBe(0);expect(p.level).toBe(1)});
});

describe("quests",()=>{

 const sessions=[s(1,1,new Date(2026,11,7,10),3),s(2,2,new Date(2026,11,8,10),2),s(3,1,new Date(2026,11,9,9),1),s(4,3,new Date(2026,11,6,20),5)];
 const games=[g({id:1,status:"Completed",completed_at:new Date(2026,11,8).toISOString(),rating:5}),g({id:2}),g({id:3})];
 const qs=buildQuests(games,sessions,NOW);const by=(t:string)=>qs.find(q=>q.title===t)!;
 it("weekly quests ignore the previous week",()=>{expect(by("Weekly grind").progress).toBeCloseTo(6);expect(questDone(by("Weekly grind"))).toBe(true);expect(by("Variety pack").progress).toBe(2);expect(questDone(by("Variety pack"))).toBe(false);expect(by("Show up").progress).toBe(3)});
 it("monthly quests",()=>{expect(by("Marathon").progress).toBeCloseTo(11);expect(by("Regular").progress).toBe(4);expect(by("Roll credits").progress).toBe(1)});
 it("lifetime quests",()=>{expect(by("Storyteller").progress).toBe(1);expect(by("Critic").progress).toBe(1);expect(by("Collector").progress).toBe(3)});
 it("ids are stable and carry xp",()=>{expect(by("Weekly grind").id).toBe("w-2026-12-07-hours-x100");expect(claimedXp(["w-2026-12-07-hours-x100","l-finish5-x500","mystery-1"])).toBe(600)});
 it("mystery game rewards",()=>{const reg=Array.from({length:7},(_,i)=>`l-a${i}-x100`);expect(mystery(reg)).toMatchObject({earned:1,used:0,available:1,nextId:"mystery-1",toNext:7});expect(mystery([...reg,"mystery-1"])).toMatchObject({available:0,nextId:"mystery-2"});expect(mystery(reg.slice(0,3)).toNext).toBe(4)});
 it("mystery pick only from unplayed or on hold",()=>{const pool=[g({id:1,status:"Completed"}),g({id:2,status:"Not Started"}),g({id:3,status:"On Hold"}),g({id:4,status:"Playing"})];expect(pickMystery(pool,()=>0)!.id).toBe(2);expect(pickMystery(pool,()=>0.99)!.id).toBe(3);expect(pickMystery([g({status:"Completed"})])).toBeNull()});
});

describe("insight",()=>{
 const sessions=[s(1,1,new Date(2026,11,7,10),3),s(2,2,new Date(2026,11,8,10),2),s(3,1,new Date(2026,11,9,9),1),s(4,3,new Date(2026,11,6,20),5)];
 it("daily hours",()=>{const d=dailyHours(sessions,7,NOW);expect(d).toHaveLength(7);expect(d[0].key).toBe("2026-12-03");expect(d.find(x=>x.key==="2026-12-07")!.hours).toBe(3);expect(d[6].hours).toBe(1)});
 it("weekday and hour distribution",()=>{const w=weekdayHours(sessions);expect(w[0]).toEqual({day:"Mon",hours:3});expect(w[2].hours).toBe(1);expect(w[6]).toEqual({day:"Sun",hours:5});const h=startHourCounts(sessions);expect(h[10].sessions).toBe(2);expect(h[9].sessions).toBe(1);expect(h[20].sessions).toBe(1)});
 it("streaks",()=>{expect(streaks(sessions,NOW)).toEqual({current:4,longest:4});expect(streaks(sessions,new Date(2026,11,12,12)).current).toBe(0);expect(streaks([...sessions,s(9,1,new Date(2026,11,1,9),1)],NOW).longest).toBe(4);expect(streaks([],NOW)).toEqual({current:0,longest:0})});
 it("median",()=>{expect(median([])).toBe(0);expect(median([3,1,2])).toBe(2);expect(median([4,1,3,2])).toBe(2.5)});
 it("breakdowns",()=>{const games=[g({id:1,title:"A",platform:"Steam",labels:["RPG","Co-op"],played_hours:10}),g({id:2,title:"B",platform:"",labels:["RPG"],played_hours:5}),g({id:3,title:"C",played_hours:0})];expect(byPlatform(games)).toEqual([{name:"Steam",hours:10},{name:"Unspecified",hours:5}]);expect(byLabel(games)).toEqual([{name:"RPG",hours:15},{name:"Co-op",hours:10}]);expect(topGames(games).map(x=>x.name)).toEqual(["A","B"])});
 it("summary",()=>{const games=[g({id:1,main_story_hours:10,played_hours:4,status:"Playing",rating:4}),g({id:2,main_story_hours:20,played_hours:2,status:"Completed",rating:5})];const x=summary(games,sessions,2);expect(x.backlogHours).toBe(6);expect(x.backlogDays).toBe(3);expect(x.completionRate).toBe(50);expect(x.avgRating).toBe(4.5);expect(x.longestSessionH).toBe(5);expect(x.sessions).toBe(4);expect(summary([],[],2).completionRate).toBe(0)});
});

describe("library filters",()=>{
 const games=[g({id:1,title:"Zelda",priority:2,platform:"Nintendo Switch",labels:["Adventure"],favorite:true,main_story_hours:20,played_hours:5,rating:5,added_at:"2026-01-02"}),g({id:2,title:"alpha",priority:2,status:"Playing",platform:"",labels:["RPG","Co-op"],main_story_hours:10,played_hours:1,added_at:"2026-03-01"}),g({id:3,title:"Beta",priority:1,status:"Completed",platform:"Steam",labels:["RPG"],played_hours:30}),g({id:4,title:"Gamma",priority:5,status:"On Hold",platform:"Steam"})];
 const ids=(f:Partial<typeof defaultFilters>,last?:Map<number,number>)=>filterGames(games,{...defaultFilters,...f},last).map(x=>x.id);
 it("default sort is priority then title (case-insensitive)",()=>expect(ids({})).toEqual([3,2,1,4]));
 it("search matches title, label and platform",()=>{expect(ids({search:"zel"})).toEqual([1]);expect(ids({search:"co-op"})).toEqual([2]);expect(ids({search:"steam"})).toEqual([3,4]);expect(ids({search:"  "})).toHaveLength(4)});
 it("status, platform, label and favourites",()=>{expect(ids({status:"Completed"})).toEqual([3]);expect(ids({platform:"Unspecified"})).toEqual([2]);expect(ids({label:"RPG"})).toEqual([3,2]);expect(ids({favorites:true})).toEqual([1]);expect(ids({status:"Playing",label:"RPG"})).toEqual([2])});
 it("sorting",()=>{expect(ids({sort:"title"})).toEqual([2,3,4,1]);expect(ids({sort:"played"})).toEqual([3,1,2,4]);expect(ids({sort:"rating"})[0]).toBe(1);expect(ids({sort:"added"}).slice(0,2)).toEqual([2,1]);expect(ids({sort:"remaining"})).toEqual([2,1,3,4]);const last=new Map([[4,500],[2,900]]);expect(ids({sort:"recent"},last).slice(0,2)).toEqual([2,4])});
 it("facets and last played",()=>{const f=facets(games);expect(f.labels).toEqual(["RPG","Adventure","Co-op"]);expect(f.platforms).toEqual(["Nintendo Switch","Steam","Unspecified"]);const m=lastPlayedMap([s(1,1,new Date(2026,0,1),1),s(2,1,new Date(2026,5,1),1)]);expect(m.get(1)).toBe(new Date(2026,5,1).getTime())});
});