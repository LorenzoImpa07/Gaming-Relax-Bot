const fs = require('fs');
const path = require('path');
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

const RULES_CHANNEL_ID = '1540384404072042546';

module.exports = {
    data: new SlashCommandBuilder()
        .setName('setup-verifica')
        .setDescription('Invia il pannello di verifica nel canale selezionato')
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
            .setPlaceholder('📍 Seleziona il canale per il pannello verifica')
            .addChannelTypes(ChannelType.GuildText)
            .setMinValues(1)
            .setMaxValues(1);

        await interaction.reply({
            content: '🛡️ Seleziona il canale in cui inviare il pannello di verifica:',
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

        const guildId = interaction.guild.id;
        const logoPath = path.join(__dirname, '..', 'logo.png');
        const bannerPath = path.join(__dirname, '..', 'benvenuto.jpg');
        const files = [];

        const embed = new EmbedBuilder()
            .setColor('#6d28d9')
            .setTitle('🛡️ VERIFICA ACCOUNT • GAMING RELAX')
            .setDescription(
                'Benvenuto su **Gaming Relax**.\n\n' +
                'Prima di accedere alla community, ti chiediamo di **leggere attentamente il regolamento** in <#1540384404072042546> ' +
                'e di mantenere sempre un **comportamento idoneo, rispettoso e corretto** verso tutti i membri e lo staff.\n\n' +
                'Cliccando su **Verifica ora**, dichiari di aver preso visione delle regole del server e accetti il trattamento ' +
                'dei dati e le norme sulla **privacy** e sulle linee guida di convivenza della community.'
            )
            .setFooter({ text: 'Gaming Relax • Accesso & Sicurezza Community' })
            .setTimestamp();

        if (fs.existsSync(logoPath)) {
            files.push(new AttachmentBuilder(logoPath, { name: 'logo.png' }));
            embed.setAuthor({
                name: 'GAMING RELAX NETWORK',
                iconURL: 'attachment://logo.png'
            });
            embed.setThumbnail('attachment://logo.png');
        } else {
            embed.setAuthor({ name: 'GAMING RELAX NETWORK' });
        }

        if (fs.existsSync(bannerPath)) {
            files.push(new AttachmentBuilder(bannerPath, { name: 'benvenuto.jpg' }));
            embed.setImage('attachment://benvenuto.jpg');
        }

        const actionRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('verify_user_button')
                .setLabel('Verifica ora')
                .setStyle(ButtonStyle.Primary)
                .setEmoji('✅'),
            new ButtonBuilder()
                .setLabel('Regolamento')
                .setStyle(ButtonStyle.Link)
                .setEmoji('📜')
                .setURL(`https://discord.com/channels/${guildId}/${RULES_CHANNEL_ID}`)
        );

        await targetChannel.send({
            embeds: [embed],
            components: [actionRow],
            files
        });

        await interaction.update({
            content: `✅ Pannello di verifica aggiornato e inviato in <#${targetChannelId}>.`,
            components: []
        });
    }
};