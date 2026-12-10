const {
    SlashCommandBuilder,
    PermissionFlagsBits,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    ActionRowBuilder,
    EmbedBuilder,
    ButtonBuilder,
    ButtonStyle
} = require('discord.js');

// Cache temporanea per passare i dati dal comando al modale
const taskCreationCache = new Map();

// ID opzionale del canale fisso per le mansioni (lascia vuoto '' per usare il canale in cui esegui il comando)
const DEFAULT_TASKS_CHANNEL_ID = '';

module.exports = {
    data: new SlashCommandBuilder()
        .setName('assegna-mansione')
        .setDescription('Assegna una nuova mansione operativa a un membro dello staff')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addUserOption(option =>
            option
                .setName('staffer')
                .setDescription('Il membro dello staff a cui assegnare il compito')
                .setRequired(true)
        )
        .addStringOption(option =>
            option
                .setName('priorita')
                .setDescription('Livello di urgenza della mansione')
                .setRequired(true)
                .addChoices(
                    { name: '🟢 Bassa', value: '🟢 Bassa' },
                    { name: '🟡 Media', value: '🟡 Media' },
                    { name: '🔴 Alta / Urgente', value: '🔴 Alta / Urgente' }
                )
        )
        .addChannelOption(option =>
            option
                .setName('canale')
                .setDescription('Canale in cui pubblicare la mansione (opzionale)')
                .setRequired(false)
        ),

    async execute(interaction) {
        const targetUser = interaction.options.getUser('staffer');
        const priority = interaction.options.getString('priorita');
        const selectedChannel = interaction.options.getChannel('canale');

        if (targetUser.bot) {
            return interaction.reply({
                content: '❌ Non puoi assegnare una mansione a un bot.',
                ephemeral: true
            });
        }

        const targetChannelId = selectedChannel?.id || DEFAULT_TASKS_CHANNEL_ID || interaction.channelId;

        taskCreationCache.set(interaction.user.id, {
            assigneeId: targetUser.id,
            priority,
            targetChannelId
        });

        const modal = new ModalBuilder()
            .setCustomId('submit_task_modal')
            .setTitle('📋 Nuova Mansione Staff');

        const titleInput = new TextInputBuilder()
            .setCustomId('task_title')
            .setLabel('Titolo della mansione')
            .setStyle(TextInputStyle.Short)
            .setPlaceholder('Es: Configurazione bot partner / Grafica banner')
            .setRequired(true)
            .setMaxLength(100);

        const descInput = new TextInputBuilder()
            .setCustomId('task_desc')
            .setLabel('Descrizione dettagliata del compito')
            .setStyle(TextInputStyle.Paragraph)
            .setPlaceholder('Spiega nel dettaglio cosa bisogna fare...')
            .setRequired(true)
            .setMaxLength(1000);

        const deadlineInput = new TextInputBuilder()
            .setCustomId('task_deadline')
            .setLabel('Scadenza (es. Entro venerdì / 15/12/2026)')
            .setStyle(TextInputStyle.Short)
            .setPlaceholder('Nessuna scadenza specifica')
            .setRequired(false)
            .setMaxLength(50);

        modal.addComponents(
            new ActionRowBuilder().addComponents(titleInput),
            new ActionRowBuilder().addComponents(descInput),
            new ActionRowBuilder().addComponents(deadlineInput)
        );

        await interaction.showModal(modal);
    },

    async handleModalSubmit(interaction) {
        const data = taskCreationCache.get(interaction.user.id);
        if (!data) {
            return interaction.reply({
                content: '❌ Sessione scaduta. Riprova a eseguire `/assegna-mansione`.',
                ephemeral: true
            });
        }

        taskCreationCache.delete(interaction.user.id);

        const title = interaction.fields.getTextInputValue('task_title');
        const description = interaction.fields.getTextInputValue('task_desc');
        const deadline = interaction.fields.getTextInputValue('task_deadline') || 'Nessuna scadenza';

        const targetChannel = await interaction.guild.channels.fetch(data.targetChannelId).catch(() => null);
        if (!targetChannel || !targetChannel.isTextBased()) {
            return interaction.reply({
                content: '❌ Canale di destinazione non valido o non trovato.',
                ephemeral: true
            });
        }

        const embed = new EmbedBuilder()
            .setColor('#f59e0b') // Giallo = In attesa
            .setAuthor({
                name: 'GAMING RELAX • GESTIONE MANSIONI',
                iconURL: interaction.guild.iconURL({ dynamic: true }) || undefined
            })
            .setTitle(`📋 ${title}`)
            .setDescription(description)
            .addFields(
                { name: '👤 Assegnata a', value: `<@${data.assigneeId}>`, inline: true },
                { name: '📌 Stato', value: '🟡 In attesa', inline: true },
                { name: '⚡ Priorità', value: data.priority, inline: true },
                { name: '⏳ Scadenza', value: deadline, inline: true },
                { name: '🛡️ Assegnata da', value: `<@${interaction.user.id}>`, inline: true }
            )
            .setFooter({ text: `ID Assegnatario: ${data.assigneeId} | Assegnata da: ${interaction.user.id}` })
            .setTimestamp();

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`task_start_${data.assigneeId}_${interaction.user.id}`)
                .setLabel('Prendi in carico')
                .setStyle(ButtonStyle.Primary)
                .setEmoji('🚀'),
            new ButtonBuilder()
                .setCustomId(`task_done_${data.assigneeId}_${interaction.user.id}`)
                .setLabel('Completa mansione')
                .setStyle(ButtonStyle.Success)
                .setEmoji('✅')
        );

        await targetChannel.send({
            content: `🔔 <@${data.assigneeId}> hai ricevuto una nuova mansione!`,
            embeds: [embed],
            components: [row]
        });

        await interaction.reply({
            content: `✅ Mansione **${title}** assegnata con successo a <@${data.assigneeId}> in <#${targetChannel.id}>.`,
            ephemeral: true
        });
    },

    async handleButton(interaction) {
        const parts = interaction.customId.split('_');
        // formato: task_start_<assigneeId>_<creatorId> oppure task_done_<assigneeId>_<creatorId>
        const action = parts[1];
        const assigneeId = parts[2];
        const creatorId = parts[3];

        const isAssignee = interaction.user.id === assigneeId;
        const isAdmin = interaction.member.permissions.has(PermissionFlagsBits.Administrator);

        if (!isAssignee && !isAdmin) {
            return interaction.reply({
                content: '❌ Solo lo staffer assegnato (o un Amministratore) può aggiornare lo stato di questa mansione.',
                ephemeral: true
            });
        }

        const oldEmbed = interaction.message.embeds[0];
        if (!oldEmbed) return;

        if (action === 'start') {
            const updatedFields = oldEmbed.fields.map(f =>
                f.name === '📌 Stato' ? { name: '📌 Stato', value: '🔵 In lavorazione', inline: true } : f
            );

            const updatedEmbed = EmbedBuilder.from(oldEmbed)
                .setColor('#3b82f6') // Blu = In lavorazione
                .setFields(updatedFields);

            const updatedRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`task_start_${assigneeId}_${creatorId}`)
                    .setLabel('In lavorazione')
                    .setStyle(ButtonStyle.Secondary)
                    .setEmoji('🔵')
                    .setDisabled(true),
                new ButtonBuilder()
                    .setCustomId(`task_done_${assigneeId}_${creatorId}`)
                    .setLabel('Completa mansione')
                    .setStyle(ButtonStyle.Success)
                    .setEmoji('✅')
            );

            await interaction.update({
                embeds: [updatedEmbed],
                components: [updatedRow]
            });
        } else if (action === 'done') {
            const nowUnix = Math.floor(Date.now() / 1000);
            const updatedFields = oldEmbed.fields.map(f =>
                f.name === '📌 Stato' ? { name: '📌 Stato', value: `🟢 Completata (<t:${nowUnix}:R>)`, inline: true } : f
            );

            const updatedEmbed = EmbedBuilder.from(oldEmbed)
                .setColor('#22c55e') // Verde = Completata
                .setFields(updatedFields);

            const completedRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`task_start_${assigneeId}_${creatorId}`)
                    .setLabel('Prendi in carico')
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(true),
                new ButtonBuilder()
                    .setCustomId(`task_done_${assigneeId}_${creatorId}`)
                    .setLabel('Completata')
                    .setStyle(ButtonStyle.Success)
                    .setEmoji('🎉')
                    .setDisabled(true)
            );

            await interaction.update({
                content: `✅ Mansione completata da <@${interaction.user.id}>! (<@${creatorId}>)`,
                embeds: [updatedEmbed],
                components: [completedRow]
            });
        }
    }
};
