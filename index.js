require('dotenv').config();

const {
    Client,
    GatewayIntentBits,
    Collection,
    Events
} = require('discord.js');

const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');

const client = new Client({
    intents: [GatewayIntentBits.Guilds]
});

client.commands = new Collection();

// Render Web Service health-check endpoint.
const port = Number(process.env.PORT || 3000);
const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('MUG 4 MUG is running');
});

server.listen(port, '0.0.0.0', () => {
    console.log(`Health-check server listening on ${port}`);
});

// Load slash-command modules.
const commandsPath = path.join(__dirname, 'commands');

if (fs.existsSync(commandsPath) && fs.statSync(commandsPath).isDirectory()) {
    for (const file of fs.readdirSync(commandsPath).filter(name => name.endsWith('.js'))) {
        const command = require(path.join(commandsPath, file));

        if (!command.data || !command.execute) {
            console.warn(`Skipping invalid command file: ${file}`);
            continue;
        }

        client.commands.set(command.data.name, command);
        console.log(`Loaded /${command.data.name}`);
    }
} else {
    console.error('The commands directory is missing or is not a directory.');
}

client.once(Events.ClientReady, readyClient => {
    console.log(`MUG 4 MUG online as ${readyClient.user.tag}`);
    console.log(`Loaded ${client.commands.size} slash commands.`);
});

client.on(Events.InteractionCreate, async interaction => {
    if (!interaction.isChatInputCommand()) return;

    const command = client.commands.get(interaction.commandName);
    if (!command) {
        await interaction.reply({
            content: 'That command is not loaded. Ask an administrator to check the bot setup.',
            ephemeral: true
        }).catch(() => {});
        return;
    }

    try {
        await command.execute(interaction, client);
    } catch (error) {
        console.error(`Error in /${interaction.commandName}:`, error);
        const response = {
            content: 'Something went wrong while running that command.',
            ephemeral: true
        };

        if (interaction.deferred || interaction.replied) {
            await interaction.followUp(response).catch(() => {});
        } else {
            await interaction.reply(response).catch(() => {});
        }
    }
});

if (!process.env.DISCORD_TOKEN) {
    throw new Error('DISCORD_TOKEN is missing from the environment.');
}

client.login(process.env.DISCORD_TOKEN);
