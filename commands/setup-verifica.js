const {
    SlashCommandBuilder,
    PermissionFlagsBits,
    ChannelSelectMenuBuilder,
    ChannelType,
    ActionRowBuilder,
    EmbedBuilder,
    AttachmentBuilder,
    ButtonBuilder,
    ButtonStyle
} = require('discord.js');
const path = require('path');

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

        const logoPath = path.join(__dirname, '..', 'logo.png');
        const logo = new AttachmentBuilder(logoPath, { name: 'logo.png' });

        const embed = new EmbedBuilder()
            .setColor('#2b2d31')
            .setAuthor({
                name: 'GAMING RELAX • ACCESSO COMMUNITY',
                iconURL: 'attachment://logo.png'
            })
            .setTitle('🛡️ Verifica il tuo Account')
            .setDescription(
                'Benvenuto su **Gaming Relax**.\n\n' +
                'Clicca sul pulsante qui sotto per completare la verifica e sbloccare l’accesso ai canali del server.'
            )
            .setThumbnail('attachment://logo.png')
            .addFields(
                {
                    name: '⚡ Accesso Immediato',
                    value: 'Verifica istantanea con un clic per entrare nella community.',
                    inline: true
                },
                {
                    name: '🔒 Sicurezza',
                    value: 'Protezione anti-spam e accesso ordinato ai canali.',
                    inline: true
                }
            )
            .setFooter({ text: 'Gaming Relax • Verifica Ufficiale' })
            .setTimestamp();

        const verifyRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('verify_user_button')
                .setLabel('Completa Verifica')
                .setStyle(ButtonStyle.Success)
                .setEmoji('🛡️')
        );

        await targetChannel.send({
            embeds: [embed],
            components: [verifyRow],
            files: [logo]
        });

        await interaction.update({
            content: `✅ Pannello di verifica pubblicato in <#${targetChannelId}>.`,
            components: []
        });
    }
};