const { Client, GatewayIntentBits, Partials, REST, Routes, SlashCommandBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder, ChannelSelectMenuBuilder, ChannelType, EmbedBuilder, AttachmentBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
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
const guildMemberAdd = require('./events/guildMemberAdd'); 
const setupCommand = require('./commands/setup-ticket');
const moderation = require('./events/moderation');

// Mappe temporanee per memorizzare i dati dei pannelli e delle recensioni
const panelSetupCache = new Map();
const giveawaySetupCache = new Map();
global.clientReviewCache = new Map(); // Cache globale per le recensioni dei ticket

// Mappa temporanea per il limite di richieste delle consulenze (Rate Limit: max 2 in 1 ora)
const consultationCooldowns = new Map();

// -------------------------------------------------------------
// GESTIONE EVENTO INGRESSO UTENTE (Benvenuto & Ruolo automatico)
// -------------------------------------------------------------
client.on('guildMemberAdd', async member => {
    await guildMemberAdd.execute(member);
});

client.on('interactionCreate', async interaction => {
    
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

    // 2. L'utente invia il Modale di prenotazione -> Esegue i controlli e invia il resoconto nel canale staff ID: 1540889598039957624
    if (interaction.isModalSubmit() && interaction.customId === 'submit_booking_modal') {
        const userId = interaction.user.id;
        const now = Date.now();

        // -------------------------------------------------------------
        // CONTROLLO RATE LIMIT (Massimo 2 consulenze in 1 ora)
        // -------------------------------------------------------------
        if (!consultationCooldowns.has(userId)) {
            consultationCooldowns.set(userId, []);
        }

        const userTimestamps = consultationCooldowns.get(userId);
        const oneHourAgo = now - (60 * 60 * 1000);
        const recentRequests = userTimestamps.filter(timestamp => timestamp > oneHourAgo);
        
        if (recentRequests.length >= 2) {
            const limitEmbed = new EmbedBuilder()
                .setColor('#ED4245')
                .setTitle('⚠️ Limite Richieste Raggiunto')
                .setDescription(
                    `❌ **Gentile <@${userId}>**, ci dispiace ma non è stato possibile recapitare la tua richiesta di consulenza.\n\n` +
                    `Abbiamo rilevato un **limite massimo di 2 richieste** inviate nell'arco dell'ultima ora. ` +
                    `Ti chiediamo gentilmente di attendere prima di effettuare un nuovo tentativo.`
                )
                .setTimestamp();

            return await interaction.reply({ embeds: [limitEmbed], ephemeral: true });
        }

        const dateStr = interaction.fields.getTextInputValue('booking_date');
        const timeStr = interaction.fields.getTextInputValue('booking_time');
        const details = interaction.fields.getTextInputValue('booking_details');

        // -------------------------------------------------------------
        // PARSING E CONTROLLO DATA / ORARIO
        // -------------------------------------------------------------
        let parsedDate;
        try {
            const parts = dateStr.split(/[\/\-\.]/);
            if (parts.length === 3) {
                if (parts[0].length <= 2 && parts[2].length === 4) {
                    parsedDate = new Date(`${parts[2]}-${parts[1]}-${parts[0]}T${timeStr}:00`);
                } else {
                    parsedDate = new Date(`${dateStr}T${timeStr}:00`);
                }
            } else {
                parsedDate = new Date(`${dateStr} ${timeStr}`);
            }
        } catch (e) {
            parsedDate = new Date('Invalid Date');
        }

        const minAllowedTime = now + (15 * 60 * 1000); // Margine minimo di sicurezza (15 minuti nel futuro)

        if (isNaN(parsedDate.getTime()) || parsedDate.getTime() <= minAllowedTime) {
            const dateErrorEmbed = new EmbedBuilder()
                .setColor('#ED4245')
                .setTitle('❌ Errore Invio Consulenza')
                .setDescription(
                    `❌ **Gentile <@${userId}>**, ci dispiace ma non è stato possibile recapitare la tua richiesta di consulenza a causa della **data scaduta** o della **mancata tempistica** prima della conferma, ti chiediamo di selezionare una data e un orario più adatto.`
                )
                .setTimestamp();

            return await interaction.reply({ embeds: [dateErrorEmbed], ephemeral: true });
        }

        // Registriamo la richiesta valida nel contatore orario dell'utente
        recentRequests.push(now);
        consultationCooldowns.set(userId, recentRequests);

        await interaction.deferReply({ ephemeral: true });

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
                `📅 **Data Proposta:** ${dateStr}\n` +
                `⏰ **Orario Proposto:** ${timeStr}\n\n` +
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

        const staffMessage = await staffChannel.send({
            embeds: [staffEmbed],
            components: [staffRow]
        });

        // Salviamo l'ID del messaggio staff in una cache globale o mappa per poterlo aggiornare in seguito dai DM
        if (!global.staffBookingMessages) global.staffBookingMessages = new Map();
        global.staffBookingMessages.set(interaction.user.id, {
            messageId: staffMessage.id,
            channelId: STAFF_BOOKING_CHANNEL_ID
        });

        await interaction.editReply({ content: '✅ La tua richiesta di prenotazione è stata inviata con successo allo staff! Ti ricontatteranno presto.' });
        return;
    }

    // 3. Lo staff clicca "Accetta" sulla prenotazione
    if (interaction.isButton() && interaction.customId.startsWith('accept_booking_')) {
        const targetUserId = interaction.customId.replace('accept_booking_', '');
        
        if (!interaction.member.permissions.has('ManageMessages')) {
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

        // Manda il DM all'utente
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

        if (!interaction.member.permissions.has('ManageMessages')) {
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

    // 5. Invio del modale con il nuovo orario da parte dello staff -> Manda DM all'utente CON I 2 PULSANTI (Accetta / Stabilisci nuovo orario)
    if (interaction.isModalSubmit() && interaction.customId.startsWith('submit_reschedule_')) {
        const targetUserId = interaction.customId.replace('submit_reschedule_', '');
        const customMessage = interaction.fields.getTextInputValue('new_time_text');

        await interaction.deferReply({ ephemeral: true });

        // Aggiorniamo il pannello nel canale staff per indicare che è stata fatta una controproposta
        if (global.staffBookingMessages && global.staffBookingMessages.has(targetUserId)) {
            const data = global.staffBookingMessages.get(targetUserId);
            const staffChannel = await client.channels.fetch(data.channelId).catch(() => null);
            if (staffChannel) {
                const staffMsg = await staffChannel.messages.fetch(data.messageId).catch(() => null);
                if (staffMsg) {
                    const oldEmbed = staffMsg.embeds[0];
                    const updatedEmbed = EmbedBuilder.from(oldEmbed)
                        .setColor('#fee75c')
                        .setTitle('🕒 In attesa di conferma (Controproposta Staff)')
                        .addFields({ name: 'Proposta Staff', value: customMessage });
                    await staffMsg.edit({ embeds: [updatedEmbed] }).catch(() => {});
                }
            }
        }

        try {
            const targetUser = await client.users.fetch(targetUserId);
            
            // Creiamo i 2 pulsanti per l'utente in DM
            const userActionRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('user_accept_reschedule')
                    .setLabel('Accetta')
                    .setStyle(ButtonStyle.Success)
                    .setEmoji('✅'),
                new ButtonBuilder()
                    .setCustomId('user_new_time_reschedule')
                    .setLabel('Stabilisci nuovo orario')
                    .setStyle(ButtonStyle.Danger)
                    .setEmoji('📅')
            );

            await targetUser.send({
                content: `🕒 **Gaming Relax | Aggiornamento Prenotazione**\nLo staff ha visionato la tua richiesta e ti propone questo orario:\n\n> *"${customMessage}"*\n\nScegli un'opzione qui sotto:`,
                components: [userActionRow]
            });
        } catch (err) {
            console.error('Impossibile inviare il DM all\'utente:', err);
            return interaction.editReply({ content: '⚠️ Orario inviato, ma non è stato possibile inviare il DM all\'utente (potrebbe avere i messaggi privati chiusi).' });
        }

        await interaction.editReply({ content: '✅ Nuovo orario inviato con successo all\'utente in DM con i pulsanti di risposta!' });
        return;
    }

    // 6. L'utente clicca "Accetta" in DM alla proposta dello staff
    if (interaction.isButton() && interaction.customId === 'user_accept_reschedule') {
        await interaction.deferUpdate();

        // Disabilitiamo i pulsanti nel DM dell'utente
        const disabledRow = new ActionRowBuilder().addComponents(
            ButtonBuilder.from(interaction.message.components[0].components[0]).setDisabled(true).setStyle(ButtonStyle.Secondary),
            ButtonBuilder.from(interaction.message.components[0].components[1]).setDisabled(true).setStyle(ButtonStyle.Secondary)
        );

        await interaction.message.edit({
            content: '🎉 **Hai accettato la proposta dello staff!** L\'appuntamento è confermato.',
            components: [disabledRow]
        });

        // Aggiorniamo il pannello nel canale staff
        if (global.staffBookingMessages && global.staffBookingMessages.has(interaction.user.id)) {
            const data = global.staffBookingMessages.get(interaction.user.id);
            const staffChannel = await client.channels.fetch(data.channelId).catch(() => null);
            if (staffChannel) {
                const staffMsg = await staffChannel.messages.fetch(data.messageId).catch(() => null);
                if (staffMsg) {
                    const oldEmbed = staffMsg.embeds[0];
                    const updatedEmbed = EmbedBuilder.from(oldEmbed)
                        .setColor('#57f287')
                        .setTitle('✅ Consulenza Confermata (Orario Accettato dal Cliente)')
                        .addFields({ name: 'Stato Finale', value: `Il cliente <@${interaction.user.id}> ha accettato la proposta!` });
                    
                    const disabledStaffRow = new ActionRowBuilder().addComponents(
                        ButtonBuilder.from(staffMsg.components[0].components[0]).setDisabled(true),
                        ButtonBuilder.from(staffMsg.components[0].components[1]).setDisabled(true)
                    );

                    await staffMsg.edit({ embeds: [updatedEmbed], components: [disabledStaffRow] }).catch(() => {});
                }
            }
        }
        return;
    }

    // 7. L'utente clicca "Stabilisci nuovo orario" in DM -> Apre il modale per far scrivere la sua preferenza
    if (interaction.isButton() && interaction.customId === 'user_new_time_reschedule') {
        const modal = new ModalBuilder()
            .setCustomId('user_submit_new_time_modal')
            .setTitle('📅 Proponi la tua disponibilità');

        const userTimeInput = new TextInputBuilder()
            .setCustomId('user_preferred_time')
            .setLabel('Quando sei libero?')
            .setStyle(TextInputStyle.Short)
            .setPlaceholder('Es: Preferisco giovedì alle 18:00')
            .setRequired(true)
            .setMaxLength(200);

        modal.addComponents(new ActionRowBuilder().addComponents(userTimeInput));
        await interaction.showModal(modal);
        return;
    }

    // 8. L'utente invia il modale con il suo nuovo orario -> Aggiorna il messaggio in DM e aggiorna in automatico il canale staff
    if (interaction.isModalSubmit() && interaction.customId === 'user_submit_new_time_modal') {
        await interaction.deferReply({ ephemeral: true });

        const userNewProposal = interaction.fields.getTextInputValue('user_preferred_time');

        // Aggiorniamo il messaggio in DM dell'utente disabilitando i pulsanti
        try {
            const disabledRow = new ActionRowBuilder().addComponents(
                ButtonBuilder.from(interaction.message.components[0].components[0]).setDisabled(true),
                ButtonBuilder.from(interaction.message.components[0].components[1]).setDisabled(true)
            );
            await interaction.message.edit({ components: [disabledRow] });
        } catch (e) {}

        // Aggiorniamo in automatico il pannello nel canale staff
        if (global.staffBookingMessages && global.staffBookingMessages.has(interaction.user.id)) {
            const data = global.staffBookingMessages.get(interaction.user.id);
            const staffChannel = await client.channels.fetch(data.channelId).catch(() => null);
            if (staffChannel) {
                const staffMsg = await staffChannel.messages.fetch(data.messageId).catch(() => null);
                if (staffMsg) {
                    const oldEmbed = staffMsg.embeds[0];
                    const updatedEmbed = EmbedBuilder.from(oldEmbed)
                        .setColor('#ed4245')
                        .setTitle('🔄 Controproposta del Cliente')
                        .addFields({ name: `Nuova disponibilità di <@${interaction.user.id}>`, value: userNewProposal });

                    await staffMsg.edit({ embeds: [updatedEmbed] }).catch(() => {});
                }
            }
        }

        await interaction.editReply({ content: '✅ La tua nuova disponibilità è stata inviata e aggiornata direttamente nel pannello dello staff!' });
        return;
    }

    // -------------------------------------------------------------
    // GESTIONE SISTEMA RECENSIONI TICKET (Stelle, Modale e Invio)
    // -------------------------------------------------------------
    
    // A. Selezione delle stelle dal menu a tendina in DM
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

    // B. Apertura del Modale per inserire il commento della recensione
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

    // C. Invio del Modale di recensione e pubblicazione nel canale dedicato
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
                .setEmoji('✔️')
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

    // 1. Gestione dei menu a tendina o bottoni dentro ai ticket
    if (interaction.isButton() || (interaction.isStringSelectMenu() && interaction.customId !== 'ticket_main_menu' && interaction.customId !== 'select_panel_channel' && interaction.customId !== 'select_regolamento' && interaction.customId !== 'select_giveaway_channel' && interaction.customId !== 'select_faq')) {
        if (interaction.isButton() && (interaction.customId === 'join_giveaway' || interaction.customId === 'show_participants')) {
            // Gestito più in basso
        } else {
            await ticketButtons.execute(interaction);
            return;
        }
    }

    // 2. Gestione del menu a tendina principale del pannello ticket
    if (interaction.isStringSelectMenu() && interaction.customId === 'ticket_main_menu') {
        await ticketHandler.execute(interaction);
        return;
    }

    // 3. Gestione del menu a tendina del Regolamento interattivo
    if (interaction.isStringSelectMenu() && interaction.customId === 'select_regolamento') {
        const selected = interaction.values[0];

        const ruleTexts = {
            reg_gen: {
                title: "🎮 REGOLAMENTO — GAMING RELAX",
                desc: "Benvenuto su Gaming Relax.\nPer mantenere il server organizzato, sicuro e piacevole per tutti, ti chiediamo di rispettare le seguenti regole.\n\n" +
                      "**1. Rispetto**\n• È obbligatorio rispettare tutti gli utenti, clienti e membri dello staff.\n• Sono vietati insulti, molestie, provocazioni e comportamenti discriminatori.\n• Non sono ammessi contenuti offensivi, razzisti, sessisti o discriminatori.\n\n" +
                      "**2. Utilizzo dei canali**\n• Utilizza ogni canale esclusivamente per lo scopo indicato.\n• Evita spam, messaggi ripetuti e contenuti fuori tema.\n• Non utilizzare i canali di assistenza per conversazioni non pertinenti.\n\n" +
                      "**3. Pubblicità e promozioni**\n• È vietato pubblicizzare prodotti, servizi, server Discord o social senza autorizzazione dello staff.\n• Non è consentito inviare pubblicità tramite messaggi privati agli utenti del server.\n\n" +
                      "**4. Ordini e prodotti**\n• Prima di effettuare un ordine, assicurati di aver letto attentamente tutte le informazioni relative al prodotto.\n• Le specifiche delle tastiere custom devono essere confermate dal cliente prima della produzione.\n• Eventuali modifiche dopo la conferma dell'ordine potrebbero non essere possibili o potrebbero comportare costi aggiuntivi.\n• I tempi di produzione e spedizione possono variare in base al prodotto e alla disponibilità dei materiali.\n\n" +
                      "**5. Pagamenti**\n• Effettua i pagamenti esclusivamente attraverso i metodi indicati dallo staff.\n• Non effettuare pagamenti a utenti che si spacciano per membri dello staff.\n• Gaming Relax non è responsabile per pagamenti effettuati al di fuori dei canali o metodi ufficialmente indicati.\n\n" +
                      "**6. Assistenza e ticket**\n• Per problemi relativi agli ordini utilizza il sistema di ticket o il canale dedicato.\n• Fornisci tutte le informazioni necessarie per permettere allo staff di assisterti.\n• Non aprire più ticket per lo stesso problema.\n• Mantieni un comportamento educato durante l'assistenza."
            },
            reg_gen_part2: {
                title: "🎮 REGOLAMENTO — GAMING RELAX (Parte 2)",
                desc: "**7. Truffe e comportamenti sospetti**\n• Sono severamente vietate truffe, tentativi di frode e impersonificazione dello staff.\n• Segnala immediatamente allo staff eventuali utenti o comportamenti sospetti.\n• Non condividere password, codici di verifica o dati sensibili con nessuno.\n\n" +
                      "**8. Contenuti vietati**\n• Non sono consentiti contenuti illegali, NSFW, violenti o comunque inappropriati.\n• È vietata la condivisione di malware, link sospetti o file potenzialmente dannosi.\n• Non condividere informazioni personali proprie o di altri utenti.\n\n" +
                      "**9. Staff**\n• Le indicazioni dello staff devono essere rispettate.\n• In caso di problemi con una decisione dello staff, utilizza i canali appropriati per presentare un reclamo.\n• Non discutere pubblicamente provvedimenti o sanzioni.\n\n" +
                      "**10. Sanzioni**\nIl mancato rispetto del regolamento può comportare, in base alla gravità del comportamento:\n⚠️ Avvertimento\n🔇 Timeout / mute\n🚫 Espulsione dal server\n🔨 Ban permanente\n*Lo staff si riserva il diritto di intervenire anche in caso di comportamenti non esplicitamente descritti nel regolamento.*" +
                      "\n\n**11. Accettazione del regolamento**\nEntrando e partecipando al server Gaming Relax, accetti di rispettare questo regolamento. Grazie per far parte di Gaming Relax. 🎮⌨️"
            },
            reg_store: {
                title: "🛒 REGOLAMENTO STORE — GAMING RELAX",
                desc: "Le seguenti regole si applicano a tutti gli acquisti effettuati tramite Gaming Relax.\n\n" +
                      "**1. Acquisti**\n• Prima di effettuare un acquisto, assicurati di aver letto attentamente la descrizione del prodotto.\n• Effettuando un ordine, il cliente dichiara di aver compreso e accettato le condizioni di vendita.\n• Non effettuare ordini se non sei sicuro di poter completare il pagamento.\n\n" +
                      "**2. Pagamenti**\n• I pagamenti devono essere effettuati esclusivamente tramite i metodi indicati dallo staff.\n• Non effettuare pagamenti direttamente a utenti che non fanno parte dello staff autorizzato.\n• Gaming Relax non è responsabile per pagamenti effettuati tramite metodi non autorizzati.\n\n" +
                      "**3. Prodotti Custom**\n• Le tastiere custom vengono realizzate secondo le specifiche concordate con il cliente.\n• Prima della produzione, il cliente dovrà confermare il progetto e le relative specifiche.\n• Una volta iniziata la produzione, eventuali modifiche potrebbero non essere più possibili.\n\n" +
                      "**4. Tempi di produzione & Spedizioni**\n• I prodotti custom possono richiedere tempi di produzione superiori rispetto ai prodotti standard.\n• Il cliente è responsabile di fornire un indirizzo di spedizione corretto e completo.\n\n" +
                      "**5. Annullamenti, rimborsi e problemi**\n• Le richieste di annullamento devono essere effettuate il prima possibile.\n• In caso di prodotto danneggiato o difettoso, contatta lo staff tramite ticket fornendo foto e video."
            },
            reg_custom: {
                title: "🎨 ORDINI & PERSONALIZZAZIONI",
                desc: "Regole e condizioni per le personalizzazioni e gli ordini su misura:\n\n" +
                      "**1. Progettazione**\n• Ogni progetto viene realizzato sulla base delle richieste concordate con il cliente (colori, materiali, layout).\n• Gaming Relax si riserva la possibilità di rifiutare richieste non realizzabili.\n\n" +
                      "**2. Approvazione del progetto**\n• Prima della produzione verrà mostrato al cliente il progetto o le specifiche concordate.\n• Dopo l'approvazione, il progetto verrà considerato definitivo.\n\n" +
                      "**3. Modifiche**\n• Le modifiche devono essere richieste prima dell'approvazione definitiva; dopo l'inizio della produzione potrebbero non essere possibili e comportare costi extra.\n\n" +
                      "**4. Design Gaming Relax**\n• I design originali creati da Gaming Relax rimangono di proprietà del brand. È vietata la riproduzione o vendita non autorizzata.\n\n" +
                      "**5. Comunicazioni & Accettazione**\n• Per qualsiasi dubbio relativo a un ordine, apri un ticket.\n• Effettuando un ordine, il cliente conferma di aver letto e accettato le regole dello Store."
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
});
