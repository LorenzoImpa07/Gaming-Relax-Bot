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

// Import handlers & commands
const ticketHandler = require('./events/ticketHandler');
const ticketButtons = require('./events/ticketButtons');
const guildMemberAdd = require('./events/guildMemberAdd'); // <-- Import del sistema di benvenuto
const setupCommand = require('./commands/setup-ticket');

// -------------------------------------------------------------
// GESTIONE EVENTO INGRESSO UTENTE (Benvenuto & Ruolo automatico)
// -------------------------------------------------------------
client.on('guildMemberAdd', async member => {
    await guildMemberAdd.execute(member);
});

client.on('interactionCreate', async interaction => {
    // 1. Gestione dei menu a tendina o bottoni dentro ai ticket (Prendi in carica, Chiudi, Selezione Candidatura)
    if (interaction.isButton() || (interaction.isStringSelectMenu() && interaction.customId !== 'ticket_main_menu')) {
        await ticketButtons.execute(interaction);
        return;
    }

    // 2. Gestione del menu a tendina principale del pannello ticket
    if (interaction.isStringSelectMenu() && interaction.customId === 'ticket_main_menu') {
        await ticketHandler.execute(interaction);
        return;
    }
     
    // 3. Command handling (Slash Commands)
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
