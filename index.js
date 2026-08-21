const { 
    Client, 
    GatewayIntentBits, 
    EmbedBuilder, 
    ActionRowBuilder, 
    ButtonBuilder, 
    ButtonStyle, 
    StringSelectMenuBuilder, 
    ModalBuilder, 
    TextInputBuilder, 
    TextInputStyle, 
    RoleSelectMenuBuilder, 
    ChannelSelectMenuBuilder, 
    ChannelType 
} = require('discord.js');

// Inizializzazione del client con i permessi necessari
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMessageReactions
    ]
});

// Cache locali per i flussi di configurazione
const clientReviewCache = new Map();
const reactionSetupCache = new Map();
const panelSetupCache = new Map();
const giveawaySetupCache = new Map();
const reactionEmojiMap = new Map();

client.once('ready', () => {
    console.log(`[BOT] Loggato come ${client.user.tag}!`);
});

client.on('interactionCreate', async interaction => {
    
    // -------------------------------------------------------------
    // GESTIONE SISTEMA RECENSIONI TICKET (Stelle, Modale e Invio)
    // -------------------------------------------------------------
    if (interaction.isStringSelectMenu() && interaction.customId === 'review_stars_select') {
        const selectedStars = interaction.values[0];
        
        if (clientReviewCache.has(interaction.user.id)) {
            const data = clientReviewCache.get(interaction.user.id);
            data.stars = selectedStars;
            clientReviewCache.set(interaction.user.id, data);
        } else {
            clientReviewCache.set(interaction.user.id, {
                stafferId: interaction.client.user.id,
                guildId: interaction.guildId || '',
                stars: selectedStars
            });
        }

        const oldRowSelect = interaction.message.components[0];
        const oldRowButton = interaction.message.components[1];

        const enabledButtonRow = new ActionRowBuilder().addComponents(
            ButtonBuilder.from(oldRowButton.components[0]).setDisabled(false)
        );

        await interaction.update({
            content: `⭐ Hai selezionato **${selectedStars}/5 stelle**. Ora puoi procedere con il commento sulla gestione del ticket!`,
            components: [oldRowSelect, enabledButtonRow]
        });
        return;
    }

    if (interaction.isButton() && interaction.customId === 'open_review_modal') {
        const modal = new ModalBuilder()
            .setCustomId('submit_review_modal')
            .setTitle('📝 Lascia un Commento');

        const commentInput = new TextInputBuilder()
            .setCustomId('review_comment_text')
            .setLabel('Come ti sei trovato con la gestione?')
            .setStyle(TextInputStyle.Paragraph)
            .setPlaceholder('Raccontaci la tua esperienza con lo staff e il supporto...')
            .setRequired(false)
            .setMaxLength(1000);

        modal.addComponents(new ActionRowBuilder().addComponents(commentInput));
        await interaction.showModal(modal);
        return;
    }

    if (interaction.isModalSubmit() && interaction.customId === 'submit_review_modal') {
        await interaction.deferReply({ ephemeral: true });

        const comment = interaction.fields.getTextInputValue('review_comment_text') || 'Nessun commento inserito.';
        const reviewData = clientReviewCache.get(interaction.user.id) || {
            stafferId: interaction.client.user.id,
            guildId: '',
            stars: '5'
        };

        const REVIEW_CHANNEL_ID = '1540427267077836822';
        const targetGuildId = reviewData.guildId;

        if (targetGuildId) {
            const guild = client.guilds.cache.get(targetGuildId);
            if (guild) {
                const reviewChannel = guild.channels.cache.get(REVIEW_CHANNEL_ID);
                if (reviewChannel) {
                    const starsCount = parseInt(reviewData.stars) || 5;
                    const starsString = '⭐'.repeat(starsCount);

                    const now = new Date();
                    const formattedDate = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}, ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

                    const publicReviewEmbed = new EmbedBuilder()
                        .setColor('#2b2d31')
                        .setTitle('📝 Recensione Staff')
                        .setDescription(
                            `👤 **Utente**\n<@${interaction.user.id}>\n\n` +
                            `🤵 **Staffer**\n<@${reviewData.stafferId}>\n\n` +
                            `⭐ **Stelle**\n${starsString}\n\n` +
                            `❓ **Come ti sei trovato?**\n${comment}\n\n` +
                            `_ ${formattedDate} _`
                        );

                    await reviewChannel.send({ embeds: [publicReviewEmbed] });
                }
            }
        }

        clientReviewCache.delete(interaction.user.id);

        try {
            const selectStarsDisabled = new StringSelectMenuBuilder()
                .setCustomId('review_stars_select')
                .setPlaceholder('🔒 Recensione già inviata')
                .addOptions([{ label: 'Completato', value: 'done' }])
                .setDisabled(true);

            const disabledButton = new ButtonBuilder()
                .setCustomId('open_review_modal')
                .setLabel('Recensione Inviata')
                .setStyle(ButtonStyle.Secondary)
                .setEmoji('✔️')
                .setDisabled(true);

            await interaction.message.edit({
                content: '✅ **Recensione e commento inviati con successo! Grazie mille.**',
                components: [
                    new ActionRowBuilder().addComponents(selectStarsDisabled),
                    new ActionRowBuilder().addComponents(disabledButton)
                ]
            });
        } catch (e) {}

        await interaction.editReply({ content: '🎉 La tua recensione con il commento sulla gestione è stata pubblicata con successo! Grazie.' });
        return;
    }

    // -------------------------------------------------------------
    // GESTIONE REACTION ROLES DINAMICI (Menu a tendina - Utente finale)
    // -------------------------------------------------------------
    if (interaction.isStringSelectMenu() && interaction.customId === 'rr_dynamic_menu') {
        await interaction.deferReply({ ephemeral: true });

        const member = interaction.member;
        const selectedValues = interaction.values; 
        const allMenuOptions = interaction.message.components[0].components[0].options;
        
        const added = [];
        const removed = [];

        try {
            for (const opt of allMenuOptions) {
                const roleId = opt.value.replace('rr_role_', '');
                const role = interaction.guild.roles.cache.get(roleId);
                if (!role) continue;

                const hasRole = member.roles.cache.has(roleId);
                const isSelected = selectedValues.includes(opt.value);

                if (isSelected && !hasRole) {
                    await member.roles.add(roleId);
                    added.push(role.name);
                } else if (!isSelected && hasRole) {
                    await member.roles.remove(roleId);
                    removed.push(role.name);
                }
            }

            let msg = '✅ I tuoi ruoli sono stati aggiornati!';
            if (added.length > 0) msg += `\n➕ Aggiunti: **${added.join(', ')}**`;
            if (removed.length > 0) msg += `\n➖ Rimossi: **${removed.join(', ')}**`;
            if (added.length === 0 && removed.length === 0) msg = '🔄 Nessuna modifica effettuata.';

            await interaction.editReply({ content: msg });
        } catch (error) {
            console.error('Errore gestione reaction roles dinamici:', error);
            await interaction.editReply({ content: '❌ Errore durante l\'aggiornamento dei ruoli. Verifica la gerarchia dei ruoli del bot.' });
        }
        return;
    }

    // 3. Gestione del menu a tendina del Regolamento interattivo
    if (interaction.isStringSelectMenu() && interaction.customId === 'select_regolamento') {
        const selected = interaction.values[0];

        const ruleTexts = {
            reg_gen: {
                title: "🎮 REGOLAMENTO — GAMING RELAX",
                desc: "Benvenuto su Gaming Relax.\nPer mantenere il server organizzato, sicuro e piacevole per tutti, ti chiediamo di rispettare le seguenti regole."
            }
        };

        const targetData = ruleTexts[selected] || { title: "Regolamento", desc: "Contenuto non disponibile." };
        const embed = new EmbedBuilder()
            .setColor('#2b2d31')
            .setTitle(targetData.title)
            .setDescription(targetData.desc)
            .setTimestamp();

        await interaction.reply({ embeds: [embed], ephemeral: true });
        return;
    }
     
    // 4. Command handling (Slash Commands)
    if (interaction.isChatInputCommand()) {
        const commandName = interaction.commandName;

        if (commandName === 'regolamento') {
            await interaction.deferReply({ ephemeral: true });
            await interaction.deleteReply().catch(() => {});

            const menu = new StringSelectMenuBuilder()
                .setCustomId('select_regolamento')
                .setPlaceholder('📜 Seleziona una sezione del regolamento...')
                .addOptions([
                    { label: '🎮 REGOLAMENTO — GAMING RELAX', value: 'reg_gen', description: 'Regole generali del server e della community' }
                ]);

            const embed = new EmbedBuilder()
                .setColor('#2b2d31')
                .setTitle('📖 Centro Regolamento & Informazioni — Gaming Relax')
                .setDescription('Benvenuto nel centro regolamenti ufficiale di **Gaming Relax**.');

            await interaction.channel.send({
                embeds: [embed],
                components: [new ActionRowBuilder().addComponents(menu)]
            });
        }
    }
});

// Avvio del bot leggendo il token da Render
client.login(process.env.TOKEN);
