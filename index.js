require('dotenv').config();

const {
    Client,
    GatewayIntentBits,
    Collection,
    Events
} = require('discord.js');

const fs = require('node:fs');
const path = require('node:path');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages
    ]
});

client.commands = new Collection();

// Load command files
const commandsPath = path.join(__dirname, 'commands');

if (fs.existsSync(commandsPath)) {
    const commandFiles = fs.readdirSync(commandsPath)
        .filter(file => file.endsWith('.js'));

    for (const file of commandFiles) {
        const filePath = path.join(commandsPath, file);

        try {
            const command = require(filePath);

            if (!command.data || !command.execute) {
                console.error(`Invalid command file: ${file}`);
                continue;
            }

            client.commands.set(command.data.name, command);
            console.log(`Loaded command: /${command.data.name}`);
        } catch (error) {
            console.error(`Failed to load ${file}:`, error);
        }
    }
} else {
    console.log('The commands folder does not exist.');
}

// Bot ready
client.once(Events.ClientReady, readyClient => {
    console.log(`MUG 4 MUG online as ${readyClient.user.tag}`);
    console.log(`Loaded ${client.commands.size} commands.`);
});

// Handle slash commands
client.on(Events.InteractionCreate, async interaction => {
    if (!interaction.isChatInputCommand()) return;

    const command = client.commands.get(interaction.commandName);

    if (!command) {
        return interaction.reply({
            content: 'This command is not loaded yet.',
            ephemeral: true
        });
    }

    try {
        await command.execute(interaction, client);
    } catch (error) {
        console.error(error);

        const response = {
            content: 'Something went wrong. Please try again.',
            ephemeral: true
        };

        if (interaction.replied || interaction.deferred) {
            await interaction.followUp(response).catch(() => {});
        } else {
            await interaction.reply(response).catch(() => {});
        }
    }
});

// Token check
if (!process.env.DISCORD_TOKEN) {
    throw new Error('DISCORD_TOKEN is missing.');
}

client.login(process.env.DISCORD_TOKEN);
