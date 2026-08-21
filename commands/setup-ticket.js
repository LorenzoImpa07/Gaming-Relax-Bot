const { EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

module.exports = {
    async execute(interaction) {
        // 1. Embed Principale + Mini-banner del server
        const mainEmbed = new EmbedBuilder()
            .setColor('#8A2BE2')
            .setTitle('🎫 Apri un Ticket')
            .setDescription('Ti serve supporto? Sei nel posto giusto!\nSeleziona la **Categoria** più adatta al tuo problema e segui le istruzioni.')
            .setThumbnail(interaction.guild.iconURL() || null);

        // 2. Sezione Account
        const accountEmbed = new EmbedBuilder()
            .setColor('#8A2BE2')
            .setTitle('👤 Account')
            .setDescription('Seleziona la categoria più adatta per ricevere supporto sul tuo account:\n\n' +
                '• ❌ **Reset password:** Se hai dimenticato la password.\n' +
                '• 💎 **Rimozione premium:** Se hai usato `/premium` per errore e vuoi rimuoverlo.\n' +
                '• 🔌 **Supporto registrazione:** Se hai problemi con la registrazione.');

        const accountMenu = new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId('ticket_account_menu')
                .setPlaceholder('Seleziona il tipo di supporto...')
                .addOptions([
                    { label: 'Reset password', value: 'reset_password', emoji: '❌' },
                    { label: 'Rimozione premium', value: 'rimozione_premium', emoji: '💎' },
                    { label: 'Supporto registrazione', value: 'supporto_registrazione', emoji: '🔌' }
                ])
        );

        // 3. Sezione Modalità di gioco
        const gamemodeEmbed = new EmbedBuilder()
            .setColor('#8A2BE2')
            .setTitle('🎮 Modalità di gioco')
            .setDescription('Ti serve supporto su una delle nostre modalità? Seleziona quella che ti interessa.\n\n' +
                '• 🏰 **KitPvP:** Se ti serve supporto sulla modalità KitPvP.\n' +
                '• ⚔️ **BoxPvP:** Se ti serve supporto sulla modalità BoxPvP.\n' +
                '• 🌲 **SMP:** Se ti serve supporto sulla modalità SMP.\n' +
                '• 🏕️ **Survival:** Se ti serve supporto sulla modalità Survival.');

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

        // 4. Sezione Store
        const storeEmbed = new EmbedBuilder()
            .setColor('#8A2BE2')
            .setTitle('🛒 Store')
            .setDescription('Seleziona la categoria più adatta per ricevere supporto con il nostro Store:\n\n' +
                '• 💳 **Paga con gift card:** Acquista dallo Store con una gift card.\n' +
                '• 👑 **Trasferimento VIP:** Trasferisci il tuo VIP su un altro account.\n' +
                '• ❓ **Altro:** Se ti serve aiuto con il nostro store.');

        const storeMenu = new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId('ticket_store_menu')
                .setPlaceholder('Seleziona il tipo di supporto...')
                .addOptions([
                    { label: 'Paga con gift card', value: 'gift_card', emoji: '💳' },
                    { label: 'Trasferimento VIP', value: 'trasferimento_vip', emoji: '👑' },
                    { label: 'Altro', value: 'store_altro', emoji: '❓' }
                ])
        );

        // 5. Sezione Azioni Rapide con Bottoni (Unban, Candidature, Partnership, Supporto Discord)
        const utilityEmbed1 = new EmbedBuilder()
            .setColor('#8A2BE2')
            .setTitle('❌ Richiesta unban/unmute')
            .setDescription('Pensi di essere stato mutato o bannato ingiustamente?\nApri un ticket per richiedere una revisione allo Staff.');

        const btnUnban = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('ticket_unban').setLabel('Apri un Ticket').setStyle(ButtonStyle.Primary).setEmoji('❌')
        );

        const utilityEmbed2 = new EmbedBuilder()
            .setColor('#8A2BE2')
            .setTitle('👥 Candidature')
            .setDescription('La tua candidatura è stata accettata?\nApri un ticket per completare la procedura con lo Staff.');

        const btnCandidature = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('ticket_candidature').setLabel('Apri un Ticket').setStyle(ButtonStyle.Primary).setEmoji('👥')
        );

        const utilityEmbed3 = new EmbedBuilder()
            .setColor('#8A2BE2')
            .setTitle('🤝 Partnership')
            .setDescription('Vuoi diventare partner di Gaming Relax?\nApri un ticket e raccontaci del tuo progetto.');

        const btnPartnership = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('ticket_partnership').setLabel('Apri un Ticket').setStyle(ButtonStyle.Primary).setEmoji('🤝')
        );

        const utilityEmbed4 = new EmbedBuilder()
            .setColor('#8A2BE2')
            .setTitle('💬 Supporto Discord')
            .setDescription('Hai bisogno di parlare con lo Staff ma non trovi la categoria giusta?\nApri un ticket qui e descrivi il problema nel dettaglio.');

        const btnDiscord = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('ticket_discord').setLabel('Apri un Ticket').setStyle(ButtonStyle.Primary).setEmoji('💬')
        );

        // Risposta iniziale al comando (evita il timeout)
        await interaction.reply({ content: 'Invio del pannello dei ticket in corso...', ephemeral: true });

        // Invio sequenziale dei messaggi per comporre l'intero pannello nel canale
        const channel = interaction.channel;
        await channel.send({ embeds: [mainEmbed, accountEmbed], components: [accountMenu] });
        await channel.send({ embeds: [gamemodeEmbed], components: [gamemodeMenu] });
        await channel.send({ embeds: [storeEmbed], components: [storeMenu] });
        await channel.send({ embeds: [utilityEmbed1], components: [btnUnban] });
        await channel.send({ embeds: [utilityEmbed2], components: [btnCandidature] });
        await channel.send({ embeds: [utilityEmbed3], components: [btnPartnership] });
        await channel.send({ embeds: [utilityEmbed4], components: [btnDiscord] });
        
        // Se vuoi aggiungere l'immagine finale del banner come nel video, puoi inviare un ultimo messaggio con il link dell'immagine
        // await channel.send({ files: ['LINK_DELLA_TUA_IMMAGINE_BANNER'] });
    }
};
