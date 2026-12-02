require('dotenv').config();

const express = require('express');
const fs = require('fs');
const path = require('path');
const {
    Client,
    GatewayIntentBits,
    Collection,
    Events
} = require('discord.js');

const app = express();
const PORT = process.env.PORT || 3000;

app.get('/', (req, res) => {
    res.status(200).send('MUG 4 MUG Bot is running!');
});

app.get('/health', (req, res) => {
    res.status(200).json({ status: 'online' });
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Health-check server listening on ${PORT}`);
});

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers
    ]
});

client.commands = new Collection();

const commandsPath = path.join(__dirname, 'commands');

if (!fs.existsSync(commandsPath) || !fs.statSync(commandsPath).isDirectory()) {
    console.error('ERROR: commands must be a folder.');
    process.exit(1);
}

for (const file of fs.readdirSync(commandsPath).filter(f => f.endsWith('.js'))) {
    const command = require(path.join(commandsPath, file));

    if (command.data && command.execute) {
        client.commands.set(command.data.name, command);
        console.log(`Loaded /${command.data.name}`);
    }
}

const interactionHandler = require('./events/interactionCreate');

client.on(Events.InteractionCreate, interactionHandler);

client.once(Events.ClientReady, () => {
    console.log(`MUG 4 MUG online as ${client.user.tag}`);
    console.log(`Loaded ${client.commands.size} slash commands.`);
});

client.login(process.env.DISCORD_TOKEN);
