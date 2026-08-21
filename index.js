const { Client, GatewayIntentBits, Partials, REST, Routes, SlashCommandBuilder } = require('discord.js');
const fs = require('fs');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers
    ],
    partials: [Partials.Channel]
});

// Import handlers
const ticketHandler = require('./events/ticketHandler');
const setupCommand = require('./commands/setup-ticket');

client.on('interactionCreate', async interaction => {
    // Ticket handling
    await ticketHandler.execute(interaction);
    
    // Command handling
    if (interaction.isChatInputCommand()) {
        if (interaction.commandName === 'setup-ticket') {
            await setupCommand.execute(interaction);
        }
    }
});

client.once('ready', async () => {
    console.log(`Bot online come ${client.user.tag}!`);
    
    // Register command
    const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);
    await rest.put(Routes.applicationCommands(client.user.id), {
        body: [
            new SlashCommandBuilder()
                .setName('setup-ticket')
                .setDescription('Invia il pannello dei ticket')
        ]
    });
});

client.login(process.env.DISCORD_TOKEN);