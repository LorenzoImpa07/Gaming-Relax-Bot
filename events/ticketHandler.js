const { ChannelType, PermissionFlagsBits, EmbedBuilder } = require('discord.js');

module.exports = {
    async execute(interaction) {
        if (!interaction.isStringSelectMenu() && !interaction.isButton()) return;
        
        // Verifica se l'interazione inizia con 'ticket_'
        if (interaction.customId.startsWith('ticket_')) {
            await interaction.deferReply({ ephemeral: true });
            
            const { guild, member } = interaction;
            const type = interaction.customId.split('_')[1];
            
            // Crea il canale privato
            const channel = await guild.channels.create({
                name: `ticket-${member.user.username}-${type}`,
                type: ChannelType.GuildText,
                permissionOverwrites: [
                    { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
                    { id: member.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] }
                ]
            });
            
            await channel.send({ content: `<@${member.id}> | Benvenuto nel ticket! Lo staff ti risponderà a breve.` });
            await interaction.editReply({ content: `✅ Ticket creato: ${channel}` });
        }
    }
};
