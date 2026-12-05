require('dotenv').config();

const express = require('express');
const fs = require('fs');
const path = require('path');

const {
    Client,
    GatewayIntentBits,
    Collection,
    Events,
    REST,
    Routes
} = require('discord.js');

// =====================================================
// CONFIGURATION
// =====================================================

const PORT = process.env.PORT || 10000;
const TOKEN = process.env.DISCORD_TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;
const GUILD_ID = process.env.GUILD_ID;

const KEEP_ALIVE_INTERVAL = 5 * 60 * 1000;

// =====================================================
// CHECK REQUIRED ENVIRONMENT VARIABLES
// =====================================================

if (!TOKEN) {
    console.error('[ERROR] DISCORD_TOKEN is missing from Render.');
    process.exit(1);
}

// =====================================================
// DISCORD CLIENT
// =====================================================

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers
    ]
});

client.commands = new Collection();

// =====================================================
// EXPRESS HEALTH CHECK SERVER
// =====================================================

const app = express();

app.disable('x-powered-by');

app.get('/', (req, res) => {
    res.status(200).send('MUG 4 MUG Bot is running!');
});

app.get('/health', (req, res) => {
    res.status(200).json({
        status: 'online',
        bot: client.isReady() ? 'connected' : 'starting',
        commands: client.commands.size,
        uptime: Math.floor(process.uptime())
    });
});

const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`[WEB] Health server listening on ${PORT}`);
});

// =====================================================
// LOAD COMMAND FILES
// =====================================================

function loadCommands() {
    const commandsPath = path.join(__dirname, 'commands');

    if (!fs.existsSync(commandsPath)) {
        throw new Error('The commands folder is missing.');
    }

    if (!fs.statSync(commandsPath).isDirectory()) {
        throw new Error('The commands path is not a folder.');
    }

    const files = fs.readdirSync(commandsPath)
        .filter(file => file.endsWith('.js'));

    if (files.length === 0) {
        console.warn('[COMMANDS] No command files found.');
    }

    for (const file of files) {
        const filePath = path.join(commandsPath, file);

        try {
            delete require.cache[require.resolve(filePath)];

            const command = require(filePath);

            if (!command.data || typeof command.execute !== 'function') {
                console.warn(`[COMMANDS] Skipped ${file}: invalid command.`);
                continue;
            }

            const commandName = command.data.name;

            if (!commandName) {
                console.warn(`[COMMANDS] Skipped ${file}: missing command name.`);
                continue;
            }

            if (client.commands.has(commandName)) {
                console.warn(`[COMMANDS] Duplicate command: /${commandName}`);
                continue;
            }

            client.commands.set(commandName, command);

            console.log(`[COMMANDS] Loaded /${commandName}`);

        } catch (error) {
            console.error(`[COMMANDS] Failed to load ${file}:`, error);
        }
    }

    console.log(`[COMMANDS] Total loaded: ${client.commands.size}`);
}

// =====================================================
// REGISTER SLASH COMMANDS
// =====================================================

async function registerCommands() {
    if (!CLIENT_ID || !GUILD_ID) {
        console.warn(
            '[COMMANDS] CLIENT_ID or GUILD_ID missing. Registration skipped.'
        );
        return;
    }

    const commands = Array.from(client.commands.values())
        .map(command => command.data.toJSON());

    const rest = new REST({ version: '10' }).setToken(TOKEN);

    try {
        console.log(`[COMMANDS] Registering ${commands.length} commands...`);

        await rest.put(
            Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID),
            { body: commands }
        );

        console.log('[COMMANDS] Successfully registered with Discord.');

    } catch (error) {
        console.error('[COMMANDS] Registration failed:', error);
        throw error;
    }
}

// =====================================================
// INTERACTION HANDLER
// =====================================================

const interactionHandler = require('./events/interactionCreate');

client.on(Events.InteractionCreate, async interaction => {
    try {
        await interactionHandler(interaction);
    } catch (error) {
        console.error('[INTERACTION ERROR]', error);

        const response = {
            content: 'Something went wrong. Please try again later.',
            ephemeral: true
        };

        try {
            if (interaction.isRepliable()) {
                if (interaction.deferred || interaction.replied) {
                    await interaction.followUp(response);
                } else {
                    await interaction.reply(response);
                }
            }
        } catch (replyError) {
            console.error('[REPLY ERROR]', replyError);
        }
    }
});

// =====================================================
// BOT READY
// =====================================================

client.once(Events.ClientReady, readyClient => {
    console.log('================================');
    console.log('[BOT] MUG 4 MUG is online!');
    console.log(`[BOT] Logged in as ${readyClient.user.tag}`);
    console.log(`[BOT] Servers: ${readyClient.guilds.cache.size}`);
    console.log(`[BOT] Commands: ${client.commands.size}`);
    console.log('================================');
});

// =====================================================
// KEEP ALIVE / HEALTH CHECK
// =====================================================

function startKeepAlive() {
    const url = process.env.RENDER_EXTERNAL_URL;

    if (!url) {
        console.log('[KEEP ALIVE] No RENDER_EXTERNAL_URL configured.');
        return;
    }

    const timer = setInterval(async () => {
        try {
            const response = await fetch(`${url}/health`, {
                signal: AbortSignal.timeout(5000)
            });

            console.log(`[KEEP ALIVE] Health check: ${response.status}`);

        } catch (error) {
            console.error('[KEEP ALIVE]', error.message);
        }
    }, KEEP_ALIVE_INTERVAL);

    timer.unref();

    console.log('[KEEP ALIVE] Health checks enabled.');
}

// =====================================================
// ERROR HANDLING
// =====================================================

client.on(Events.Error, error => {
    console.error('[DISCORD CLIENT ERROR]', error);
});

process.on('unhandledRejection', error => {
    console.error('[UNHANDLED REJECTION]', error);
});

process.on('uncaughtException', error => {
    console.error('[UNCAUGHT EXCEPTION]', error);
    process.exit(1);
});

// =====================================================
// GRACEFUL SHUTDOWN
// =====================================================

let shuttingDown = false;

async function shutdown(signal) {
    if (shuttingDown) return;

    shuttingDown = true;

    console.log(`[SYSTEM] Received ${signal}. Shutting down...`);

    client.destroy();

    server.close(() => {
        console.log('[SYSTEM] HTTP server closed.');
        process.exit(0);
    });

    setTimeout(() => {
        console.error('[SYSTEM] Forced shutdown.');
        process.exit(1);
    }, 10000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// =====================================================
// START BOT
// =====================================================

async function startBot() {
    try {
        loadCommands();

        await registerCommands();

        startKeepAlive();

        await client.login(TOKEN);

    } catch (error) {
        console.error('[STARTUP ERROR]', error);

        server.close(() => {
            process.exit(1);
        });
    }
}

startBot();
