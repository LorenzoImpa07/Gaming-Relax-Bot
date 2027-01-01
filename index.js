const { Client, GatewayIntentBits, Partials, REST, Routes, SlashCommandBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder, ChannelSelectMenuBuilder, ChannelType, EmbedBuilder, AttachmentBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits, ActivityType } = require('discord.js');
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
const verificationHandler = require('./events/verificationHandler'); // Importa il gestore verifiche
const tempVcHandler = require('./events/tempVcHandler'); // Importa il gestore delle stanze vocali private
const communityTools = require('./commands/community-tools'); // Importa i comandi Sondaggio ed Evento
const setupStatsCommand = require('./commands/setup-stats'); // Importa il comando setup statistiche
const setupVerificaCommand = require('./commands/setup-verifica'); // Importa il comando setup verifica
const mansioniCommand = require('./commands/mansioni'); // Importa il comando assegnazione mansioni staff
const setupCommand = require('./commands/setup-ticket');
const moderationCommands = require('./commands/moderation-commands');
const ticketManageCommand = require('./commands/ticket-manage');
const socialConfigCommand = require('./commands/social-config');
const setupStoreCommand = require('./commands/setup-store');
const setupTempVcCommand = require('./commands/setup-temp-vc'); // Importa il comando setup stanze private
const ruoloNataleCommand = require('./commands/ruolo-natale'); // Modulo separato riscatto ruolo natalizio
const preventivoCommand = require('./commands/preventivo'); // Modulo preventivi clienti
const customModeration = require('./events/customModeration'); // Importa la moderazione custom
const autoResponder = require('./events/autoResponder'); // Risposte automatiche intelligenti

// Mappe temporanee per memorizzare i dati dei pannelli e delle recensioni
const panelSetupCache = new Map();
const giveawaySetupCache = new Map();
global.clientReviewCache = new Map(); // Cache globale per le recensioni dei ticket

// -------------------------------------------------------------
// GESTIONE CONFIGURAZIONE & NOTIFICHE VIDEO SOCIAL
// -------------------------------------------------------------
const configPath = path.join(__dirname, 'config.json');
const GAMING_RELAX_LOGO_FILE = path.join(__dirname, 'logo.png');
const GAMING_RELAX_LOGO_URL = 'https://raw.githubusercontent.com/LorenzoImpa07/Gaming-Relax-Bot/main/logo.png';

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
            iconURL: GAMING_RELAX_LOGO_URL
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
// GESTIONE EVENTO MESSAGGIO (Anti-Mass Mention & Auto-Risposte)
// -------------------------------------------------------------
client.on('messageCreate', async message => {
    try {
        await customModeration.handleMessage(message);
    } catch (err) {
        console.error('[CUSTOM MODERATION ERROR]', err);
    }

    try {
        await autoResponder.handleMessage(message);
    } catch (err) {
        console.error('[AUTO RESPONDER ERROR]', err);
    }
});

// -------------------------------------------------------------
// GESTIONE EVENTO INGRESSO UTENTE (Benvenuto, Non Verificato & Ruolo automatico)
// -------------------------------------------------------------
client.on('guildMemberAdd', async member => {
    try {
        await verificationHandler.handleMemberJoin(member);
    } catch (err) {
        console.error('[VERIFY JOIN ERROR]', err);
    }

    try {
        await guildMemberAdd.execute(member);
    } catch (err) {
        console.error('[WELCOME ERROR]', err);
    }
});

// -------------------------------------------------------------
// GESTIONE STANZE VOCALI TEMPORANEE (Joint to Create)
// -------------------------------------------------------------
client.on('voiceStateUpdate', async (oldState, newState) => {
    await tempVcHandler.handleVoiceState(oldState, newState, client);
});

client.on('interactionCreate', async interaction => {

    // -------------------------------------------------------------
    // RISCATTO UNICO RUOLO NATALIZIO (MODULO SEPARATO)
    // -------------------------------------------------------------
    if (interaction.isButton() && interaction.customId.startsWith('claim_xmas_role_')) {
        await ruoloNataleCommand.handleButton(interaction);
        return;
    }

    // -------------------------------------------------------------
    // PULSANTI PREVENTIVI CLIENTI (MODULO SEPARATO)
    // -------------------------------------------------------------
    if (interaction.isButton() && (interaction.customId.startsWith('quote_accept_') || interaction.customId.startsWith('quote_decline_'))) {
        await preventivoCommand.handleButton(interaction);
        return;
    }

    // -------------------------------------------------------------
    // PULSANTE VERIFICA UTENTE
    // -------------------------------------------------------------
    if (interaction.isButton() && interaction.customId === 'verify_user_button') {
        await verificationHandler.handleVerifyButton(interaction);
        return;
    }

    // -------------------------------------------------------------
    // PULSANTI MANSIONI STAFF
    // -------------------------------------------------------------
    if (interaction.isButton() && interaction.customId.startsWith('task_')) {
        await mansioniCommand.handleButton(interaction);
        return;
    }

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
            .setPlaceholder('Descrivi brevemente cosa ti serve (es. Sito da 1200€ o problema tecnico)...')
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

        const modal = new ModalBuilder()
            .setCustomId(`submit_reschedule_${targetUserId}`)
            .setTitle('🕒 Proponi Nuovo Orario');

        const newTimeInput = new TextInputBuilder()
            .setCustomId('new_time_text')
            .setLabel('Inserisci il nuovo orario / data')
            .setStyle(TextInputStyle.Short)
            .setPlaceholder('Es: Domani alle 17:00 va bene?')
            .setRequired(true)
            .setMaxLength(200);

        modal.addComponents(new ActionRowBuilder().addComponents(newTimeInput));
        await interaction.showModal(modal);
        return;
    }

    // 5. Invio del modale con il nuovo orario da parte dello staff -> Manda DM all'utente
    if (interaction.isModalSubmit() && interaction.customId.startsWith('submit_reschedule_')) {
        const targetUserId = interaction.customId.replace('submit_reschedule_', '');
        const customMessage = interaction.fields.getTextInputValue('new_time_text');

        await interaction.deferReply({ ephemeral: true });

        try {
            const targetUser = await client.users.fetch(targetUserId);
            await targetUser.send(`🕒 **Gaming Relax | Aggiornamento Prenotazione**\nLo staff ha visionato la tua richiesta di consulenza e ti propone questo orario/modifica:\n\n> *"${customMessage}"*\n\nContatta lo staff o rispondi nei canali dedicati per confermare.`);
        } catch (err) {
            console.error('Impossibile inviare il DM all\'utente:', err);
            return interaction.editReply({ content: '⚠️ Orario inviato, ma non è stato possibile inviare il DM all\'utente (potrebbe avere i messaggi privati chiusi).' });
        }

        await interaction.editReply({ content: '✅ Nuovo orario inviato con successo all\'utente tramite messaggio privato (DM)!' });
        return;
    }

    // -------------------------------------------------------------
    // GESTIONE SISTEMA RECENSIONI TICKET (Stelle, Modale e Invio)
    // -------------------------------------------------------------

    if (interaction.isStringSelectMenu() && interaction.customId === 'review_stars_select') {
        const selectedStars = interaction.values[0];

        if (clientReviewCache.has(interaction.user.id)) {
            const data = clientReviewCache.get(interaction.user.id);
            data.stars = selectedStars;
            clientReviewCache.set(interaction.user.id, data);
        } else {
            clientReviewCache.set(interaction.user.id, {
                stafferId: interaction.client.user.id,
                guildId: interaction.guildId || '',
                stars: selectedStars
            });
        }

        const oldRowSelect = interaction.message.components[0];
        const oldRowButton = interaction.message.components[1];

        const enabledButtonRow = new ActionRowBuilder().addComponents(
            ButtonBuilder.from(oldRowButton.components[0]).setDisabled(false)
        );

        await interaction.update({
            content: `⭐ Hai selezionato **${selectedStars}/5 stelle**. Ora puoi procedere con il commento sulla gestione del ticket!`,
            components: [oldRowSelect, enabledButtonRow]
        });
        return;
    }

    if (interaction.isButton() && interaction.customId === 'open_review_modal') {
        const modal = new ModalBuilder()
            .setCustomId('submit_review_modal')
            .setTitle('📝 Lascia un Commento');

        const commentInput = new TextInputBuilder()
            .setCustomId('review_comment_text')
            .setLabel('Come ti sei trovato con la gestione?')
            .setStyle(TextInputStyle.Paragraph)
            .setPlaceholder('Raccontaci la tua esperienza con lo staff e il supporto...')
            .setRequired(false)
            .setMaxLength(1000);

        modal.addComponents(new ActionRowBuilder().addComponents(commentInput));
        await interaction.showModal(modal);
        return;
    }

    if (interaction.isModalSubmit() && interaction.customId === 'submit_review_modal') {
        await interaction.deferReply({ ephemeral: true });

        const comment = interaction.fields.getTextInputValue('review_comment_text') || 'Nessun commento inserito.';
        const reviewData = clientReviewCache.get(interaction.user.id) || {
            stafferId: interaction.client.user.id,
            guildId: '',
            stars: '5'
        };

        const REVIEW_CHANNEL_ID = '1540427267077836822';
        const targetGuildId = reviewData.guildId;

        if (targetGuildId) {
            const guild = client.guilds.cache.get(targetGuildId);
            if (guild) {
                const reviewChannel = guild.channels.cache.get(REVIEW_CHANNEL_ID);
                if (reviewChannel) {
                    const starsCount = parseInt(reviewData.stars) || 5;
                    const starsString = '⭐'.repeat(starsCount);

                    const now = new Date();
                    const formattedDate = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}, ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

                    const publicReviewEmbed = new EmbedBuilder()
                        .setColor('#2b2d31')
                        .setTitle('📝 Recensione Staff')
                        .setDescription(
                            `👤 **Utente**\n<@${interaction.user.id}>\n\n` +
                            `🤵 **Staffer**\n<@${reviewData.stafferId}>\n\n` +
                            `⭐ **Stelle**\n${starsString}\n\n` +
                            `❓ **Come ti sei trovato?**\n${comment}\n\n` +
                            `_ ${formattedDate} _`
                        );

                    await reviewChannel.send({ embeds: [publicReviewEmbed] });
                }
            }
        }

        clientReviewCache.delete(interaction.user.id);

        try {
            const selectStarsDisabled = new StringSelectMenuBuilder()
                .setCustomId('review_stars_select')
                .setPlaceholder('🔒 Recensione già inviata')
                .addOptions([{ label: 'Completato', value: 'done' }])
                .setDisabled(true);

            const disabledButton = new ButtonBuilder()
                .setCustomId('open_review_modal')
                .setLabel('Recensione Inviata')
                .setStyle(ButtonStyle.Secondary)
                .setEmoji('✔')
                .setDisabled(true);

            await interaction.message.edit({
                content: '✅ **Recensione e commento inviati con successo! Grazie mille.**',
                components: [
                    new ActionRowBuilder().addComponents(selectStarsDisabled),
                    new ActionRowBuilder().addComponents(disabledButton)
                ]
            });
        } catch (e) {}

        await interaction.editReply({ content: '🎉 La tua recensione con il commento sulla gestione è stata pubblicata con successo! Grazie.' });
        return;
    }

    // 1. Gestione dei pulsanti (dentro ai ticket)
    if (interaction.isButton()) {
        if (interaction.customId === 'join_giveaway' || interaction.customId === 'show_participants') {
            // Gestito più in basso per i giveaway
        } else {
            await ticketButtons.execute(interaction);
            return;
        }
    }

    // 2. Gestione del menu a tendina per la scelta del ruolo candidatura (indirizzato a ticketButtons)
    if (interaction.isStringSelectMenu() && interaction.customId === 'candidature_role_menu') {
        await ticketButtons.execute(interaction);
        return;
    }

    // 3. Gestione del menu a tendina principale del pannello ticket
    if (interaction.isStringSelectMenu() && interaction.customId === 'ticket_main_menu') {
        await ticketHandler.execute(interaction);
        return;
    }

    // 4. Gestione del menu a tendina del Regolamento interattivo
    if (interaction.isStringSelectMenu() && interaction.customId === 'select_regolamento') {
        const selected = interaction.values[0];

        const ruleTexts = {
            reg_gen: {
                title: "🎮 REGOLAMENTO — GAMING RELAX",
                desc: "Benvenuto su Gaming Relax.\nPer mantenere il server organizzato, sicuro e piacevole per tutti, ti chiediamo di rispettare le seguenti regole.\n\n" +
                      "**1. Rispetto**\n• È obbligatorio rispettare tutti gli utenti, clienti e membri dello staff.\n• Sono vietati insulti, molestie, provocazioni e comportamenti discriminatori.\n• Non sono ammessi contenuti offensivi, razzisti, sessisti o discriminatori.\n\n" +
                      "**2. Utilizzo dei canali**\n• Utilizza ogni canale esclusivamente per lo scopo indicato.\n• Evita spam, messaggi ripetuti e contenuti fuori tema.\n• Non utilizzare i canali di assistenza per conversazioni non pertinenti.\n\n" +
                      "**3. Pubblicità e promozioni**\n• È vietato pubblicizzare prodotti, servizi, server Discord o social senza autorizzazione dello staff.\n• Non è consentito inviare pubblicità tramite messaggi privati agli utenti del server.\n\n" +
                      "**4. Servizi e progetti**\n• Prima di richiedere un servizio, un bot Discord, un sito web o un'applicazione, assicurati di aver letto attentamente le informazioni disponibili.\n• Le specifiche del progetto devono essere confermate con il team prima dell'avvio dello sviluppo.\n• Eventuali modifiche dopo la conferma delle specifiche potrebbero non essere incluse o potrebbero comportare costi aggiuntivi e nuovi tempi di consegna.\n\n" +
                      "**5. Pagamenti**\n• Effettua i pagamenti esclusivamente attraverso i metodi indicati dallo staff.\n• Non effettuare pagamenti a utenti che si spacciano per membri dello staff.\n• Gaming Relax non è responsabile per pagamenti effettuati al di fuori dei canali o metodi ufficialmente indicati.\n\n" +
                      "**6. Assistenza e ticket**\n• Per richieste, supporto o aggiornamenti sui servizi utilizza il sistema di ticket o i canali dedicati.\n• Fornisci tutte le informazioni necessarie per permettere allo staff di assisterti.\n• Non aprire più ticket per lo stesso problema.\n• Mantieni un comportamento educato durante l'assistenza."
            },
            reg_gen_part2: {
                title: "🎮 REGOLAMENTO — GAMING RELAX (Parte 2)",
                desc: "**7. Truffe e comportamenti sospetti**\n• Sono severamente vietate truffe, tentativi di frode, clonazione/rivendita non autorizzata di software e impersonificazione dello staff.\n• Segnala immediatamente allo staff eventuali utenti o comportamenti sospetti.\n• Non condividere password, token, chiavi API, codici di verifica o dati sensibili con nessuno.\n\n" +
                      "**8. Contenuti vietati**\n• Non sono consentiti contenuti illegali, NSFW, violenti o comunque inappropriati.\n• È vietata la condivisione di malware, exploit, link sospetti o file potenzialmente dannosi.\n• Non condividere informazioni personali proprie o di altri utenti.\n\n" +
                      "**9. Staff**\n• Le indicazioni dello staff devono essere rispettate.\n• In caso di problemi con una decisione dello staff, utilizza i canali appropriati per presentare un reclamo.\n• Non fare discussioni pubbliche su provvedimenti o sanzioni.\n\n" +
                      "**10. Sanzioni**\nIl mancato rispetto del regolamento può comportare, in base alla gravità del comportamento:\n⚠️ Avvertimento\n🔇 Timeout / mute\n🚫 Espulsione dal server\n🔨 Ban permanente\n*Lo staff si riserva il diritto di intervenire anche in caso di comportamenti non esplicitamente descritti nel regolamento.*" +
                      "\n\n**11. Accettazione del regolamento**\nEntrando e partecipando al server Gaming Relax, accetti di rispettare questo regolamento. Grazie per far parte di Gaming Relax. 🚀💻"
            },
            reg_store: {
                title: "🛒 REGOLAMENTO SERVIZI & STORE — GAMING RELAX",
                desc: "Le seguenti regole si applicano a tutti i servizi, i software, i bot Discord e i progetti digitali forniti tramite Gaming Relax.\n\n" +
                      "**1. Richieste e ordini**\n• Prima di confermare una richiesta o un acquisto, assicurati di aver letto attentamente le condizioni del servizio.\n• Confermando l'ordine, il cliente dichiara di aver compreso e accettato le condizioni di fornitura e licenza.\n• Non effettuare richieste se non sei sicuro di poter completare il pagamento.\n\n" +
                      "**2. Pagamenti**\n• I pagamenti devono essere effettuati esclusivamente tramite i metodi indicati dallo staff.\n• Non effettuare pagamenti direttamente a utenti che non fanno parte dello staff autorizzato.\n• Gaming Relax non è responsabile per pagamenti effettuati tramite metodi non autorizzati.\n\n" +
                      "**3. Sviluppo e licenze**\n• Bot Discord, siti web, applicazioni e soluzioni digitali vengono realizzati secondo le specifiche concordate con il cliente.\n• L'utilizzo del codice o dei servizi è soggetto alle condizioni di licenza/utilizzo concordate: è vietata la ridistribuzione o rivendita non autorizzata.\n• Una volta avviato o consegnato il lavoro, modifiche fuori scope potrebbero richiedere un preventivo separato.\n\n" +
                      "**4. Tempi di sviluppo & Consegna**\n• I tempi di realizzazione variano in base alla complessità del progetto e alla coda di lavoro.\n• Il cliente è tenuto a fornire con chiarezza i requisiti, gli accessi necessari e i feedback nei tempi concordati.\n\n" +
                      "**5. Annullamenti, rimborsi e assistenza**\n• Le richieste di annullamento o modifica vanno comunicate tempestivamente allo staff.\n• In caso di bug o malfunzionamenti legati al lavoro consegnato, contatta il team tramite ticket fornendo dettagli ed eventuali log/screenshot."
            },
            reg_custom: {
                title: "💻 SVILUPPO SU MISURA & CONSULENZE",
                desc: "Regole e condizioni per progetti su misura, bot, siti web, app e consulenze tecniche:\n\n" +
                      "**1. Analisi e progettazione**\n• Ogni progetto su misura viene impostato sulle funzionalità e sulle richieste concordate con il cliente.\n• Gaming Relax si riserva la possibilità di rifiutare richieste non fattibili, abusive o contrarie alle linee guida.\n\n" +
                      "**2. Approvazione delle specifiche**\n• Prima dello sviluppo definitivo vengono concordate le funzionalità principali e il perimetro del progetto.\n• Una volta approvate le specifiche, eventuali cambi di direzione rilevanti potrebbero allungare i tempi o comportare costi extra.\n\n" +
                      "**3. Aggiornamenti e modifiche**\n• Le richieste di modifica vanno comunicate tramite i canali ufficiali o il ticket del progetto.\n• Nuove funzionalità aggiunte in corso d'opera vengono valutate caso per caso.\n\n" +
                      "**4. Proprietà intellettuale**\n• I progetti, i layout e il codice sviluppati da Gaming Relax restano tutelati secondo quanto previsto dagli accordi o dalla licenza del singolo servizio.\n\n" +
                      "**5. Comunicazioni & Accettazione**\n• Per qualsiasi dubbio relativo a un progetto o una consulenza, apri un ticket.\n• Richiedendo un servizio, il cliente conferma di aver letto e accettato il regolamento di Gaming Relax."
            }
        };

        const targetData = ruleTexts[selected];
        const embed = new EmbedBuilder()
            .setColor('#2b2d31')
            .setTitle(targetData.title)
            .setDescription(targetData.desc)
            .setFooter({ text: 'Gaming Relax | Sistema Regolamenti' })
            .setTimestamp();

        if (selected === 'reg_gen') {
            const embed2 = new EmbedBuilder()
                .setColor('#2b2d31')
                .setTitle(ruleTexts.reg_gen_part2.title)
                .setDescription(ruleTexts.reg_gen_part2.desc)
                .setFooter({ text: 'Gaming Relax | Sistema Regolamenti (Parte 2)' });

            await interaction.reply({ embeds: [embed, embed2], ephemeral: true });
        } else {
            await interaction.reply({ embeds: [embed], ephemeral: true });
        }
        return;
    }

    // 5. Gestione del menu a tendina delle FAQ
    if (interaction.isStringSelectMenu() && interaction.customId === 'select_faq') {
        const selected = interaction.values[0];

        const faqTexts = {
            faq_cos_e: {
                title: "💡 Cos'è esattamente Gaming Relax?",
                desc: "Siamo una community e un team di sviluppo dedicato a bot Discord, siti web, applicazioni e soluzioni digitali su misura, affiancato da consulenze tecniche e supporto per creator e community."
            },
            faq_servizi_tipo: {
                title: "💻 Che tipo di progetti e servizi realizzate?",
                desc: "Sviluppiamo bot Discord personalizzati (ticket, moderazione, automazioni, mini-giochi e sistemi dedicati), siti web, web app e strumenti software pensati sulle esigenze del cliente."
            },
            faq_design_sviluppo: {
                title: "🎨 Posso richiedere funzionalità o interfacce personalizzate?",
                desc: "Assolutamente sì. Ogni progetto viene impostato sulle funzionalità, sull'impostazione grafica e sulle regole richieste, concordando prima i dettagli principali."
            },
            faq_part_req: {
                title: "🤝 Quali sono i requisiti minimi per fare una partnership?",
                desc: "Cerchiamo principalmente server Discord, community gaming, tech o progetti digitali attivi e ben gestiti. Valutiamo coerenza, qualità della community e collaborazione reale più che i soli numeri."
            },
            faq_part_how: {
                title: "📝 Come faccio a richiedere una partnership?",
                desc: "Apri un ticket nell'apposito canale oppure contatta lo staff indicato, inviando il link d'invito permanente del server o del progetto e una breve presentazione."
            },
            faq_part_where: {
                title: "📍 Dove viene pubblicata la partnership una volta accettata?",
                desc: "L'annuncio o il banner della partnership viene pubblicato nel canale dedicato alle collaborazioni, così resta visibile a tutti i membri del server."
            },
            faq_staff_join: {
                title: "💼 Come posso entrare a far parte dello staff?",
                desc: "Quando ci sono posizioni aperte (moderazione, supporto, sviluppo, grafica), pubblichiamo le informazioni negli annunci o nel pannello candidature/ticket con le istruzioni per proporsi."
            },
            faq_staff_age: {
                title: "🎂 Ci sono requisiti d'età o di esperienza per lo staff?",
                desc: "Richiediamo serietà, educazione, affidabilità, rispetto del regolamento e competenze adeguate al ruolo. Eventuali requisiti specifici vengono indicati al momento della candidatura."
            },
            faq_giveaway_events: {
                title: "🎁 Come posso partecipare a giveaway ed eventi?",
                desc: "Controlla i canali dedicati a giveaway ed eventi e attiva le notifiche se vuoi ricevere gli avvisi su estrazioni, iniziative della community o novità."
            },
            faq_ordine: {
                title: "🛒 Come posso richiedere un bot, un sito o un servizio?",
                desc: "Puoi aprire un ticket di supporto nel canale dedicato oppure prenotare una consulenza tramite l'apposito pannello. Il team ti guiderà nella definizione delle specifiche e del preventivo."
            },
            faq_pagamenti: {
                title: "💳 Quali metodi di pagamento accettate?",
                desc: "Accettiamo esclusivamente i metodi ufficiali comunicati dallo staff all'interno del ticket o del canale dedicato. Non inviare mai pagamenti a profili non verificati o al di fuori dei canali ufficiali."
            },
            faq_tempi: {
                title: "⏱️ Quali sono i tempi di sviluppo e consegna?",
                desc: "I tempi dipendono dalla complessità del progetto, dalla chiarezza delle specifiche fornite e dalla coda di lavorazione attuale. Riceverai aggiornamenti durante l'avanzamento del lavoro."
            },
            faq_assistenza: {
                title: "🛠️ Ho un bug o bisogno di assistenza su un progetto, come faccio?",
                desc: "Apri un ticket nella sezione di supporto indicando il progetto o il servizio, descrivendo il problema e allegando eventuali messaggi di errore, log o screenshot per velocizzare l'intervento."
            }
        };

        const targetData = faqTexts[selected];
        const embed = new EmbedBuilder()
            .setColor('#2b2d31')
            .setTitle(targetData.title)
            .setDescription(targetData.desc)
            .setFooter({ text: 'Gaming Relax | FAQ' })
            .setTimestamp();

        await interaction.reply({ embeds: [embed], ephemeral: true });
        return;
    }

    // 6. Gestione del menu a tendina HELP
    if (interaction.isStringSelectMenu() && interaction.customId === 'select_help_menu') {
        const selected = interaction.values[0];

        const helpTexts = {
            help_overview: {
                title: "🚀 Panoramica del Progetto — Gaming Relax",
                desc: "Gaming Relax è una community e un team di sviluppo dedicato a **bot Discord, siti web, applicazioni e soluzioni software su misura**.\n\n" +
                      "• **Cosa facciamo:** Realizziamo bot Discord personalizzati, siti web, web app, strumenti software e consulenze tecniche.\n" +
                      "• **La Community:** Uno spazio per confronto tech, supporto, novità sui progetti e collaborazione."
            },
            help_services: {
                title: "💻 Bot Discord, Siti Web & Software",
                desc: "Hai bisogno di un progetto digitale su misura?\n\n" +
                      "• **Soluzioni:** Bot Discord (ticket, moderazione, automazioni, mini-giochi), siti web, web app e utilità software.\n" +
                      "• **Richieste:** Apri un ticket nell'apposito canale oppure consulta il canale dei servizi per concordare specifiche e dettagli.\n" +
                      "• **Regole:** Leggi sempre il `📖│regolamento` prima di confermare una richiesta o un ordine."
            },
            help_booking: {
                title: "🖥️ Consulenze & Progetti su Misura",
                desc: "Vuoi pianificare un bot, un sito web, un'applicazione o ricevere una consulenza tecnica con il team?\n\n" +
                      "• **Come funziona:** Puoi prenotare un appuntamento indicando data, orario e dettagli del progetto.\n" +
                      "• **Come prenotare:** Vai nel canale delle consulenze e clicca sul pulsante **Prenota** per compilare il modulo."
            },
            help_tickets: {
                title: "🎫 Ticket & Assistenza",
                desc: "Ti serve supporto tecnico, aggiornamenti su un progetto o assistenza diretta dallo staff?\n\n" +
                      "• **Come aprirne uno:** Vai nel canale dei ticket e scegli la categoria dal menu a tendina principale.\n" +
                      "• **Regole:** Non aprire più ticket per lo stesso argomento e mantieni un comportamento corretto durante il supporto."
            },
            help_roles: {
                title: "🏷️ Ruoli & Notifiche",
                desc: "Vuoi personalizzare il tuo profilo nel server e scegliere quali avvisi ricevere?\n\n" +
                      "• Usa il pannello dei **Reaction Roles** per gestire i tuoi ruoli e attivare o disattivare le notifiche per annunci, novità e giveaway."
            },
            help_faq_rules: {
                title: "❓ FAQ & Regolamento",
                desc: "Cerchi risposte rapide o le regole ufficiali del server e dei servizi?\n\n" +
                      "• Visita il canale `❗| faq` per consultare le domande frequenti.\n" +
                      "• Visita il canale `📖│regolamento` per leggere le regole della community e dello sviluppo su misura."
            }
        };

        const targetData = helpTexts[selected];
        const embed = new EmbedBuilder()
            .setColor('#2b2d31')
            .setTitle(targetData.title)
            .setDescription(targetData.desc)
            .setFooter({ text: 'Gaming Relax | Centro Assistenza' })
            .setTimestamp();

        await interaction.reply({ embeds: [embed], ephemeral: true });
        return;
    }

    // 7. Command handling (Slash Commands)
    if (interaction.isChatInputCommand()) {
        const commandName = interaction.commandName;

        const advancedModCommands = ['ban', 'unban', 'kick', 'timeout', 'untimeout', 'purge', 'userinfo'];
        if (advancedModCommands.includes(commandName)) {
            await moderationCommands.execute(interaction);
            return;
        }

        if (commandName === 'warn') {
            const targetMember = interaction.options.getMember('utente');
            const reason = interaction.options.getString('motivo') || 'Nessun motivo specificato';

            if (!targetMember) {
                return interaction.reply({ content: '❌ Utente non trovato nel server.', ephemeral: true });
            }

            if (targetMember.id === interaction.user.id) {
                return interaction.reply({ content: '❌ Non puoi auto-ammonirti.', ephemeral: true });
            }

            await customModeration.handleWarning(interaction, targetMember, reason);
            return;
        }

        if (commandName === 'unwarn') {
            const targetMember = interaction.options.getMember('utente');
            if (!targetMember) {
                return interaction.reply({ content: '❌ Utente non trovato nel server.', ephemeral: true });
            }
            await customModeration.handleUnwarn(interaction, targetMember);
            return;
        }

        if (commandName === 'sondaggio' || commandName === 'evento') {
            await communityTools.execute(interaction);
            return;
        }

        if (commandName === 'setup-stats') {
            await setupStatsCommand.execute(interaction);
            return;
        }

        if (commandName === 'setup-verifica') {
            await setupVerificaCommand.execute(interaction);
            return;
        }

        if (commandName === 'assegna-mansione') {
            await mansioniCommand.execute(interaction);
            return;
        }

        if (commandName === 'setup-ruolo-natale') {
            await ruoloNataleCommand.execute(interaction);
            return;
        }

        if (commandName === 'preventivo') {
            await preventivoCommand.execute(interaction);
            return;
        }

        if (commandName === 'ticket') {
            await ticketManageCommand.execute(interaction);
        }
        else if (commandName === 'social-config') {
            await socialConfigCommand.execute(interaction);
        }
        else if (commandName === 'setup-store') {
            await setupStoreCommand.execute(interaction);
        }
        else if (commandName === 'setup-ticket') {
            await setupCommand.execute(interaction);
        }
        else if (commandName === 'setup-temp-vc') {
            await setupTempVcCommand.execute(interaction);
        }
        else if (commandName === 'setup-giveaway') {
            const setupGw = require('./commands/setup-giveaway');
            await setupGw.execute(interaction);
        }
        else if (commandName === 'help') {
            await interaction.deferReply({ ephemeral: true });
            await interaction.deleteReply().catch(() => {});

            const menu = new StringSelectMenuBuilder()
                .setCustomId('select_help_menu')
                .setPlaceholder('📂 Seleziona una categoria di aiuto...')
                .addOptions([
                    { label: '🚀 Benvenuto & Panoramica', value: 'help_overview', description: 'Cos\'è Gaming Relax e di cosa ci occupiamo' },
                    { label: '💻 Bot, Siti Web & Software', value: 'help_services', description: 'Progetti digitali su misura, richieste e regole' },
                    { label: '🖥️ Consulenze & Progetti', value: 'help_booking', description: 'Come prenotare una consulenza tecnica o un confronto' },
                    { label: '🎫 Ticket & Assistenza', value: 'help_tickets', description: 'Come aprire un ticket e ricevere supporto dallo staff' },
                    { label: '🏷️ Ruoli & Notifiche', value: 'help_roles', description: 'Come gestire ruoli e preferenze di notifica' },
                    { label: '❓ FAQ & Regolamento', value: 'help_faq_rules', description: 'Dove trovare domande frequenti e regole ufficiali' }
                ]);

            const embed = new EmbedBuilder()
                .setColor('#5865F2')
                .setTitle('🤖 Centro Assistenza & Info — Gaming Relax')
                .setDescription(
                    "Benvenuto nel pannello di aiuto ufficiale!\n\n" +
                    "Se hai dubbi sul progetto, sui nostri servizi o su come muoverti all'interno del server, " +
                    "seleziona una categoria dal **menu a tendina** qui sotto per ricevere informazioni dettagliate."
                )
                .setFooter({ text: 'Gaming Relax | Assistenza Automatica' })
                .setTimestamp();

            await interaction.channel.send({
                embeds: [embed],
                components: [new ActionRowBuilder().addComponents(menu)]
            });
        }
        else if (commandName === 'setup-consulenze') {
            await interaction.deferReply({ ephemeral: true });
            await interaction.deleteReply().catch(() => {});

            const embed = new EmbedBuilder()
                .setColor('#2b2d31')
                .setTitle('🖥️ | PRENOTAZIONE CONSULENZA & BUILD PC')
                .setDescription(
                    "Desideri assemblare un sito web o un applicazione, potenziare la tua configurazione o hai bisogno di una consulenza tecnica approfondita con il nostro team?\n\n" +
                    "📅 **Orari di Assistenza & Consulenza**\n" +
                    "• Lunedì - Venerdì: 15:00 - 20:00\n" +
                    "• Sabato - Domenica: 14:00 - 21:00\n\n" +
                    "⚙️ **Come funziona?**\n" +
                    "1. Clicca sul pulsante **Prenota** qui sotto.\n" +
                    "2. Compila il modulo con la data, l'orario desiderato e i dettagli della tua richiesta.\n" +
                    "3. Il nostro staff verificherà la disponibilità e ti confermerà l'appuntamento (tramite messaggio privato o proposta di un nuovo orario)."
                )
                .setFooter({ text: 'Gaming Relax | Servizio Consulenze Hardware' })
                .setTimestamp();

            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('open_booking_modal')
                    .setLabel('Prenota')
                    .setStyle(ButtonStyle.Success)
                    .setEmoji('📅')
            );

            await interaction.channel.send({
                embeds: [embed],
                components: [row]
            });
        }
        else if (commandName === 'setup-reaction-roles') {
            await interaction.deferReply({ ephemeral: true });
            await interaction.deleteReply().catch(() => {});

            const embed = new EmbedBuilder()
                .setColor('#2b2d31')
                .setTitle('🏷️ | GESTIONE RUOLI & NOTIFICHE')
                .setDescription(
                    "Benvenuto nel pannello di personalizzazione di Gaming Relax! Clicca sui pulsanti " +
                    "qui sotto per scegliere i tuoi ruoli, personalizzare la tua esperienza e decidere quali notifiche ricevere.\n\n" +
                    "⌨️ **Interessi & Community**\n" +
                    "> ⌨️ **Keyboard Enthusiast** • Per veri appassionati e nerd delle tastiere meccaniche.\n" +
                    "> 🛠️ **Modder / Builder** • Per chi assembla tastiere, lubrifica switch e fa modding.\n" +
                    "> 🖥️ **Setup Master** • Per condividere e mostrare le foto della propria scrivania.\n" +
                    "> 🎨 **Design Fan** • Per seguire da vicino i lavori grafici e i concept delle tastiere.\n\n" +
                    "🛒 **Store & Novità**\n" +
                    "> 🛒 **Store Updates** • Per ricevere notifiche immediate sui nuovi drop, colorway e prodotti nello store.\n" +
                    "> 🏷️ **Sconti & Promo** • Per non perderti codici sconto e promozioni speciali sulle tastiere custom.\n\n" +
                    "🎮 **Gaming**\n" +
                    "> 🎮 **Gamer** • Per sbloccare la sezione dedicata al gaming.\n" +
                    "> 🎯 **LFG** • Per ricevere o inviare notifiche quando si cerca un team in vocale.\n\n" +
                    "📢 **Notifiche & Partnership**\n" +
                    "> 📢 **Announcements Ping** • Per non perderti nessuna novità importante del server.\n" +
                    "> 🎁 **Giveaway Ping** • Per essere taggato ad ogni nuovo giveaway o contest sullo store!\n" +
                    "> 🤝 **Ping Partnership** • Per ricevere notifiche quando apriamo le candidature o annunciamo nuovi server partner."
                )
                .setFooter({ text: 'Gaming Relax | Self Roles' });

            const row1 = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('role_1540689703811031131').setLabel('Keyboard Enthusiast').setEmoji('⌨️').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId('role_1540689800007258133').setLabel('Modder / Builder').setEmoji('🛠️').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId('role_1540690176836378716').setLabel('Setup Master').setEmoji('🖥️').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId('role_1540690277914640435').setLabel('Design Fan').setEmoji('🎨').setStyle(ButtonStyle.Secondary)
            );

            const row2 = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('role_1540690363008688229').setLabel('Store Updates').setEmoji('🛒').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId('role_1540690426284089404').setLabel('Sconti & Promo').setEmoji('🏷️').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId('role_1540690534778019870').setLabel('Gamer').setEmoji('🎮').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId('role_1540690606773506080').setLabel('LFG').setEmoji('🎯').setStyle(ButtonStyle.Secondary)
            );

            const row3 = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('role_1540690712218304613').setLabel('Announcements').setEmoji('📢').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId('role_1540690767750893660').setLabel('Giveaway').setEmoji('🎁').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId('role_1540465358098534420').setLabel('Partnership').setEmoji('🤝').setStyle(ButtonStyle.Secondary)
            );

            await interaction.channel.send({
                embeds: [embed],
                components: [row1, row2, row3]
            });
        }
        else if (commandName === 'annunci') {
            const modal = new ModalBuilder()
                .setCustomId('setup_panel_modal_annunci')
                .setTitle('📢 Crea Annuncio');

            const titleInput = new TextInputBuilder()
                .setCustomId('panel_title')
                .setLabel('Titolo del messaggio')
                .setStyle(TextInputStyle.Short)
                .setPlaceholder('Es: IMPORTANTE')
                .setRequired(true);

            const messageInput = new TextInputBuilder()
                .setCustomId('panel_message')
                .setLabel('Testo / Contenuto')
                .setStyle(TextInputStyle.Paragraph)
                .setPlaceholder('Scrivi qui il testo dell\'annuncio...')
                .setRequired(true);

            modal.addComponents(
                new ActionRowBuilder().addComponents(titleInput),
                new ActionRowBuilder().addComponents(messageInput)
            );

            await interaction.showModal(modal);
        }
        else if (commandName === 'dm-ruolo') {
            if (!interaction.member.permissions.has(PermissionFlagsBits.Administrator)) {
                return interaction.reply({ content: '❌ Solo gli amministratori possono usare questo comando.', ephemeral: true });
            }

            const targetRole = interaction.options.getRole('ruolo');

            if (targetRole.id === interaction.guild.id) {
                return interaction.reply({ content: '❌ Non puoi selezionare `@everyone`. Scegli un ruolo specifico.', ephemeral: true });
            }

            const modal = new ModalBuilder()
                .setCustomId(`dm_role_modal_${targetRole.id}`)
                .setTitle(`📩 Annuncio DM • ${targetRole.name.slice(0, 25)}`);

            const titleInput = new TextInputBuilder()
                .setCustomId('dm_title')
                .setLabel('Titolo dell\'annuncio')
                .setStyle(TextInputStyle.Short)
                .setPlaceholder('Es: 🚀 Novità su Gaming Relax! 🚀')
                .setRequired(true)
                .setMaxLength(150);

            const bodyInput = new TextInputBuilder()
                .setCustomId('dm_body')
                .setLabel('Testo del messaggio (sotto "Ciao @Utente!")')
                .setStyle(TextInputStyle.Paragraph)
                .setPlaceholder('Scrivi qui il corpo dell\'annuncio...')
                .setRequired(true)
                .setMaxLength(2000);

            const extraInput = new TextInputBuilder()
                .setCustomId('dm_extra')
                .setLabel('Riga finale / Link (opzionale)')
                .setStyle(TextInputStyle.Short)
                .setPlaceholder('Es: 🌐 Sito: gamingrelaxofficials.it')
                .setRequired(false)
                .setMaxLength(150);

            modal.addComponents(
                new ActionRowBuilder().addComponents(titleInput),
                new ActionRowBuilder().addComponents(bodyInput),
                new ActionRowBuilder().addComponents(extraInput)
            );

            await interaction.showModal(modal);
        }
        else if (commandName === 'regolamento') {
            await interaction.deferReply({ ephemeral: true });
            await interaction.deleteReply().catch(() => {});

            const menu = new StringSelectMenuBuilder()
                .setCustomId('select_regolamento')
                .setPlaceholder('📜 Seleziona una sezione del regolamento...')
                .addOptions([
                    { label: '🎮 REGOLAMENTO — GAMING RELAX', value: 'reg_gen', description: 'Regole generali del server e della community' },
                    { label: '🛒 REGOLAMENTO STORE — GAMING RELAX', value: 'reg_store', description: 'Condizioni di acquisto e pagamenti dello store' },
                    { label: '🎨 ORDINI & PERSONALIZZAZIONI', value: 'reg_custom', description: 'Specifiche per tastiere custom e design' }
                ]);

            const embed = new EmbedBuilder()
                .setColor('#2b2d31')
                .setTitle('📖 Centro Regolamento & Informazioni — Gaming Relax')
                .setDescription('Benvenuto nel centro regolamenti ufficiale di **Gaming Relax**.\n\nUsa il menu a tendina sottostante per visualizzare le regole relative alla community, allo store o alle personalizzazioni dei prodotti.')
                .setFooter({ text: 'Gaming Relax | Regolamento Ufficiale' });

            await interaction.channel.send({
                embeds: [embed],
                components: [new ActionRowBuilder().addComponents(menu)]
            });
        }
        else if (commandName === 'faq') {
            await interaction.deferReply({ ephemeral: true });
            await interaction.deleteReply().catch(() => {});

            const menu = new StringSelectMenuBuilder()
                .setCustomId('select_faq')
                .setPlaceholder('❓ Seleziona una domanda o un argomento...')
                .addOptions([
                    { label: '💡 Cos\'è esattamente Gaming Relax?', value: 'faq_cos_e', description: 'Scopri chi siamo e di cosa ci occupiamo' },
                    { label: '💻 Che tipo di progetti realizzate?', value: 'faq_servizi_tipo', description: 'Bot Discord, siti web, app e software su misura' },
                    { label: '🎨 Funzionalità e interfacce su misura', value: 'faq_design_sviluppo', description: 'Personalizzazione di logiche, comandi e layout' },
                    { label: '🤝 Requisiti per le partnership', value: 'faq_part_req', description: 'Cosa cerchiamo nei server e progetti partner' },
                    { label: '📝 Come richiedere una partnership', value: 'faq_part_how', description: 'Procedura per proporre una collaborazione' },
                    { label: '📍 Dove viene pubblicata la partnership', value: 'faq_part_where', description: 'Canale di visibilità per le collaborazioni' },
                    { label: '💼 Entrare a far parte dello staff', value: 'faq_staff_join', description: 'Come proporsi per ruoli di supporto o sviluppo' },
                    { label: '🎂 Requisiti per entrare nello staff', value: 'faq_staff_age', description: 'Affidabilità, serietà e competenze richieste' },
                    { label: '🎁 Partecipare a giveaway ed eventi', value: 'faq_giveaway_events', description: 'Come seguire estrazioni e iniziative del server' },
                    { label: '🛒 Come richiedere un servizio o progetto', value: 'faq_ordine', description: 'Come avviare una richiesta tramite ticket o consulenza' },
                    { label: '💳 Metodi di pagamento accettati', value: 'faq_pagamenti', description: 'Canali e modalità di pagamento ufficiali' },
                    { label: '⏱️ Tempi di sviluppo e consegna', value: 'faq_tempi', description: 'Come vengono stimati i tempi di realizzazione' },
                    { label: '🛠️ Assistenza, bug o supporto tecnico', value: 'faq_assistenza', description: 'Come segnalare un problema e ricevere aiuto' }
                ]);

            const embed = new EmbedBuilder()
                .setColor('#2b2d31')
                .setTitle('❓ Domande Frequenti (FAQ) — Gaming Relax')
                .setDescription('Hai dubbi o domande? Seleziona una delle opzioni dal menu a tendina sottostante per leggere la risposta immediata.')
                .setFooter({ text: 'Gaming Relax | Centro FAQ' });

            await interaction.channel.send({
                embeds: [embed],
                components: [new ActionRowBuilder().addComponents(menu)]
            });
        }
    }

    // 8. Gestione Invio Modale (Mansioni, Annunci, DM Ruolo, Preventivi & Giveaway)
    else if (interaction.isModalSubmit()) {
        if (interaction.customId.startsWith('quote_modal_')) {
            await preventivoCommand.handleModalSubmit(interaction);
            return;
        }
        if (interaction.customId === 'submit_task_modal') {
            await mansioniCommand.handleModalSubmit(interaction);
            return;
        }
        else if (interaction.customId === 'setup_panel_modal_annunci') {
            const title = interaction.fields.getTextInputValue('panel_title');
            const messageText = interaction.fields.getTextInputValue('panel_message');

            panelSetupCache.set(interaction.user.id, { type: 'annunci', title, messageText });

            const channelSelect = new ChannelSelectMenuBuilder()
                .setCustomId('select_panel_channel')
                .setPlaceholder('Seleziona il canale in cui inviarlo (#canale)')
                .addChannelTypes(ChannelType.GuildText)
                .setMinValues(1)
                .setMaxValues(1);

            await interaction.reply({
                content: '✅ Dati salvati con successo!\n📍 **Adesso seleziona il canale** in cui desideri pubblicare questo annuncio:',
                components: [new ActionRowBuilder().addComponents(channelSelect)],
                ephemeral: true
            });
        }
        else if (interaction.customId.startsWith('dm_role_modal_')) {
            const roleId = interaction.customId.replace('dm_role_modal_', '');
            const title = interaction.fields.getTextInputValue('dm_title');
            const body = interaction.fields.getTextInputValue('dm_body');
            const extraLine = interaction.fields.getTextInputValue('dm_extra') || '💻 **Sito:** `gamingrelaxofficials.it`';

            await interaction.deferReply({ ephemeral: true });

            await interaction.guild.members.fetch();

            const targetMembers = interaction.guild.members.cache.filter(
                member => !member.user.bot && member.roles.cache.has(roleId)
            );

            if (targetMembers.size === 0) {
                return interaction.editReply({ content: '⚠️ Nessun utente (esclusi i bot) possiede questo ruolo.' });
            }

            await interaction.editReply({
                content: `⏳ Invio dell'annuncio in corso a **${targetMembers.size}** utenti con il ruolo <@&${roleId}>...\n*(Tempo stimato: circa ${Math.ceil(targetMembers.size * 1.2)} secondi)*`
            });

            let sentCount = 0;
            let failedCount = 0;

            const hasLogo = fs.existsSync(GAMING_RELAX_LOGO_FILE);

            for (const [, member] of targetMembers) {
                try {
                    const dmEmbed = new EmbedBuilder()
                        .setColor('#57F287')
                        .setTitle(title)
                        .setDescription(
                            `Ciao <@${member.id}>!\n\n` +
                            `${body}\n\n` +
                            `${extraLine}`
                        )
                        .setFooter({
                            text: 'gamingrelaxofficials.it',
                            iconURL: hasLogo ? 'attachment://logo.png' : interaction.guild.iconURL()
                        });

                    if (hasLogo) {
                        dmEmbed.setThumbnail('attachment://logo.png');
                        const logoAttachment = new AttachmentBuilder(GAMING_RELAX_LOGO_FILE, { name: 'logo.png' });
                        await member.send({ embeds: [dmEmbed], files: [logoAttachment] });
                    } else {
                        if (interaction.guild.iconURL()) {
                            dmEmbed.setThumbnail(interaction.guild.iconURL());
                        }
                        await member.send({ embeds: [dmEmbed] });
                    }

                    sentCount++;
                } catch (err) {
                    failedCount++;
                }

                await new Promise(resolve => setTimeout(resolve, 1200));
            }

            await interaction.editReply({
                content:
                    `✅ **Invio annuncio DM completato!**\n\n` +
                    `👥 **Ruolo target:** <@&${roleId}>\n` +
                    `📨 **Inviati con successo:** ${sentCount}\n` +
                    `🔒 **Non inviati (DM chiusi):** ${failedCount}`
            });
        }
        else if (interaction.customId === 'giveaway_setup_modal') {
            const prize = interaction.fields.getTextInputValue('gw_prize');
            const winnersCount = parseInt(interaction.fields.getTextInputValue('gw_winners')) || 1;
            const durationValue = parseInt(interaction.fields.getTextInputValue('gw_duration_value')) || 10;
            const durationUnit = interaction.fields.getTextInputValue('gw_duration_unit').toLowerCase().trim();
            const customDesc = interaction.fields.getTextInputValue('gw_description');

            let durationMs = 0;
            if (durationUnit.startsWith('sec')) {
                durationMs = durationValue * 1000;
            } else if (durationUnit.startsWith('hour') || durationUnit.startsWith('or')) {
                durationMs = durationValue * 60 * 60 * 1000;
            } else {
                durationMs = durationValue * 60 * 1000;
            }

            giveawaySetupCache.set(interaction.user.id, {
                prize,
                winnersCount,
                durationMs,
                customDesc
            });

            const channelSelect = new ChannelSelectMenuBuilder()
                .setCustomId('select_giveaway_channel')
                .setPlaceholder('📍 Seleziona il canale in cui pubblicare il giveaway')
                .addChannelTypes(ChannelType.GuildText)
                .setMinValues(1)
                .setMaxValues(1);

            await interaction.reply({
                content: '✅ Dati salvati con successo!\n📍 **Adesso seleziona il canale** testuale in cui desideri lanciare il giveaway:',
                components: [new ActionRowBuilder().addComponents(channelSelect)],
                ephemeral: true
            });
        }
    }

    // 9. Selezione del Canale (Verifica, Annunci o Giveaway)
    else if (interaction.isChannelSelectMenu()) {
        if (interaction.customId === 'select_verification_channel') {
            await setupVerificaCommand.handleChannelSelect(interaction);
            return;
        }
        else if (interaction.customId === 'select_panel_channel') {
            const data = panelSetupCache.get(interaction.user.id);
            if (!data) {
                return interaction.reply({ content: '❌ Dati scaduti o non trovati. Riprova a digitare il comando.', ephemeral: true });
            }

            const targetChannelId = interaction.values[0];
            const targetChannel = await client.channels.fetch(targetChannelId).catch(() => null);

            if (!targetChannel) {
                return interaction.reply({ content: '❌ Canale non valido o non trovato.', ephemeral: true });
            }

            panelSetupCache.delete(interaction.user.id);

            try {
                const hasLogo = fs.existsSync(GAMING_RELAX_LOGO_FILE);
                const bannerPath = path.join(__dirname, 'benvenuto.jpg');
                const hasBanner = fs.existsSync(bannerPath);

                const files = [];
                const embed = new EmbedBuilder()
                    .setColor('#2b2d31')
                    .setTitle(data.title)
                    .setDescription(data.messageText)
                    .setFooter({ text: 'Gaming Relax | Annunci Ufficiali' })
                    .setTimestamp();

                if (hasLogo) {
                    files.push(new AttachmentBuilder(GAMING_RELAX_LOGO_FILE, { name: 'logo.png' }));
                    embed.setThumbnail('attachment://logo.png');
                }

                if (hasBanner) {
                    files.push(new AttachmentBuilder(bannerPath, { name: 'benvenuto.jpg' }));
                    embed.setImage('attachment://benvenuto.jpg');
                }

                await targetChannel.send({
                    embeds: [embed],
                    files
                });

                await interaction.update({
                    content: `✅ Pannello **Annuncio** pubblicato con successo in <#${targetChannelId}>!`,
                    components: []
                });

            } catch (err) {
                console.error('Errore durante l\'invio del pannello:', err);
                await interaction.update({
                    content: '❌ Si è verificato un errore. Assicurati che `logo.png` sia presente nella cartella principale.',
                    components: []
                });
            }
        }
        else if (interaction.customId === 'select_giveaway_channel') {
            const data = giveawaySetupCache.get(interaction.user.id);
            if (!data) {
                return interaction.reply({ content: '❌ Dati scaduti o non trovati. Riprova a digitare il comando.', ephemeral: true });
            }

            const targetChannelId = interaction.values[0];
            const targetChannel = await client.channels.fetch(targetChannelId).catch(() => null);

            if (!targetChannel) {
                return interaction.reply({ content: '❌ Canale non valido o non trovato.', ephemeral: true });
            }

            giveawaySetupCache.delete(interaction.user.id);

            const endsAt = Date.now() + data.durationMs;
            const timestampUnix = Math.floor(endsAt / 1000);

            const embed = new EmbedBuilder()
                .setColor('#5865F2')
                .setTitle('🎉 GIVEAWAY - GAMING RELAX 🎉')
                .setDescription(`${data.customDesc}\n\n` +
                            `🎁 **Premio:** ${data.prize}\n` +
                            `👑 **Vincitori:** ${data.winnersCount}\n` +
                            `⏳ **Termina tra:** <t:${timestampUnix}:R>\n` +
                            `👥 **Partecipanti:** 0`)
                .setFooter({ text: `Ospitato da ${interaction.user.tag}` })
                .setTimestamp();

            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('join_giveaway')
                    .setLabel('Partecipa')
                    .setStyle(ButtonStyle.Success)
                    .setEmoji('🎉'),
                new ButtonBuilder()
                    .setCustomId('show_participants')
                    .setLabel('Mostra Partecipanti')
                    .setStyle(ButtonStyle.Secondary)
                    .setEmoji('📋')
            );

            const gwMessage = await targetChannel.send({
                embeds: [embed],
                components: [row]
            });

            await interaction.update({
                content: `✅ Giveaway pubblicato con successo in <#${targetChannelId}>!`,
                components: []
            });

            const participants = new Set();
            const collector = gwMessage.createMessageComponentCollector({ time: data.durationMs });

            collector.on('collect', async i => {
                if (i.customId === 'join_giveaway') {
                    if (participants.has(i.user.id)) {
                        participants.delete(i.user.id);
                        await i.reply({ content: '❌ Hai rimosso la tua partecipazione al giveaway.', ephemeral: true });
                    } else {
                        participants.add(i.user.id);
                        await i.reply({ content: '✅ Ti sei iscritto con successo al giveaway! Buona fortuna 🍀', ephemeral: true });
                    }

                    const currentEmbed = gwMessage.embeds[0];
                    const updatedEmbed = EmbedBuilder.from(currentEmbed)
                        .setDescription(currentEmbed.description.replace(/👥 \*\*Partecipanti:\*\* \d+/, `👥 **Partecipanti:** ${participants.size}`));

                    await gwMessage.edit({ embeds: [updatedEmbed] }).catch(() => {});
                }
                else if (i.customId === 'show_participants') {
                    if (participants.size === 0) {
                        return i.reply({ content: '📋 Al momento non ci sono partecipanti registrati.', ephemeral: true });
                    }

                    const participantsList = Array.from(participants).map(id => `<@${id}>`).join(', ');

                    await i.reply({
                        content: `📋 **Elenco Partecipanti Attuali (${participants.size}):**\n${participantsList}`,
                        ephemeral: true
                    });
                }
            });

            collector.on('end', async () => {
                const finalRow = new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setCustomId('join_giveaway')
                        .setLabel('Terminato')
                        .setStyle(ButtonStyle.Secondary)
                        .setEmoji('🔒')
                        .setDisabled(true),
                    new ButtonBuilder()
                        .setCustomId('show_participants')
                        .setLabel('Mostra Partecipanti')
                        .setStyle(ButtonStyle.Secondary)
                        .setDisabled(false)
                );

                const participantsArray = Array.from(participants);
                const currentEmbed = gwMessage.embeds[0];

                if (participantsArray.length === 0) {
                    const endedEmbed = EmbedBuilder.from(currentEmbed)
                        .setColor('#ed4245')
                        .setTitle('🎉 GIVEAWAY TERMINATO - GAMING RELAX 🎉')
                        .setDescription(`🎁 **Premio:** ${data.prize}\n\n❌ Nessun partecipante valido registrato.`);

                    await gwMessage.edit({ embeds: [endedEmbed], components: [finalRow] }).catch(() => {});
                    return targetChannel.send('📢 Il giveaway è terminato, ma purtroppo non ci sono stati partecipanti.');
                }

                const winners = [];
                const count = Math.min(data.winnersCount, participantsArray.length);

                for (let i = 0; i < count; i++) {
                    const randomIndex = Math.floor(Math.random() * participantsArray.length);
                    winners.push(participantsArray.splice(randomIndex, 1)[0]);
                }

                const winnersMentions = winners.map(id => `<@${id}>`).join(', ');

                const endedEmbed = EmbedBuilder.from(currentEmbed)
                    .setColor('#57f287')
                    .setTitle('🎉 GIVEAWAY CONCLUSO - GAMING RELAX 🎉')
                    .setDescription(`🎁 **Premio:** ${data.prize}\n\n🏆 **Vincitore/i:** ${winnersMentions}\n👥 **Totale Partecipanti:** ${participants.size}`);

                await gwMessage.edit({ embeds: [endedEmbed], components: [finalRow] }).catch(() => {});
                await targetChannel.send(`🎊 Congratulazioni ${winnersMentions}! Hai/avete vinto **${data.prize}**! Contatta lo staff per riscuotere il premio.`);
            });
        }
    }
});

client.once('ready', async () => {
    console.log(`Bot online come ${client.user.tag}!`);

    // -------------------------------------------------------------
    // ROTAZIONE AUTOMATICA STATUS BOT
    // -------------------------------------------------------------
    const customStatuses = [
        'Sta Programmando',
        'Sta Gestendo Gaming Relax',
        'Sta Guardando le Papere',
        'Sta Giocando a Mario Kart'
    ];

    let statusIndex = 0;

    const updateBotStatus = () => {
        client.user.setPresence({
            activities: [
                {
                    name: customStatuses[statusIndex],
                    type: ActivityType.Custom
                }
            ],
            status: 'online'
        });

        statusIndex = (statusIndex + 1) % customStatuses.length;
    };

    updateBotStatus();
    setInterval(updateBotStatus, 30 * 1000); // Cambia stato ogni 30 secondi

    // Registrazione automatica dei comandi Slash su Discord
    const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);
    await rest.put(Routes.applicationCommands(client.user.id), {
        body: [
            ticketManageCommand.data.toJSON(),
            socialConfigCommand.data.toJSON(),
            setupStoreCommand.data.toJSON(),
            setupTempVcCommand.data.toJSON(),
            setupStatsCommand.data.toJSON(),
            setupVerificaCommand.data.toJSON(),
            mansioniCommand.data.toJSON(),
            ruoloNataleCommand.data.toJSON(),
            preventivoCommand.data.toJSON(),
            ...communityTools.data.map(cmd => cmd.toJSON()),
            new SlashCommandBuilder().setName('setup-ticket').setDescription('Invia il pannello dei ticket'),
            new SlashCommandBuilder().setName('setup-giveaway').setDescription('Crea un pannello interattivo per configurare un giveaway'),
            new SlashCommandBuilder().setName('setup-reaction-roles').setDescription('Invia il pannello per auto-assegnarsi i ruoli tramite pulsanti'),
            new SlashCommandBuilder().setName('setup-consulenze').setDescription('Invia il pannello fisso per la prenotazione di una consulenza PC personalizzata'),
            new SlashCommandBuilder().setName('annunci').setDescription('Crea e invia un pannello di annunci personalizzato'),
            new SlashCommandBuilder()
                .setName('dm-ruolo')
                .setDescription('Invia un annuncio personalizzato in DM a tutti gli utenti con un determinato ruolo')
                .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
                .addRoleOption(option =>
                    option.setName('ruolo')
                        .setDescription('Il ruolo a cui inviare il messaggio privato')
                        .setRequired(true)
                ),
            new SlashCommandBuilder().setName('regolamento').setDescription('Invia il pannello fisso del regolamento nel canale corrente'),
            new SlashCommandBuilder().setName('faq').setDescription('Visualizza le risposte alle domande frequenti (FAQ)'),
            new SlashCommandBuilder().setName('help').setDescription('Mostra il centro assistenza e informazioni su Gaming Relax'),
            new SlashCommandBuilder()
                .setName('warn')
                .setDescription('Ammonisce un utente nel server')
                .addUserOption(o => o.setName('utente').setDescription('Utente da ammonire').setRequired(true))
                .addStringOption(o => o.setName('motivo').setDescription('Motivo dell\'avvertimento').setRequired(false)),
            new SlashCommandBuilder().setName('unwarn').setDescription('Rimuove un warn a un utente').addUserOption(o => o.setName('utente').setDescription('Utente a cui rimuovere il warn').setRequired(true)),
            ...moderationCommands.data.map(cmd => cmd.toJSON())
        ]
    });

    // -------------------------------------------------------------
    // AGGIORNAMENTO AUTOMATICO STATISTICHE SERVER
    // -------------------------------------------------------------
    setInterval(async () => {
        try {
            const config = loadConfig();
            if (!config.stats) return;

            for (const [guildId, statsPref] of Object.entries(config.stats)) {
                const guild = client.guilds.cache.get(guildId);
                if (!guild) continue;

                const category = guild.channels.cache.find(c => c.name === '📊 STATISTICHE SERVER' && c.type === ChannelType.GuildCategory);
                if (!category) continue;

                const totalMembers = guild.memberCount;
                const voiceMembers = guild.members.cache.filter(m => m.voice.channel).size;

                for (const [chId, channel] of guild.channels.cache.filter(c => c.parentId === category.id)) {
                    if (channel.name.includes('Membri Totali') && statsPref.total) {
                        await channel.setName(`👥 Membri Totali: ${totalMembers}`).catch(() => {});
                    } else if (channel.name.includes('In Vocale') && statsPref.voice) {
                        await channel.setName(`🎙️ In Vocale: ${voiceMembers}`).catch(() => {});
                    }
                }
            }
        } catch (err) {
            console.error('Errore nell\'aggiornamento automatico delle statistiche:', err);
        }
    }, 10 * 60 * 1000); // Ogni 10 minuti

    // -------------------------------------------------------------
    // SISTEMA DI AUTO-ELIMINAZIONE TICKET CHIUSI (Dopo 2 mesi)
    // -------------------------------------------------------------
    const CATEGORIA_CHIUSI_ID = '1540379857064558622';
    const DUE_MESI_IN_MS = 60 * 24 * 60 * 60 * 1000; // 60 giorni in millisecondi

    setInterval(async () => {
        try {
            for (const [guildId, guild] of client.guilds.cache) {
                const categoria = guild.channels.cache.get(CATEGORIA_CHIUSI_ID);
                if (!categoria) continue;

                const adesso = Date.now();
                const canaliChiusi = guild.channels.cache.filter(c => c.parentId === CATEGORIA_CHIUSI_ID);

                for (const [id, channel] of canaliChiusi) {
                    const etaCanale = adesso - channel.createdTimestamp;

                    if (etaCanale > DUE_MESI_IN_MS) {
                        await channel.delete('Eliminazione automatica: ticket chiuso da oltre 2 mesi.');
                        console.log(`[AUTO-CLEAN] Eliminato il ticket archiviato: ${channel.name}`);
                    }
                }
            }
        } catch (error) {
            console.error('Errore durante la pulizia automatica dei ticket chiusi:', error);
        }
    }, 24 * 60 * 60 * 1000); // Controlla ogni 24 ore
});

// Legge il token dalle variabili d'ambiente
client.login(process.env.DISCORD_TOKEN);