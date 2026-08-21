const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags, PermissionFlagsBits } = require('discord.js');

// ID configurati per archivio e transcript
const ARCHIVE_CATEGORY_ID = '1540379857064558622';
const TRANSCRIPT_CHANNEL_ID = '1540380023930748969';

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

            const updatedEmbed = EmbedBuilder.from(oldEmbed)
                .setDescription(oldEmbed.description.replace('*Nessuno*', `<@${staffMember.id}>`));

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
                cand_helper: 'Helper',
                cand_mod: 'Mod',
                cand_grafico: 'Grafico',
                cand_smm: 'Social Media Manager',
                cand_cc: 'Customer Care'
            };

            const chosenRoleName = roleNames[selectedRole] || 'Non specificato';
            const message = interaction.message;
            const oldEmbed = message.embeds[0];

            if (!oldEmbed) return;

            const updatedEmbed = EmbedBuilder.from(oldEmbed)
                .setDescription(
                    oldEmbed.description + 
                    `\n\n📌 **Ruolo selezionato:** \`${chosenRoleName}\``
                );

            // Mantiene solo i bottoni e rimuove il menu a tendina della selezione
            await message.edit({ 
                embeds: [updatedEmbed], 
                components: message.components.length > 1 ? [message.components[0]] : [] 
            });
            return;
        }

        // -------------------------------------------------------------
        // 3. PULSANTE "CHIUDI TICKET" (Rosso) & ARCHIVIAZIONE SICURA
        // -------------------------------------------------------------
        if (interaction.isButton() && interaction.customId === 'close_ticket') {
            await interaction.reply({ 
                content: '🔒 Chiusura del ticket in corso: il canale è stato archiviato e reso accessibile solo allo Staff.', 
                flags: [MessageFlags.Ephemeral] 
            });

            const channel = interaction.channel;
            const guild = interaction.guild;

            try {
                // Recupera i messaggi per analizzarli e stilare il transcript
                const fetchedMessages = await channel.messages.fetch({ limit: 100 });
                const messageList = Array.from(fetchedMessages.values()).reverse();

                // Trova il messaggio iniziale del bot nel ticket per estrarre l'utente che lo ha aperto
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

                if (welcomeEmbed) {
                    if (welcomeEmbed.title) {
                        ticketType = welcomeEmbed.title.replace('🎫 Ticket: ', '').trim();
                    }

                    const desc = welcomeEmbed.description || '';
                    
                    const matchTaken = desc.match(/Preso in carica da:\s*(<@!?\d+>)/i);
                    if (matchTaken) takenBy = matchTaken[1];

                    const matchRole = desc.match(/Ruolo selezionato:\s*`([^`]+)`/i);
                    if (matchRole) roleSelected = matchRole[1];
                }

                // Genera la trascrizione testuale leggibile
                const formattedTranscript = messageList
                    .filter(m => !m.author.bot || m.content.length > 0)
                    .map(m => {
                        const time = m.createdAt.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
                        return `[${time}] ${m.author.username}: ${m.content || '[Allegato/Embed]'}`;
                    })
                    .join('\n');

                // Costruzione del Pannello Embed di Resoconto Professionale
                const transcriptEmbed = new EmbedBuilder()
                    .setColor('#8A2BE2')
                    .setTitle(`📄 RESOCONTO TICKET ARCHIVIATO: #${channel.name}`)
                    .setDescription('```fix\nIl seguente ticket è stato chiuso, protetto e spostato nell\'archivio.\n```')
                    .addFields(
                        { name: '👤 Aperto da', value: ticketOpener, inline: true },
                        { name: '🔒 Chiuso da', value: `<@${interaction.user.id}>`, inline: true },
                        { name: '🙋‍♂️ Preso in carica', value: takenBy, inline: true },
                        { name: '🎫 Categoria', value: `\`${ticketType}\``, inline: true },
                        ...(roleSelected ? [{ name: '📌 Ruolo Candidatura', value: `\`${roleSelected}\``, inline: true }] : []),
                        { name: '💬 Messaggi totali', value: `\`${messageList.length}\``, inline: true },
                        { 
                            name: '📝 Storico Conversazione (Ultimi Messaggi)', 
                            value: formattedTranscript ? `\`\`\`text\n${formattedTranscript.slice(-1024)}\n\`\`\`` : '`Nessun messaggio rilevato.`', 
                            inline: false 
                        }
                    )
                    .setFooter({ text: 'Gaming Relax • Sistema Gestione Ticket', iconURL: guild.iconURL() || null })
                    .setTimestamp();

                // 1. Invia il transcript nel canale designato
                if (TRANSCRIPT_CHANNEL_ID) {
                    const transcriptChannel = guild.channels.cache.get(TRANSCRIPT_CHANNEL_ID);
                    if (transcriptChannel) {
                        await transcriptChannel.send({ embeds: [transcriptEmbed] });
                    }
                }

                // 2. Sposta il canale nella categoria archivio
                if (ARCHIVE_CATEGORY_ID) {
                    await channel.setParent(ARCHIVE_CATEGORY_ID).catch(() => {});
                }

                // 3. Rimuovi COMPLETAMENTE la visione e la scrittura all'utente che ha aperto il ticket
                if (ticketOpenerId) {
                    await channel.permissionOverwrites.edit(ticketOpenerId, { 
                        ViewChannel: false, 
                        SendMessages: false 
                    }).catch(() => {});
                }

                // 4. Rimuovi i bottoni di gestione dal pannello nel ticket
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
