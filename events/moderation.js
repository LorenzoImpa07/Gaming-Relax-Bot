const { EmbedBuilder, PermissionsBitField } = require('discord.js');

module.exports = {
    async execute(interaction) {
        const action = interaction.commandName;
        const embed = new EmbedBuilder().setColor('#2b2d31').setTimestamp();

        // 1. Comando UserInfo (non richiede permessi di moderazione elevati, ma è utile)
        if (action === 'userinfo') {
            const target = interaction.options.getMember('utente');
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

        // Controllo permessi per i comandi di moderazione veri e propri
        if (!interaction.member.permissions.has(PermissionsBitField.Flags.BanMembers)) {
            return interaction.reply({ content: '❌ Non hai il permesso.', ephemeral: true });
        }

        // 2. Comando Unban (funziona tramite ID, l'utente non è nel server)
        if (action === 'unban') {
            const userId = interaction.options.getString('id');
            const reason = interaction.options.getString('motivo') || 'Nessun motivo';
            try {
                await interaction.guild.bans.remove(userId, reason);
                embed.setTitle('🔓 Unban Effettuato').setDescription(`L'utente con ID ${userId} è stato sbannato.\n**Motivo:** ${reason}`);
                return interaction.reply({ embeds: [embed] });
            } catch (e) {
                return interaction.reply({ content: '❌ Impossibile sbannare: ID non valido o utente non bannato.', ephemeral: true });
            }
        }
        
        // ... (resto dei tuoi comandi warn, ban, etc.)
    }
};
