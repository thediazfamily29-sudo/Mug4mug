require('dotenv').config();
const http = require('http');
const fs = require('fs');
const path = require('path');
const { Client, Collection, GatewayIntentBits, Events } = require('discord.js');

if (!process.env.DISCORD_TOKEN) {
  console.error('Missing DISCORD_TOKEN environment variable.');
  process.exit(1);
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

client.commands = new Collection();
const commandsPath = path.join(__dirname, 'commands');

if (!fs.existsSync(commandsPath) || !fs.statSync(commandsPath).isDirectory()) {
  console.error('The commands directory is missing or is not a directory.');
  process.exit(1);
}

for (const file of fs.readdirSync(commandsPath).filter(f => f.endsWith('.js'))) {
  const command = require(path.join(commandsPath, file));
  if (command.data && command.execute) {
    client.commands.set(command.data.name, command);
    console.log(`Loaded command: ${command.data.name}`);
  }
}

const interactionHandler = require('./events/interactionCreate');
client.on(Events.InteractionCreate, interaction => interactionHandler(interaction, client));

client.once(Events.ClientReady, readyClient => {
  console.log(`MUG 4 MUG online as ${readyClient.user.tag}`);
});

const port = Number(process.env.PORT || 3000);
http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('MUG 4 MUG bot is running.');
}).listen(port, '0.0.0.0', () => {
  console.log(`Health-check server listening on ${port}`);
});

client.login(process.env.DISCORD_TOKEN);
