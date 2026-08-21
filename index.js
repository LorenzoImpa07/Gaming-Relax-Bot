const { Client, GatewayIntentBits, Partials, REST, Routes, SlashCommandBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder, ChannelSelectMenuBuilder, RoleSelectMenuBuilder, ChannelType, EmbedBuilder, AttachmentBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const fs = require('fs');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildMessageReactions // <-- AGGIUNTO per leggere le reazioni
    ],
    partials: [Partials.Channel, Partials.Message, Partials.Reaction] // <-- AGGIUNTO per i messaggi non cachati
});

// Import handlers & commands
const ticketHandler = require('./events/ticketHandler');
const ticketButtons = require('./events/ticketButtons');
const guildMemberAdd = require('./events/guildMemberAdd'); 
const setupCommand = require('./commands/setup-ticket');
const moderation = require('./events/moderation');

// Mappe temporanee per memorizzare i dati dei pannelli, dei giveaway e dei reaction roles
const panelSetupCache = new Map();
const giveawaySetupCache = new Map();
const reactionSetupCache = new Map(); // Cache per il setup dei reaction roles tramite menu a tendina
const reactionEmojiMap = new Map();   // Cache per i reaction roles tramite emoji sotto al messaggio
global.clientReviewCache = new Map(); // Cache globale per le recensioni dei ticket

// -------------------------------------------------------------
// GESTIONE EVENTO INGRESSO UTENTE (Benvenuto & Ruolo automatico)
// -------------------------------------------------------------
client.on('guildMemberAdd', async member => {
    await guildMemberAdd.execute(member);
});

// -------------------------------------------------------------
// GESTIONE REACTION ROLES CON REAZIONI (Emoji sotto al messaggio)
// -------------------------------------------------------------
client.on('messageReactionAdd', async (reaction, user) => {
    if (user.partial) await user.fetch();
    if (reaction.partial) await reaction.fetch();
    if (reaction.message.partial) await reaction.message.fetch();

    if (user.bot) return;

    const config = reactionEmojiMap.get(reaction.message.id);
    if (!config) return;

    const emojiKey = reaction.emoji.id ? `<:${reaction.emoji.name}:${reaction.emoji.id}>` : reaction.emoji.name;
    const roleId = config[emojiKey] || config[reaction.emoji.name];
    if (!roleId) return;

    const guild = reaction.message.guild;
    if (!guild) return;

    const member = await guild.members.fetch(user.id).catch(() => null);
    if (member) {
        await member.roles.add(roleId).catch(err => console.error('Errore aggiunta ruolo reazione:', err));
    }
});

client.on('messageReactionRemove', async (reaction, user) => {
    if (user.partial) await user.fetch();
    if (reaction.partial) await reaction.fetch();
    if (reaction.message.partial) await reaction.message.fetch();

    if (user.bot) return;

    const config = reactionEmojiMap.get(reaction.message.id);
    if (!config) return;

    const emojiKey = reaction.emoji.id ? `<:${reaction.emoji.name}:${reaction.emoji.id}>` : reaction.emoji.name;
    const roleId = config[emojiKey] || config[reaction.emoji.name];
    if (!roleId) return;

    const guild = reaction.message.guild;
    if (!guild) return;

    const member = await guild.members.fetch(user.id).catch(() => null);
    if (member) {
        await member.roles.remove(roleId).catch(err => console.error('Errore rimozione ruolo reazione:', err));
    }
});

client.on('interactionCreate', async interaction => {
    
    // -------------------------------------------------------------
    // GESTIONE SISTEMA RECENSIONI TICKET (Stelle, Modale e Invio)
    // -------------------------------------------------------------
    
    // A. Selezione delle stelle dal menu a tendina in DM
    if (interaction.isStringSelectMenu() && interaction.customId === 'review_stars_select') {
        const selectedStars = interaction.values[0];
        
        // Aggiorna i dati nella cache con le stelle scelte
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

        // Abilita il bottone per inserire il commento sbloccando l'ActionRow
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

        // Pulisce la cache per questo utente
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

    // -------------------------------------------------------------
    // GESTIONE REACTION ROLES DINAMICI (Menu a tendina - Utente finale)
    // -------------------------------------------------------------
    if (interaction.isStringSelectMenu() && interaction.customId === 'rr_dynamic_menu') {
        await interaction.deferReply({ ephemeral: true });

        const member = interaction.member;
        const selectedValues = interaction.values; 
        const allMenuOptions = interaction.message.components[0].components[0].options;
        
        const added = [];
        const removed = [];

        try {
            for (const opt of allMenuOptions) {
                const roleId = opt.value.replace('rr_role_', '');
                const role = interaction.guild.roles.cache.get(roleId);
                if (!role) continue;

                const hasRole = member.roles.cache.has(roleId);
                const isSelected = selectedValues.includes(opt.value);

                if (isSelected && !hasRole) {
                    await member.roles.add(roleId);
                    added.push(role.name);
                } else if (!isSelected && hasRole) {
                    await member.roles.remove(roleId);
                    removed.push(role.name);
                }
            }

            let msg = '✅ I tuoi ruoli sono stati aggiornati!';
            if (added.length > 0) msg += `\n➕ Aggiunti: **${added.join(', ')}**`;
            if (removed.length > 0) msg += `\n➖ Rimossi: **${removed.join(', ')}**`;
            if (added.length === 0 && removed.length === 0) msg = '🔄 Nessuna modifica effettuata.';

            await interaction.editReply({ content: msg });
        } catch (error) {
            console.error('Errore gestione reaction roles dinamici:', error);
            await interaction.editReply({ content: '❌ Errore durante l\'aggiornamento dei ruoli. Verifica la gerarchia dei ruoli del bot.' });
        }
        return;
    }

    // 1. Gestione dei menu a tendina o bottoni dentro ai ticket
    if (interaction.isButton() || (interaction.isStringSelectMenu() && interaction.customId !== 'ticket_main_menu' && interaction.customId !== 'select_panel_channel' && interaction.customId !== 'select_regolamento' && interaction.customId !== 'select_giveaway_channel')) {
        if (interaction.isButton() && (interaction.customId === 'join_giveaway' || interaction.customId === 'show_participants')) {
            // Gestito nei giveaway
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
     
    // 4. Command handling (Slash Commands)
    if (interaction.isChatInputCommand()) {
        const commandName = interaction.commandName;

        const modCommands = ['warn', 'mute', 'timeout', 'kick', 'ban', 'unban', 'userinfo', 'purge'];
        if (modCommands.includes(commandName)) {
            await moderation.execute(interaction);
            return;
        }

        if (commandName === 'setup-ticket') {
            await setupCommand.execute(interaction);
        } 
        else if (commandName === 'setup-giveaway') {
            const setupGw = require('./commands/setup-giveaway');
            await setupGw.execute(interaction);
        }
        else if (commandName === 'setup-reaction-roles') {
            const modal = new ModalBuilder()
                .setCustomId('rr_modal_setup')
                .setTitle('⚙️ Configurazione Reaction Roles');

            const titleInput = new TextInputBuilder()
                .setCustomId('rr_title')
                .setLabel('Titolo del Pannello')
                .setStyle(TextInputStyle.Short)
                .setPlaceholder('Es: 🎭 Scegli i tuoi ruoli')
                .setRequired(true);

            const descInput = new TextInputBuilder()
                .setCustomId('rr_desc')
                .setLabel('Descrizione del Pannello')
                .setStyle(TextInputStyle.Paragraph)
                .setPlaceholder('Es: Seleziona i ruoli dal menu sottostante.')
                .setRequired(true);

            modal.addComponents(
                new ActionRowBuilder().addComponents(titleInput),
                new ActionRowBuilder().addComponents(descInput)
            );

            await interaction.showModal(modal);
        }
        else if (commandName === 'setup-reaction-emoji') {
            await interaction.deferReply({ ephemeral: true });

            // Sostituisci questi ID temporanei con i veri ID dei ruoli del tuo server
            const rolesConfig = {
                '🤍': 'ID_RUOLO_BIANCO',
                '🟦': 'ID_RUOLO_BLU',
                '🟡': 'ID_RUOLO_GIALLO',
                '🟠': 'ID_RUOLO_ARANCIONE',
                '🔴': 'ID_RUOLO_ROSSO',
                '🟢': 'ID_RUOLO_VERDE',
                '🟣': 'ID_RUOLO_VIOLA'
            };

            let descriptionText = "Scegli il colore che più ti piace:\n\n";
            for (const [emoji, roleId] of Object.entries(rolesConfig)) {
                descriptionText += `${emoji} <@&${roleId}>\n`;
            }

            const embed = new EmbedBuilder()
                .setColor('#2b2d31')
                .setTitle('🎨 Scegli il colore che più ti piace')
                .setDescription(descriptionText);

            const sentMessage = await interaction.channel.send({ embeds: [embed] });

            reactionEmojiMap.set(sentMessage.id, rolesConfig);

            for (const emoji of Object.keys(rolesConfig)) {
                await sentMessage.react(emoji).catch(() => {});
            }

            await interaction.editReply({ content: '✅ Pannello con reazioni emoji creato con successo!' });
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
    }

    // 5. Gestione Invio Modale (Annunci, Giveaway & Reaction Roles)
    else if (interaction.isModalSubmit()) {
        if (interaction.customId === 'rr_modal_setup') {
            const title = interaction.fields.getTextInputValue('rr_title');
            const description = interaction.fields.getTextInputValue('rr_desc');

            reactionSetupCache.set(interaction.user.id, { title, description });

            const roleSelect = new RoleSelectMenuBuilder()
                .setCustomId('rr_select_roles')
                .setPlaceholder('🏷️ Seleziona i ruoli da inserire nel pannello')
                .setMinValues(1)
                .setMaxValues(10);

            await interaction.reply({
                content: '✅ Testi salvati!\n📍 **Adesso seleziona i ruoli** che desideri includere in questo pannello di reaction roles:',
                components: [new ActionRowBuilder().addComponents(roleSelect)],
                ephemeral: true
            });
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

    // 6. Selezione del Canale o dei Ruoli (Setup guidati)
    else if (interaction.isRoleSelectMenu() && interaction.customId === 'rr_select_roles') {
        const setupData = reactionSetupCache.get(interaction.user.id);
        if (!setupData) {
            return interaction.reply({ content: '❌ Sessione scaduta. Riavvia il comando `/setup-reaction-roles`.', ephemeral: true });
        }

        setupData.roleIds = interaction.values;
        reactionSetupCache.set(interaction.user.id, setupData);

        const channelSelect = new ChannelSelectMenuBuilder()
            .setCustomId('rr_select_channel')
            .setPlaceholder('📍 Seleziona il canale dove pubblicare il pannello')
            .addChannelTypes(ChannelType.GuildText)
            .setMinValues(1)
            .setMaxValues(1);

        await interaction.update({
            content: '✅ Ruoli salvati con successo!\n📍 **Adesso seleziona il canale** testuale in cui inviare definitivamente il pannello:',
            components: [new ActionRowBuilder().addComponents(channelSelect)]
        });
        return;
    }
    else if (interaction.isChannelSelectMenu()) {
        if (interaction.customId === 'rr_select_channel') {
            const setupData = reactionSetupCache.get(interaction.user.id);
            if (!setupData) {
                return interaction.reply({ content: '❌ Sessione scaduta. Riavvia il comando.', ephemeral: true });
            }

            const targetChannelId = interaction.values[0];
            const targetChannel = await interaction.guild.channels.fetch(targetChannelId).catch(() => null);

            if (!targetChannel) {
                return interaction.reply({ content: '❌ Canale non trovato o non valido.', ephemeral: true });
            }

            reactionSetupCache.delete(interaction.user.id);

            const embed = new EmbedBuilder()
                .setColor('#2b2d31')
                .setTitle(setupData.title)
                .setDescription(setupData.description)
                .setFooter({ text: 'Gaming Relax • Sistema Reaction Roles' });

            const options = [];
            for (const roleId of setupData.roleIds) {
                const role = interaction.guild.roles.cache.get(roleId);
                if (role) {
                    options.push({
                        label: role.name,
                        description: `Clicca per ottenere o rimuovere il ruolo ${role.name}`,
                        value: `rr_role_${role.id}`,
                        emoji: '📌'
                    });
                }
            }

            const selectMenu = new StringSelectMenuBuilder()
                .setCustomId('rr_dynamic_menu')
                .setPlaceholder('🏷️ Clicca qui per gestire i tuoi ruoli...')
                .setMinValues(0)
                .setMaxValues(options.length)
                .addOptions(options);

            await targetChannel.send({
                embeds: [embed],
                components: [new ActionRowBuilder().addComponents(selectMenu)]
            });

            await interaction.update({
                content: `✅ Pannello Reaction Roles creato e pubblicato con successo in <#${targetChannelId}>!`,
                components: []
            });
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
                const logo = new AttachmentBuilder('./logo.png', { name: 'logo.png' });
                const banner = new AttachmentBuilder('./benvenuto.jpg', { name: 'benvenuto.jpg' });

                const embed = new EmbedBuilder()
                    .setColor('#2b2d31')
                    .setTitle(data.title)
                    .setDescription(data.messageText)
                    .setThumbnail('attachment://logo.png')
                    .setImage('attachment://benvenuto.jpg')
                    .setFooter({ text: 'Gaming Relax | Annunci Ufficiali' })
                    .setTimestamp();

                await targetChannel.send({
                    embeds: [embed],
                    files: [logo, banner]
                });

                await interaction.update({
                    content: `✅ Pannello **Annuncio** pubblicato con successo in <#${targetChannelId}>!`,
                    components: []
                });

            } catch (err) {
                console.error('Errore durante l\'invio del pannello:', err);
                await interaction.update({
                    content: '❌ Si è verificato un errore. Assicurati che `logo.png` e `benvenuto.jpg` siano presenti nella cartella principale.',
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
            
            // (Il resto del codice del giveaway prosegue regolarmente...)
        }
    }
});
