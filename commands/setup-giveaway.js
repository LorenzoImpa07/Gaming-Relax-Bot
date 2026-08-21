const { SlashCommandBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder, PermissionsBitField } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('setup-giveaway')
        .setDescription('Crea un pannello interattivo per configurare e avviare un giveaway'),

    async execute(interaction) {
        if (!interaction.member.permissions.has(PermissionsBitField.Flags.ManageChannels) && !interaction.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
            return interaction.reply({ content: '❌ Non hai i permessi necessari per avviare questo comando.', ephemeral: true });
        }

        const modal = new ModalBuilder()
            .setCustomId('giveaway_setup_modal')
            .setTitle('🎉 Configurazione Giveaway');

        const prizeInput = new TextInputBuilder()
            .setCustomId('gw_prize')
            .setLabel('Premio in palio')
            .setStyle(TextInputStyle.Short)
            .setPlaceholder('Es: 1x VIP Pass o Chiave Crate')
            .setRequired(true);

        const winnersInput = new TextInputBuilder()
            .setCustomId('gw_winners')
            .setLabel('Numero di vincitori')
            .setStyle(TextInputStyle.Short)
            .setPlaceholder('Es: 1')
            .setRequired(true);

        const durationInput = new TextInputBuilder()
            .setCustomId('gw_duration')
            .setLabel('Durata (in minuti)')
            .setStyle(TextInputStyle.Short)
            .setPlaceholder('Es: 60 (per 1 ora)')
            .setRequired(true);

        const descriptionInput = new TextInputBuilder()
            .setCustomId('gw_description')
            .setLabel('Messaggio / Regole extra')
            .setStyle(TextInputStyle.Paragraph)
            .setPlaceholder('Partecipa al giveaway cliccando il bottone qui sotto!')
            .setRequired(true);

        modal.addComponents(
            new ActionRowBuilder().addComponents(prizeInput),
            new ActionRowBuilder().addComponents(winnersInput),
            new ActionRowBuilder().addComponents(durationInput),
            new ActionRowBuilder().addComponents(descriptionInput)
        );

        await interaction.showModal(modal);
    }
};
