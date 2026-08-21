const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

// ⚠️ INSERISCI QUI GLI ID DELLE TUE CATEGORIE E CANALI PER LA CHIUSURA/TRANSCRIPT
const ARCHIVE_CATEGORY_ID = 'METTI_QUI_ID_CATEGORIA_ARCHIVIO';
const TRANSCRIPT_CHANNEL_ID = 'METTI_QUI_ID_CANALE_TRANSCRIPT';

module.exports = {
    async execute(interaction) {
        if (!interaction.isButton() && !interaction.isStringSelectMenu()) return;

        // 1. Pulsante "Prendi in Carica"
        if (interaction.isButton() && interaction.customId === 'take_ticket') {
            await interaction.deferUpdate();
            const staffMember = interaction.user;
            const message = interaction.message;
            const oldEmbed = message.embeds[0];

            const updatedEmbed = EmbedBuilder.from(oldEmbed)
                .setDescription(oldEmbed.description.replace('*Nessuno*', `<@${staffMember.id}>`));

            await message.edit({ embeds: [updatedEmbed], components: message.components });
            return;
        }

        // 2. Selezione ruolo Candidatura dal menu a tendina nel ticket
        if (interaction.isStringSelectMenu() && interaction.customId === 'candidature_role_menu') {
            await interaction.deferUpdate(); // Aggiorna subito l'interazione per evitare errori di timeout
            
            const selectedRole = interaction.values[0];
            const roleNames = {
                cand_helper: 'Helper',
                cand_mod: 'Mod',
                grafico: 'Grafico',
                cand_smm: 'Social Media Manager',
                cand_cc: 'Customer Care'
            };

            const chosenRoleName = roleNames[selectedRole] || 'Non specificato';
            const message = interaction.message;
            const oldEmbed = message.embeds[0];

            // Aggiorniamo l'embed aggiungendo il ruolo scelto in modo visibile
            const updatedEmbed = EmbedBuilder.from(oldEmbed)
                .setDescription(
                    oldEmbed.description + 
                    `\n\n📌 **Ruolo selezionato:** \`${chosenRoleName}\``
                );

            // Manteniamo solo i bottoni ("Prendi in Carica" e "Chiudi Ticket") eliminando il menu a tendina
            await message.edit({ 
                embeds: [updatedEmbed], 
                components: message.components.slice(0, 1) 
            });
            return;
        }

        // 3. Pulsante "Chiudi Ticket"
        if (interaction.isButton() && interaction.customId === 'close_ticket') {
            await interaction.reply({ content: '🔒 Chiusura del ticket in corso...', ephemeral: true });
            const channel = interaction.channel;
            const guild = interaction.guild;

            try {
                // Sposta il canale nella categoria archivio (se impostata)
                if (ARCHIVE_CATEGORY_ID && ARCHIVE_CATEGORY_ID !== 'METTI_QUI_ID_CATEGORIA_ARCHIVIO') {
                    await channel.setParent(ARCHIVE_CATEGORY_ID).catch(() => {});
                }

                // Rimuovi i permessi di scrittura all'utente e blocca il canale
                await channel.permissionOverwrites.edit(guild.id, { SendMessages: false }).catch(() => {});

                // Generazione del resoconto (Transcript ordinato)
                const messages = await channel.messages.fetch({ limit: 100 });
                const transcriptContent = messages.reverse().map(m => `[${m.author.tag}]: ${m.content}`).join('\n');

                const transcriptEmbed = new EmbedBuilder()
                    .setColor('#FF0000')
                    .setTitle('📁 Resoconto Ticket Chiuso')
                    .setDescription(`Il ticket **${channel.name}** è stato chiuso da <@${interaction.user.id}>.\n\n**Anteprima Messaggi:**\n\`\`\`text\n${transcriptContent.slice(0, 1000)}\n\`\`\``)
                    .setTimestamp();

                // Invia il pannello del transcript nel canale designato
                if (TRANSCRIPT_CHANNEL_ID && TRANSCRIPT_CHANNEL_ID !== 'METTI_QUI_ID_CANALE_TRANSCRIPT') {
                    const transcriptChannel = guild.channels.cache.get(TRANSCRIPT_CHANNEL_ID);
                    if (transcriptChannel) {
                        await transcriptChannel.send({ embeds: [transcriptEmbed] });
                    }
                }

                // Elimina il canale del ticket dopo 5 secondi
                setTimeout(async () => {
                    await channel.delete().catch(() => {});
                }, 5000);

            } catch (error) {
                console.error('Errore durante la chiusura del ticket:', error);
            }
        }
    }
};
