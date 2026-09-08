const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, AttachmentBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('setup-store')
        .setDescription('Invia il pannello ufficiale dello store di Gaming Relax'),

    async execute(interaction) {
        await interaction.deferReply({ ephemeral: true });
        await interaction.deleteReply().catch(() => {});

        const logo = new AttachmentBuilder('./logo.png', { name: 'logo.png' });

        const embed = new EmbedBuilder()
            .setColor('#2b2d31')
            .setTitle('🛒 | GAMING RELAX — OFFICIAL STORE')
            .setDescription(
                "Benvenuto nel centro acquisti ufficiale di **Gaming Relax**!\n\n" +
                "Esplora il nostro catalogo esclusivo dedicato al mondo tech, gaming e soprattutto alle **tastiere custom** artigianali, progettate e curate nei minimi dettagli per offrirti un'esperienza di digitazione unica.\n\n" +
                "✨ **Cosa troverai sullo Store?**\n" +
                "• Tastiere custom pre-assemblate e configurazioni su misura\n" +
                "• Componentistica di alta qualità (switch, keycap, case e PCB)\n" +
                "• Design grafici unici ed esclusivi realizzati dai nostri professionisti\n" +
                "• Guide, accessori e drop a tiratura limitata\n\n" +
                "👇 Clicca sul pulsante sottostante per accedere subito al nostro sito web ufficiale e scoprire tutte le novità!"
            )
            .setThumbnail('attachment://logo.png')
            .setFooter({ text: 'Gaming Relax | E-commerce Ufficiale' })
            .setTimestamp();

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setLabel('Visita lo Store Ufficiale')
                .setStyle(ButtonStyle.Link)
                .setURL('https://gamingrelaxofficials.it')
                .setEmoji('🌐')
        );

        await interaction.channel.send({
            embeds: [embed],
            files: [logo],
            components: [row]
        });
    }
};
