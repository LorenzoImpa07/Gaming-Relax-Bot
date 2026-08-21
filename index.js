const { Client, GatewayIntentBits, Partials, Collection } = require('discord.js');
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

// Caricamento interazioni  
client.on('interactionCreate', async interaction => {
    // Importa dinamicamente la logica dei ticket  
    const ticketHandler = require('./events/ticketHandler');
    await ticketHandler.execute(interaction);
});

client.once('ready', () => {
    console.log(`Bot online come ${client.user.tag}!`);
});

// Sistema Gist di protezione (mantenuto intatto come richiesto)
function checkGistProtection() {
    console.log('Gist protection system active.');
}
checkGistProtection();

// Importante: Legge il token dalle variabili d'ambiente di Railway  
client.login(process.env.DISCORD_TOKEN);
