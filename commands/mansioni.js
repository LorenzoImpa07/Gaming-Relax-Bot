const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const customModeration = require('../events/customModeration');

// ID del canale in cui pubblicare le mansioni (puoi cambiarlo con l'ID del canale staff desiderato)
const STAFF_MANSIONI_CHANNEL_ID = '1540889598039957624';
const STAFF_ROLE_ID = '1540464907433156769';

module.exports = {
    data: new SlashCommandBuilder()
        .setName('mansioni')
        .setDescription('Assegna le mansioni e le quest giornaliere a tutto lo staff')
        .addStringOption(o => 
            o.setName('titolo')
             .setDescription('Titolo del giorno (es. Mansioni Giornaliere - 23/09/2026)')
             .setRequired(true))
        .addStringOption(o => 
            o.setName('elenco')
             .setDescription('Elenco dei compiti (separa le attività andando a capo)')
             .setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction) {
        const title = interaction.options.getString('titolo');
        const elenco = interaction.options.getString('elenco');

        const channel = interaction.guild.channels.cache.get(STAFF_MANSIONI_CHANNEL_ID) || interaction.channel;

        const embed = new EmbedBuilder()
            .setColor('#5865F2')
            .setTitle(`📋 | ${title}`)
            .setDescription(
                `👤 **Assegnate da:** <@${interaction.user.id}>\n\n` +
                `📌 **Elenco Attività / Mansioni:**\n${elenco}\n\n` +
                `═══════════════════════════\n` +
                `👥 **Staff che ha completato:**\n_Nessuno finora_`
            )
            .setFooter({ text: 'Gaming Relax | Gestione Mansioni Staff' })
            .setTimestamp();

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('complete_mansione')
                .setLabel('Segna come Completate')
                .setStyle(ButtonStyle.Success)
                .setEmoji('✅')
        );

        await channel.send({
            content: `<@&${STAFF_ROLE_ID}> 🔔 Sono state pubblicate le nuove mansioni giornaliere!`,
            embeds: [embed],
            components: [row]
        });

        // Registra l'azione nei log dello staff
        await customModeration.logStaffAction(
            interaction.guild, 
            interaction.user, 
            'NUOVE MANSIONI', 
            interaction.client.user, 
            `Pubblicate le mansioni: "${title}"`
        );

        await interaction.reply({
            content: `✅ Pannello delle mansioni pubblicato con successo in <#${channel.id}>!`,
            ephemeral: true
        });
    }
};
