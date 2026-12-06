use chrono::{DateTime, NaiveDate, Utc};
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use std::{
    collections::{HashMap, HashSet},
    sync::{Arc, Mutex, MutexGuard},
    time::Duration,
};
use sysinfo::{ProcessesToUpdate, System};
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut, ShortcutState};
use tauri_plugin_notification::NotificationExt;

// Lock order everywhere: `active` first, then `db`.
#[derive(Clone)]
struct AppState {
    db: Arc<Mutex<Connection>>,
    detection: Arc<Mutex<bool>>,
    active: Arc<Mutex<HashMap<i64, DateTime<Utc>>>>,
}

fn lock<T>(m: &Mutex<T>) -> MutexGuard<'_, T> {
    m.lock().unwrap_or_else(|p| p.into_inner())
}
fn es<E: ToString>(x: E) -> String {
    x.to_string()
}

#[derive(Serialize, Deserialize, Clone)]
struct Game {
    id: i64,

    title: String,
    executables: Vec<String>,
    main_story_hours: Option<f64>,
    main_extras_hours: Option<f64>,
    completionist_hours: Option<f64>,
    played_hours: f64,
    priority: i64,
    status: String,
    cover_url: Option<String>,
    preferred_finish: Option<String>,
    remaining_override: Option<f64>,
    #[serde(default)]
    platform: String,
    #[serde(default)]
    labels: Vec<String>,
    #[serde(default)]
    rating: Option<i64>,
    #[serde(default)]
    notes: String,
    #[serde(default)]
    favorite: bool,
    #[serde(default)]
    added_at: Option<String>,
    #[serde(default)]
    completed_at: Option<String>,
}

#[derive(Deserialize, Default)]
#[serde(default)]
struct GameInput {
    title: String,
    executables: Vec<String>,

    main_story_hours: Option<f64>,
    main_extras_hours: Option<f64>,
    completionist_hours: Option<f64>,
    priority: Option<i64>,
    status: Option<String>,
    cover_url: Option<String>,
    preferred_finish: Option<String>,
    platform: String,
    labels: Vec<String>,
    rating: Option<i64>,
    notes: String,
    favorite: bool,
    played_hours: Option<f64>,
}

#[derive(Serialize, Deserialize, Clone)]
struct Settings {
    daily_hours: f64,
    weekly_hours: f64,
    auto_detection: bool,
    overlay_enabled: bool,
    overlay_opacity: f64,
    notifications: bool,
    hotkey: String,
    rawg_key: String,
}

#[derive(Serialize, Deserialize, Clone)]
struct Session {
    id: i64,
    game_id: i64,
    started_at: String,
    ended_at: Option<String>,

    duration_seconds: i64,
}

#[derive(Serialize, Deserialize, Clone)]
struct Claim {
    id: String,
    claimed_at: String,
}

#[derive(Serialize)]
struct ActiveGame {
    game_id: i64,
    started_at: String,
}

#[derive(Serialize, Deserialize, Default)]
#[serde(default)]
struct Backup {
    version: u32,
    games: Vec<Game>,
    sessions: Vec<Session>,
    claims: Vec<Claim>,
    settings: HashMap<String, String>,
}

const STATUSES: [&str; 4] = ["Not Started", "Playing", "Completed", "On Hold"];
const SETTING_KEYS: [&str; 7] = [
    "daily_hours",
    "weekly_hours",
    "auto_detection",
    "overlay_enabled",
    "overlay_opacity",

    "notifications",
    "hotkey",
];
const COLS: &str = "id,title,executables,main_story_hours,main_extras_hours,completionist_hours,played_hours,priority,status,cover_url,preferred_finish,remaining_override,platform,labels,rating,notes,favorite,added_at,completed_at";

fn db_path() -> std::path::PathBuf {
    let mut p = dirs::data_local_dir().unwrap_or(std::env::temp_dir());
    p.push("GameFinish");
    std::fs::create_dir_all(&p).ok();
    p.push("gamefinish.sqlite");
    p
}

fn ensure_column(c: &Connection, table: &str, col: &str, ddl: &str) {
    let exists = c
        .prepare(&format!("PRAGMA table_info({table})"))
        .and_then(|mut q| {
            let names: Vec<String> = q
                .query_map([], |r| r.get::<_, String>(1))?
                .filter_map(Result::ok)
                .collect();
            Ok(names.iter().any(|n| n == col))
        })
        .unwrap_or(false);
    if !exists {
        let _ = c.execute(&format!("ALTER TABLE {table} ADD COLUMN {col} {ddl}"), []);
    }
}

fn conn() -> Connection {
    let c = Connection::open(db_path()).expect("open database");
    c.execute_batch(

        "PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
         CREATE TABLE IF NOT EXISTS games(id INTEGER PRIMARY KEY,title TEXT NOT NULL,executables TEXT NOT NULL DEFAULT '[]',main_story_hours REAL,main_extras_hours REAL,completionist_hours REAL,played_hours REAL NOT NULL DEFAULT 0,priority INTEGER NOT NULL DEFAULT 3,status TEXT NOT NULL DEFAULT 'Not Started',cover_url TEXT,preferred_finish TEXT,remaining_override REAL);
         CREATE TABLE IF NOT EXISTS sessions(id INTEGER PRIMARY KEY,game_id INTEGER NOT NULL REFERENCES games(id),started_at TEXT NOT NULL,ended_at TEXT,duration_seconds INTEGER NOT NULL DEFAULT 0);
         CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT NOT NULL);
         CREATE TABLE IF NOT EXISTS quest_claims(id TEXT PRIMARY KEY,claimed_at TEXT NOT NULL);
         CREATE INDEX IF NOT EXISTS idx_sessions_game ON sessions(game_id);",
    )
    .expect("initialise database");
    ensure_column(&c, "games", "platform", "TEXT NOT NULL DEFAULT ''");
    ensure_column(&c, "games", "labels", "TEXT NOT NULL DEFAULT '[]'");
    ensure_column(&c, "games", "rating", "INTEGER");
    ensure_column(&c, "games", "notes", "TEXT NOT NULL DEFAULT ''");
    ensure_column(&c, "games", "favorite", "INTEGER NOT NULL DEFAULT 0");
    ensure_column(&c, "games", "added_at", "TEXT");
    ensure_column(&c, "games", "completed_at", "TEXT");
    c
}

fn setting(c: &Connection, k: &str, d: &str) -> String {
    c.query_row("SELECT value FROM settings WHERE key=?1", [k], |r| r.get(0))
        .unwrap_or_else(|_| d.to_string())
}
fn set(c: &Connection, k: &str, v: String) {
    c.execute(
        "INSERT INTO settings(key,value) VALUES(?1,?2) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
        params![k, v],
    )
    .ok();
}

fn read_settings(c: &Connection) -> Settings {
    Settings {

        daily_hours: setting(c, "daily_hours", "2").parse().unwrap_or(2.),
        weekly_hours: setting(c, "weekly_hours", "14").parse().unwrap_or(14.),
        auto_detection: setting(c, "auto_detection", "true") == "true",
        overlay_enabled: setting(c, "overlay_enabled", "true") == "true",
        overlay_opacity: setting(c, "overlay_opacity", "0.88").parse().unwrap_or(0.88),
        notifications: setting(c, "notifications", "true") == "true",
        hotkey: setting(c, "hotkey", "CTRL+SHIFT+G"),
        rawg_key: setting(c, "rawg_key", ""),
    }
}

fn row_to_game(r: &rusqlite::Row) -> rusqlite::Result<Game> {
    let ex: String = r.get(2)?;
    let lb: String = r.get(13)?;
    let fav: i64 = r.get(16)?;
    Ok(Game {
        id: r.get(0)?,
        title: r.get(1)?,
        executables: serde_json::from_str(&ex).unwrap_or_default(),
        main_story_hours: r.get(3)?,
        main_extras_hours: r.get(4)?,
        completionist_hours: r.get(5)?,
        played_hours: r.get(6)?,
        priority: r.get(7)?,
        status: r.get(8)?,
        cover_url: r.get(9)?,
        preferred_finish: r.get(10)?,
        remaining_override: r.get(11)?,
        platform: r.get(12)?,
        labels: serde_json::from_str(&lb).unwrap_or_default(),
        rating: r.get(14)?,
        notes: r.get(15)?,
        favorite: fav != 0,

        added_at: r.get(17)?,
        completed_at: r.get(18)?,
    })
}

fn query_games(c: &Connection) -> Result<Vec<Game>, String> {
    let mut q = c
        .prepare(&format!("SELECT {COLS} FROM games ORDER BY title COLLATE NOCASE ASC"))
        .map_err(es)?;
    let rows = q.query_map([], row_to_game).map_err(es)?;
    rows.collect::<Result<Vec<_>, _>>().map_err(es)
}

fn fetch_game(c: &Connection, id: i64) -> Result<Option<Game>, String> {
    c.query_row(&format!("SELECT {COLS} FROM games WHERE id=?1"), [id], row_to_game)
        .optional()
        .map_err(es)
}

fn insert_game(c: &Connection, g: &Game, id: Option<i64>) -> Result<i64, String> {
    c.execute(
        &format!("INSERT INTO games({COLS}) VALUES(?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,?16,?17,?18,?19)"),
        params![
            id,
            g.title,
            serde_json::to_string(&g.executables).map_err(es)?,
            g.main_story_hours,
            g.main_extras_hours,
            g.completionist_hours,
            g.played_hours,
            g.priority,
            g.status,

            g.cover_url,
            g.preferred_finish,
            g.remaining_override,
            g.platform,
            serde_json::to_string(&g.labels).map_err(es)?,
            g.rating,
            g.notes,
            g.favorite as i64,
            g.added_at,
            g.completed_at
        ],
    )
    .map_err(es)?;
    Ok(c.last_insert_rowid())
}

fn hours(v: Option<f64>, name: &str) -> Result<Option<f64>, String> {
    match v {
        None => Ok(None),
        Some(x) if x.is_finite() && (0.0..=10000.0).contains(&x) => Ok(Some(x)),
        _ => Err(format!("{name} must be a number between 0 and 10000")),
    }
}

fn validate(g: &mut Game) -> Result<(), String> {
    g.title = g.title.trim().to_string();
    if g.title.is_empty() {
        return Err("Title is required".into());
    }
    if g.title.chars().count() > 200 {
        return Err("Title is too long (max 200 characters)".into());
    }

    let mut seen = HashSet::new();
    let mut ex = vec![];
    for x in &g.executables {
        let n = x.trim().rsplit(['\\', '/']).next().unwrap_or("").trim().to_lowercase();
        if !n.is_empty() && seen.insert(n.clone()) {
            ex.push(n);
        }
    }
    if ex.len() > 20 {
        return Err("At most 20 executables per game".into());
    }
    g.executables = ex;
    let mut seen = HashSet::new();
    let mut lb = vec![];
    for x in &g.labels {
        let n = x.trim().to_string();
        if n.is_empty() {
            continue;
        }
        if n.chars().count() > 30 {
            return Err("Labels can be at most 30 characters".into());
        }
        if seen.insert(n.to_lowercase()) {
            lb.push(n);
        }
    }
    if lb.len() > 20 {
        return Err("At most 20 labels per game".into());
    }
    g.labels = lb;
    if !STATUSES.contains(&g.status.as_str()) {
        return Err(format!("Unknown status '{}'", g.status));

    }
    if !(1..=5).contains(&g.priority) {
        return Err("Priority must be between 1 and 5".into());
    }
    if let Some(r) = g.rating {
        if !(1..=5).contains(&r) {
            return Err("Rating must be between 1 and 5".into());
        }
    }
    g.notes = g.notes.trim().to_string();
    if g.notes.chars().count() > 5000 {
        return Err("Notes are too long (max 5000 characters)".into());
    }
    g.platform = g.platform.trim().to_string();
    if g.platform.chars().count() > 40 {
        return Err("Platform name is too long".into());
    }
    g.cover_url = g.cover_url.take().map(|u| u.trim().to_string()).filter(|u| !u.is_empty());
    if let Some(u) = &g.cover_url {
        if u.len() > 2000 || !(u.starts_with("https://") || u.starts_with("http://")) {
            return Err("Cover URL must start with http:// or https://".into());
        }
    }
    g.preferred_finish = g.preferred_finish.take().map(|u| u.trim().to_string()).filter(|u| !u.is_empty());
    if let Some(d) = &g.preferred_finish {
        NaiveDate::parse_from_str(d, "%Y-%m-%d").map_err(|_| "Target date must look like YYYY-MM-DD".to_string())?;
    }
    g.main_story_hours = hours(g.main_story_hours, "Main story hours")?;
    g.main_extras_hours = hours(g.main_extras_hours, "Main + extras hours")?;
    g.completionist_hours = hours(g.completionist_hours, "Completionist hours")?;
    g.remaining_override = hours(g.remaining_override, "Remaining hours")?;
    g.played_hours = hours(Some(g.played_hours), "Played hours")?.unwrap_or(0.);

    Ok(())
}

#[tauri::command]
fn list_games(s: State<AppState>) -> Result<Vec<Game>, String> {
    query_games(&lock(&s.db))
}

#[tauri::command]
fn add_game(s: State<AppState>, game: GameInput) -> Result<Game, String> {
    let now = Utc::now().to_rfc3339();
    let mut g = Game {
        id: 0,
        title: game.title,
        executables: game.executables,
        main_story_hours: game.main_story_hours,
        main_extras_hours: game.main_extras_hours,
        completionist_hours: game.completionist_hours,
        played_hours: game.played_hours.unwrap_or(0.),
        priority: game.priority.unwrap_or(3),
        status: game.status.unwrap_or_else(|| "Not Started".into()),
        cover_url: game.cover_url,
        preferred_finish: game.preferred_finish,
        remaining_override: None,
        platform: game.platform,
        labels: game.labels,
        rating: game.rating,
        notes: game.notes,
        favorite: game.favorite,
        added_at: Some(now.clone()),
        completed_at: None,
    };

    validate(&mut g)?;
    if g.status == "Completed" {
        g.completed_at = Some(now);
    }
    let c = lock(&s.db);
    let dup: i64 = c
        .query_row("SELECT COUNT(*) FROM games WHERE lower(title)=lower(?1)", [&g.title], |r| r.get(0))
        .map_err(es)?;
    if dup > 0 {
        return Err(format!("'{}' is already in your library", g.title));
    }
    g.id = insert_game(&c, &g, None)?;
    Ok(g)
}

// Does not touch played_hours (sessions own that); use adjust_played_hours.
#[tauri::command]
fn update_game(s: State<AppState>, game: Game) -> Result<Game, String> {
    let mut g = game;
    validate(&mut g)?;
    let c = lock(&s.db);
    let old = fetch_game(&c, g.id)?.ok_or_else(|| "Game no longer exists".to_string())?;
    let dup: i64 = c
        .query_row(
            "SELECT COUNT(*) FROM games WHERE lower(title)=lower(?1) AND id<>?2",
            params![g.title, g.id],
            |r| r.get(0),
        )
        .map_err(es)?;
    if dup > 0 {
        return Err(format!("'{}' is already in your library", g.title));
    }

    g.completed_at = if g.status == "Completed" {
        old.completed_at.or_else(|| Some(Utc::now().to_rfc3339()))
    } else {
        None
    };
    c.execute(
        "UPDATE games SET title=?1,executables=?2,main_story_hours=?3,main_extras_hours=?4,completionist_hours=?5,priority=?6,status=?7,cover_url=?8,preferred_finish=?9,remaining_override=?10,platform=?11,labels=?12,rating=?13,notes=?14,favorite=?15,completed_at=?16 WHERE id=?17",
        params![
            g.title,
            serde_json::to_string(&g.executables).map_err(es)?,
            g.main_story_hours,
            g.main_extras_hours,
            g.completionist_hours,
            g.priority,
            g.status,
            g.cover_url,
            g.preferred_finish,
            g.remaining_override,
            g.platform,
            serde_json::to_string(&g.labels).map_err(es)?,
            g.rating,
            g.notes,
            g.favorite as i64,
            g.completed_at,
            g.id
        ],
    )
    .map_err(es)?;
    fetch_game(&c, g.id)?.ok_or_else(|| "Game no longer exists".to_string())
}

#[tauri::command]

fn adjust_played_hours(s: State<AppState>, id: i64, hours_total: f64) -> Result<(), String> {
    let h = hours(Some(hours_total), "Played hours")?.unwrap_or(0.);
    let c = lock(&s.db);
    let n = c.execute("UPDATE games SET played_hours=?1 WHERE id=?2", params![h, id]).map_err(es)?;
    if n == 0 {
        return Err("Game no longer exists".into());
    }
    Ok(())
}

#[tauri::command]
fn delete_game(s: State<AppState>, id: i64) -> Result<(), String> {
    let mut active = lock(&s.active);
    active.remove(&id);
    let mut c = lock(&s.db);
    let tx = c.transaction().map_err(es)?;
    tx.execute("DELETE FROM sessions WHERE game_id=?1", [id]).map_err(es)?;
    let n = tx.execute("DELETE FROM games WHERE id=?1", [id]).map_err(es)?;
    tx.commit().map_err(es)?;
    if n == 0 {
        return Err("Game no longer exists".into());
    }
    Ok(())
}

#[tauri::command]
fn list_sessions(s: State<AppState>) -> Result<Vec<Session>, String> {
    let c = lock(&s.db);
    let mut q = c
        .prepare("SELECT id,game_id,started_at,ended_at,duration_seconds FROM sessions ORDER BY started_at DESC LIMIT 10000")
        .map_err(es)?;
    let rows = q

        .query_map([], |r| {
            Ok(Session { id: r.get(0)?, game_id: r.get(1)?, started_at: r.get(2)?, ended_at: r.get(3)?, duration_seconds: r.get(4)? })
        })
        .map_err(es)?;
    rows.collect::<Result<Vec<_>, _>>().map_err(es)
}

#[tauri::command]
fn add_session(s: State<AppState>, game_id: i64, started_at: String, duration_seconds: i64) -> Result<Session, String> {
    if !(60..=86400).contains(&duration_seconds) {
        return Err("Session length must be between 1 minute and 24 hours".into());
    }
    let start = DateTime::parse_from_rfc3339(&started_at).map_err(|_| "Invalid start time".to_string())?.with_timezone(&Utc);
    let end = start + chrono::Duration::seconds(duration_seconds);
    if end > Utc::now() + chrono::Duration::minutes(1) {
        return Err("A session cannot end in the future".into());
    }
    let c = lock(&s.db);
    if fetch_game(&c, game_id)?.is_none() {
        return Err("Game no longer exists".into());
    }
    c.execute(
        "INSERT INTO sessions(game_id,started_at,ended_at,duration_seconds) VALUES(?1,?2,?3,?4)",
        params![game_id, start.to_rfc3339(), end.to_rfc3339(), duration_seconds],
    )
    .map_err(es)?;
    let id = c.last_insert_rowid();
    c.execute("UPDATE games SET played_hours=played_hours+?1 WHERE id=?2", params![duration_seconds as f64 / 3600., game_id]).map_err(es)?;
    Ok(Session { id, game_id, started_at: start.to_rfc3339(), ended_at: Some(end.to_rfc3339()), duration_seconds })
}

#[tauri::command]

fn delete_session(s: State<AppState>, id: i64) -> Result<(), String> {
    let c = lock(&s.db);
    let row: Option<(i64, Option<String>, i64)> = c
        .query_row("SELECT game_id,ended_at,duration_seconds FROM sessions WHERE id=?1", [id], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))
        .optional()
        .map_err(es)?;
    let (gid, ended, secs) = row.ok_or_else(|| "Session no longer exists".to_string())?;
    if ended.is_none() {
        return Err("That session is still running".into());
    }
    c.execute("DELETE FROM sessions WHERE id=?1", [id]).map_err(es)?;
    c.execute("UPDATE games SET played_hours=MAX(0,played_hours-?1) WHERE id=?2", params![secs as f64 / 3600., gid]).map_err(es)?;
    Ok(())
}

#[tauri::command]
fn active_games(s: State<AppState>) -> Vec<ActiveGame> {
    lock(&s.active).iter().map(|(id, t)| ActiveGame { game_id: *id, started_at: t.to_rfc3339() }).collect()
}

fn register_hotkey(app: &AppHandle, hk: &str) -> Result<(), String> {
    let sc: Shortcut = hk.trim().parse().map_err(|e| format!("Invalid hotkey '{hk}': {e:?}"))?;
    let gs = app.global_shortcut();
    let _ = gs.unregister_all();
    gs.register(sc).map_err(|e| format!("Could not register hotkey: {e}"))
}

#[tauri::command]
fn get_settings(s: State<AppState>) -> Settings {
    read_settings(&lock(&s.db))
}


#[tauri::command]
fn save_settings(app: AppHandle, s: State<AppState>, settings: Settings) -> Result<(), String> {
    if !(settings.daily_hours.is_finite() && (0.25..=24.0).contains(&settings.daily_hours)) {
        return Err("Daily hours must be between 0.25 and 24".into());
    }
    if !(settings.weekly_hours.is_finite() && (0.25..=168.0).contains(&settings.weekly_hours)) {
        return Err("Weekly hours must be between 0.25 and 168".into());
    }
    if !(settings.overlay_opacity.is_finite() && (0.3..=1.0).contains(&settings.overlay_opacity)) {
        return Err("Overlay opacity must be between 0.3 and 1".into());
    }
    register_hotkey(&app, &settings.hotkey)?;
    {
        let c = lock(&s.db);
        for (k, v) in [
            ("daily_hours", settings.daily_hours.to_string()),
            ("weekly_hours", settings.weekly_hours.to_string()),
            ("auto_detection", settings.auto_detection.to_string()),
            ("overlay_enabled", settings.overlay_enabled.to_string()),
            ("overlay_opacity", settings.overlay_opacity.to_string()),
            ("notifications", settings.notifications.to_string()),
            ("hotkey", settings.hotkey.trim().to_string()),
            ("rawg_key", settings.rawg_key.trim().to_string()),
        ] {
            set(&c, k, v);
        }
    }
    *lock(&s.detection) = settings.auto_detection;
    if !settings.overlay_enabled {
        if let Some(w) = app.get_webview_window("overlay") {
            let _ = w.hide();
        }
    }

    Ok(())
}

#[tauri::command]
fn list_claims(s: State<AppState>) -> Result<Vec<Claim>, String> {
    let c = lock(&s.db);
    let mut q = c.prepare("SELECT id,claimed_at FROM quest_claims").map_err(es)?;
    let rows = q.query_map([], |r| Ok(Claim { id: r.get(0)?, claimed_at: r.get(1)? })).map_err(es)?;
    rows.collect::<Result<Vec<_>, _>>().map_err(es)
}

#[tauri::command]
fn claim_quest(s: State<AppState>, id: String) -> Result<(), String> {
    if id.is_empty() || id.len() > 100 {
        return Err("Invalid quest id".into());
    }
    let c = lock(&s.db);
    c.execute("INSERT OR IGNORE INTO quest_claims(id,claimed_at) VALUES(?1,?2)", params![id, Utc::now().to_rfc3339()]).map_err(es)?;
    Ok(())
}

fn download_dir() -> std::path::PathBuf {
    dirs::download_dir().unwrap_or(std::env::temp_dir())
}

// Consistent snapshot (VACUUM INTO includes WAL content, unlike copying the file).
#[tauri::command]
fn export_database(s: State<AppState>) -> Result<String, String> {
    let mut dst = download_dir();
    dst.push(format!("gamefinish-backup-{}.sqlite", Utc::now().format("%Y%m%d-%H%M%S")));
    let c = lock(&s.db);
    c.execute_batch(&format!("VACUUM INTO '{}'", dst.to_string_lossy().replace('\'', "''"))).map_err(es)?;

    Ok(dst.to_string_lossy().into_owned())
}

#[tauri::command]
fn export_json(s: State<AppState>) -> Result<String, String> {
    let backup = {
        let c = lock(&s.db);
        let games = query_games(&c)?;
        let mut q = c.prepare("SELECT id,game_id,started_at,ended_at,duration_seconds FROM sessions ORDER BY id").map_err(es)?;
        let sessions = q
            .query_map([], |r| Ok(Session { id: r.get(0)?, game_id: r.get(1)?, started_at: r.get(2)?, ended_at: r.get(3)?, duration_seconds: r.get(4)? }))
            .map_err(es)?
            .collect::<Result<Vec<_>, _>>()
            .map_err(es)?;
        let mut q2 = c.prepare("SELECT id,claimed_at FROM quest_claims").map_err(es)?;
        let claims = q2
            .query_map([], |r| Ok(Claim { id: r.get(0)?, claimed_at: r.get(1)? }))
            .map_err(es)?
            .collect::<Result<Vec<_>, _>>()
            .map_err(es)?;
        let mut settings = HashMap::new();
        for k in SETTING_KEYS {
            settings.insert(k.to_string(), setting(&c, k, ""));
        }
        Backup { version: 1, games, sessions, claims, settings }
    };
    let mut dst = download_dir();
    dst.push(format!("gamefinish-backup-{}.json", Utc::now().format("%Y%m%d-%H%M%S")));
    std::fs::write(&dst, serde_json::to_string_pretty(&backup).map_err(es)?).map_err(es)?;
    Ok(dst.to_string_lossy().into_owned())
}


#[tauri::command]
fn import_json(s: State<AppState>, content: String) -> Result<usize, String> {
    let mut b: Backup = serde_json::from_str(&content).map_err(|e| format!("Not a valid GameFinish backup: {e}"))?;
    if b.version != 1 {
        return Err("Unsupported backup version".into());
    }
    let mut ids = HashSet::new();
    for g in b.games.iter_mut() {
        validate(g).map_err(|e| format!("Game '{}': {e}", g.title))?;
        if !ids.insert(g.id) {
            return Err("Backup contains duplicate game ids".into());
        }
    }
    let mut active = lock(&s.active);
    active.clear();
    let mut c = lock(&s.db);
    let tx = c.transaction().map_err(es)?;
    tx.execute("DELETE FROM sessions", []).map_err(es)?;
    tx.execute("DELETE FROM games", []).map_err(es)?;
    tx.execute("DELETE FROM quest_claims", []).map_err(es)?;
    for g in &b.games {
        insert_game(&tx, g, Some(g.id))?;
    }
    for se in b.sessions.iter().filter(|x| ids.contains(&x.game_id)) {
        tx.execute(
            "INSERT INTO sessions(id,game_id,started_at,ended_at,duration_seconds) VALUES(?1,?2,?3,?4,?5)",
            params![se.id, se.game_id, se.started_at, se.ended_at, se.duration_seconds.max(0)],
        )
        .map_err(es)?;
    }
    for cl in &b.claims {
        tx.execute("INSERT OR IGNORE INTO quest_claims(id,claimed_at) VALUES(?1,?2)", params![cl.id, cl.claimed_at]).map_err(es)?;

    }
    for (k, v) in &b.settings {
        if SETTING_KEYS.contains(&k.as_str()) && !v.is_empty() {
            set(&tx, k, v.clone());
        }
    }
    tx.commit().map_err(es)?;
    Ok(b.games.len())
}

#[tauri::command]
fn set_detection(s: State<AppState>, enabled: bool) {
    *lock(&s.detection) = enabled;
}

fn finish_session(c: &Connection, id: i64, start: DateTime<Utc>, now: DateTime<Utc>) {
    let secs = (now - start).num_seconds().max(0);
    let sid: Option<i64> = c
        .query_row("SELECT id FROM sessions WHERE game_id=?1 AND ended_at IS NULL ORDER BY id DESC LIMIT 1", [id], |r| r.get(0))
        .optional()
        .unwrap_or(None);
    if let Some(sid) = sid {
        c.execute("UPDATE sessions SET ended_at=?1,duration_seconds=?2 WHERE id=?3", params![now.to_rfc3339(), secs, sid]).ok();
        c.execute("UPDATE games SET played_hours=played_hours+?1 WHERE id=?2", params![secs as f64 / 3600., id]).ok();
    }
}

fn notify(app: &AppHandle, enabled: bool, title: &str, body: String) {
    if enabled {
        let _ = app.notification().builder().title(title).body(body).show();
    }
}


fn process_loop(app: AppHandle, state: AppState) {
    std::thread::spawn(move || {
        let mut sys = System::new();
        let excluded: HashSet<&str> = [
            "steam.exe", "steamwebhelper.exe", "epicgameslauncher.exe", "epicwebhelper.exe", "eadesktop.exe",
            "ealauncher.exe", "ubisoftconnect.exe", "goggalaxy.exe", "xboxapp.exe", "gamingservices.exe",
            "explorer.exe", "dwm.exe",
        ]
        .into_iter()
        .collect();
        loop {
            std::thread::sleep(Duration::from_secs(3));
            let enabled = *lock(&state.detection);
            let games = { query_games(&lock(&state.db)).unwrap_or_default() };
            let mut found: HashSet<i64> = HashSet::new();
            if enabled {
                sys.refresh_processes(ProcessesToUpdate::All, true);
                let mut names = HashSet::new();
                for p in sys.processes().values() {
                    let n = p.name().to_string_lossy().to_lowercase();
                    if !excluded.contains(n.as_str()) {
                        names.insert(n);
                    }
                }
                found = games.iter().filter(|g| g.executables.iter().any(|x| names.contains(x.as_str()))).map(|g| g.id).collect();
            }
            let now = Utc::now();
            let mut started = vec![];
            let mut ended = vec![];
            let notifications;
            {

                let mut active = lock(&state.active);
                let c = lock(&state.db);
                notifications = setting(&c, "notifications", "true") == "true";
                for id in &found {
                    if !active.contains_key(id) {
                        active.insert(*id, now);
                        c.execute("INSERT INTO sessions(game_id,started_at) VALUES(?1,?2)", params![id, now.to_rfc3339()]).ok();
                        c.execute("UPDATE games SET status='Playing' WHERE id=?1 AND status IN ('Not Started','On Hold')", [*id]).ok();
                        started.push(*id);
                    }
                }
                let gone: Vec<i64> = active.keys().filter(|id| !found.contains(id)).copied().collect();
                for id in gone {
                    if let Some(start) = active.remove(&id) {
                        finish_session(&c, id, start, now);
                        ended.push(id);
                    }
                }
                if !active.is_empty() {
                    set(&c, "heartbeat", now.to_rfc3339());
                }
            }
            let title_of = |id: i64| games.iter().find(|g| g.id == id).map(|g| g.title.clone()).unwrap_or_else(|| "Game".into());
            for id in started {
                let _ = app.emit("game-session-started", id);
                notify(&app, notifications, "GameFinish", format!("Tracking {}", title_of(id)));
            }
            for id in ended {
                let _ = app.emit("game-session-ended", id);
                notify(&app, notifications, "GameFinish", format!("Session saved for {}", title_of(id)));
            }
        }

    });
}

// Sessions left open by a crash/power loss end at the last heartbeat, not "now".
fn recover_interrupted(c: &Connection) {
    let heartbeat = DateTime::parse_from_rfc3339(&setting(c, "heartbeat", "")).map(|x| x.with_timezone(&Utc)).ok();
    let mut stmt = match c.prepare("SELECT id,game_id,started_at FROM sessions WHERE ended_at IS NULL") {
        Ok(s) => s,
        Err(_) => return,
    };
    let rows: Vec<(i64, i64, String)> = stmt
        .query_map([], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))
        .map(|it| it.filter_map(Result::ok).collect())
        .unwrap_or_default();
    drop(stmt);
    for (sid, gid, start) in rows {
        let started = DateTime::parse_from_rfc3339(&start).map(|x| x.with_timezone(&Utc)).unwrap_or_else(|_| Utc::now());
        let end = heartbeat.filter(|h| *h > started).unwrap_or(started);
        let secs = (end - started).num_seconds().clamp(0, 12 * 3600);
        c.execute("UPDATE sessions SET ended_at=?1,duration_seconds=?2 WHERE id=?3", params![end.to_rfc3339(), secs, sid]).ok();
        c.execute("UPDATE games SET played_hours=played_hours+?1 WHERE id=?2", params![secs as f64 / 3600., gid]).ok();
    }
}

pub fn run() {
    let c = conn();
    recover_interrupted(&c);
    let detection = setting(&c, "auto_detection", "true") == "true";
    let hotkey = setting(&c, "hotkey", "CTRL+SHIFT+G");
    let state = AppState { db: Arc::new(Mutex::new(c)), detection: Arc::new(Mutex::new(detection)), active: Arc::new(Mutex::new(HashMap::new())) };
    tauri::Builder::default()
        .plugin(

            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, _shortcut, event| {
                    if event.state == ShortcutState::Pressed {
                        let enabled = read_settings(&lock(&app.state::<AppState>().db)).overlay_enabled;
                        if let Some(w) = app.get_webview_window("overlay") {
                            if w.is_visible().unwrap_or(false) || !enabled {
                                let _ = w.hide();
                            } else {
                                let _ = w.show();
                            }
                        }
                    }
                })
                .build(),
        )
        .plugin(tauri_plugin_notification::init())
        .manage(state.clone())
        .setup(move |app| {
            if register_hotkey(app.handle(), &hotkey).is_err() {
                let _ = register_hotkey(app.handle(), "CTRL+SHIFT+G");
            }
            if let Some(w) = app.get_webview_window("main") {
                let h = app.handle().clone();
                w.on_window_event(move |ev| {
                    if let tauri::WindowEvent::CloseRequested { .. } = ev {
                        h.exit(0);
                    }
                });
            }
            process_loop(app.handle().clone(), state.clone());
            Ok(())
        })

        .invoke_handler(tauri::generate_handler![
            list_games, add_game, update_game, adjust_played_hours, delete_game, list_sessions, add_session,
            delete_session, active_games, get_settings, save_settings, set_detection, list_claims, claim_quest, rawg_search,
            export_database, export_json, import_json
        ])
        .run(tauri::generate_context!())
        .expect("error while running GameFinish");
}



#[derive(Serialize, Deserialize, Clone)]
struct RawgResult {
    id: i64,
    name: String,
    background_image: Option<String>,
    playtime: Option<i64>,
    genres: Vec<String>,
    released: Option<String>,
    slug: String,
}

#[tauri::command]
fn rawg_search(s: State<AppState>, query: String) -> Result<Vec<RawgResult>, String> {
    let q = query.trim().to_string();
    if q.is_empty() {
        return Err("Type a game title to search".into());
    }
    let key = {
        let c = lock(&s.db);
        setting(&c, "rawg_key", "")
    };
    if key.trim().is_empty() {
        return Err("Add a RAWG API key in Settings to search online (free at rawg.io/apidocs)".into());
    }
    let resp = ureq::get("https://api.rawg.io/api/games")
        .query("key", &key)
        .query("search", &q)
        .query("page_size", "8")
        .call()
        .map_err(|e| format!("RAWG request failed: {e}"))?;
    let body: serde_json::Value = resp.into_json().map_err(|e| format!("Bad RAWG response: {e}"))?;
    let mut out = Vec::new();
    if let Some(results) = body.get("results").and_then(|r| r.as_array()) {
        for r in results {
            let id = r.get("id").and_then(|v| v.as_i64()).unwrap_or(0);
            let name = r.get("name").and_then(|v| v.as_str()).unwrap_or("").to_string();
            if id == 0 || name.is_empty() { continue; }
            let background_image = r.get("background_image").and_then(|v| v.as_str()).map(|s| s.to_string());
            let playtime = r.get("playtime").and_then(|v| v.as_i64());
            let released = r.get("released").and_then(|v| v.as_str()).map(|s| s.to_string());
            let slug = r.get("slug").and_then(|v| v.as_str()).unwrap_or("").to_string();
            let genres = r.get("genres").and_then(|v| v.as_array()).map(|a| a.iter().filter_map(|g| g.get("name").and_then(|n| n.as_str()).map(|s| s.to_string())).collect()).unwrap_or_default();
            out.push(RawgResult { id, name, background_image, playtime, genres, released, slug });
        }
    }
    Ok(out)
}
