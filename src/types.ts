export type GameStatus="Not Started"|"Playing"|"Completed"|"On Hold";
export interface Game {id:number;title:string;executables:string[];main_story_hours:number|null;main_extras_hours:number|null;completionist_hours:number|null;played_hours:number;priority:number;status:GameStatus;cover_url:string|null;preferred_finish:string|null;remaining_override:number|null}
export interface Session {id:number;game_id:number;started_at:string;ended_at:string|null;duration_seconds:number}
export interface Settings {daily_hours:number;weekly_hours:number;auto_detection:boolean;overlay_enabled:boolean;overlay_opacity:number;notifications:boolean;launch_on_startup:boolean;hotkey:string}
export interface Deadline {remaining:number;days:number;finishDate:string|null;progress:number;requiredDaily:number;onSchedule:boolean}
