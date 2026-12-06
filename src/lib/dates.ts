export const pad=(n:number)=>String(n).padStart(2,"0");
export const dayKey=(d:Date)=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
export function addDays(d:Date,n:number){const x=new Date(d);x.setDate(x.getDate()+n);return x}
export function startOfWeek(d:Date){const x=new Date(d.getFullYear(),d.getMonth(),d.getDate());x.setDate(x.getDate()-((x.getDay()+6)%7));return x}
export const startOfMonth=(d:Date)=>new Date(d.getFullYear(),d.getMonth(),1);
export const fmtHours=(n:number)=>{const m=Math.round(Math.max(0,n)*60);return `${Math.floor(m/60)}h ${m%60}m`};