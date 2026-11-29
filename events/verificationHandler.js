const { PermissionFlagsBits, EmbedBuilder } = require('discord.js');

const UNVERIFIED_ROLE_ID = '1576695288805200123';
const USER_ROLE_ID = '1540361370149724240';
const VERIFIED_ROLE_ID = '1576695355641307177';
const VERIFICATION_LOG_CHANNEL_ID = 'INSERISCI_QUI_ID_CANALE_LOG'; // Sostituisci con l'ID del canale log verifiche

async function sendVerificationLog(guild, member, addedRoleIds, removedUnverified) {
    if (!VERIFICATION_LOG_CHANNEL_ID || VERIFICATION_LOG_CHANNEL_ID === 'INSERISCI_QUI_ID_CANALE_LOG') {
        return;
    }

    const logChannel = await guild.channels.fetch(VERIFICATION_LOG_CHANNEL_ID).catch(() => null);
    if (!logChannel || !logChannel.isTextBased()) return;

    const addedMentions = addedRoleIds.length > 0
        ? addedRoleIds.map(id => `<@&${id}>`).join(', ')
        : 'Nessun nuovo ruolo aggiunto (già posseduti)';

    const logEmbed = new EmbedBuilder()
        .setColor('#57f287')
        .setTitle('✅ Utente Verificato')
        .setThumbnail(member.user.displayAvatarURL({ dynamic: true }))
        .addFields(
            { name: '👤 Utente', value: `${member.user.tag} (<@${member.id}>)\n\`${member.id}\``, inline: false },
            { name: '➕ Ruoli assegnati', value: addedMentions, inline: true },
            { name: '➖ Non Verificato', value: removedUnverified ? 'Rimosso' : 'Non presente', inline: true }
        )
        .setFooter({ text: 'Gaming Relax | Log Verifiche' })
        .setTimestamp();

    await logChannel.send({ embeds: [logEmbed] }).catch(err => {
        console.error('Errore invio log verifica:', err);
    });
}

module.exports = {
    async handleMemberJoin(member) {
        if (!member || member.user.bot) return;

        const unverifiedRole = member.guild.roles.cache.get(UNVERIFIED_ROLE_ID);
        if (!unverifiedRole) return;

        try {
            await member.roles.add(unverifiedRole.id, 'Assegnazione ruolo Non Verificato all\'ingresso');
        } catch (error) {
            console.error('Errore assegnazione ruolo Non Verificato all\'ingresso:', error);
        }
    },

    async handleVerifyButton(interaction) {
        await interaction.deferReply({ ephemeral: true });

        const guild = interaction.guild;
        const member = interaction.member;

        if (!guild || !member) {
            return interaction.editReply({ content: '❌ Impossibile completare la verifica in questo contesto.' });
        }

        const botMember = guild.members.me;
        if (!botMember || !botMember.permissions.has(PermissionFlagsBits.ManageRoles)) {
            return interaction.editReply({
                content: '❌ Il bot non ha il permesso **Gestione Ruoli**.'
            });
        }

        const userRole = guild.roles.cache.get(USER_ROLE_ID);
        const verifiedRole = guild.roles.cache.get(VERIFIED_ROLE_ID);
        const unverifiedRole = guild.roles.cache.get(UNVERIFIED_ROLE_ID);

        if (!userRole || !verifiedRole) {
            return interaction.editReply({
                content: '❌ Uno dei ruoli di verifica (`Utente` o `Verificato`) non è stato trovato nel server.'
            });
        }

        if (
            botMember.roles.highest.position <= userRole.position ||
            botMember.roles.highest.position <= verifiedRole.position ||
            (unverifiedRole && botMember.roles.highest.position <= unverifiedRole.position)
        ) {
            return interaction.editReply({
                content: '❌ Il ruolo del bot deve essere posizionato **più in alto** rispetto ai ruoli `Utente`, `Verificato` e `Non Verificato`.'
            });
        }

        try {
            const rolesToAdd = [];
            if (!member.roles.cache.has(USER_ROLE_ID)) rolesToAdd.push(USER_ROLE_ID);
            if (!member.roles.cache.has(VERIFIED_ROLE_ID)) rolesToAdd.push(VERIFIED_ROLE_ID);

            if (rolesToAdd.length > 0) {
                await member.roles.add(rolesToAdd, 'Verifica utente completata');
            }

            let removedUnverified = false;
            if (unverifiedRole && member.roles.cache.has(UNVERIFIED_ROLE_ID)) {
                await member.roles.remove(UNVERIFIED_ROLE_ID, 'Verifica utente completata');
                removedUnverified = true;
            }

            await sendVerificationLog(guild, member, rolesToAdd, removedUnverified);

            return interaction.editReply({
                content: '🎉 Verifica completata! Ti sono stati assegnati i ruoli **Utente** e **Verificato** ed è stato rimosso il ruolo **Non Verificato**.'
            });
        } catch (error) {
            console.error('Errore durante la verifica tramite pulsante:', error);
            return interaction.editReply({
                content: '❌ Si è verificato un errore durante l\'aggiornamento dei ruoli.'
            });
        }
    }
};