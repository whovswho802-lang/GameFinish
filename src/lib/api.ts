import {invoke} from "@tauri-apps/api/core"; import type {Game,Session,Settings} from "../types";
export const api={
 games:()=>invoke<Game[]>("list_games"),
 sessions:()=>invoke<Session[]>("list_sessions"),
 settings:()=>invoke<Settings>("get_settings"),
 saveSettings:(s:Settings)=>invoke("save_settings",{settings:s}),
 addGame:(g:Partial<Game>)=>invoke<Game>("add_game",{game:g}),
 updateGame:(g:Game)=>invoke("update_game",{game:g}),
 deleteGame:(id:number)=>invoke("delete_game",{id}),
 stats:()=>invoke<any>("get_stats"),
 exportDb:()=>invoke<string>("export_database"),
 importDb:(path:string)=>invoke("import_database",{path}),
 detection:(enabled:boolean)=>invoke("set_detection",{enabled})
};