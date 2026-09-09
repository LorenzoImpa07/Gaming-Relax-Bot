const { EmbedBuilder } = require('discord.js');

// ID del canale in cui inviare i log delle azioni dello staff (sostituisci con il tuo ID)
const STAFF_LOG_CHANNEL_ID = 'IL_TUO_CANALE_LOG_STAFF_ID';

// Mappa temporanea per memorizzare i warn degli utenti
const userWarnings = new Map();

module.exports = {
    // 1) Funzione per registrare le azioni dello staff
    async logStaffAction(guild, staffMember, actionType, targetUser, reason) {
        const logChannel = guild.channels.cache.get(STAFF_LOG_CHANNEL_ID);
        if (!logChannel) return;

        const embed = new EmbedBuilder()
            .setColor('#FFA500')
            .setTitle('🛡️ | Log Azione Staff')
            .addFields(
                { name: '🤵 Moderatore', value: `<@${staffMember.id}>`, inline: true },
                { name: '⚡ Azione', value: `\`${actionType}\``, inline: true },
                { name: '🎯 Utente Interessato', value: `<@${targetUser.id}>`, inline: true },
                { name: '📝 Motivo', value: reason || 'Nessun motivo specificato' }
            )
            .setTimestamp();

        await logChannel.send({ embeds: [embed] }).catch(() => {});
    },

    // 2) Anti-Mass Mention
    async handleMessage(message) {
        if (message.author.bot || !message.guild) return;

        const MAX_MENTIONS = 5; // Soglia massima di menzioni consentite in un singolo messaggio
        const totalMentions = message.mentions.users.size + message.mentions.roles.size;

        if (totalMentions > MAX_MENTIONS) {
            try {
                await message.delete();
                await message.member.timeout(15 * 60 * 1000, 'Anti-Mass Mention automatico: troppe menzioni in un solo messaggio.');
                
                const warningMsg = await message.channel.send(`⚠️ <@${message.author.id}>, hai menzionato troppe persone o ruoli in un colpo solo. Sei stato messo in timeout per 15 minuti.`);
                setTimeout(() => warningMsg.delete().catch(() => {}), 5000);
            } catch (error) {
                console.error('Errore durante l\'esecuzione dell\'Anti-Mass Mention:', error);
            }
        }
    },

    // 4) Sistema di Warn Automatici
    async handleWarning(interaction, targetMember, reason) {
        const userId = targetMember.id;
        let currentWarns = userWarnings.get(userId) || 0;
        currentWarns += 1;
        userWarnings.set(userId, currentWarns);

        let sanctionApplied = 'Nessuna sanzione aggiuntiva';

        // Scala automatica delle sanzioni in base ai warn accumulati
        if (currentWarns === 2) {
            await targetMember.timeout(60 * 60 * 1000, '2° Warn raggiunto: Timeout automatico di 1 ora.').catch(() => {});
            sanctionApplied = 'Timeout automatico (1 ora)';
        } else if (currentWarns >= 3) {
            await targetMember.timeout(24 * 60 * 60 * 1000, '3° Warn raggiunto: Timeout automatico di 24 ore.').catch(() => {});
            sanctionApplied = 'Timeout severo (24 ore)';
        }

        // Registra automaticamente l'azione nei log dello staff
        await this.logStaffAction(interaction.guild, interaction.user, 'WARN', targetMember.user, `${reason} (Warn #${currentWarns})`);

        await interaction.reply({
            content: `⚠️ Utente <@${userId}> ammonito con successo!\n📌 **Warn totali:** ${currentWarns}\n⚡ **Sanzione:** ${sanctionApplied}`,
            ephemeral: true
        });
    },

    // 5) Sistema di Rimozione Warn (Unwarn)
    async handleUnwarn(interaction, targetMember) {
        const userId = targetMember.id;
        let currentWarns = userWarnings.get(userId) || 0;

        if (currentWarns <= 0) {
            return interaction.reply({
                content: `❌ L'utente <@${userId}> non ha alcun warn attivo da rimuovere.`,
                ephemeral: true
            });
        }

        // Scala di 1 il numero di warn
        currentWarns -= 1;
        userWarnings.set(userId, currentWarns);

        // Registra l'azione nei log dello staff
        await this.logStaffAction(interaction.guild, interaction.user, 'UNWARN', targetMember.user, `Rimosso un warn. Warn rimanenti: ${currentWarns}`);

        await interaction.reply({
            content: `✅ Warn rimosso con successo all'utente <@${userId}>!\n📌 **Warn rimanenti:** ${currentWarns}`,
            ephemeral: true
        });
    }
};
