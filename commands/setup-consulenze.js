const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('setup-consulenze')
        .setDescription('Invia il pannello fisso per la prenotazione di una consulenza PC personalizzata'),
    async execute(interaction) {
        // Cancella il comando visibile solo allo staff
        await interaction.deferReply({ ephemeral: true });
        await interaction.deleteReply().catch(() => {});

        const embed = new EmbedBuilder()
            .setColor('#2b2d31')
            .setTitle('🖥️ | PRENOTAZIONE CONSULENZA & BUILD PC')
            .setDescription(
                "Desideri un sito web o un sistema di programmazione completo, potenziare la tua configurazione o hai bisogno di una consulenza tecnica approfondita con il nostro team?\n\n" +
                "📅 **Orari di Assistenza & Consulenza**\n" +
                "• Lunedì - Venerdì: 15:00 - 20:00\n" +
                "• Sabato - Domenica: 14:00 - 21:00\n\n" +
                "⚙️ **Come funziona?**\n" +
                "1. Clicca sul pulsante **Prenota** qui sotto.\n" +
                "2. Compila il modulo con la data, l'orario desiderato e i dettagli della tua richiesta.\n" +
                "3. Il nostro staff verificherà la disponibilità e ti confermerà l'appuntamento (tramite messaggio privato o proposta di un nuovo orario)."
            )
            .setFooter({ text: 'Gaming Relax | Servizio Consulenze Hardware' })
            .setTimestamp();

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('open_booking_modal')
                .setLabel('Prenota')
                .setStyle(ButtonStyle.Success)
                .setEmoji('📅')
        );

        await interaction.channel.send({
            embeds: [embed],
            components: [row]
        });
    }
};
