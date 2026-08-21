const selectMenu = new StringSelectMenuBuilder()
                .setCustomId('rr_dynamic_menu')
                .setPlaceholder('📌 Seleziona i ruoli desiderati')
                .setMinValues(0)
                .setMaxValues(options.length)
                .addOptions(options);

            const row = new ActionRowBuilder().addComponents(selectMenu);

            await targetChannel.send({
                embeds: [embed],
                components: [row]
            });

            await interaction.update({
                content: `✅ Pannello di reaction roles creato con successo in <#${targetChannelId}>!`,
                components: []
            });
        }
        else if (interaction.customId === 'select_panel_channel') {
            const channelId = interaction.values[0];
            const setupData = panelSetupCache.get(interaction.user.id);
            if (!setupData) {
                return interaction.reply({ content: '❌ Sessione scaduta. Riavvia il comando.', ephemeral: true });
            }

            panelSetupCache.delete(interaction.user.id);

            const targetChannel = await interaction.guild.channels.fetch(channelId).catch(() => null);
            if (!targetChannel) {
                return interaction.reply({ content: '❌ Canale non trovato.', ephemeral: true });
            }

            const embed = new EmbedBuilder()
                .setColor('#2b2d31')
                .setTitle(`📢 ${setupData.title}`)
                .setDescription(setupData.messageText)
                .setFooter({ text: 'Gaming Relax | Annunci Ufficiali' })
                .setTimestamp();

            await targetChannel.send({ embeds: [embed] });
            await interaction.update({ content: `✅ Annuncio inviato con successo in <#${channelId}>!`, components: [] });
        }
        else if (interaction.customId === 'select_giveaway_channel') {
            const channelId = interaction.values[0];
            const setupData = giveawaySetupCache.get(interaction.user.id);
            if (!setupData) {
                return interaction.reply({ content: '❌ Sessione scaduta. Riavvia il comando.', ephemeral: true });
            }

            giveawaySetupCache.delete(interaction.user.id);

            const targetChannel = await interaction.guild.channels.fetch(channelId).catch(() => null);
            if (!targetChannel) {
                return interaction.reply({ content: '❌ Canale non trovato.', ephemeral: true });
            }

            const endTime = Date.now() + setupData.durationMs;
            const timestamp = Math.floor(endTime / 1000);

            const embed = new EmbedBuilder()
                .setColor('#2b2d31')
                .setTitle('🎉 GIVEAWAY — GAMING RELAX')
                .setDescription(
                    `🎁 **Premio:** ${setupData.prize}\n` +
                    `👥 **Vincitori:** ${setupData.winnersCount}\n` +
                    (setupData.customDesc ? `📝 **Descrizione:** ${setupData.customDesc}\n\n` : '\n') +
                    `⏰ **Termine:** <t:${timestamp}:R> (<t:${timestamp}:F>)`
                )
                .setFooter({ text: 'Gaming Relax | Sistema Giveaway' });

            const joinButton = new ButtonBuilder()
                .setCustomId('join_giveaway')
                .setLabel('Partecipa')
                .setStyle(ButtonStyle.Success)
                .setEmoji('🎉');

            const participantsButton = new ButtonBuilder()
                .setCustomId('show_participants')
                .setLabel('Partecipanti')
                .setStyle(ButtonStyle.Secondary)
                .setEmoji('👥');

            const row = new ActionRowBuilder().addComponents(joinButton, participantsButton);

            const sentMessage = await targetChannel.send({ embeds: [embed], components: [row] });
            
            // Salvataggio opzionale dell'ID del messaggio per la gestione futura del giveaway
            const fs = require('fs');
            // Nota: Se gestisci i giveaway tramite un file esterno o un gestore dedicato, puoi richiamarlo qui.

            await interaction.update({ content: `✅ Giveaway avviato con successo in <#${channelId}>! Messaggio ID: \`${sentMessage.id}\``, components: [] });
        }
    }
});

client.login(process.env.TOKEN);
