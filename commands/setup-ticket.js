const { EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

module.exports = {
    async execute(interaction) {
        await interaction.reply({ content: 'Invio pannello in corso...', ephemeral: true });
        const channel = interaction.channel;

        // 1. Header (Immagine/Titolo)
        await channel.send({ embeds: [new EmbedBuilder().setColor('#8A2BE2').setTitle('🎫 Apri un Ticket').setDescription('Ti serve supporto? Sei nel posto giusto!\nSeleziona la Categoria più adatta.')] });

        // 2. Blocco Account
        await channel.send({
            embeds: [new EmbedBuilder().setColor('#8A2BE2').setTitle('👤 Account').setDescription('Seleziona la categoria più adatta per ricevere supporto sul tuo account:\n• ❌ Reset password\n• 💎 Rimozione premium\n• 🔌 Supporto registrazione')],
            components: [new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId('ticket_account_menu').setPlaceholder('Seleziona il tipo di supporto...').addOptions([{label: 'Reset password', value: 'reset_password'}, {label: 'Rimozione premium', value: 'rimozione_premium'}, {label: 'Supporto registrazione', value: 'supporto_registrazione'}]))]
        });

        // 3. Blocco Modalità
        await channel.send({
            embeds: [new EmbedBuilder().setColor('#8A2BE2').setTitle('🎮 Modalità di gioco').setDescription('Ti serve supporto su una delle nostre modalità?')],
            components: [new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId('ticket_gamemode_menu').setPlaceholder('Seleziona la modalità...').addOptions([{label: 'KitPvP', value: 'kitpvp'}, {label: 'BoxPvP', value: 'boxpvp'}, {label: 'SMP', value: 'smp'}, {label: 'Survival', value: 'survival'}]))]
        });

        // 4. Blocco Store
        await channel.send({
            embeds: [new EmbedBuilder().setColor('#8A2BE2').setTitle('🛒 Store').setDescription('Supporto con il nostro Store:\n• 💳 Paga con gift card\n• 👑 Trasferimento VIP\n• ❓ Altro')],
            components: [new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId('ticket_store_menu').setPlaceholder('Seleziona il tipo di supporto...').addOptions([{label: 'Paga con gift card', value: 'gift_card'}, {label: 'Trasferimento VIP', value: 'trasferimento_vip'}, {label: 'Altro', value: 'store_altro'}]))]
        });

        // 5. Blocchi con Bottone singolo (Unban, Candidature, Partnership, Supporto)
        const sections = [
            { title: '❌ Richiesta unban/unmute', id: 'ticket_unban', label: 'Apri un Ticket' },
            { title: '👥 Candidature', id: 'ticket_candidature', label: 'Apri un Ticket' },
            { title: '🤝 Partnership', id: 'ticket_partnership', label: 'Apri un Ticket' },
            { title: '💬 Supporto Discord', id: 'ticket_discord', label: 'Apri un Ticket' }
        ];

        for (const s of sections) {
            await channel.send({
                embeds: [new EmbedBuilder().setColor('#8A2BE2').setTitle(s.title)],
                components: [new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId(s.id).setLabel(s.label).setStyle(ButtonStyle.Primary))]
            });
        }
    }
};
