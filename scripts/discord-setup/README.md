# GameFinish Discord Setup Bot

Creates the GameFinish server structure (roles, categories, channels) from
docs/discord-server-template.json using discord.js v14.

## 1. Create the bot
1. https://discord.com/developers/applications -> New Application.
2. Bot tab -> Add Bot -> copy the token (keep secret).
3. OAuth2 -> URL Generator -> scope: bot; permissions: Manage Roles, Manage Channels. Invite it.
4. Enable Developer Mode, right-click server -> Copy Server ID (GUILD_ID).

## 2. Configure (env vars, never hardcode)
PowerShell:
  $env:DISCORD_TOKEN = "YOUR_BOT_TOKEN"
  $env:GUILD_ID = "YOUR_SERVER_ID"

## 3. Install and run
  cd scripts/discord-setup
  npm install
  npm run dry   # preview only
  npm start     # create roles + categories + channels

## Notes
- Idempotent: existing roles/channels are skipped.
- Bot role must sit ABOVE roles it creates.
- Only Guilds intent needed.
- Script never deletes anything.

