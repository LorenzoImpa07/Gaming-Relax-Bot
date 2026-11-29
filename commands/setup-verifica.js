const {
    SlashCommandBuilder,
    PermissionFlagsBits,
    ChannelSelectMenuBuilder,
    ChannelType,
    ActionRowBuilder,
    EmbedBuilder,
    ButtonBuilder,
    ButtonStyle
} = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('setup-verifica')
        .setDescription('Invia il pannello di verifica con pulsante nel canale selezionato')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction) {
        if (!interaction.member.permissions.has(PermissionFlagsBits.Administrator)) {
            return interaction.reply({
                content: '❌ Non hai i permessi per configurare il sistema di verifica.',
                ephemeral: true
            });
        }

        const channelSelect = new ChannelSelectMenuBuilder()
            .setCustomId('select_verification_channel')
            .setPlaceholder('📍 Seleziona il canale in cui pubblicare il pannello di verifica')
            .addChannelTypes(ChannelType.GuildText)
            .setMinValues(1)
            .setMaxValues(1);

        await interaction.reply({
            content: '🛡️ Seleziona il canale testuale dove vuoi inviare il pannello di verifica:',
            components: [new ActionRowBuilder().addComponents(channelSelect)],
            ephemeral: true
        });
    },

    async handleChannelSelect(interaction) {
        const targetChannelId = interaction.values[0];
        const targetChannel = await interaction.guild.channels.fetch(targetChannelId).catch(() => null);

        if (!targetChannel) {
            return interaction.update({
                content: '❌ Canale non valido o non trovato.',
                components: []
            });
        }

        const embed = new EmbedBuilder()
            .setColor('#2b2d31')
            .setTitle('🛡️ Verifica Account — Gaming Relax')
            .setDescription(
                'Benvenuto su **Gaming Relax**!\n\n' +
                'Per accedere ai canali della community e sbloccare il tuo account, clicca sul pulsante **Verificati** qui sotto.\n\n' +
                '• Riceverai i ruoli **Utente** e **Verificato**.\n' +
                '• Verrà rimosso il ruolo **Non Verificato**.'
            )
            .setFooter({ text: 'Gaming Relax | Sistema di Verifica' })
            .setTimestamp();

        const verifyRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('verify_user_button')
                .setLabel('Verificati')
                .setStyle(ButtonStyle.Success)
                .setEmoji('✅')
        );

        await targetChannel.send({
            embeds: [embed],
            components: [verifyRow]
        });

        await interaction.update({
            content: `✅ Pannello di verifica pubblicato con successo in <#${targetChannelId}>!`,
            components: []
        });
    }
};