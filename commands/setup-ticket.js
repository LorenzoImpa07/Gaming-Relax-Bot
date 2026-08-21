const { EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

module.exports = {
    async execute(interaction) {
        const embed = new EmbedBuilder()
            .setColor('#8A2BE2')
            .setTitle('🎫 Apri un Ticket')
            .setDescription('Seleziona la Categoria più adatta al tuo problema.');

        // Menu Account
        const accountMenu = new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId('ticket_account')
                .setPlaceholder('Seleziona il tipo di supporto...')
                .addOptions([
                    { label: 'Reset password', value: 'reset', emoji: '❌' },
                    { label: 'Rimozione premium', value: 'premium', emoji: '💎' },
                    { label: 'Supporto registrazione', value: 'reg', emoji: '🔌' }
                ])
        );

        // Bottoni Utilità
        const buttons = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('ticket_candidature').setLabel('Candidature').setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId('ticket_partnership').setLabel('Partnership').setStyle(ButtonStyle.Success)
        );

        await interaction.reply({ embeds: [embed], components: [accountMenu, buttons] });
    }
};
