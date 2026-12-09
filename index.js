require('dotenv').config();

const express = require('express');
const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');

const {
    Client,
    GatewayIntentBits,
    Collection,
    Events,
    REST,
    Routes
} = require('discord.js');

const {
    joinVoiceChannel,
    VoiceConnectionStatus,
    entersState
} = require('@discordjs/voice');

// =====================================================
// CONFIGURATION
// =====================================================

const PORT = process.env.PORT || 10000;

const TOKEN = process.env.DISCORD_TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;
const GUILD_ID = process.env.GUILD_ID;
const VOICE_CHANNEL_ID = process.env.VOICE_CHANNEL_ID;

const RECONNECT_DELAY = 5000;
const KEEP_ALIVE_INTERVAL = 5 * 60 * 1000;

// =====================================================
// ENVIRONMENT CHECKS
// =====================================================

if (!TOKEN) {
    console.error('[ERROR] DISCORD_TOKEN is missing.');
    process.exit(1);
}

if (!CLIENT_ID) {
    console.error('[ERROR] CLIENT_ID is missing.');
    process.exit(1);
}

if (!GUILD_ID) {
    console.error('[ERROR] GUILD_ID is missing.');
    process.exit(1);
}

if (!VOICE_CHANNEL_ID) {
    console.error('[ERROR] VOICE_CHANNEL_ID is missing.');
    process.exit(1);
}

// =====================================================
// STATE
// =====================================================

let voiceConnection = null;
let reconnectTimer = null;
let keepAliveTimer = null;

let joiningVoice = false;
let shuttingDown = false;

// =====================================================
// DISCORD CLIENT
// =====================================================

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildVoiceStates
    ]
});

client.commands = new Collection();

// =====================================================
// EXPRESS HEALTH SERVER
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
        voice: voiceConnection?.state.status || 'disconnected',
        commands: client.commands.size,
        uptime: Math.floor(process.uptime())
    });
});

const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`[WEB] Health server listening on port ${PORT}`);
    startKeepAlive();
});

// =====================================================
// KEEP ALIVE
// =====================================================

function startKeepAlive() {
    if (keepAliveTimer) {
        clearInterval(keepAliveTimer);
    }

    const baseUrl = process.env.RENDER_EXTERNAL_URL;

    if (!baseUrl) {
        console.warn(
            '[KEEP ALIVE] RENDER_EXTERNAL_URL is missing. Using localhost.'
        );
    }

    const url = baseUrl || `http://localhost:${PORT}`;
    const protocol = url.startsWith('https://') ? https : http;

    console.log('[KEEP ALIVE] Started.');
    console.log(`[KEEP ALIVE] Checking ${url}/health`);

    keepAliveTimer = setInterval(() => {
        if (shuttingDown) return;

        const request = protocol.get(
            `${url}/health`,
            { timeout: 10000 },
            response => {
                console.log(
                    `[KEEP ALIVE] Health check: ${response.statusCode}`
                );

                response.resume();
            }
        );

        request.on('timeout', () => {
            request.destroy(
                new Error('Health check timed out.')
            );
        });

        request.on('error', error => {
            console.error('[KEEP ALIVE ERROR]', error.message);
        });

    }, KEEP_ALIVE_INTERVAL);

    keepAliveTimer.unref();
}

// =====================================================
// LOAD COMMANDS
// =====================================================

function loadCommands() {
    const commandsPath = path.join(__dirname, 'commands');

    if (!fs.existsSync(commandsPath)) {
        console.warn('[COMMANDS] Commands folder not found.');
        return;
    }

    const files = fs.readdirSync(commandsPath)
        .filter(file => file.endsWith('.js'));

    for (const file of files) {
        const filePath = path.join(commandsPath, file);

        try {
            delete require.cache[require.resolve(filePath)];

            const command = require(filePath);

            if (
                !command.data ||
                typeof command.execute !== 'function'
            ) {
                console.warn(`[COMMANDS] Skipped ${file}.`);
                continue;
            }

            const name = command.data.name;

            if (!name) {
                console.warn(
                    `[COMMANDS] Missing command name in ${file}.`
                );
                continue;
            }

            if (client.commands.has(name)) {
                console.warn(
                    `[COMMANDS] Duplicate command: ${name}`
                );
                continue;
            }

            client.commands.set(name, command);

            console.log(`[COMMANDS] Loaded /${name}`);

        } catch (error) {
            console.error(
                `[COMMANDS] Failed loading ${file}:`,
                error
            );
        }
    }

    console.log(`[COMMANDS] Total: ${client.commands.size}`);
}

// =====================================================
// REGISTER SLASH COMMANDS
// =====================================================

async function registerCommands() {
    const commands = Array.from(client.commands.values())
        .map(command => command.data.toJSON());

    const rest = new REST({ version: '10' }).setToken(TOKEN);

    console.log(
        `[COMMANDS] Registering ${commands.length} commands...`
    );

    await rest.put(
        Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID),
        { body: commands }
    );

    console.log('[COMMANDS] Successfully registered.');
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

        if (!interaction.isRepliable()) return;

        const response = {
            content: 'Something went wrong. Please try again later.',
            ephemeral: true
        };

        try {
            if (interaction.deferred || interaction.replied) {
                await interaction.followUp(response);
            } else {
                await interaction.reply(response);
            }
        } catch (replyError) {
            console.error('[REPLY ERROR]', replyError);
        }
    }
});

// =====================================================
// VOICE RECONNECTION
// =====================================================

function scheduleVoiceReconnect() {
    if (
        shuttingDown ||
        reconnectTimer ||
        joiningVoice
    ) {
        return;
    }

    console.log('[VOICE] Scheduling reconnection...');

    reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        connectToVoice();
    }, RECONNECT_DELAY);

    reconnectTimer.unref();
}

// =====================================================
// CONNECT TO VOICE CHANNEL
// =====================================================

async function connectToVoice() {
    if (
        shuttingDown ||
        joiningVoice ||
        !client.isReady()
    ) {
        return;
    }

    joiningVoice = true;

    try {
        const guild = await client.guilds.fetch(GUILD_ID);

        const channel = await guild.channels.fetch(
            VOICE_CHANNEL_ID
        );

        if (
            !channel ||
            channel.isDMBased() ||
            !channel.isVoiceBased()
        ) {
            throw new Error('Voice channel is invalid.');
        }

        if (voiceConnection) {
            const oldConnection = voiceConnection;
            voiceConnection = null;
            oldConnection.destroy();
        }

        console.log(`[VOICE] Joining ${channel.name}...`);

        const connection = joinVoiceChannel({
            channelId: channel.id,
            guildId: guild.id,
            adapterCreator: guild.voiceAdapterCreator,
            selfDeaf: true,
            selfMute: true
        });

        voiceConnection = connection;

        connection.on(
            VoiceConnectionStatus.Ready,
            () => {
                console.log(
                    `[VOICE] Connected to ${channel.name}!`
                );
            }
        );

        connection.on(
            VoiceConnectionStatus.Disconnected,
            async () => {
                console.warn('[VOICE] Connection disconnected.');

                try {
                    await Promise.race([
                        entersState(
                            connection,
                            VoiceConnectionStatus.Signalling,
                            10000
                        ),

                        entersState(
                            connection,
                            VoiceConnectionStatus.Connecting,
                            10000
                        ),

                        entersState(
                            connection,
                            VoiceConnectionStatus.Ready,
                            10000
                        )
                    ]);

                    console.log('[VOICE] Connection recovered.');

                } catch {
                    if (voiceConnection === connection) {
                        connection.destroy();
                        voiceConnection = null;
                        scheduleVoiceReconnect();
                    }
                }
            }
        );

        connection.on(
            VoiceConnectionStatus.Destroyed,
            () => {
                if (voiceConnection === connection) {
                    voiceConnection = null;
                }

                scheduleVoiceReconnect();
            }
        );

        connection.on('error', error => {
            console.error('[VOICE ERROR]', error);
        });

    } catch (error) {
        console.error('[VOICE ERROR]', error.message);
        scheduleVoiceReconnect();

    } finally {
        joiningVoice = false;
    }
}

// =====================================================
// BOT READY
// =====================================================

client.once(Events.ClientReady, async readyClient => {
    console.log('================================');
    console.log('[BOT] MUG 4 MUG is online!');
    console.log(`[BOT] Logged in as ${readyClient.user.tag}`);
    console.log(`[BOT] Servers: ${readyClient.guilds.cache.size}`);
    console.log(`[BOT] Commands: ${client.commands.size}`);
    console.log('================================');

    await connectToVoice();
});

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

async function shutdown(signal) {
    if (shuttingDown) return;

    shuttingDown = true;

    console.log(
        `[SYSTEM] Received ${signal}. Shutting down...`
    );

    if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
    }

    if (keepAliveTimer) {
        clearInterval(keepAliveTimer);
        keepAliveTimer = null;
    }

    if (voiceConnection) {
        voiceConnection.destroy();
        voiceConnection = null;
    }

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
        console.log('[SYSTEM] Starting MUG 4 MUG...');

        loadCommands();

        await registerCommands();

        await client.login(TOKEN);

    } catch (error) {
        console.error('[STARTUP ERROR]', error);
        process.exit(1);
    }
}

startBot();
