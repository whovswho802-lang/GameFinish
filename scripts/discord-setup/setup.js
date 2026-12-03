// Creates GameFinish Discord roles, categories and channels from
// ../../docs/discord-server-template.json.
// Usage: set DISCORD_TOKEN and GUILD_ID env vars, then `npm start` (or `npm run dry`).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { Client, GatewayIntentBits, PermissionsBitField, ChannelType } from "discord.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const templatePath = join(__dirname, "..", "..", "docs", "discord-server-template.json");
const template = JSON.parse(readFileSync(templatePath, "utf8"));

const dryRun = process.argv.includes("--dry-run");
const token = process.env.DISCORD_TOKEN;
const guildId = process.env.GUILD_ID;

if (!token) { console.error("Missing DISCORD_TOKEN env var. Set it (do not hardcode)."); process.exit(1); }
if (!guildId) { console.error("Missing GUILD_ID env var (right-click server -> Copy Server ID)."); process.exit(1); }

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.once("ready", async () => {
  console.log(`Logged in as ${client.user.tag}${dryRun ? " [DRY RUN]" : ""}`);
  try {
    const guild = await client.guilds.fetch(guildId);

    // Roles
    const roleMap = new Map();
    for (const r of template.roles) {
      if (r.name === "@everyone") continue;
      if (dryRun) { console.log(`[role] ${r.name}`); roleMap.set(r.name, null); continue; }
      const existing = guild.roles.cache.find(x => x.name === r.name);
      if (existing) { roleMap.set(r.name, existing); console.log(`[role] exists: ${r.name}`); continue; }
      const created = await guild.roles.create({
        name: r.name,
        color: Number(r.color) || 0,
        hoist: !!r.hoist,
        permissions: new PermissionsBitField(BigInt(r.permissions || "0")),
        reason: "GameFinish server setup",
      });
      roleMap.set(r.name, created);
      console.log(`[role] created: ${r.name}`);
    }

    // Categories + channels
    for (const cat of template.categories) {
      let category;
      if (dryRun) {
        console.log(`[category] ${cat.name}`);
      } else {
        category = guild.channels.cache.find(c => c.type === ChannelType.GuildCategory && c.name === cat.name);
        if (!category) category = await guild.channels.create({ name: cat.name, type: ChannelType.GuildCategory, reason: "GameFinish server setup" });
        console.log(`[category] ${category.name}`);
      }
      for (const ch of cat.children) {
        if (dryRun) { console.log(`  [${ch.type}] ${ch.name}`); continue; }
        const exists = guild.channels.cache.find(c => c.parentId === category.id && c.name === ch.name);
        if (exists) { console.log(`  [${ch.type}] exists: ${ch.name}`); continue; }
        const type = ch.type === "voice" ? ChannelType.GuildVoice : ChannelType.GuildText;
        await guild.channels.create({ name: ch.name, type, parent: category.id, reason: "GameFinish server setup" });
        console.log(`  [${ch.type}] created: ${ch.name}`);
      }
    }

    console.log(dryRun ? "Dry run complete. No changes made." : "Setup complete.");
  } catch (err) {
    console.error("Setup failed:", err.message);
    process.exitCode = 1;
  } finally {
    await client.destroy();
  }
});

client.login(token);
