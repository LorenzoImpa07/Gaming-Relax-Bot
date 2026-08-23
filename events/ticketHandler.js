const { ChannelType, PermissionFlagsBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder } = require('discord.js');

const STAFF_ROLE_ID = '1540464907433156769';

module.exports = {
    async execute(interaction) {
        if (!interaction.isStringSelectMenu()) return;
        if (interaction.customId !== 'ticket_main_menu') return;

        await interaction.deferReply({ ephemeral: true });

        const { guild, member } = interaction;
        const val = interaction.values[0];

        const labels = {
            reset_password: 'Reset-Password',
            rimozione_premium: 'Rimozione-Premium',
            supporto_registrazione: 'Supporto-Registrazione',
            gift_card: 'Gift-Card',
            trasferimento_vip: 'Trasferimento-VIP',
            store_altro: 'Store-Altro',
            candidature: 'Candidatura',
            partnership: 'Partnership',
            discord: 'Supporto-Discord'
        };

        const ticketType = labels[val] || 'Supporto';
        
        // Nome del canale basato sul tipo e sul nome utente
        const channelName = `${ticketType}-${member.user.username}`.toLowerCase().replace(/[^a-z0-9-_]/g, '');

        // Definizione degli ID categoria
        const CATEGORIA_CANDIDATURE = '1540633679452438589';
        const CATEGORIA_STANDARD = '1540633601689911356';

        // Sceglie la categoria in base al tipo di ticket
        const targetCategoryId = (val === 'candidature') ? CATEGORIA_CANDIDATURE : CATEGORIA_STANDARD;

        try {
            const ticketChannel = await guild.channels.create({
                name: channelName,
                type: ChannelType.GuildText,
                parent: targetCategoryId,
                permissionOverwrites: [
                    { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
                    { id: member.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] }
                ],
            });

            const welcomeEmbed = new EmbedBuilder()
                .setColor('#8A2BE2')
                .setTitle(`🎫 Ticket: ${ticketType.replace('-', ' ')}`)
                .setDescription(`Benvenuto <@${member.id}>! (<@&${STAFF_ROLE_ID}>)\n\nHai aperto un ticket per: **${ticketType.replace('-', ' ')}**.\nDescrivi il tuo problema o la tua richiesta qui sotto: lo Staff ti risponderà il prima possibile.\n\n👤 **Preso in carica da:** *Nessuno*`);

            // Bottoni: Prendi in Carica (Verde) + Chiudi Ticket (Rosso)
            const actionRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('take_ticket')
                    .setLabel('Prendi in Carica')
                    .setStyle(ButtonStyle.Success)
                    .setEmoji('🙋‍♂️'),
                new ButtonBuilder()
                    .setCustomId('close_ticket')
                    .setLabel('Chiudi Ticket')
                    .setStyle(ButtonStyle.Danger)
                    .setEmoji('🔒')
            );

            const componentsArray = [actionRow];

            // Se è un ticket Candidatura, aggiunge il menu a tendina per i ruoli
            if (val === 'candidature') {
                const roleMenu = new ActionRowBuilder().addComponents(
                    new StringSelectMenuBuilder()
                        .setCustomId('candidature_role_menu')
                        .setPlaceholder('Seleziona il ruolo per cui ti candidi...')
                        .addOptions([
                            { label: 'Helper', value: 'cand_helper', emoji: '🛡️' },
                            { label: 'Mod', value: 'cand_mod', emoji: '⚔️' },
                            { label: 'Grafico', value: 'cand_grafico', emoji: '🎨' },
                            { label: 'Social Media Manager', value: 'cand_smm', emoji: '📱' },
                            { label: 'Customer Care', value: 'cand_cc', emoji: '💬' }
                        ])
                );
                componentsArray.push(roleMenu);
            }

            // Pinga sia l'utente che il ruolo staff nel messaggio iniziale del canale
            await ticketChannel.send({ 
                content: `<@${member.id}> | <@&${STAFF_ROLE_ID}>`, 
                embeds: [welcomeEmbed], 
                components: componentsArray 
            });

            await interaction.editReply({ content: `✅ Il tuo ticket è stato aperto con successo: ${ticketChannel}` });

        } catch (error) {
            console.error('Errore durante la creazione del ticket:', error);
            await interaction.editReply({ content: '❌ Si è verificato un errore durante la creazione del canale.' });
        }
    }
};
