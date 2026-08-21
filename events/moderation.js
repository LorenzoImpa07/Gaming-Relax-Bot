const { EmbedBuilder, PermissionsBitField } = require('discord.js');

module.exports = {
    async execute(interaction) {
        const action = interaction.commandName;
        const embed = new EmbedBuilder().setColor('#2b2d31').setTimestamp();

        // 1. Comando UserInfo
        if (action === 'userinfo') {
            const target = interaction.options.getMember('utente');
            if (!target) return interaction.reply({ content: '❌ Utente non trovato nel server.', ephemeral: true });
            
            embed.setTitle(`ℹ️ Info Utente: ${target.user.tag}`)
                 .setThumbnail(target.user.displayAvatarURL())
                 .addFields(
                     { name: 'ID Utente', value: target.id, inline: true },
                     { name: 'Account creato il', value: `<t:${Math.floor(target.user.createdTimestamp / 1000)}:D>`, inline: true },
                     { name: 'Entrato nel server il', value: `<t:${Math.floor(target.joinedTimestamp / 1000)}:D>`, inline: true },
                     { name: 'Ruoli', value: target.roles.cache.map(r => r).join(', ') || 'Nessuno' }
                 );
            return interaction.reply({ embeds: [embed] });
        }

        // Controllo permessi base per i comandi di moderazione
        if (!interaction.member.permissions.has(PermissionsBitField.Flags.BanMembers) && !interaction.member.permissions.has(PermissionsBitField.Flags.ModerateMembers) && !interaction.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) {
            return interaction.reply({ content: '❌ Non hai i permessi necessari per usare questo comando.', ephemeral: true });
        }

        // 2. Comando Purge (Eliminazione messaggi)
        if (action === 'purge') {
            const amount = interaction.options.getInteger('quantità');
            try {
                await interaction.channel.bulkDelete(amount, true);
                return interaction.reply({ content: `✅ Ho eliminato con successo ${amount} messaggi.`, ephemeral: true });
            } catch (err) {
                return interaction.reply({ content: '❌ Errore durante l\'eliminazione dei messaggi (potrebbero essere più vecchi di 14 giorni).', ephemeral: true });
            }
        }

        // 3. Comando Unban (tramite ID)
        if (action === 'unban') {
            const userId = interaction.options.getString('id');
            const reason = interaction.options.getString('motivo') || 'Nessun motivo specificato';
            try {
                await interaction.guild.bans.remove(userId, reason);
                embed.setTitle('🔓 Unban Effettuato').setDescription(`L'utente con ID ${userId} è stato sbannato.\n**Motivo:** ${reason}`);
                return interaction.reply({ embeds: [embed] });
            } catch (e) {
                return interaction.reply({ content: '❌ Impossibile sbannare: ID non valido o utente non bannato.', ephemeral: true });
            }
        }

        // Gestione comandi con utente nel server
        const target = interaction.options.getMember('utente');
        const reason = interaction.options.getString('motivo') || 'Nessun motivo specificato';

        if (!target) {
            return interaction.reply({ content: '❌ Utente non trovato o non valido.', ephemeral: true });
        }

        // Creazione del pannello embed per il DM all'utente
        const dmEmbed = new EmbedBuilder()
            .setColor('#2b2d31')
            .setTimestamp()
            .setFooter({ text: `${interaction.guild.name} | Sistema di Moderazione` });

        let actionTitle = '';
        let actionDesc = '';

        switch(action) {
            case 'warn':
                actionTitle = '⚠️ Sei stato avvertito';
                actionDesc = `Hai ricevuto un avvertimento nel server **${interaction.guild.name}**.`;
                dmEmbed.addFields(
                    { name: '📌 Sanzione', value: 'Avvertimento (Warn)', inline: true },
                    { name: '🛡️ Moderatore', value: interaction.user.tag, inline: true },
                    { name: '📝 Motivo', value: reason }
                );
                break;

            case 'mute':
            case 'timeout':
                const value = interaction.options.getInteger('quantità');
                const unit = interaction.options.getString('unità');
                
                let durationMs = 0;
                let unitText = '';

                if (unit === 'seconds') {
                    durationMs = value * 1000;
                    unitText = `${value} secondi`;
                } else if (unit === 'minutes') {
                    durationMs = value * 60 * 1000;
                    unitText = `${value} minuti`;
                } else if (unit === 'hours') {
                    durationMs = value * 60 * 60 * 1000;
                    unitText = `${value} ore`;
                }

                actionTitle = '🔇 Sei stato messo in Timeout';
                actionDesc = `Sei stato mutato temporaneamente nel server **${interaction.guild.name}**.`;
                dmEmbed.addFields(
                    { name: '📌 Sanzione', value: `Timeout (${unitText})`, inline: true },
                    { name: '🛡️ Moderatore', value: interaction.user.tag, inline: true },
                    { name: '📝 Motivo', value: reason }
                );
                
                // Salviamo durationMs e unitText per usarli dopo
                dmEmbed.data.durationMs = durationMs;
                dmEmbed.data.unitText = unitText;
                break;

            case 'kick':
                actionTitle = '🚫 Sei stato espulso';
                actionDesc = `Sei stato espulso dal server **${interaction.guild.name}**.`;
                dmEmbed.addFields(
                    { name: '📌 Sanzione', value: 'Espulsione (Kick)', inline: true },
                    { name: '🛡️ Moderatore', value: interaction.user.tag, inline: true },
                    { name: '📝 Motivo', value: reason }
                );
                break;

            case 'ban':
                actionTitle = '🔨 Sei stato bannato';
                actionDesc = `Sei stato bannato permanentemente dal server **${interaction.guild.name}**.`;
                dmEmbed.addFields(
                    { name: '📌 Sanzione', value: 'Ban Permanente', inline: true },
                    { name: '🛡️ Moderatore', value: interaction.user.tag, inline: true },
                    { name: '📝 Motivo', value: reason }
                );
                break;
        }

        dmEmbed.setTitle(actionTitle).setDescription(actionDesc);

        // Tentativo di invio del DM prima di applicare sanzioni gravi (kick/ban)
        let dmSent = true;
        try {
            await target.send({ embeds: [dmEmbed] });
        } catch (e) {
            dmSent = false; // L'utente potrebbe avere i DM chiusi o il bot bloccato
        }

        try {
            switch(action) {
                case 'warn':
                    embed.setTitle('⚠️ Avvertimento').setDescription(`L'utente ${target} è stato avvertito.\n**Motivo:** ${reason}`);
                    break;
                case 'mute':
                case 'timeout':
                    await target.timeout(dmEmbed.data.durationMs, reason);
                    embed.setTitle('🔇 Timeout / Mute').setDescription(`${target} è stato messo in timeout per **${dmEmbed.data.unitText}**.\n**Motivo:** ${reason}`);
                    break;
                case 'kick':
                    await target.kick(reason);
                    embed.setTitle('🚫 Kick').setDescription(`${target.user.tag} è stato espulso dal server.\n**Motivo:** ${reason}`);
                    break;
                case 'ban':
                    await target.ban({ reason });
                    embed.setTitle('🔨 Ban').setDescription(`${target.user.tag} è stato bannato permanentemente.\n**Motivo:** ${reason}`);
                    break;
            }

            if (!dmSent) {
                embed.addFields({ name: '⚠️ Nota', value: 'Non è stato possibile inviare un messaggio privato all\'utente (potrebbe avere i DM chiusi).' });
            }

            await interaction.reply({ embeds: [embed] });
        } catch (err) {
            console.error(err);
            await interaction.reply({ content: '❌ Errore: Verifica che il mio ruolo sia posizionato più in alto rispetto a quello dell\'utente da sanzionare.', ephemeral: true });
        }
    }
};
