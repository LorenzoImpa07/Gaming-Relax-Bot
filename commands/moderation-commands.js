const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const customModeration = require('../events/customModeration');

module.exports = {
    data: [
        // BAN
        new SlashCommandBuilder()
            .setName('ban')
            .setDescription('Banna un utente dal server')
            .addUserOption(o => o.setName('utente').setDescription('Utente da bannare').setRequired(true))
            .addStringOption(o => o.setName('motivo').setDescription('Motivo del ban').setRequired(false))
            .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

        // UNBAN
        new SlashCommandBuilder()
            .setName('unban')
            .setDescription('Sbanna un utente tramite il suo ID')
            .addStringOption(o => o.setName('userid').setDescription('ID dell\'utente da sbannare').setRequired(true))
            .addStringOption(o => o.setName('motivo').setDescription('Motivo dello sban').setRequired(false))
            .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

        // KICK
        new SlashCommandBuilder()
            .setName('kick')
            .setDescription('Espelle un utente dal server')
            .addUserOption(o => o.setName('utente').setDescription('Utente da espellere').setRequired(true))
            .addStringOption(o => o.setName('motivo').setDescription('Motivo del kick').setRequired(false))
            .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers),

        // TIMEOUT (con unità di tempo: secondi, minuti, ore, giorni)
        new SlashCommandBuilder()
            .setName('timeout')
            .setDescription('Mette un utente in timeout')
            .addUserOption(o => o.setName('utente').setDescription('Utente da mettere in timeout').setRequired(true))
            .addIntegerOption(o => o.setName('quantità').setDescription('Quantità di tempo (es. 30, 1, 2)').setRequired(true))
            .addStringOption(o => o.setName('unità').setDescription('Unità di tempo').setRequired(true)
                .addChoices(
                    { name: 'Secondi', value: 'seconds' },
                    { name: 'Minuti', value: 'minutes' },
                    { name: 'Ore', value: 'hours' },
                    { name: 'Giorni', value: 'days' }
                ))
            .addStringOption(o => o.setName('motivo').setDescription('Motivo del timeout').setRequired(false))
            .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

        // UNTIMEOUT (Rimuove il timeout)
        new SlashCommandBuilder()
            .setName('untimeout')
            .setDescription('Rimuove il timeout a un utente')
            .addUserOption(o => o.setName('utente').setDescription('Utente a cui rimuovere il timeout').setRequired(true))
            .addStringOption(o => o.setName('motivo').setDescription('Motivo della rimozione').setRequired(false))
            .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

        // PURGE (Eliminazione messaggi)
        new SlashCommandBuilder()
            .setName('purge')
            .setDescription('Elimina una quantità specifica di messaggi (1-100)')
            .addIntegerOption(o => o.setName('quantità').setDescription('Numero di messaggi da eliminare').setRequired(true))
            .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

        // USERINFO
        new SlashCommandBuilder()
            .setName('userinfo')
            .setDescription('Visualizza le informazioni dettagliate di un utente')
            .addUserOption(o => o.setName('utente').setDescription('Utente da analizzare').setRequired(false))
    ],

    async execute(interaction) {
        const commandName = interaction.commandName;

        // --- BAN ---
        if (commandName === 'ban') {
            const targetMember = interaction.options.getMember('utente');
            const reason = interaction.options.getString('motivo') || 'Nessun motivo specificato';

            if (!targetMember) return interaction.reply({ content: '❌ Utente non trovato o non presente nel server.', ephemeral: true });
            if (!targetMember.bannable) return interaction.reply({ content: '❌ Non posso bannare questo utente (potrebbe avere ruoli superiori ai miei).', ephemeral: true });

            await targetMember.ban({ reason });
            await customModeration.logStaffAction(interaction.guild, interaction.user, 'BAN', targetMember.user, reason);

            return interaction.reply({ content: `🔨 L'utente **${targetMember.user.tag}** è stato bannato con successo. Motivo: *${reason}*`, ephemeral: true });
        }

        // --- UNBAN ---
        if (commandName === 'unban') {
            const userId = interaction.options.getString('userid');
            const reason = interaction.options.getString('motivo') || 'Nessun motivo specificato';

            try {
                const bannedUser = await interaction.guild.members.unban(userId, reason);
                await customModeration.logStaffAction(interaction.guild, interaction.user, 'UNBAN', bannedUser, reason);
                return interaction.reply({ content: `✅ L'utente **${bannedUser.tag}** è stato sbannato con successo.`, ephemeral: true });
            } catch (error) {
                return interaction.reply({ content: '❌ Impossibile trovare un utente bannato con questo ID.', ephemeral: true });
            }
        }

        // --- KICK ---
        if (commandName === 'kick') {
            const targetMember = interaction.options.getMember('utente');
            const reason = interaction.options.getString('motivo') || 'Nessun motivo specificato';

            if (!targetMember) return interaction.reply({ content: '❌ Utente non trovato.', ephemeral: true });
            if (!targetMember.kickable) return interaction.reply({ content: '❌ Non posso espellere questo utente.', ephemeral: true });

            await targetMember.kick(reason);
            await customModeration.logStaffAction(interaction.guild, interaction.user, 'KICK', targetMember.user, reason);

            return interaction.reply({ content: `👢 L'utente **${targetMember.user.tag}** è stato espulso. Motivo: *${reason}*`, ephemeral: true });
        }

        // --- TIMEOUT ---
        if (commandName === 'timeout') {
            const targetMember = interaction.options.getMember('utente');
            const amount = interaction.options.getInteger('quantità');
            const unit = interaction.options.getString('unità');
            const reason = interaction.options.getString('motivo') || 'Nessun motivo specificato';

            if (!targetMember) return interaction.reply({ content: '❌ Utente non trovato.', ephemeral: true });

            let durationMs = 0;
            if (unit === 'seconds') durationMs = amount * 1000;
            else if (unit === 'minutes') durationMs = amount * 60 * 1000;
            else if (unit === 'hours') durationMs = amount * 60 * 60 * 1000;
            else if (unit === 'days') durationMs = amount * 24 * 60 * 60 * 1000;

            if (durationMs > 28 * 24 * 60 * 60 * 1000) {
                return interaction.reply({ content: '❌ Il timeout massimo consentito da Discord è di 28 giorni.', ephemeral: true });
            }

            try {
                await targetMember.timeout(durationMs, reason);
                await customModeration.logStaffAction(interaction.guild, interaction.user, 'TIMEOUT', targetMember.user, `${reason} (${amount} ${unit})`);
                return interaction.reply({ content: `🔇 L'utente **${targetMember.user.tag}** è stato messo in timeout per **${amount} ${unit}**. Motivo: *${reason}*`, ephemeral: true });
            } catch (error) {
                return interaction.reply({ content: '❌ Errore durante l\'applicazione del timeout.', ephemeral: true });
            }
        }

        // --- UNTIMEOUT ---
        if (commandName === 'untimeout') {
            const targetMember = interaction.options.getMember('utente');
            const reason = interaction.options.getString('motivo') || 'Nessun motivo specificato';

            if (!targetMember) return interaction.reply({ content: '❌ Utente non trovato.', ephemeral: true });

            if (!targetMember.isCommunicationDisabled()) {
                return interaction.reply({ content: '❌ L\'utente selezionato non ha alcun timeout attivo.', ephemeral: true });
            }

            try {
                await targetMember.timeout(null, reason);
                await customModeration.logStaffAction(interaction.guild, interaction.user, 'UNTIMEOUT', targetMember.user, reason);
                return interaction.reply({ content: `🔊 Il timeout è stato rimosso con successo all'utente **${targetMember.user.tag}**.`, ephemeral: true });
            } catch (error) {
                return interaction.reply({ content: '❌ Errore durante la rimozione del timeout.', ephemeral: true });
            }
        }

        // --- PURGE ---
        if (commandName === 'purge') {
            const amount = interaction.options.getInteger('quantità');
            if (amount < 1 || amount > 100) {
                return interaction.reply({ content: '❌ Puoi eliminare un numero di messaggi compreso tra 1 e 100.', ephemeral: true });
            }

            await interaction.deferReply({ ephemeral: true });
            try {
                const deleted = await interaction.channel.bulkDelete(amount, true);
                await customModeration.logStaffAction(interaction.guild, interaction.user, 'PURGE', interaction.user, `Eliminati ${deleted.size} messaggi nel canale <#${interaction.channel.id}>`);
                return interaction.editReply({ content: `🧹 Eliminati con successo **${deleted.size}** messaggi.` });
            } catch (error) {
                return interaction.editReply({ content: '❌ Impossibile eliminare i messaggi (potrebbero essere più vecchi di 14 giorni).' });
            }
        }

        // --- USERINFO ---
        if (commandName === 'userinfo') {
            const targetUser = interaction.options.getUser('utente') || interaction.user;
            const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);

            const embed = new EmbedBuilder()
                .setColor('#2b2d31')
                .setTitle(`👤 Informazioni su ${targetUser.tag}`)
                .setThumbnail(targetUser.displayAvatarURL({ dynamic: true }))
                .addFields(
                    { name: '🆔 ID Utente', value: `\`${targetUser.id}\``, inline: true },
                    { name: '📅 Account Creato', value: `<t:${Math.floor(targetUser.createdTimestamp / 1000)}:R>`, inline: true },
                    ...(targetMember ? [
                        { name: '📥 Entrato nel Server', value: `<t:${Math.floor(targetMember.joinedTimestamp / 1000)}:R>`, inline: true },
                        { name: '🏷️ Ruoli principali', value: targetMember.roles.cache.size > 1 ? targetMember.roles.cache.filter(r => r.id !== interaction.guild.id).map(r => `<@&${r.id}>`).join(', ') : 'Nessun ruolo' }
                    ] : [])
                )
                .setTimestamp();

            return interaction.reply({ embeds: [embed], ephemeral: true });
        }
    }
};
