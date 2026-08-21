const { ChannelType, PermissionFlagsBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

module.exports = {
    async execute(interaction) {
        if (!interaction.isStringSelectMenu()) return;
        if (interaction.customId !== 'ticket_main_menu') return;

        await interaction.deferReply({ ephemeral: true });

        const { guild, member } = interaction;
        const selectedValue = interaction.values[0]; // 'account', 'store', 'candidature', 'partnership', 'discord', 'ordine'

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
            // Creazione del canale privato visibile solo all'utente e allo staff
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

            // Embed di benvenuto dentro il ticket
            const welcomeEmbed = new EmbedBuilder()
                .setColor('#8A2BE2')
                .setTitle(`🎫 Ticket: ${ticketType}`)
                .setDescription(`Grazie per aver aperto un ticket!\n\n` +
                    `📌 **Categoria:** \`${ticketType}\`\n\n` +
                    `Descrivi dettagliatamente il tuo problema o la tua richiesta qui sotto. Lo Staff ti risponderà il prima possibile.`);

            // Bottone per chiudere il ticket
            const closeButton = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('close_ticket')
                    .setLabel('Chiudi Ticket')
                    .setStyle(ButtonStyle.Danger)
                    .setEmoji('🔒')
            );

            await ticketChannel.send({ 
                content: `<@${member.id}> | Benvenuto nel tuo ticket!`, 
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
