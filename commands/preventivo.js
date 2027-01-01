const {
    SlashCommandBuilder,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    ActionRowBuilder,
    EmbedBuilder,
    ButtonBuilder,
    ButtonStyle,
    PermissionFlagsBits,
    AttachmentBuilder
} = require('discord.js');
const fs = require('fs');
const path = require('path');

const LOGO_PATH = path.join(__dirname, '..', 'logo.png');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('preventivo')
        .setDescription('Genera e invia un preventivo professionale al cliente')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
        .addUserOption(option =>
            option
                .setName('cliente')
                .setDescription('Il cliente a cui è destinato il preventivo')
                .setRequired(true)
        ),

    async execute(interaction) {
        const cliente = interaction.options.getUser('cliente');

        const modal = new ModalBuilder()
            .setCustomId(`quote_modal_${cliente.id}`)
            .setTitle(`💼 Preventivo • ${cliente.username.slice(0, 22)}`);

        const serviceInput = new TextInputBuilder()
            .setCustomId('quote_service')
            .setLabel('Servizio (es. Bot Discord, Sito Web, App)')
            .setStyle(TextInputStyle.Short)
            .setPlaceholder('Es: Bot Discord Ticket + Moderazione')
            .setRequired(true)
            .setMaxLength(100);

        const priceInput = new TextInputBuilder()
            .setCustomId('quote_price')
            .setLabel('Prezzo totale / Acconto')
            .setStyle(TextInputStyle.Short)
            .setPlaceholder('Es: 50€ (acconto 50%)')
            .setRequired(true)
            .setMaxLength(50);

        const timeInput = new TextInputBuilder()
            .setCustomId('quote_time')
            .setLabel('Tempi di consegna stimati')
            .setStyle(TextInputStyle.Short)
            .setPlaceholder('Es: 5-7 giorni lavorativi')
            .setRequired(true)
            .setMaxLength(50);

        const detailsInput = new TextInputBuilder()
            .setCustomId('quote_details')
            .setLabel('Cosa è incluso nel progetto')
            .setStyle(TextInputStyle.Paragraph)
            .setPlaceholder('Elenca le funzionalità principali incluse nel preventivo...')
            .setRequired(true)
            .setMaxLength(1000);

        modal.addComponents(
            new ActionRowBuilder().addComponents(serviceInput),
            new ActionRowBuilder().addComponents(priceInput),
            new ActionRowBuilder().addComponents(timeInput),
            new ActionRowBuilder().addComponents(detailsInput)
        );

        await interaction.showModal(modal);
    },

    async handleModalSubmit(interaction) {
        if (!interaction.isModalSubmit() || !interaction.customId.startsWith('quote_modal_')) {
            return false;
        }

        const clientId = interaction.customId.replace('quote_modal_', '');
        const service = interaction.fields.getTextInputValue('quote_service');
        const price = interaction.fields.getTextInputValue('quote_price');
        const time = interaction.fields.getTextInputValue('quote_time');
        const details = interaction.fields.getTextInputValue('quote_details');

        const hasLogo = fs.existsSync(LOGO_PATH);

        const embed = new EmbedBuilder()
            .setColor('#5865F2')
            .setTitle('💼 Preventivo Ufficiale — Gaming Relax')
            .setDescription(
                `👤 **Cliente:** <@${clientId}>\n` +
                `🛠️ **Servizio:** ${service}\n` +
                `💶 **Prezzo:** ${price}\n` +
                `⏱️ **Consegna stimata:** ${time}\n\n` +
                `📋 **Incluso nel progetto:**\n${details}\n\n` +
                `*Clicca su **Accetta** per confermare l'avvio del progetto o **Rifiuta** per annullare.*`
            )
            .setFooter({
                text: `Preparato da ${interaction.user.tag} • Gaming Relax`,
                iconURL: hasLogo ? 'attachment://logo.png' : interaction.guild.iconURL()
            })
            .setTimestamp();

        const files = [];
        if (hasLogo) {
            embed.setThumbnail('attachment://logo.png');
            files.push(new AttachmentBuilder(LOGO_PATH, { name: 'logo.png' }));
        }

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`quote_accept_${clientId}`)
                .setLabel('Accetta Preventivo')
                .setStyle(ButtonStyle.Success)
                .setEmoji('✅'),
            new ButtonBuilder()
                .setCustomId(`quote_decline_${clientId}`)
                .setLabel('Rifiuta')
                .setStyle(ButtonStyle.Danger)
                .setEmoji('❌')
        );

        await interaction.reply({ content: '✅ Preventivo inviato in questo canale!', ephemeral: true });
        await interaction.channel.send({
            content: `<@${clientId}>, ecco il tuo preventivo:`,
            embeds: [embed],
            components: [row],
            files
        });

        return true;
    },

    async handleButton(interaction) {
        if (
            !interaction.isButton() ||
            (!interaction.customId.startsWith('quote_accept_') && !interaction.customId.startsWith('quote_decline_'))
        ) {
            return false;
        }

        const isAccept = interaction.customId.startsWith('quote_accept_');
        const clientId = interaction.customId.replace(isAccept ? 'quote_accept_' : 'quote_decline_', '');

        const isStaff = interaction.member.permissions.has(PermissionFlagsBits.ManageMessages);
        if (interaction.user.id !== clientId && !isStaff) {
            await interaction.reply({
                content: '❌ Solo il cliente destinatario o lo staff può gestire questo preventivo.',
                ephemeral: true
            });
            return true;
        }

        const oldEmbed = interaction.message.embeds[0];
        const updatedEmbed = EmbedBuilder.from(oldEmbed)
            .setColor(isAccept ? '#57F287' : '#ED4245')
            .addFields({
                name: 'Stato',
                value: isAccept
                    ? `✅ **Accettato** da <@${interaction.user.id}>`
                    : `❌ **Rifiutato** da <@${interaction.user.id}>`
            });

        const disabledRow = new ActionRowBuilder().addComponents(
            ButtonBuilder.from(interaction.message.components[0].components[0]).setDisabled(true),
            ButtonBuilder.from(interaction.message.components[0].components[1]).setDisabled(true)
        );

        await interaction.update({ embeds: [updatedEmbed], components: [disabledRow] });
        return true;
    }
};