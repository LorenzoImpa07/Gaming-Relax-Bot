const { ChannelType, PermissionFlagsBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

module.exports = {
    async execute(interaction) {
        if (!interaction.isStringSelectMenu() && !interaction.isButton()) return;
        
        // Controlliamo che l'interazione appartenga al sistema ticket
        if (!interaction.customId.startsWith('ticket_')) return;

        await interaction.deferReply({ ephemeral: true });

        const { guild, member } = interaction;
        let ticketType = 'supporto';
        let specificValue = '';

        // Se è un menu a tendina, catturiamo il valore specifico scelto dall'utente
        if (interaction.isStringSelectMenu()) {
            specificValue = interaction.values[0]; // es. 'reset_password', 'kitpvp', 'gift_card'
            ticketType = specificValue.replace(/_/g, ' ').toUpperCase();
        } else if (interaction.isButton()) {
            // Se è un bottone (es. ticket_unban, ticket_candidature)
            ticketType = interaction.customId.replace('ticket_', '').toUpperCase();
        }

        // Nome pulito per il canale (es. ticket-mario-reset-password)
        const channelName = `ticket-${member.user.username}-${ticketType.toLowerCase().replace(/\s+/g, '-')}`.toLowerCase();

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
                .setTitle(`🎫 Ticket di ${member.user.tag}`)
                .setDescription(`Grazie per aver aperto un ticket!\n\n` +
                    `📌 **Categoria / Richiesta:** \`${ticketType}\`\n\n` +
                    `Descrivi dettagliatamente il tuo problema qui sotto. Lo Staff ti risponderà il prima possibile.`);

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
