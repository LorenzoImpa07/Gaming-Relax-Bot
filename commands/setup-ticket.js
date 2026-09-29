const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

module.exports = {
    async execute(interaction) {
        // Pannello principale con le descrizioni delle sezioni
        const panelEmbed = new EmbedBuilder()
            .setColor('#8A2BE2')
            .setTitle('🎫 Apri un Ticket - Gaming Relax')
            .setDescription(
                'Ti serve supporto? Sei nel posto giusto!\n' +
                'Clicca sul pulsante **"Apri"** corrispondente alla categoria di cui hai bisogno qui sotto per aprire subito un ticket.\n\n' +
                '━━━━━━━━━━━━━━━━━━━━━━━\n\n' +
                '👤 **Account**\n' +
                '• ❌ **Reset password:** Se hai dimenticato la password dello store.\n' +
                '• 💎 **Segnala un Bug:** Se hai trovato un Bug segnalalo subito.\n' +
                '• 🔌 **Supporto registrazione:** Se hai problemi con la registrazione nello store.\n\n' +
                '━━━━━━━━━━━━━━━━━━━━━━━\n\n' +
                '🛒 **Store**\n' +
                '• 💳 **Paga con Gift Card:** Acquista dallo Store con una Gift Card.\n' +
                '• 👑 **Trasferimento Gift Card:** Trasferisci la tua Gift Card su un altro account.\n' +
                '• ❓ **Altro:** Se ti serve aiuto con il nostro store.\n\n' +
                '━━━━━━━━━━━━━━━━━━━━━━━\n\n' +
                '👥 **Candidature**\n' +
                'La tua candidatura è stata accettata? Apri un ticket per completare la procedura con lo Staff.\n\n' +
                '━━━━━━━━━━━━━━━━━━━━━━━\n\n' +
                '🤝 **Partnership**\n' +
                'Vuoi diventare partner di Gaming Relax? Apri un ticket e raccontaci del tuo progetto.\n\n' +
                '━━━━━━━━━━━━━━━━━━━━━━━\n\n' +
                '💬 **Supporto Discord**\n' +
                'Hai bisogno di parlare con lo Staff ma non trovi la categoria giusta? Apri un ticket qui.\n' +
                '━━━━━━━━━━━━━━━━━━━━━━━'
            )
            .setThumbnail(interaction.guild.iconURL() || null);

        // Creazione dei pulsanti "Apri" per ogni categoria (stile CoralMC)
        // Nota: I customId (es. 'ticket_reset_password', ecc.) dovranno essere gestiti dal tuo ticketHandler
        const rowAccount = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('ticket_account') // Oppure gestito in base alle preferenze del tuo handler
                .setLabel('Apri Account / Reset')
                .setStyle(ButtonStyle.Primary)
                .setEmoji('👤')
        );

        const rowStore = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('ticket_store')
                .setLabel('Apri Store & Gift Card')
                .setStyle(ButtonStyle.Primary)
                .setEmoji('🛒')
        );

        const rowCandidature = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('ticket_candidature')
                .setLabel('Apri Candidature')
                .setStyle(ButtonStyle.Success)
                .setEmoji('👥')
        );

        const rowPartnership = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('ticket_partnership')
                .setLabel('Apri Partnership')
                .setStyle(ButtonStyle.Success)
                .setEmoji('🤝')
        );

        const rowDiscord = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('ticket_discord')
                .setLabel('Apri Supporto Discord')
                .setStyle(ButtonStyle.Secondary)
                .setEmoji('💬')
        );

        // Invio dell'embed con tutte le righe di pulsanti
        await interaction.reply({
            embeds: [panelEmbed],
            components: [rowAccount, rowStore, rowCandidature, rowPartnership, rowDiscord]
        });
    }
};
