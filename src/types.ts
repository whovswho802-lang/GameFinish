export const STATUSES=["Not Started","Playing","Completed","On Hold"] as const;
export type GameStatus=typeof STATUSES[number];
export const PLATFORMS=["PC","Steam","Epic Games","GOG","Xbox","PlayStation","Nintendo Switch","Mobile","Other"] as const;
export interface Game{id:number;title:string;executables:string[];main_story_hours:number|null;main_extras_hours:number|null;completionist_hours:number|null;played_hours:number;priority:number;status:GameStatus;cover_url:string|null;preferred_finish:string|null;remaining_override:number|null;platform:string;labels:string[];rating:number|null;notes:string;favorite:boolean;added_at:string|null;completed_at:string|null}
export type GameInput=Partial<Omit<Game,"id"|"remaining_override"|"added_at"|"completed_at">>;
export interface Session{id:number;game_id:number;started_at:string;ended_at:string|null;duration_seconds:number}
export interface Settings{daily_hours:number;weekly_hours:number;auto_detection:boolean;overlay_enabled:boolean;overlay_opacity:number;notifications:boolean;hotkey:string;rawg_key:string}
export interface Claim{id:string;claimed_at:string}
export interface ActiveGame{game_id:number;started_at:string}
export interface Deadline{remaining:number;days:number;finishDate:string|null;progress:number;requiredDaily:number;onSchedule:boolean;known:boolean}
