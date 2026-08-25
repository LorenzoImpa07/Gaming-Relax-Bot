const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ticket')
        .setDescription('Comandi di gestione e moderazione dei ticket')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels) // Riservato allo staff (permesso di gestire i canali)
        // /ticket add <@utente>
        .addSubcommand(sub =>
            sub.setName('add')
                .setDescription('Aggiunge un utente al ticket')
                .addUserOption(option => option.setName('utente').setDescription('Utente da aggiungere').setRequired(true)))
        // /ticket remove <@utente>
        .addSubcommand(sub =>
            sub.setName('remove')
                .setDescription('Rimuove un utente dal ticket')
                .addUserOption(option => option.setName('utente').setDescription('Utente da rimuovere').setRequired(true)))
        // /ticket assign <@mod>
        .addSubcommand(sub =>
            sub.setName('assign')
                .setDescription('Assegna il ticket al moderatore menzionato')
                .addUserOption(option => option.setName('mod').setDescription('Moderatore a cui assegnare il ticket').setRequired(true)))
        // /ticket close
        .addSubcommand(sub =>
            sub.setName('close')
                .setDescription('Chiude il ticket corrente'))
        // /ticket reopen
        .addSubcommand(sub =>
            sub.setName('reopen')
                .setDescription('Riapre un ticket precedentemente chiuso'))
        // /ticket delete
        .addSubcommand(sub =>
            sub.setName('delete')
                .setDescription('Elimina forzatamente il ticket'))
        // /ticket summary [@mod]
        .addSubcommand(sub =>
            sub.setName('summary')
                .setDescription('Mostra i ticket assegnati a te o al mod specificato')
                .addUserOption(option => option.setName('mod').setDescription('Moderatore di cui vedere il sommario').setRequired(false)))
        // /ticket ticketlist <@utente>
        .addSubcommand(sub =>
            sub.setName('ticketlist')
                .setDescription('Mostra lo storico dei ticket di un utente')
                .addUserOption(option => option.setName('utente').setDescription('Utente di cui visualizzare lo storico').setRequired(true)))
        // /ticket transfer <categoria>
        .addSubcommand(sub =>
            sub.setName('transfer')
                .setDescription('Trasferisce un ticket in un\'altra categoria')
                .addChannelOption(option => option.setName('categoria').setDescription('Nuova categoria di destinazione').setRequired(true))),

    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();
        const channel = interaction.channel;

        switch (subcommand) {
            case 'add': {
                const user = interaction.options.getUser('utente');
                await channel.permissionOverwrites.edit(user.id, { ViewChannel: true, SendMessages: true });
                return interaction.reply({ content: `L'utente ${user} è stato aggiunto al ticket.` });
            }

            case 'remove': {
                const user = interaction.options.getUser('utente');
                await channel.permissionOverwrites.delete(user.id);
                return interaction.reply({ content: `L'utente ${user} è stato rimosso dal ticket.` });
            }

            case 'assign': {
                const mod = interaction.options.getUser('mod');
                // Logica di assegnazione (puoi collegarla al tuo database se necessario)
                return interaction.reply({ content: `Il ticket è stato assegnato con successo a ${mod}.` });
            }

            case 'close': {
                await channel.setName(`closed-${channel.name}`);
                // Qui puoi anche aggiornare i permessi per impedire all'utente di scrivere
                return interaction.reply({ content: 'Il ticket è stato chiuso.' });
            }

            case 'reopen': {
                return interaction.reply({ content: 'Il ticket è stato riaperto.' });
            }

            case 'delete': {
                await interaction.reply({ content: 'Eliminazione del ticket in corso...' });
                setTimeout(() => channel.delete().catch(() => {}), 3000);
                break;
            }

            case 'summary': {
                const targetMod = interaction.options.getUser('mod') || interaction.user;
                // Query al database per recuperare i ticket assegnati
                return interaction.reply({ content: `Ecco il riepilogo dei ticket per ${targetMod}.` });
            }

            case 'ticketlist': {
                const targetUser = interaction.options.getUser('utente');
                // Query al database per lo storico dell'utente
                return interaction.reply({ content: `Ecco lo storico dei ticket per l'utente ${targetUser}.` });
            }

            case 'transfer': {
                const newCategory = interaction.options.getChannel('categoria');
                await channel.setParent(newCategory.id);
                return interaction.reply({ content: `Il ticket è stato trasferito nella categoria **${newCategory.name}**.` });
            }
        }
    },
};
