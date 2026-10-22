const { Client, GatewayIntentBits, Partials, REST, Routes, SlashCommandBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder, ChannelSelectMenuBuilder, ChannelType, EmbedBuilder, AttachmentBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits } = require('discord.js');
const fs = require('fs');
const http = require('http');
const path = require('path');

// -------------------------------------------------------------
// SERVER HTTP (Keep-Alive per Web Service su Render)
// -------------------------------------------------------------
http.createServer((req, res) => {
    res.write("Bot Gaming Relax online!");
    res.end();
}).listen(process.env.PORT || 3000);

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildVoiceStates, // Necessario per le stanze vocali temporanee e statistiche
        GatewayIntentBits.GuildPresences // Necessario per rilevare gli utenti online
    ],
    partials: [Partials.Channel]
});

// Import handlers & commands
const ticketHandler = require('./events/ticketHandler');
const ticketButtons = require('./events/ticketButtons');
const guildMemberAdd = require('./events/guildMemberAdd'); 
const tempVcHandler = require('./events/tempVcHandler'); // Importa il gestore delle stanze vocali private
const communityTools = require('./commands/community-tools'); // Importa i comandi Sondaggio ed Evento
const setupStatsCommand = require('./commands/setup-stats'); // Importa il comando setup statistiche
const setupCommand = require('./commands/setup-ticket');
const moderationCommands = require('./commands/moderation-commands');
const ticketManageCommand = require('./commands/ticket-manage');
const socialConfigCommand = require('./commands/social-config');
const setupStoreCommand = require('./commands/setup-store');
const setupTempVcCommand = require('./commands/setup-temp-vc'); // Importa il comando setup stanze private
const customModeration = require('./events/customModeration'); // Importa la moderazione custom

// Mappe temporanee per memorizzare i dati dei pannelli e delle recensioni
const panelSetupCache = new Map();
const giveawaySetupCache = new Map();
global.clientReviewCache = new Map(); // Cache globale per le recensioni dei ticket

// -------------------------------------------------------------
// GESTIONE CONFIGURAZIONE & NOTIFICHE VIDEO SOCIAL
// -------------------------------------------------------------
const configPath = path.join(__dirname, 'config.json');

function loadConfig() {
    if (fs.existsSync(configPath)) {
        try {
            return JSON.parse(fs.readFileSync(configPath, 'utf8'));
        } catch (error) {
            console.error('Errore nella lettura del file config.json:', error);
        }
    }
    return {};
}

/**
 * Funzione per inviare la notifica del video nei rispettivi canali configurati
 * @param {Client} client - Istanza del client Discord
 * @param {string} platform - Piattaforma ('tiktok', 'instagram', 'youtube')
 * @param {Object} videoData - Dati del video { title, url, thumbnail }
 */
async function sendVideoNotification(client, platform, videoData) {
    const config = loadConfig();
    const socialConfig = config.socials?.[platform];
    if (!socialConfig) return;

    const channel = await client.channels.fetch(socialConfig.channelId).catch(() => null);
    if (!channel) return;

    const roleId = '1540361370149724240';

    const platformInfo = {
        tiktok: { name: 'TikTok', color: '#000000', emoji: '🎬' },
        instagram: { name: 'Instagram', color: '#E1306C', emoji: '📸' },
        youtube: { name: 'YouTube', color: '#FF0000', emoji: '▶️' }
    };

    const currentPlatform = platformInfo[platform] || { name: 'Social', color: '#2b2d31', emoji: '🚀' };

    const embed = new EmbedBuilder()
        .setColor(currentPlatform.color)
        .setTitle(`${currentPlatform.emoji} Nuovo video su ${currentPlatform.name}!`)
        .setDescription(`**${videoData.title}**\n\nUn nuovo contenuto è appena stato pubblicato. Corri a vederlo!`)
        .setAuthor({
            name: "Gaming Relax",
            iconURL: "https://raw.githubusercontent.com/tuo-repo/Gaming-Relax-Bot-main/main/benvenuto.jpg"
        })
        .addFields(
            { name: '🔗 Link diretto', value: `[Guarda il video su ${currentPlatform.name}](${videoData.url})` }
        )
        .setTimestamp()
        .setFooter({ text: 'Gaming Relax • Video Notifications', iconURL: client.user.displayAvatarURL() });

    if (videoData.thumbnail) {
        embed.setImage(videoData.thumbnail);
    }

    const button = new ButtonBuilder()
        .setLabel(`Guarda su ${currentPlatform.name}`)
        .setStyle(ButtonStyle.Link)
        .setURL(videoData.url);

    const row = new ActionRowBuilder().addComponents(button);

    await channel.send({
        content: `<@&${roleId}> È uscito un nuovo video!`,
        embeds: [embed],
        components: [row]
    });
}

module.exports = { sendVideoNotification };

// -------------------------------------------------------------
// GESTIONE EVENTO MESSAGGIO (Anti-Mass Mention)
// -------------------------------------------------------------
client.on('messageCreate', async message => {
    await customModeration.handleMessage(message);
});

// -------------------------------------------------------------
// GESTIONE EVENTO INGRESSO UTENTE (Benvenuto & Ruolo automatico)
// -------------------------------------------------------------
client.on('guildMemberAdd', async member => {
    await guildMemberAdd.execute(member);
});

// -------------------------------------------------------------
// GESTIONE STANZE VOCALI TEMPORANEE (Joint to Create)
// -------------------------------------------------------------
client.on('voiceStateUpdate', async (oldState, newState) => {
    await tempVcHandler.handleVoiceState(oldState, newState, client);
});

client.on('interactionCreate', async interaction => {
    
    // -------------------------------------------------------------
    // GESTIONE PULSANTI, MENU E MODALI STANZE VOCALI PRIVATE
    // -------------------------------------------------------------
    if ((interaction.isButton() && interaction.customId.startsWith('vc_')) || 
        (interaction.isUserSelectMenu() && interaction.customId.startsWith('vc_select_')) ||
        (interaction.isModalSubmit() && interaction.customId.startsWith('vc_modal_limit_'))) {
        await tempVcHandler.handleButtonOrMenu(interaction);
        return;
    }

    // -------------------------------------------------------------
    // GESTIONE AUTO RUOLI CON PULSANTI (TOGGLE)
    // -------------------------------------------------------------
    if (interaction.isButton() && interaction.customId.startsWith('role_')) {
        await interaction.deferReply({ ephemeral: true });

        const roleId = interaction.customId.replace('role_', '');
        const member = interaction.member;
        const role = interaction.guild.roles.cache.get(roleId);

        if (!role) {
            return interaction.editReply({ content: '❌ Errore: Il ruolo selezionato non esiste o è stato eliminato dal server.' });
        }

        try {
            if (member.roles.cache.has(roleId)) {
                await member.roles.remove(roleId);
                await interaction.editReply({ content: `✅ Ti è stato **rimosso** il ruolo: **${role.name}**` });
            } else {
                await member.roles.add(roleId);
                await interaction.editReply({ content: `🎉 Ti è stato **assegnato** il ruolo: **${role.name}**` });
            }
        } catch (error) {
            console.error('Errore nella gestione dei ruoli automatici:', error);
            await interaction.editReply({ content: '❌ Si è verificato un errore. Assicurati che il bot abbia il permesso "Gestione Ruoli" e che il suo ruolo gerarchico sia posizionato sopra quelli da assegnare.' });
        }
        return;
    }

    // -------------------------------------------------------------
    // GESTIONE PRENOTAZIONE CONSULENZA PC
    // -------------------------------------------------------------

    // 1. L'utente clicca su "Prenota" nel pannello consulenze -> Apre il Modale
    if (interaction.isButton() && interaction.customId === 'open_booking_modal') {
        const modal = new ModalBuilder()
            .setCustomId('submit_booking_modal')
            .setTitle('📅 Modulo Prenotazione Consulenza');

        const dateInput = new TextInputBuilder()
            .setCustomId('booking_date')
            .setLabel('Data desiderata (es. 25/08/2026)')
            .setStyle(TextInputStyle.Short)
            .setPlaceholder('GG/MM/AAAA')
            .setRequired(true)
            .setMaxLength(20);

        const timeInput = new TextInputBuilder()
            .setCustomId('booking_time')
            .setLabel('Orario desiderato (es. 16:30)')
            .setStyle(TextInputStyle.Short)
            .setPlaceholder('HH:MM')
            .setRequired(true)
            .setMaxLength(10);

        const detailsInput = new TextInputBuilder()
            .setCustomId('booking_details')
            .setLabel('Budget / Info sulla Build o Problema')
            .setStyle(TextInputStyle.Paragraph)
            .setPlaceholder('Descrivi brevemente cosa ti serve (es. PC da 1200€ o problema tecnico)...')
            .setRequired(true)
            .setMaxLength(1000);

        modal.addComponents(
            new ActionRowBuilder().addComponents(dateInput),
            new ActionRowBuilder().addComponents(timeInput),
            new ActionRowBuilder().addComponents(detailsInput)
        );

        await interaction.showModal(modal);
        return;
    }

    // 2. L'utente invia il Modale di prenotazione -> Invia il resoconto nel canale staff
    if (interaction.isModalSubmit() && interaction.customId === 'submit_booking_modal') {
        await interaction.deferReply({ ephemeral: true });

        const date = interaction.fields.getTextInputValue('booking_date');
        const time = interaction.fields.getTextInputValue('booking_time');
        const details = interaction.fields.getTextInputValue('booking_details');

        const STAFF_BOOKING_CHANNEL_ID = '1540889598039957624';
        const staffChannel = interaction.guild.channels.cache.get(STAFF_BOOKING_CHANNEL_ID);

        if (!staffChannel) {
            return interaction.editReply({ content: '❌ Errore critico: Il canale staff per le prenotazioni non è stato trovato.' });
        }

        const staffEmbed = new EmbedBuilder()
            .setColor('#5865F2')
            .setTitle('📥 Nuova Richiesta di Consulenza PC')
            .setDescription(
                `👤 **Utente:** <@${interaction.user.id}> (${interaction.user.tag})\n\n` +
                `📅 **Data Proposta:** ${date}\n` +
                `⏰ **Orario Proposto:** ${time}\n\n` +
                `📋 **Dettagli / Richiesta:**\n${details}`
            )
            .setFooter({ text: `ID Utente: ${interaction.user.id}` })
            .setTimestamp();

        // Pulsanti per lo staff (Accetta / Stabilisci Orario)
        const staffRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`accept_booking_${interaction.user.id}`)
                .setLabel('Accetta')
                .setStyle(ButtonStyle.Success)
                .setEmoji('✅'),
            new ButtonBuilder()
                .setCustomId(`reschedule_booking_${interaction.user.id}`)
                .setLabel('Stabilisci Orario')
                .setStyle(ButtonStyle.Primary)
                .setEmoji('🕒')
        );

        await staffChannel.send({
            embeds: [staffEmbed],
            components: [staffRow]
        });

        await interaction.editReply({ content: '✅ La tua richiesta di prenotazione è stata inviata con successo allo staff! Ti ricontatteranno presto.' });
        return;
    }

    // 3. Lo staff clicca "Accetta" sulla prenotazione
    if (interaction.isButton() && interaction.customId.startsWith('accept_booking_')) {
        const targetUserId = interaction.customId.replace('accept_booking_', '');
        
        if (!interaction.member.permissions.has(PermissionFlagsBits.ManageMessages)) {
            return interaction.reply({ content: '❌ Non hai i permessi per gestire le prenotazioni.', ephemeral: true });
        }

        await interaction.deferUpdate();

        const oldEmbed = interaction.message.embeds[0];
        const updatedEmbed = EmbedBuilder.from(oldEmbed)
            .setColor('#57f287')
            .setTitle('✅ Consulenza Accettata')
            .addFields({ name: 'Stato', value: `Accettato da <@${interaction.user.id}>` });

        const disabledRow = new ActionRowBuilder().addComponents(
            ButtonBuilder.from(interaction.message.components[0].components[0]).setDisabled(true).setStyle(ButtonStyle.Secondary),
            ButtonBuilder.from(interaction.message.components[0].components[1]).setDisabled(true)
        );

        await interaction.message.edit({ embeds: [updatedEmbed], components: [disabledRow] });

        try {
            const targetUser = await client.users.fetch(targetUserId);
            await targetUser.send(`🎉 **Gaming Relax | Prenotazione Confermata!**\nIl tuo appuntamento per la consulenza PC è stato **accettato** dallo staff. Ti aspettiamo nel server all'orario concordato!`);
        } catch (err) {
            console.error('Impossibile inviare il DM all\'utente:', err);
        }
        return;
    }

    // 4. Lo staff clicca "Stabilisci Orario" -> Apre il modale per scrivere la proposta
    if (interaction.isButton() && interaction.customId.startsWith('reschedule_booking_')) {
        const targetUserId = interaction.customId.replace('reschedule_booking_', '');

        if (!interaction.member.permissions.has(PermissionFlagsBits.ManageMessages)) {
            return interaction.reply({ content: '❌ Non hai i permessi per gestire le prenotazioni.', ephemeral: true });
        }

        const modal = new ModalBuilder
