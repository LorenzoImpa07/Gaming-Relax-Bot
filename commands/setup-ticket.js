const { EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder } = require('discord.js');

module.exports = {
    async execute(interaction) {
        // Pannello unico con la descrizione generale
        const panelEmbed = new EmbedBuilder()
            .setColor('#8A2BE2')
            .setTitle('🎫 Apri un Ticket')
            .setDescription(
                'Ti serve supporto? Sei nel posto giusto!\n' +
                'Seleziona la **Categoria** più adatta al tuo problema dal menu a tendina qui sotto e segui le istruzioni.'
            )
            .setThumbnail(interaction.guild.iconURL() || null);

        // Unico menu a tendina con tutte le categorie richieste
        const ticketMenu = new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId('ticket_main_menu')
                .setPlaceholder('Seleziona la categoria del ticket...')
                .addOptions([
                    { label: 'Account', value: 'account', description: 'Problemi con password, rimozione premium o registrazione', emoji: '👤' },
                    { label: 'Store', value: 'store', description: 'Supporto acquisti, gift card o trasferimento VIP', emoji: '🛒' },
                    { label: 'Candidature Staff', value: 'candidature', description: 'Candidati per entrare a far parte dello staff', emoji: '👥' },
                    { label: 'Partnership', value: 'partnership', description: 'Proponi una partnership per il tuo progetto', emoji: '🤝' },
                    { label: 'Supporto Discord', value: 'discord', description: 'Richieste generali o problemi su Discord', emoji: '💬' },
                    { label: 'Ordine', value: 'ordine', description: 'Informazioni sui tuoi ordini', emoji: '📦' }
                ])
        );

        // Inviamo il pannello unico con il menu unico
        await interaction.reply({
            embeds: [panelEmbed],
            components: [ticketMenu]
        });
    }
};
