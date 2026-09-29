const { ChannelType, PermissionFlagsBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder } = require('discord.js');

const STAFF_ROLE_ID = '1540464907433156769';

module.exports = {
    async execute(interaction) {
        const { guild, member } = interaction;

        // Gestione dei pulsanti di apertura del pannello principale
        if (interaction.isButton()) {
            const customId = interaction.customId;

            // Se l'utente clicca su Account, gli mostriamo un menu a tendina privato con le 3 sottocategorie
            if (customId === 'open_account_menu') {
                const menu = new StringSelectMenuBuilder()
                    .setCustomId('sub_account_menu')
                    .setPlaceholder('Seleziona il problema relativo all\'account...')
                    .addOptions([
                        { label: 'Reset password', value: 'reset_password', description: 'Hai dimenticato la password dello store', emoji: '❌' },
                        { label: 'Segnala un Bug', value: 'rimozione_premium', description: 'Segnala un bug riscontrato', emoji: '💎' },
                        { label: 'Supporto registrazione', value: 'supporto_registrazione', description: 'Problemi con la registrazione nello store', emoji: '🔌' }
                    ]);

                return interaction.reply({
                    content: '👤 **Seleziona la specifica opzione per il tuo ticket Account:**',
                    components: [new ActionRowBuilder().addComponents(menu)],
                    ephemeral: true
                });
            }

            // Se l'utente clicca su Store, mostriamo le sottocategorie dello store
            if (customId === 'open_store_menu') {
                const menu = new StringSelectMenuBuilder()
                    .setCustomId('sub_store_menu')
                    .setPlaceholder('Seleziona il servizio dello Store...')
                    .addOptions([
                        { label: 'Paga con gift card', value: 'gift_card', description: 'Acquista dallo Store con gift card', emoji: '💳' },
                        { label: 'Trasferimento Gift Card', value: 'trasferimento_vip', description: 'Trasferisci la tua Gift Card su un altro account', emoji: '👑' },
                        { label: 'Store - Altro', value: 'store_altro', description: 'Aiuto generale con lo store', emoji: '❓' }
                    ]);

                return interaction.reply({
                    content: '🛒 **Seleziona la specifica opzione per il tuo ticket Store:**',
                    components: [new ActionRowBuilder().addComponents(menu)],
                    ephemeral: true
                });
            }

            // Apertura diretta per Candidature, Partnership e Discord
            let directVal = null;
            if (customId === 'ticket_candidature_btn') directVal = 'candidature';
            if (customId === 'ticket_partnership_btn') directVal = 'partnership';
            if (customId === 'ticket_discord_btn') directVal = 'discord';

            if (directVal) {
                await interaction.deferReply({ ephemeral: true });
                await createTicketChannel(interaction, directVal);
                return;
            }
        }

        // Gestione dei menu a tendina interni (Sotto-menu Account o Store)
        if (interaction.isStringSelectMenu()) {
            if (interaction.customId === 'sub_account_menu' || interaction.customId === 'sub_store_menu') {
                await interaction.deferUpdate();
                const val = interaction.values[0];
                await createTicketChannel(interaction, val, true);
            }
        }
    }
};

// Funzione di supporto per creare effettivamente il canale del ticket
async function createTicketChannel(interaction, val, isEdit = false) {
    const guild = interaction.guild;
    const member = interaction.member;

    const labels = {
        reset_password: 'Reset-Password',
        rimozione_premium: 'Segnala-Bug',
        supporto_registrazione: 'Supporto-Registrazione',
        gift_card: 'Gift-Card',
        trasferimento_vip: 'Trasferimento-VIP',
        store_altro: 'Store-Altro',
        candidature: 'Candidatura',
        partnership: 'Partnership',
        discord: 'Supporto-Discord'
    };

    const ticketType = labels[val] || 'Supporto';
    const channelName = `${ticketType}-${member.user.username}`.toLowerCase().replace(/[^a-z0-9-_]/g, '');

    const CATEGORIA_CANDIDATURE = '1540633679452438589';
    const CATEGORIA_STANDARD = '1540633601689911356';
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
            .setDescription(`Benvenuto <@${member.id}>!\n\nHai aperto un ticket per: **${ticketType.replace('-', ' ')}**.\nDescrivi il tuo problema o la tua richiesta qui sotto: lo Staff ti risponderà il prima possibile.\n\n👤 **Preso in carica da:** *Nessuno*`);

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

        if (val === 'candidature') {
            const roleMenu = new ActionRowBuilder().addComponents(
                new StringSelectMenuBuilder()
                    .setCustomId('candidature_role_menu')
                    .setPlaceholder('Seleziona il ruolo per cui ti candidi...')
                    .addOptions([
                        { label: 'Consulente', value: 'cand_consulente', emoji: '💼' },
                        { label: 'Mod', value: 'cand_mod', emoji: '⚔️' },
                        { label: 'Grafico', value: 'cand_grafico', emoji: '🎨' },
                        { label: 'Builder Customer', value: 'cand_smm', emoji: '✋' },
                        { label: 'Customer Care', value: 'cand_cc', emoji: '💬' }
                    ])
            );
            componentsArray.push(roleMenu);
        }

        await ticketChannel.send({ 
            content: `<@${member.id}> | <@&${STAFF_ROLE_ID}>`, 
            embeds: [welcomeEmbed], 
            components: componentsArray 
        });

        const replyContent = `✅ Il tuo ticket è stato aperto con successo: ${ticketChannel}`;
        if (isEdit) {
            await interaction.editReply({ content: replyContent, components: [] });
        } else {
            await interaction.editReply({ content: replyContent });
        }

    } catch (error) {
        console.error('Errore durante la creazione del ticket:', error);
        const errContent = '❌ Si è verificato un errore durante la creazione del canale.';
        if (isEdit) {
            await interaction.editReply({ content: errContent, components: [] });
        } else {
            await interaction.editReply({ content: errContent });
        }
    }
}
