@echo off
cd /d "C:\Users\zorog\Downloads\GameFinish-source\GameFinish"
set PATH=C:\Program Files\nodejs;C:\Users\zorog\.cargo\bin;%PATH%
npm.cmd run tauri dev
