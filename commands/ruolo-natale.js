const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits, AttachmentBuilder } = require('discord.js');
const fs = require('fs');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('setup-ruolo-natale')
        .setDescription('Invia un pannello separato per riscattare una sola volta il ruolo natalizio')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addRoleOption(option =>
            option
                .setName('ruolo')
                .setDescription('Il ruolo a tema natalizio da assegnare')
                .setRequired(true)
        ),

    async execute(interaction) {
        if (!interaction.member.permissions.has(PermissionFlagsBits.Administrator)) {
            return interaction.reply({ content: '❌ Solo gli amministratori possono usare questo comando.', ephemeral: true });
        }

        const targetRole = interaction.options.getRole('ruolo');
        const hasLogo = fs.existsSync('./logo.png');

        const embed = new EmbedBuilder()
            .setColor('#2ecc71')
            .setTitle('🎄 Riscatto Ruolo di Natale — Gaming Relax')
            .setDescription(
                `Clicca sul pulsante qui sotto per ottenere il ruolo ${targetRole}.\n\n` +
                `🎁 **Riscatto singolo:** se hai già questo ruolo, il bot non te lo riassegnerà una seconda volta.`
            )
            .setFooter({ text: 'Gaming Relax • Evento Natalizio (Sistema Separato)' })
            .setTimestamp();

        if (hasLogo) {
            embed.setThumbnail('attachment://logo.png');
        }

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`claim_xmas_role_${targetRole.id}`)
                .setLabel('Riscatta Ruolo Natale')
                .setStyle(ButtonStyle.Success)
                .setEmoji('🎄')
        );

        await interaction.reply({ content: '✅ Pannello natalizio inviato!', ephemeral: true });
        await interaction.channel.send({
            embeds: [embed],
            components: [row],
            files: hasLogo ? [new AttachmentBuilder('./logo.png', { name: 'logo.png' })] : []
        });
    },

    async handleButton(interaction) {
        if (!interaction.isButton() || !interaction.customId.startsWith('claim_xmas_role_')) {
            return false;
        }

        await interaction.deferReply({ ephemeral: true });

        const roleId = interaction.customId.replace('claim_xmas_role_', '');
        const role = interaction.guild.roles.cache.get(roleId);

        if (!role) {
            await interaction.editReply({ content: '❌ Il ruolo natalizio non esiste più nel server.' });
            return true;
        }

        const member = interaction.member;
        if (member.roles.cache.has(roleId)) {
            await interaction.editReply({
                content: `🎄 Hai già riscattato il ruolo **${role.name}**! Non puoi riscattarlo una seconda volta.`
            });
            return true;
        }

        try {
            await member.roles.add(roleId);
            await interaction.editReply({
                content: `🎁 Buon Natale! Ti è stato assegnato il ruolo **${role.name}**.`
            });
        } catch (error) {
            console.error('Errore assegnazione ruolo natalizio:', error);
            await interaction.editReply({
                content: '❌ Errore nell\'assegnazione del ruolo. Verifica che il bot abbia "Gestione Ruoli" e sia sopra il ruolo natalizio.'
            });
        }

        return true;
    }
};