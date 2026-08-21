const { EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

module.exports = {
    async execute(interaction) {
        // 1. Embed Principale
        const mainEmbed = new EmbedBuilder()
            .setColor('#8A2BE2')
            .setTitle('🎫 Apri un Ticket')
            .setDescription(
                'Ti serve supporto? Sei nel posto giusto!\nSeleziona la **Categoria** più adatta al tuo problema e segui le istruzioni.\n\n' +
                
                // Sezione Account
                '👤 **Account**\n' +
                'Seleziona la categoria più adatta per ricevere supporto sul tuo account:\n' +
                '• ❌ **Reset password:** Se hai dimenticato la password.\n' +
                '• 💎 **Rimozione premium:** Se hai usato `/premium` per errore e vuoi rimuoverlo.\n' +
                '• 🔌 **Supporto registrazione:** Se hai problemi con la registrazione.\n\n' +
                
                // Sezione Modalità di gioco
                '🎮 **Modalità di gioco**\n' +
                'Ti serve supporto su una delle nostre modalità? Seleziona quella che ti interessa.\n' +
                '• 🏰 **KitPvP:** Supporto modalità KitPvP.\n' +
                '• ⚔️ **BoxPvP:** Supporto modalità BoxPvP.\n' +
                '• 🌲 **SMP:** Supporto modalità SMP.\n' +
                '• 🏕️ **Survival:** Supporto modalità Survival.\n\n' +
                
                // Sezione Store
                '🛒 **Store**\n' +
                'Supporto con il nostro Store:\n' +
                '• 💳 **Paga con gift card**\n' +
                '• 👑 **Trasferimento VIP**\n' +
                '• ❓ **Altro**\n\n' +
                
                // Sezioni Rapide (Unban, Candidature, Partnership, Supporto Discord)
                '❌ **Richiesta unban/unmute:** Richiedi una revisione allo Staff.\n' +
                '👥 **Candidature:** Completa la procedura con lo Staff.\n' +
                '🤝 **Partnership:** Raccontaci del tuo progetto.\n' +
                '💬 **Supporto Discord:** Altre richieste e problemi.'
            )
            .setThumbnail(interaction.guild.iconURL() || null);

        // Menu a tendina Account
        const accountMenu = new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId('ticket_account_menu')
                .setPlaceholder('Seleziona supporto account...')
                .addOptions([
                    { label: 'Reset password', value: 'reset_password', emoji: '❌' },
                    { label: 'Rimozione premium', value: 'rimozione_premium', emoji: '💎' },
                    { label: 'Supporto registrazione', value: 'supporto_registrazione', emoji: '🔌' }
                ])
        );

        // Menu a tendina Modalità di gioco
        const gamemodeMenu = new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId('ticket_gamemode_menu')
                .setPlaceholder('Seleziona la modalità...')
                .addOptions([
                    { label: 'KitPvP', value: 'kitpvp', emoji: '🏰' },
                    { label: 'BoxPvP', value: 'boxpvp', emoji: '⚔️' },
                    { label: 'SMP', value: 'smp', emoji: '🌲' },
                    { label: 'Survival', value: 'survival', emoji: '🏕️' }
                ])
        );

        // Menu a tendina Store
        const storeMenu = new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId('ticket_store_menu')
                .setPlaceholder('Seleziona supporto store...')
                .addOptions([
                    { label: 'Paga con gift card', value: 'gift_card', emoji: '💳' },
                    { label: 'Trasferimento VIP', value: 'trasferimento_vip', emoji: '👑' },
                    { label: 'Altro', value: 'store_altro', emoji: '❓' }
                ])
        );

        // Pulsanti rapidi uniti in un'unica riga o due righe (Discord permette massimo 5 bottoni per riga)
        const utilityButtons1 = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('ticket_unban').setLabel('Unban').setStyle(ButtonStyle.Primary).setEmoji('❌'),
            new ButtonBuilder().setCustomId('ticket_candidature').setLabel('Candidature').setStyle(ButtonStyle.Primary).setEmoji('👥'),
            new ButtonBuilder().setCustomId('ticket_partnership').setLabel('Partnership').setStyle(ButtonStyle.Success).setEmoji('🤝'),
            new ButtonBuilder().setCustomId('ticket_discord').setLabel('Supporto').setStyle(ButtonStyle.Secondary).setEmoji('💬')
        );

        // Invio di tutto dentro un UNICO messaggio con embed e tutti i componenti collegati
        await interaction.reply({
            embeds: [mainEmbed],
            components: [accountMenu, gamemodeMenu, storeMenu, utilityButtons1]
        });
    }
};
