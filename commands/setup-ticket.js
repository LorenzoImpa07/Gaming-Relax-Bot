const { EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

module.exports = {
    async execute(interaction) {
        // Risposta iniziale nascosta per evitare il timeout di Discord
        await interaction.reply({ content: 'Creazione del pannello dei ticket in corso...', ephemeral: true });

        const channel = interaction.channel;

        // 1. Messaggio Principale (Header + Thumbnail)
        const mainEmbed = new EmbedBuilder()
            .setColor('#8A2BE2')
            .setTitle('🎫 Apri un Ticket')
            .setDescription('Ti serve supporto? Sei nel posto giusto!\nSeleziona la **Categoria** più adatta al tuo problema e segui le istruzioni.')
            .setThumbnail(interaction.guild.iconURL() || null);
        
        await channel.send({ embeds: [mainEmbed] });

        // 2. Sezione Account + Menu Account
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
        await channel.send({ embeds: [accountEmbed], components: [accountMenu] });

        // 3. Sezione Modalità di gioco + Menu Modalità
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
        await channel.send({ embeds: [gamemodeEmbed], components: [gamemodeMenu] });

        // 4. Sezione Store + Menu Store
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
        await channel.send({ embeds: [storeEmbed], components: [storeMenu] });

        // 5. Sezione Unban + Bottone
        const unbanEmbed = new EmbedBuilder()
            .setColor('#8A2BE2')
            .setTitle('❌ Richiesta unban/unmute')
            .setDescription('Pensi di essere stato mutato o bannato ingiustamente?\nApri un ticket per richiedere una revisione allo Staff.');

        const unbanBtn = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('ticket_unban').setLabel('Apri un Ticket').setStyle(ButtonStyle.Primary).setEmoji('🎫')
        );
        await channel.send({ embeds: [unbanEmbed], components: [unbanBtn] });

        // 6. Sezione Candidature + Bottone
        const candidatureEmbed = new EmbedBuilder()
            .setColor('#8A2BE2')
            .setTitle('👥 Candidature')
            .setDescription('La tua candidatura è stata accettata?\nApri un ticket per completare la procedura con lo Staff.');

        const candidatureBtn = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('ticket_candidature').setLabel('Apri un Ticket').setStyle(ButtonStyle.Primary).setEmoji('🎫')
        );
        await channel.send({ embeds: [candidatureEmbed], components: [candidatureBtn] });

        // 7. Sezione Partnership + Bottone
        const partnershipEmbed = new EmbedBuilder()
            .setColor('#8A2BE2')
            .setTitle('🤝 Partnership')
            .setDescription('Vuoi diventare partner di Gaming Relax?\nApri un ticket e raccontaci del tuo progetto.');

        const partnershipBtn = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('ticket_partnership').setLabel('Apri un Ticket').setStyle(ButtonStyle.Primary).setEmoji('🎫')
        );
        await channel.send({ embeds: [partnershipEmbed], components: [partnershipBtn] });

        // 8. Sezione Supporto Discord + Bottone
        const discordEmbed = new EmbedBuilder()
            .setColor('#8A2BE2')
            .setTitle('💬 Supporto Discord')
            .setDescription('Hai bisogno di parlare con lo Staff ma non trovi la categoria giusta?\nApri un ticket qui e descrivi il problema nel dettaglio.');

        const discordBtn = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('ticket_discord').setLabel('Apri un Ticket').setStyle(ButtonStyle.Primary).setEmoji('🎫')
        );
        await channel.send({ embeds: [discordEmbed], components: [discordBtn] });
    }
};
