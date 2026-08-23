const { EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder } = require('discord.js');

module.exports = {
    async execute(interaction) {
        try {
            // Notifica subito a Discord di attendere, evitando il timeout
            await interaction.deferReply();

            // Pannello unico che unisce tutte le sezioni in un unico messaggio
            const panelEmbed = new EmbedBuilder()
                .setColor('#8A2BE2')
                .setTitle('🎫 Apri un Ticket - Gaming Relax')
                .setDescription(
                    'Ti serve supporto? Sei nel posto giusto!\n' +
                    'Seleziona la **Categoria** più adatta al tuo problema dal menu a tendina qui sotto e segui le istruzioni.\n\n' +
                    '━━━━━━━━━━━━━━━━━━━━━━━\n\n' +
                    '👤 **Account**\n' +
                    'Seleziona la categoria più adatta per ricevere supporto sul tuo account:\n' +
                    '• ❌ **Reset password:** Se hai dimenticato la password.\n' +
                    '• 💎 **Segnala un Bug:** Se hai trovato un Bug diccelo subito.\n' +
                    '• 🔌 **Supporto registrazione:** Se hai problemi con la registrazione.\n\n' +
                    '━━━━━━━━━━━━━━━━━━━━━━━\n\n' +
                    '🛒 **Store**\n' +
                    'Seleziona la categoria più adatta per ricevere supporto con il nostro Store:\n' +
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

            // Unico menu a tendina posizionato sotto al pannello con tutte le scelte
            const ticketMenu = new ActionRowBuilder().addComponents(
                new StringSelectMenuBuilder()
                    .setCustomId('ticket_main_menu')
                    .setPlaceholder('Seleziona il tipo di supporto...')
                    .addOptions([
                        { label: 'Reset password', value: 'reset_password', description: 'Hai dimenticato la password', emoji: '❌' },
                        { label: 'Segnala un Bug', value: 'rimozione_premium', description: 'Segnala un bug', emoji: '💎' },
                        { label: 'Supporto registrazione', value: 'supporto_registrazione', description: 'Problemi con la registrazione', emoji: '🔌' },
                        { label: 'Paga con gift card', value: 'gift_card', description: 'Acquista dallo Store con gift card', emoji: '💳' },
                        { label: 'Trasferimento Gift Card', value: 'trasferimento_vip', description: 'Trasferisci la tua Gift Card su un altro account', emoji: '👑' },
                        { label: 'Store - Altro', value: 'store_altro', description: 'Aiuto generale con lo store', emoji: '❓' },
                        { label: 'Candidature', value: 'candidature', description: 'Completa la procedura di candidatura', emoji: '👥' },
                        { label: 'Partnership', value: 'partnership', description: 'Proponi una partnership per il tuo progetto', emoji: '🤝' },
                        { label: 'Supporto Discord', value: 'discord', description: 'Richieste generali o problemi su Discord', emoji: '💬' }
                    ])
            );

            // Pubblica il pannello modificando la risposta differita
            await interaction.editReply({
                embeds: [panelEmbed],
                components: [ticketMenu]
            });

        } catch (error) {
            console.error('ERRORE NEL COMANDO SETUP-TICKET:', error);
        }
    }
};
