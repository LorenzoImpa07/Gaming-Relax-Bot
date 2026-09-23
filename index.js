const { Client, GatewayIntentBits, Partials, REST, Routes, SlashCommandBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder, ChannelSelectMenuBuilder, ChannelType, EmbedBuilder, AttachmentBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits } = require('discord.js');
const fs = require('fs');
const http = require('http');
const path = require('path');

// -------------------------------------------------------------
// SERVER HTTP (Keep-Alive per Web Service su Render)
// -------------------------------------------------------------
http.createServer((req, res) => {
    res.write("Bot Gaming Relax online!");
    res.end();
}).listen(process.env.PORT || 3000);

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers
    ],
    partials: [Partials.Channel]
});

// Import handlers & commands
const ticketHandler = require('./events/ticketHandler');
const ticketButtons = require('./events/ticketButtons');
const guildMemberAdd = require('./events/guildMemberAdd'); 
const setupCommand = require('./commands/setup-ticket');
const moderationCommands = require('./commands/moderation-commands');
const ticketManageCommand = require('./commands/ticket-manage');
const socialConfigCommand = require('./commands/social-config');
const setupStoreCommand = require('./commands/setup-store');
const customModeration = require('./events/customModeration'); // Importa la moderazione custom

// Mappe temporanee per memorizzare i dati dei pannelli e delle recensioni
const panelSetupCache = new Map();
const giveawaySetupCache = new Map();
global.clientReviewCache = new Map(); // Cache globale per le recensioni dei ticket

// -------------------------------------------------------------
// GESTIONE CONFIGURAZIONE & NOTIFICHE VIDEO SOCIAL
// -------------------------------------------------------------
const configPath = path.join(__dirname, 'config.json');

function loadConfig() {
    if (fs.existsSync(configPath)) {
        try {
            return JSON.parse(fs.readFileSync(configPath, 'utf8'));
        } catch (error) {
            console.error('Errore nella lettura del file config.json:', error);
        }
    }
    return {};
}

async function sendVideoNotification(client, platform, videoData) {
    const config = loadConfig();
    const socialConfig = config.socials?.[platform];
    if (!socialConfig) return;

    const channel = await client.channels.fetch(socialConfig.channelId).catch(() => null);
    if (!channel) return;

    const roleId = '1540361370149724240';

    const platformInfo = {
        tiktok: { name: 'TikTok', color: '#000000', emoji: '🎬' },
        instagram: { name: 'Instagram', color: '#E1306C', emoji: '📸' },
        youtube: { name: 'YouTube', color: '#FF0000', emoji: '▶️' }
    };

    const currentPlatform = platformInfo[platform] || { name: 'Social', color: '#2b2d31', emoji: '🚀' };

    const embed = new EmbedBuilder()
        .setColor(currentPlatform.color)
        .setTitle(`${currentPlatform.emoji} Nuovo video su ${currentPlatform.name}!`)
        .setDescription(`**${videoData.title}**\n\nUn nuovo contenuto è appena stato pubblicato. Corri a vederlo!`)
        .setAuthor({
            name: "Gaming Relax",
            iconURL: "https://raw.githubusercontent.com/tuo-repo/Gaming-Relax-Bot-main/main/benvenuto.jpg"
        })
        .addFields(
            { name: '🔗 Link diretto', value: `[Guarda il video su ${currentPlatform.name}](${videoData.url})` }
        )
        .setTimestamp()
        .setFooter({ text: 'Gaming Relax • Video Notifications', iconURL: client.user.displayAvatarURL() });

    if (videoData.thumbnail) {
        embed.setImage(videoData.thumbnail);
    }

    const button = new ButtonBuilder()
        .setLabel(`Guarda su ${currentPlatform.name}`)
        .setStyle(ButtonStyle.Link)
        .setURL(videoData.url);

    const row = new ActionRowBuilder().addComponents(button);

    await channel.send({
        content: `<@&${roleId}> È uscito un nuovo video!`,
        embeds: [embed],
        components: [row]
    });
}

module.exports = { sendVideoNotification };

client.on('messageCreate', async message => {
    await customModeration.handleMessage(message);
});

client.on('guildMemberAdd', async member => {
    await guildMemberAdd.execute(member);
});

client.on('interactionCreate', async interaction => {
    
    // GESTIONE AUTO RUOLI CON PULSANTI
    if (interaction.isButton() && interaction.customId.startsWith('role_')) {
        await interaction.deferReply({ ephemeral: true });

        const roleId = interaction.customId.replace('role_', '');
        const member = interaction.member;
        const role = interaction.guild.roles.cache.get(roleId);

        if (!role) {
            return interaction.editReply({ content: '❌ Errore: Il ruolo selezionato non esiste o è stato eliminato dal server.' });
        }

        try {
            if (member.roles.cache.has(roleId)) {
                await member.roles.remove(roleId);
                await interaction.editReply({ content: `✅ Ti è stato **rimosso** il ruolo: **${role.name}**` });
            } else {
                await member.roles.add(roleId);
                await interaction.editReply({ content: `🎉 Ti è stato **assegnato** il ruolo: **${role.name}**` });
            }
        } catch (error) {
            console.error('Errore nella gestione dei ruoli automatici:', error);
            await interaction.editReply({ content: '❌ Si è verificato un errore.' });
        }
        return;
    }

    // GESTIONE PULSANTE "SEGNA COME COMPLETATE" (Mansioni)
    if (interaction.isButton() && interaction.customId === 'complete_mansione') {
        const message = interaction.message;
        const oldEmbed = message.embeds[0];
        if (!oldEmbed) return;

        const stafferMention = `<@${interaction.user.id}>`;
        let description = oldEmbed.description;

        if (description.includes(stafferMention)) {
            return interaction.reply({
                content: '⚠️ Hai già registrato il completamento per questo pannello!',
                ephemeral: true
            });
        }

        if (description.includes('_Nessuno finora_')) {
            description = description.replace('_Nessuno finora_', stafferMention);
        } else {
            description += `\n${stafferMention}`;
        }

        const updatedEmbed = EmbedBuilder.from(oldEmbed)
            .setDescription(description);

        await message.edit({ embeds: [updatedEmbed] }).catch(() => {});

        await customModeration.logStaffAction(
            interaction.guild,
            interaction.user,
            'MANSIONI COMPLETATE',
            interaction.user,
            `Ha completato le mansioni: "${oldEmbed.title}"`
        );

        await interaction.reply({
            content: '🎉 Ottimo lavoro! La tua assegnazione delle mansioni è stata registrata con successo.',
            ephemeral: true
        });
        return;
    }

    // PRENOTAZIONI CONSULENZE PC & TICKET & RECENSIONI
    if (interaction.isButton() && interaction.customId === 'open_booking_modal') {
        const modal = new ModalBuilder()
            .setCustomId('submit_booking_modal')
            .setTitle('📅 Modulo Prenotazione Consulenza');

        const dateInput = new TextInputBuilder().setCustomId('booking_date').setLabel('Data desiderata (es. 25/08/2026)').setStyle(TextInputStyle.Short).setPlaceholder('GG/MM/AAAA').setRequired(true).setMaxLength(20);
        const timeInput = new TextInputBuilder().setCustomId('booking_time').setLabel('Orario desiderato (es. 16:30)').setStyle(TextInputStyle.Short).setPlaceholder('HH:MM').setRequired(true).setMaxLength(10);
        const detailsInput = new TextInputBuilder().setCustomId('booking_details').setLabel('Budget / Info sulla Build o Problema').setStyle(TextInputStyle.Paragraph).setPlaceholder('Descrivi brevemente cosa ti serve...').setRequired(true).setMaxLength(1000);

        modal.addComponents(new ActionRowBuilder().addComponents(dateInput), new ActionRowBuilder().addComponents(timeInput), new ActionRowBuilder().addComponents(detailsInput));
        await interaction.showModal(modal);
        return;
    }

    if (interaction.isModalSubmit() && interaction.customId === 'submit_booking_modal') {
        await interaction.deferReply({ ephemeral: true });
        const date = interaction.fields.getTextInputValue('booking_date');
        const time = interaction.fields.getTextInputValue('booking_time');
        const details = interaction.fields.getTextInputValue('booking_details');

        const STAFF_BOOKING_CHANNEL_ID = '1552403239834484847';
        const staffChannel = interaction.guild.channels.cache.get(STAFF_BOOKING_CHANNEL_ID);

        const staffEmbed = new EmbedBuilder()
            .setColor('#5865F2')
            .setTitle('📥 Nuova Richiesta di Consulenza PC')
            .setDescription(`👤 **Utente:** <@${interaction.user.id}>\n📅 **Data:** ${date}\n⏰ **Orario:** ${time}\n\n📋 **Dettagli:**\n${details}`)
            .setTimestamp();

        const staffRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId(`accept_booking_${interaction.user.id}`).setLabel('Accetta').setStyle(ButtonStyle.Success).setEmoji('✅'),
            new ButtonBuilder().setCustomId(`reschedule_booking_${interaction.user.id}`).setLabel('Stabilisci Orario').setStyle(ButtonStyle.Primary).setEmoji('🕒')
        );

        if (staffChannel) await staffChannel.send({ embeds: [staffEmbed], components: [staffRow] });
        await interaction.editReply({ content: '✅ Richiesta di prenotazione inviata con successo allo staff!' });
        return;
    }

    if (interaction.isButton() && interaction.customId.startsWith('accept_booking_')) {
        const targetUserId = interaction.customId.replace('accept_booking_', '');
        await interaction.deferUpdate();
        const oldEmbed = interaction.message.embeds[0];
        const updatedEmbed = EmbedBuilder.from(oldEmbed).setColor('#57f287').setTitle('✅ Consulenza Accettata').addFields({ name: 'Stato', value: `Accettato da <@${interaction.user.id}>` });
        const disabledRow = new ActionRowBuilder().addComponents(
            ButtonBuilder.from(interaction.message.components[0].components[0]).setDisabled(true).setStyle(ButtonStyle.Secondary),
            ButtonBuilder.from(interaction.message.components[0].components[1]).setDisabled(true)
        );
        await interaction.message.edit({ embeds: [updatedEmbed], components: [disabledRow] });
        try {
            const targetUser = await client.users.fetch(targetUserId);
            await targetUser.send(`🎉 **Gaming Relax | Prenotazione Confermata!**\nIl tuo appuntamento per la consulenza PC è stato accettato dallo staff.`);
        } catch (err) {}
        return;
    }

    if (interaction.isButton() && interaction.customId.startsWith('reschedule_booking_')) {
        const targetUserId = interaction.customId.replace('reschedule_booking_', '');
        const modal = new ModalBuilder().setCustomId(`submit_reschedule_${targetUserId}`).setTitle('🕒 Proponi Nuovo Orario');
        const newTimeInput = new TextInputBuilder().setCustomId('new_time_text').setLabel('Nuovo orario / data').setStyle(TextInputStyle.Short).setPlaceholder('Es: Domani alle 17:00').setRequired(true);
        modal.addComponents(new ActionRowBuilder().addComponents(newTimeInput));
        await interaction.showModal(modal);
        return;
    }

    if (interaction.isModalSubmit() && interaction.customId.startsWith('submit_reschedule_')) {
        const targetUserId = interaction.customId.replace('submit_reschedule_', '');
        const customMessage = interaction.fields.getTextInputValue('new_time_text');
        await interaction.deferReply({ ephemeral: true });
        try {
            const targetUser = await client.users.fetch(targetUserId);
            await targetUser.send(`🕒 **Gaming Relax | Aggiornamento Prenotazione**\nLo staff propone questo orario:\n> *"${customMessage}"*`);
        } catch (err) {}
        await interaction.editReply({ content: '✅ Nuovo orario inviato all\'utente tramite DM!' });
        return;
    }

    // GESTIONE RECENSIONI E TICKET
    if (interaction.isStringSelectMenu() && interaction.customId === 'review_stars_select') {
        const selectedStars = interaction.values[0];
        if (clientReviewCache.has(interaction.user.id)) {
            clientReviewCache.get(interaction.user.id).stars = selectedStars;
        } else {
            clientReviewCache.set(interaction.user.id, { stafferId: interaction.client.user.id, guildId: interaction.guildId || '', stars: selectedStars });
        }
        const oldRowSelect = interaction.message.components[0];
        const oldRowButton = interaction.message.components[1];
        const enabledButtonRow = new ActionRowBuilder().addComponents(ButtonBuilder.from(oldRowButton.components[0]).setDisabled(false));
        await interaction.update({ content: `⭐ Selezionato **${selectedStars}/5 stelle**. Procedi con il commento!`, components: [oldRowSelect, enabledButtonRow] });
        return;
    }

    if (interaction.isButton() && interaction.customId === 'open_review_modal') {
        const modal = new ModalBuilder().setCustomId('submit_review_modal').setTitle('📝 Lascia un Commento');
        const commentInput = new TextInputBuilder().setCustomId('review_comment_text').setLabel('Come ti sei trovato con la gestione?').setStyle(TextInputStyle.Paragraph).setRequired(false);
        modal.addComponents(new ActionRowBuilder().addComponents(commentInput));
        await interaction.showModal(modal);
        return;
    }

    if (interaction.isModalSubmit() && interaction.customId === 'submit_review_modal') {
        await interaction.deferReply({ ephemeral: true });
        const comment = interaction.fields.getTextInputValue('review_comment_text') || 'Nessun commento.';
        const reviewData = clientReviewCache.get(interaction.user.id) || { stafferId: interaction.client.user.id, guildId: '', stars: '5' };
        const REVIEW_CHANNEL_ID = '1540427267077836822';
        const guild = client.guilds.cache.get(reviewData.guildId);
        if (guild) {
            const reviewChannel = guild.channels.cache.get(REVIEW_CHANNEL_ID);
            if (reviewChannel) {
                const starsString = '⭐'.repeat(parseInt(reviewData.stars) || 5);
                const embed = new EmbedBuilder().setColor('#2b2d31').setTitle('📝 Recensione Staff').setDescription(`👤 <@${interaction.user.id}>\n🤵 <@${reviewData.stafferId}>\n${starsString}\n\n${comment}`);
                await reviewChannel.send({ embeds: [embed] });
            }
        }
        clientReviewCache.delete(interaction.user.id);
        await interaction.editReply({ content: '🎉 Recensione pubblicata con successo!' });
        return;
    }

    if (interaction.isButton() || (interaction.isStringSelectMenu() && interaction.customId !== 'ticket_main_menu' && interaction.customId !== 'select_panel_channel' && interaction.customId !== 'select_regolamento' && interaction.customId !== 'select_giveaway_channel' && interaction.customId !== 'select_faq')) {
        if (interaction.isButton() && (interaction.customId === 'join_giveaway' || interaction.customId === 'show_participants' || interaction.customId === 'complete_mansione')) {
            return;
        } else {
            await ticketButtons.execute(interaction);
            return;
        }
    }

    if (interaction.isStringSelectMenu() && interaction.customId === 'ticket_main_menu') {
        await ticketHandler.execute(interaction);
        return;
    }

    if (interaction.isStringSelectMenu() && interaction.customId === 'select_regolamento') {
        return;
    }

    if (interaction.isStringSelectMenu() && interaction.customId === 'select_faq') {
        return;
    }

    // COMANDI SLASH
    if (interaction.isChatInputCommand()) {
        const commandName = interaction.commandName;

        const advancedModCommands = ['ban', 'unban', 'kick', 'timeout', 'untimeout', 'purge', 'userinfo'];
        if (advancedModCommands.includes(commandName)) {
            await moderationCommands.execute(interaction);
            return;
        }

        if (commandName === 'warn') {
            const targetMember = interaction.options.getMember('utente');
            const reason = interaction.options.getString('motivo') || 'Nessun motivo specificato';
            await customModeration.handleWarning(interaction, targetMember, reason);
            return;
        }

        if (commandName === 'unwarn') {
            const targetMember = interaction.options.getMember('utente');
            await customModeration.handleUnwarn(interaction, targetMember);
            return;
        }

        if (commandName === 'ticket') await ticketManageCommand.execute(interaction);
        else if (commandName === 'social-config') await socialConfigCommand.execute(interaction);
        else if (commandName === 'setup-store') await setupStoreCommand.execute(interaction);
        else if (commandName === 'setup-ticket') await setupCommand.execute(interaction);
        else if (commandName === 'setup-giveaway') {
            const setupGw = require('./commands/setup-giveaway');
            await setupGw.execute(interaction);
        }
        else if (commandName === 'mansioni') {
            const titolo = interaction.options.getString('titolo');
            const elenco = interaction.options.getString('elenco');
            const assegnatoA = interaction.options.getMember('staffer');

            const STAFF_MANSIONI_CHANNEL_ID = '1552403239834484847';
            const STAFF_ROLE_ID = '1540464907433156769';
            const channel = interaction.guild.channels.cache.get(STAFF_MANSIONI_CHANNEL_ID) || interaction.channel;

            const targetMention = assegnatoA ? `<@${assegnatoA.id}>` : `<@&${STAFF_ROLE_ID}> (Tutto lo staff)`;

            const embed = new EmbedBuilder()
                .setColor('#5865F2')
                .setTitle(`📋 | ${titolo}`)
                .setDescription(
                    `👤 **Assegnate da:** <@${interaction.user.id}>\n` +
                    `🎯 **Assegnato a:** ${targetMention}\n\n` +
                    `📌 **Elenco Attività / Mansioni:**\n${elenco}\n\n` +
                    `═══════════════════════════\n` +
                    `👥 **Staff che ha completato:**\n_Nessuno finora_`
                )
                .setFooter({ text: 'Gaming Relax | Gestione Mansioni Staff' })
                .setTimestamp();

            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('complete_mansione')
                    .setLabel('Segna come Completate')
                    .setStyle(ButtonStyle.Success)
                    .setEmoji('✅')
            );

            await channel.send({
                content: assegnatoA ? `<@${assegnatoA.id}> 🔔 Ti è stata assegnata una nuova mansione!` : `<@&${STAFF_ROLE_ID}> 🔔 Nuove mansioni pubblicate!`,
                embeds: [embed],
                components: [row]
            });

            await customModeration.logStaffAction(
                interaction.guild, 
                interaction.user, 
                'NUOVE MANSIONI', 
                interaction.client.user, 
                `Pubblicate le mansioni: "${titolo}"`
            );

            await interaction.reply({
                content: `✅ Pannello delle mansioni pubblicato con successo in <#${channel.id}>!`,
                ephemeral: true
            });
        }
        else if (commandName === 'setup-consulenze') {
            await interaction.deferReply({ ephemeral: true });
            await interaction.deleteReply().catch(() => {});

            const embed = new EmbedBuilder()
                .setColor('#2b2d31')
                .setTitle('🖥️ | PRENOTAZIONE CONSULENZA & BUILD PC')
                .setDescription("Servizio consulenza hardware e build PC. Clicca sotto per prenotare.")
                .setFooter({ text: 'Gaming Relax' });

            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('open_booking_modal').setLabel('Prenota').setStyle(ButtonStyle.Success).setEmoji('📅')
            );
            await interaction.channel.send({ embeds: [embed], components: [row] });
        }
        else if (commandName === 'annunci') {
            const modal = new ModalBuilder().setCustomId('setup_panel_modal_annunci').setTitle('📢 Crea Annuncio');
            modal.addComponents(
                new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('panel_title').setLabel('Titolo').setStyle(TextInputStyle.Short).setRequired(true)),
                new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('panel_message').setLabel('Testo').setStyle(TextInputStyle.Paragraph).setRequired(true))
            );
            await interaction.showModal(modal);
        }
        else if (commandName === 'regolamento') {
            await interaction.deferReply({ ephemeral: true });
            await interaction.deleteReply().catch(() => {});
            const menu = new StringSelectMenuBuilder().setCustomId('select_regolamento').setPlaceholder('📜 Seleziona una sezione...')
                .addOptions([
                    { label: '🎮 REGOLAMENTO — GAMING RELAX', value: 'reg_gen' },
                    { label: '🛒 REGOLAMENTO STORE', value: 'reg_store' },
                    { label: '🎨 ORDINI & PERSONALIZZAZIONI', value: 'reg_custom' }
                ]);
            await interaction.channel.send({ embeds: [new EmbedBuilder().setTitle('📖 Centro Regolamento').setDescription('Seleziona dal menu sotto:')], components: [new ActionRowBuilder().addComponents(menu)] });
        }
    }
});

client.once('ready', async () => {
    console.log(`Bot online come ${client.user.tag}!`);
    const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);
    await rest.put(Routes.applicationCommands(client.user.id), {
        body: [
            ticketManageCommand.data.toJSON(),
            socialConfigCommand.data.toJSON(),
            setupStoreCommand.data.toJSON(),
            new SlashCommandBuilder().setName('setup-ticket').setDescription('Invia il pannello dei ticket'),
            new SlashCommandBuilder().setName('setup-giveaway').setDescription('Crea un giveaway'),
            new SlashCommandBuilder().setName('setup-reaction-roles').setDescription('Ruoli con pulsanti'),
            new SlashCommandBuilder().setName('setup-consulenze').setDescription('Pannello consulenze PC'),
            new SlashCommandBuilder().setName('annunci').setDescription('Crea annuncio'),
            new SlashCommandBuilder().setName('regolamento').setDescription('Invia regolamento'),
            new SlashCommandBuilder().setName('faq').setDescription('Visualizza le FAQ'),
            new SlashCommandBuilder()
                .setName('mansioni')
                .setDescription('Assegna mansioni o quest giornaliere')
                .addStringOption(o => o.setName('titolo').setDescription('Titolo del giorno').setRequired(true))
                .addStringOption(o => o.setName('elenco').setDescription('Elenco dei compiti').setRequired(true))
                .addUserOption(o => o.setName('staffer').setDescription('Assegna a uno specifico membro dello staff (opzionale)').setRequired(false))
                .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
            new SlashCommandBuilder()
                .setName('warn')
                .setDescription('Warn utente')
                .addUserOption(o => o.setName('utente').setDescription('Utente da ammonire').setRequired(true))
                .addStringOption(o => o.setName('motivo').setDescription('Motivo dell\'avvertimento').setRequired(false)),
            new SlashCommandBuilder()
                .setName('unwarn')
                .setDescription('Rimuovi warn')
                .addUserOption(o => o.setName('utente').setDescription('Utente a cui rimuovere il warn').setRequired(true)),
            ...moderationCommands.data.map(cmd => cmd.toJSON())
        ]
    });
});

client.login(process.env.DISCORD_TOKEN);
