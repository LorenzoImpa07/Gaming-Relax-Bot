const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags, StringSelectMenuBuilder, AttachmentBuilder } = require('discord.js');

// ID configurati per archivio, transcript e ruolo staff generale
const ARCHIVE_CATEGORY_ID = '1540379857064558622';
const TRANSCRIPT_CHANNEL_ID = '1540380023930748969';
const STAFF_ROLE_ID = '1540464907433156769';

// Link predefinito per il modulo di candidatura
const TALLY_FORM_LINK = 'https://tally.so/r/XxXD0e';

module.exports = {
    async execute(interaction) {
        if (!interaction.isButton() && !interaction.isStringSelectMenu()) return;

        // -------------------------------------------------------------
        // 1. PULSANTE "PRENDI IN CARICA" (Verde)
        // -------------------------------------------------------------
        if (interaction.isButton() && interaction.customId === 'take_ticket') {
            await interaction.deferUpdate();
            const staffMember = interaction.user;
            const message = interaction.message;
            const oldEmbed = message.embeds[0];

            if (!oldEmbed) return;

            const staffMention = `<@${staffMember.id}>`;
            const updatedEmbed = EmbedBuilder.from(oldEmbed)
                .setDescription(oldEmbed.description.replace('*Nessuno*', staffMention));

            await message.edit({ embeds: [updatedEmbed], components: message.components });
            return;
        }

        // -------------------------------------------------------------
        // 2. SELEZIONE RUOLO CANDIDATURA (Menu a tendina)
        // -------------------------------------------------------------
        if (interaction.isStringSelectMenu() && interaction.customId === 'candidature_role_menu') {
            await interaction.deferUpdate();
            
            const selectedRole = interaction.values[0];
            const roleNames = {
                cand_consulente: 'Consulente',
                cand_mod: 'Mod',
                cand_grafico: 'Grafico',
                cand_smm: 'Builder Customer',
                cand_cc: 'Customer Care'
            };

            const chosenRoleName = roleNames[selectedRole] || 'Non specificato';
            const message = interaction.message;
            const oldEmbed = message.embeds[0];

            if (!oldEmbed) return;

            // Aggiorna l'embed aggiungendo il ruolo scelto (evitando duplicazioni se l'utente riclicca)
            let newDescription = oldEmbed.description;
            if (newDescription.includes('📌 **Ruolo selezionato:**')) {
                newDescription = newDescription.replace(/📌 \*\*Ruolo selezionato:\*\* `[^`]+`/, `📌 **Ruolo selezionato:** \`${chosenRoleName}\``);
            } else {
                newDescription += `\n\n📌 **Ruolo selezionato:** \`${chosenRoleName}\``;
            }

            const updatedEmbed = EmbedBuilder.from(oldEmbed).setDescription(newDescription);

            // Crea i bottoni: il link a Tally + il pulsante grigio per confermare
            const actionRowButtons = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setLabel('Compila Modulo Candidatura')
                    .setStyle(ButtonStyle.Link)
                    .setURL(TALLY_FORM_LINK)
                    .setEmoji('🌐'),
                new ButtonBuilder()
                    .setCustomId('submit_application_done')
                    .setLabel('Compilato')
                    .setStyle(ButtonStyle.Secondary)
                    .setEmoji('✔️')
            );

            // Mantiene i bottoni originali sopra (Prendi in carico / Chiudi) e aggiunge i pulsanti sotto
            const originalButtonsRow = message.components[0];
            
            await message.edit({ 
                embeds: [updatedEmbed], 
                components: [originalButtonsRow, actionRowButtons] 
            });
            return;
        }

        // -------------------------------------------------------------
        // 3. PULSANTE "COMPILATO" (Grigio - Candidatura)
        // -------------------------------------------------------------
        if (interaction.isButton() && interaction.customId === 'submit_application_done') {
            await interaction.deferUpdate();

            const message = interaction.message;
            const originalButtonsRow = message.components[0];

            // Ricostruisce i bottoni disattivando il tasto "Compilato"
            const updatedRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setLabel('Compila Modulo Candidatura')
                    .setStyle(ButtonStyle.Link)
                    .setURL(TALLY_FORM_LINK)
                    .setEmoji('🌐'),
                new ButtonBuilder()
                    .setCustomId('submit_application_done')
                    .setLabel('Modulo Inviato & Notificato')
                    .setStyle(ButtonStyle.Secondary)
                    .setEmoji('✅')
                    .setDisabled(true)
            );

            await message.edit({
                components: [originalButtonsRow, updatedRow]
            }).catch(() => {});

            await interaction.followUp({
                content: '✅ Hai segnalato allo staff di aver completato il modulo! Verrai ricontrollato a breve.',
                flags: [MessageFlags.Ephemeral]
            });

            await interaction.channel.send({
                content: `🔔 L'utente <@${interaction.user.id}> ha completato e inviato il modulo di candidatura! <@&${STAFF_ROLE_ID}>`
            });
            return;
        }

        // -------------------------------------------------------------
        // 4. PULSANTE "CHIUDI TICKET" (Rosso) & ARCHIVIAZIONE SICURA + RECENSIONE DM
        // -------------------------------------------------------------
        if (interaction.isButton() && interaction.customId === 'close_ticket') {
            await interaction.reply({ 
                content: '🔒 Chiusura del ticket in corso: il canale è stato archiviato e reso accessibile solo allo Staff.', 
                flags: [MessageFlags.Ephemeral] 
            });

            const channel = interaction.channel;
            const guild = interaction.guild;

            try {
                const fetchedMessages = await channel.messages.fetch({ limit: 100 });
                const messageList = Array.from(fetchedMessages.values()).reverse();

                const firstMsg = messageList.find(m => m.author.id === interaction.client.user.id && m.embeds.length > 0);
                const welcomeEmbed = firstMsg ? firstMsg.embeds[0] : null;

                let ticketOpenerId = null;
                let ticketOpener = 'Sconosciuto';
                let takenBy = 'Nessuno';
                let roleSelected = null;
                let ticketType = 'Supporto Generale';

                if (firstMsg && firstMsg.content) {
                    const matchUser = firstMsg.content.match(/<@!?(\d+)>/);
                    if (matchUser) {
                        ticketOpenerId = matchUser[1];
                        ticketOpener = `<@${ticketOpenerId}>`;
                    }
                }

                if (!ticketOpenerId) {
                    const permissionOverwrites = channel.permissionOverwrites.cache;
                    for (const [id, overwrite] of permissionOverwrites) {
                        if (overwrite.type === 1 && id !== interaction.client.user.id) {
                            ticketOpenerId = id;
                            ticketOpener = `<@${ticketOpenerId}>`;
                            break;
                        }
                    }
                }

                if (welcomeEmbed) {
                    if (welcomeEmbed.title) {
                        ticketType = welcomeEmbed.title.replace('🎫 Ticket: ', '').trim();
                    }

                    const desc = welcomeEmbed.description || '';
                    
                    const matchTaken = desc.match(/Preso in carica da:\s*(.*)/i);
                    if (matchTaken) takenBy = matchTaken[1].trim();

                    const matchRole = desc.match(/Ruolo selezionato:\s*`([^`]+)`/i);
                    if (matchRole) roleSelected = matchRole[1];
                }

                if (ticketOpenerId) {
                    try {
                        const ticketOwnerUser = await guild.members.fetch(ticketOpenerId).catch(() => null);
                        
                        if (ticketOwnerUser) {
                            const selectStars = new StringSelectMenuBuilder()
                                .setCustomId('review_stars_select')
                                .setPlaceholder('⭐ Seleziona una valutazione (1-5 stelle)')
                                .addOptions([
                                    { label: '⭐⭐⭐⭐⭐ (5/5 - Eccezionale)', value: '5' },
                                    { label: '⭐⭐⭐⭐ (4/5 - Ottimo)', value: '4' },
                                    { label: '⭐⭐⭐ (3/5 - Buono)', value: '3' },
                                    { label: '⭐⭐ (2/5 - Sufficiente)', value: '2' },
                                    { label: '⭐ (1/5 - Insufficiente)', value: '1' }
                                ]);

                            const rowSelect = new ActionRowBuilder().addComponents(selectStars);
                            
                            const rowButton = new ActionRowBuilder().addComponents(
                                new ButtonBuilder()
                                    .setCustomId('open_review_modal')
                                    .setLabel('Inserisci Commento & Invia')
                                    .setStyle(ButtonStyle.Success)
                                    .setEmoji('📝')
                                    .setDisabled(true)
                            );

                            const reviewEmbed = new EmbedBuilder()
                                .setColor('#5865F2')
                                .setTitle('📝 Valuta la tua esperienza')
                                .setDescription('Grazie per aver aperto un ticket su **Gaming Relax**!\n\n1️⃣ Prima seleziona il numero di stelle dal menu a tendina.\n2️⃣ Poi clicca sul bottone per aprire il modulo e inserire il tuo **commento sulla gestione del ticket**.');

                            const stafferIdToUse = interaction.user.id;

                            if (typeof clientReviewCache !== 'undefined') {
                                clientReviewCache.set(ticketOwnerUser.id, {
                                    stafferId: stafferIdToUse,
                                    guildId: guild.id,
                                    stars: '5'
                                });
                            }

                            await ticketOwnerUser.send({
                                embeds: [reviewEmbed],
                                components: [rowSelect, rowButton]
                            });
                        }
                    } catch (dmErr) {
                        console.log('Impossibile inviare il DM all\'utente (potrebbe avere i DM chiusi).');
                    }
                }

                const formattedTranscript = messageList
                    .filter(m => !m.author.bot || m.content.length > 0)
                    .map(m => {
                        const time = m.createdAt.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
                        return `[${time}] ${m.author.username}: ${m.content || '[Allegato/Embed]'}`;
                    })
                    .join('\n');

                const transcriptBuffer = Buffer.from(formattedTranscript, 'utf-8');
                const transcriptAttachment = new AttachmentBuilder(transcriptBuffer, { name: `transcript-${channel.name}.txt` });

                const closedByText = `<@&${STAFF_ROLE_ID}> (<@${interaction.user.id}>)`;

                const transcriptEmbed = new EmbedBuilder()
                    .setColor('#8A2BE2')
                    .setTitle(`📄 RESOCONTO TICKET ARCHIVIATO: #${channel.name}`)
                    .setDescription('```fix\nIl seguente ticket è stato chiuso, protetto e spostato nell\'archivio.\nLa trascrizione completa è allegata a questo messaggio.\n```')
                    .addFields(
                        { name: '👤 Aperto da', value: ticketOpener, inline: true },
                        { name: '🔒 Chiuso da', value: closedByText, inline: true },
                        { name: '🙋‍♂️ Preso in carica', value: takenBy, inline: true },
                        { name: '🎫 Categoria', value: `\`${ticketType}\``, inline: true },
                        ...(roleSelected ? [{ name: '📌 Ruolo Candidatura', value: `\`${roleSelected}\``, inline: true }] : []),
                        { name: '💬 Messaggi totali', value: `\`${messageList.length}\``, inline: true }
                    )
                    .setFooter({ text: 'Gaming Relax • Sistema Gestione Ticket', iconURL: guild.iconURL() || null })
                    .setTimestamp();

                if (TRANSCRIPT_CHANNEL_ID) {
                    const transcriptChannel = guild.channels.cache.get(TRANSCRIPT_CHANNEL_ID);
                    if (transcriptChannel) {
                        await transcriptChannel.send({ 
                            embeds: [transcriptEmbed], 
                            files: [transcriptAttachment] 
                        });
                    }
                }

                if (ARCHIVE_CATEGORY_ID) {
                    await channel.setParent(ARCHIVE_CATEGORY_ID).catch(() => {});
                }

                if (ticketOpenerId) {
                    await channel.permissionOverwrites.edit(ticketOpenerId, { 
                        ViewChannel: false, 
                        SendMessages: false 
                    }).catch(() => {});
                }

                const lastMessages = await channel.messages.fetch({ limit: 10 });
                const panelMsg = lastMessages.find(m => m.author.id === interaction.client.user.id && m.components.length > 0);
                if (panelMsg) {
                    await panelMsg.edit({ components: [] }).catch(() => {});
                }

            } catch (error) {
                console.error('Errore durante la chiusura e archiviazione del ticket:', error);
            }
        }
    }
};
