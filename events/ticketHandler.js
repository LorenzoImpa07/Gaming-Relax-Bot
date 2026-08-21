const { ChannelType, PermissionFlagsBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

module.exports = {
    async execute(interaction) {
        if (!interaction.isStringSelectMenu()) return;
        if (interaction.customId !== 'ticket_main_menu') return;

        await interaction.deferReply({ ephemeral: true });

        const { guild, member } = interaction;
        const selectedValue = interaction.values[0]; // es. 'account', 'store', 'candidature', ecc.
        
        // Assegniamo un nome pulito basato sulla scelta
        const categoryNames = {
            account: 'Account',
            store: 'Store',
            candidature: 'Candidature Staff',
            partnership: 'Partnership',
            discord: 'Supporto Discord',
            ordine: 'Ordine'
        };

        const ticketType = categoryNames[selectedValue] || 'Supporto';
        const channelName = `ticket-${member.user.username}-${selectedValue}`.toLowerCase();

        try {
            // Creazione del canale privato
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

            // Embed di benvenuto dentro il canale del ticket
            const welcomeEmbed = new EmbedBuilder()
                .setColor('#8A2BE2')
                .setTitle(`🎫 Ticket: ${ticketType}`)
                .setDescription(`Benvenuto <@${member.id}>!\n\nHai aperto un ticket per la categoria: **${ticketType}**.\nDescrivi il tuo problema o la tua richiesta qui sotto: lo Staff ti risponderà il prima possibile.`);

            // Bottone per chiudere il ticket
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
            console.error('Errore nella creazione del ticket:', error);
            await interaction.editReply({ content: '❌ Si è verificato un errore durante la apertura del ticket.' });
        }
    }
};
