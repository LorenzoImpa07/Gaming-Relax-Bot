const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require('discord.js');

// ⚠️ INSERISCI QUI GLI ID DELLE TUE CATEGORIE E CANALI PER LA CHIUSURA/TRANSCRIPT
const ARCHIVE_CATEGORY_ID = '1540379857064558622';
const TRANSCRIPT_CHANNEL_ID = '1540380023930748969';

module.exports = {
    async execute(interaction) {
        // Se non è né un bottone né un menu a tendina, esci
        if (!interaction.isButton() && !interaction.isStringSelectMenu()) return;

        // 1. Pulsante "Prendi in Carica" (Verde)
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

        // 2. Selezione ruolo Candidatura dal menu a tendina interno al ticket
        if (interaction.isStringSelectMenu() && interaction.customId === 'candidature_role_menu') {
            // Rispondiamo SUBITO a Discord per azzerare il timer dei 3 secondi ed evitare il timeout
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

        // 3. Pulsante "Chiudi Ticket" (Rosso)
        if (interaction.isButton() && interaction.customId === 'close_ticket') {
            await interaction.reply({ content: '🔒 Chiusura del ticket in corso...', flags: [MessageFlags.Ephemeral] });
            const channel = interaction.channel;
            const guild = interaction.guild;

            try {
                // Sposta il canale nella categoria archivio
                if (ARCHIVE_CATEGORY_ID && ARCHIVE_CATEGORY_ID !== 'METTI_QUI_ID_CATEGORIA_ARCHIVIO') {
                    await channel.setParent(ARCHIVE_CATEGORY_ID).catch(() => {});
                }

                // Blocca la scrittura nel canale
                await channel.permissionOverwrites.edit(guild.id, { SendMessages: false }).catch(() => {});

                // Genera il resoconto (Transcript)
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

                // Elimina il canale dopo 5 secondi
                setTimeout(async () => {
                    await channel.delete().catch(() => {});
                }, 5000);

            } catch (error) {
                console.error('Errore durante la chiusura del ticket:', error);
            }
        }
    }
};
