# GameFinish

A local-first Windows gaming tracker built with Tauri 2, React, TypeScript, Rust and SQLite.

## Current implementation
- React dashboard, backlog, statistics and settings screens.
- SQLite persistence through Rust/Tauri commands.
- Windows process polling with configurable executable allowlist and launcher-process exclusions.
- Session start/stop tracking, crash recovery, and multi-process deduplication by game.
- Main-story-only deadline calculator (Main + Extras and Completionist are metadata only).
- Transparent always-on-top overlay window and Ctrl+Shift+G shortcut.
- Local export/import of the SQLite database.
- HowLongToBeat adapter boundary. HLTB does not provide a stable public API; the adapter deliberately reports unavailable until a legitimate provider or user-supplied integration is configured. Manual estimates always work.

## Requirements
Windows 10/11, Node.js 20+, Rust stable, Microsoft C++ Build Tools, and WebView2 Runtime.

## Development
1. Install prerequisites: https://tauri.app/start/prerequisites/
2. `npm install`
3. `npm run tauri dev`

## Build
`npm run tauri build`

The Windows installer is produced under `src-tauri/target/release/bundle/` (NSIS/MSI depending on configured bundlers).

## Detection setup
Add a game's executable name (for example `eldenring.exe`) from Settings or the game editor. Detection is based on Windows process enumeration, not launcher API availability. This avoids counting Steam/Epic launchers themselves. For games with unusual child-process names, add each relevant executable to that game's process list.

## Deadline formula
`remaining = max(0, main_story_hours - recorded_hours)`
`days = remaining / daily_hours`
Only `main_story_hours` participates in the formula. Progress is explicitly an estimate because recorded playtime is not equivalent to story progression.

## Limitations
- HLTB has no supported, stable public API. No scraping or bypass of access controls is performed. The adapter is ready for a legitimate data provider; manual estimates are supported now.
- Generic process detection cannot reliably identify every game without a curated executable list. Unknown processes are never silently classified as games.
- The overlay is a separate desktop window. Exclusive fullscreen games may cover it; borderless/windowed modes are the reliable target. No injection is used.
- This source package has not been compiled or signed on a Windows machine in this environment. Build and test the installer on Windows before distribution.
