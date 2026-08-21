const { ChannelType, PermissionFlagsBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

module.exports = {
    async execute(interaction) {
        if (!interaction.isStringSelectMenu()) return;
        if (interaction.customId !== 'ticket_main_menu') return;

        await interaction.deferReply({ ephemeral: true });

        const { guild, member } = interaction;
        const val = interaction.values[0];

        // Mappatura dei nomi dei ticket in base alla scelta nel menu unico
        const labels = {
            reset_password: 'Reset Password',
            rimozione_premium: 'Rimozione Premium',
            supporto_registrazione: 'Supporto Registrazione',
            gift_card: 'Paga con Gift Card',
            trasferimento_vip: 'Trasferimento VIP',
            store_altro: 'Store - Altro',
            candidature: 'Candidature',
            partnership: 'Partnership',
            discord: 'Supporto Discord'
        };

        const ticketType = labels[val] || 'Supporto';
        const channelName = `ticket-${member.user.username}-${val}`.toLowerCase();

        try {
            // Creazione del canale privato per il ticket
            const ticketChannel = await guild.channels.create({
                name: channelName,
                type: ChannelType.GuildText,
                permissionOverwrites: [
                    {
                        id: guild.id,
                        deny: [PermissionFlagsBits.ViewChannel],
                    },
                    {
                        id: member.id,
                        allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory],
                    },
                ],
            });

            // Embed di benvenuto all'interno del ticket aperto
            const welcomeEmbed = new EmbedBuilder()
                .setColor('#8A2BE2')
                .setTitle(`🎫 Ticket: ${ticketType}`)
                .setDescription(`Benvenuto <@${member.id}>!\n\nHai aperto un ticket per: **${ticketType}**.\nDescrivi il tuo problema o la tua richiesta qui sotto: lo Staff ti risponderà il prima possibile.`);

            // Bottone per la chiusura del ticket
            const closeButton = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('close_ticket')
                    .setLabel('Chiudi Ticket')
                    .setStyle(ButtonStyle.Danger)
                    .setEmoji('🔒')
            );

            await ticketChannel.send({ 
                content: `<@${member.id}>`, 
                embeds: [welcomeEmbed], 
                components: [closeButton] 
            });

            await interaction.editReply({ content: `✅ Il tuo ticket è stato aperto con successo: ${ticketChannel}` });

        } catch (error) {
            console.error('Errore durante la creazione del ticket:', error);
            await interaction.editReply({ content: '❌ Si è verificato un errore durante la creazione del ticket.' });
        }
    }
};
