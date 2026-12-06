import {useState} from "react";
export function useLocal(key:string,initial:string):[string,(v:string)=>void]{
 const [v,setV]=useState(()=>{try{return localStorage.getItem(key)??initial}catch{return initial}});
 return [v,(n:string)=>{setV(n);try{localStorage.setItem(key,n)}catch{/* storage unavailable */}}];
}