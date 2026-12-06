import {invoke} from "@tauri-apps/api/core"; import type {ActiveGame,Claim,Game,GameInput,Session,Settings} from "../types";
export interface RawgResult{id:number;name:string;background_image:string|null;playtime:number|null;genres:string[];released:string|null;slug:string}
export const errMsg=(e:unknown)=>typeof e==="string"?e:e instanceof Error?e.message:"Unexpected error";
export const api={
 games:()=>invoke<Game[]>("list_games"),
 sessions:()=>invoke<Session[]>("list_sessions"),
 settings:()=>invoke<Settings>("get_settings"),
 saveSettings:(settings:Settings)=>invoke<void>("save_settings",{settings}),
 addGame:(game:GameInput)=>invoke<Game>("add_game",{game}),
 updateGame:(game:Game)=>invoke<Game>("update_game",{game}),
 adjustPlayed:(id:number,hoursTotal:number)=>invoke<void>("adjust_played_hours",{id,hoursTotal}),
 deleteGame:(id:number)=>invoke<void>("delete_game",{id}),
 addSession:(gameId:number,startedAt:string,durationSeconds:number)=>invoke<Session>("add_session",{gameId,startedAt,durationSeconds}),
 deleteSession:(id:number)=>invoke<void>("delete_session",{id}),
 active:()=>invoke<ActiveGame[]>("active_games"),
 claims:()=>invoke<Claim[]>("list_claims"),
 claimQuest:(id:string)=>invoke<void>("claim_quest",{id}),
 exportDb:()=>invoke<string>("export_database"),
 exportJson:()=>invoke<string>("export_json"),

 importJson:(content:string)=>invoke<number>("import_json",{content}),
 detection:(enabled:boolean)=>invoke<void>("set_detection",{enabled}),
 rawgSearch:(query:string)=>invoke<RawgResult[]>("rawg_search",{query})
};
