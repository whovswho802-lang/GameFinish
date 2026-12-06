import React from "react"; import ReactDOM from "react-dom/client"; import App from "./App"; import Overlay from "./components/Overlay"; import "./styles.css";
const overlay=new URLSearchParams(window.location.search).get("overlay")==="1";
if(overlay){document.documentElement.style.background="transparent";document.body.style.background="transparent"}
ReactDOM.createRoot(document.getElementById("root")!).render(<React.StrictMode>{overlay?<Overlay/>:<App/>}</React.StrictMode>);