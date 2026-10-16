const { ChannelType, PermissionFlagsBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, UserSelectMenuBuilder, ModalBuilder, TextInputBuilder, TextInputStyle } = require('discord.js');

// Mappa per memorizzare i dati delle stanze: key = vocalChannelId, value = { ownerId, isPublic, userLimit }
const activePrivateRooms = new Map();

// ID del canale vocale generatore
const CREATOR_CHANNEL_ID = '1560154445445074994';

// ID della categoria in cui verranno creati i canali vocali temporanei
const TEMP_VC_CATEGORY_ID = '1560161153512906833'; 

// Funzione per generare l'embed dinamico del pannello
function generateControlPanel(guild, ownerId, isPublic, userLimit) {
    const limitText = userLimit === 0 ? 'Illimitati' : `${userLimit} Posti`;
    const statusText = isPublic ? '🔓 Pubblica (Tutti possono entrare)' : '🔒 Privata (Solo su invito)';

    return new EmbedBuilder()
        .setColor('#8A2BE2')
        .setTitle('🎙️ | Pannello di Controllo Stanza Vocale')
        .setDescription(
            `Benvenuto nella tua stanza privata, <@${ownerId}>!\n\n` +
            `Gestisci ogni dettaglio della tua vocale in tempo reale utilizzando i pulsanti interattivi sottostanti.`
        )
        .addFields(
            { name: '🛡️ Stato Attuale', value: statusText, inline: true },
            { name: '👥 Limite Posti', value: limitText, inline: true }
        )
        .setFooter({ text: 'Gaming Relax • Voice Management System', iconURL: guild.iconURL() || null })
        .setTimestamp();
}

// Funzione per generare i componenti dinamici dei pulsanti
function generateControlRows(vcId, isPublic) {
    const lockLabel = isPublic ? 'Rendi Privata' : 'Rendi Pubblica';
    const lockStyle = isPublic ? ButtonStyle.Danger : ButtonStyle.Success;

    const row1 = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`vc_invite_${vcId}`).setLabel('Invita Utente').setStyle(ButtonStyle.Primary).setEmoji('➕'),
        new ButtonBuilder().setCustomId(`vc_kick_${vcId}`).setLabel('Espelli Utente').setStyle(ButtonStyle.Secondary).setEmoji('👢'),
        new ButtonBuilder().setCustomId(`vc_lock_${vcId}`).setLabel(lockLabel).setStyle(lockStyle).setEmoji('🔒')
    );

    const row2 = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`vc_limit_${vcId}`).setLabel('Cambia Posti').setStyle(ButtonStyle.Secondary).setEmoji('👥'),
        new ButtonBuilder().setCustomId(`vc_name_${vcId}`).setLabel('Rinomina Stanza').setStyle(ButtonStyle.Secondary).setEmoji('✏️')
    );

    return [row1, row2];
}

module.exports = {
    activePrivateRooms,
    CREATOR_CHANNEL_ID,

    async handleVoiceState(oldState, newState, client) {
        const member = newState.member;
        const guild = newState.guild;

        // Utente entra nel canale generatore
        if (newState.channelId === CREATOR_CHANNEL_ID) {
            try {
                const parentCategory = TEMP_VC_CATEGORY_ID || newState.channel.parentId;

                // Crea il canale vocale privato (con chat integrata)
                const voiceChannel = await guild.channels.create({
                    name: `🔒 Stanza di ${member.user.username}`,
                    type: ChannelType.GuildVoice,
                    parent: parentCategory,
                    userLimit: 5,
                    permissionOverwrites: [
                        { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
                        { id: member.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect, PermissionFlagsBits.Speak, PermissionFlagsBits.ManageChannels] }
                    ]
                });

                // Sposta l'utente nel suo nuovo canale vocale
                await member.voice.setChannel(voiceChannel);

                // Salva i dati iniziali nella mappa (Privata di default, limite a 5)
                activePrivateRooms.set(voiceChannel.id, {
                    ownerId: member.id,
                    isPublic: false,
                    userLimit: 5
                });

                const embed = generateControlPanel(guild, member.id, false, 5);
                const rows = generateControlRows(voiceChannel.id, false);

                // Invia il pannello direttamente nella chat integrata della vocale
                await voiceChannel.send({
                    content: `<@${member.id}>`,
                    embeds: [embed],
                    components: rows
                });

            } catch (err) {
                console.error('Errore nella creazione della stanza vocale temporanea:', err);
            }
        }

        // Controllo svuotamento stanze
        if (oldState.channel && activePrivateRooms.has(oldState.channelId)) {
            const channel = oldState.channel;

            if (channel.members.size === 0) {
                setTimeout(async () => {
                    try {
                        const freshChannel = guild.channels.cache.get(oldState.channelId);
                        if (freshChannel && freshChannel.members.size === 0) {
                            activePrivateRooms.delete(oldState.channelId);
                            await freshChannel.delete().catch(() => {});
                        }
                    } catch (e) {}
                }, 5000);
            }
        }
    },

    async handleButtonOrMenu(interaction) {
        if (!interaction.isButton() && !interaction.isUserSelectMenu() && !interaction.isModalSubmit()) return;
        
        const customId = interaction.customId;

        // 1. Gestione dei pulsanti
        if (interaction.isButton()) {
            if (!customId.startsWith('vc_')) return;

            const parts = customId.split('_');
            const action = parts[1];
            const vcId = parts[2];

            const roomData = activePrivateRooms.get(vcId);
            if (!roomData) {
                return interaction.reply({ content: '❌ Questa stanza non è più attiva o è stata chiusa.', ephemeral: true });
            }

            if (roomData.ownerId !== interaction.user.id) {
                return interaction.reply({ content: '❌ Solo il creatore della stanza può utilizzare questi comandi di gestione!', ephemeral: true });
            }

            const guild = interaction.guild;
            const vc = guild.channels.cache.get(vcId);

            if (action === 'lock') {
                roomData.isPublic = !roomData.isPublic;

                if (roomData.isPublic) {
                    await vc.permissionOverwrites.edit(guild.id, { Connect: true });
                } else {
                    await vc.permissionOverwrites.edit(guild.id, { Connect: null });
                }

                const updatedEmbed = generateControlPanel(guild, roomData.ownerId, roomData.isPublic, roomData.userLimit);
                const updatedRows = generateControlRows(vcId, roomData.isPublic);

                await interaction.update({ embeds: [updatedEmbed], components: updatedRows });
            }
            else if (action === 'invite') {
                const userSelect = new UserSelectMenuBuilder()
                    .setCustomId(`vc_select_invite_${vcId}`)
                    .setPlaceholder('Seleziona l\'utente da far entrare...')
                    .setMinValues(1)
                    .setMaxValues(1);

                await interaction.reply({
                    content: '➕ **Seleziona l\'utente che desideri autorizzare nella tua stanza:**',
                    components: [new ActionRowBuilder().addComponents(userSelect)],
                    ephemeral: true
                });
            }
            else if (action === 'kick') {
                const userSelect = new UserSelectMenuBuilder()
                    .setCustomId(`vc_select_kick_${vcId}`)
                    .setPlaceholder('Seleziona l\'utente da espellere...')
                    .setMinValues(1)
                    .setMaxValues(1);

                await interaction.reply({
                    content: '👢 **Seleziona l\'utente da rimuovere dalla tua stanza:**',
                    components: [new ActionRowBuilder().addComponents(userSelect)],
                    ephemeral: true
                });
            }
            else if (action === 'limit') {
                // Apre il modale per inserire manualmente il numero di posti
                const modal = new ModalBuilder()
                    .setCustomId(`vc_modal_limit_${vcId}`)
                    .setTitle('👥 Imposta Limite Posti');

                const limitInput = new TextInputBuilder()
                    .setCustomId('limit_number_input')
                    .setLabel('Numero massimo di utenti (0 = illimitati)')
                    .setStyle(TextInputStyle.Short)
                    .setPlaceholder('Es: 5')
                    .setRequired(true)
                    .setMaxLength(2);

                modal.addComponents(new ActionRowBuilder().addComponents(limitInput));
                await interaction.showModal(modal);
            }
            else if (action === 'name') {
                await interaction.reply({ 
                    content: '✏️ Per rinominare la stanza, puoi cliccare con il tasto destro sul canale vocale e selezionare **Modifica Canale**.', 
                    ephemeral: true 
                });
            }
        }

        // 2. Gestione dei menu a tendina per la selezione utente (Invito / Espulsione)
        if (interaction.isUserSelectMenu()) {
            if (!customId.startsWith('vc_select_')) return;

            const parts = customId.split('_');
            const subAction = parts[2]; // 'invite' o 'kick'
            const vcId = parts[3];

            const roomData = activePrivateRooms.get(vcId);
            if (!roomData) {
                return interaction.reply({ content: '❌ Questa stanza non è più attiva.', ephemeral: true });
            }

            const targetUserId = interaction.values[0];
            const guild = interaction.guild;
            const vc = guild.channels.cache.get(vcId);

            if (!vc) {
                return interaction.reply({ content: '❌ Canale vocale non trovato.', ephemeral: true });
            }

            if (subAction === 'invite') {
                await vc.permissionOverwrites.edit(targetUserId, {
                    ViewChannel: true,
                    Connect: true,
                    Speak: true
                });

                await interaction.update({
                    content: `✅ L'utente <@${targetUserId}> è stato **autorizzato** ad entrare nella tua stanza!`,
                    components: []
                });
            } 
            else if (subAction === 'kick') {
                await vc.permissionOverwrites.delete(targetUserId).catch(() => {});
                
                const targetMember = await guild.members.fetch(targetUserId).catch(() => null);
                if (targetMember && targetMember.voice.channelId === vcId) {
                    await targetMember.voice.disconnect().catch(() => {});
                }

                await interaction.update({
                    content: `👢 L'utente <@${targetUserId}> è stato **rimosso ed espulso** dalla tua stanza.`,
                    components: []
                });
            }
        }

        // 3. Gestione del Modale per il limite posti inserito a mano
        if (interaction.isModalSubmit()) {
            if (!customId.startsWith('vc_modal_limit_')) return;

            const vcId = customId.replace('vc_modal_limit_', '');
            const roomData = activePrivateRooms.get(vcId);

            if (!roomData) {
                return interaction.reply({ content: '❌ Questa stanza non è più attiva.', ephemeral: true });
            }

            const rawValue = interaction.fields.getTextInputValue('limit_number_input');
            const newLimit = parseInt(rawValue, 10);

            if (isNaN(newLimit) || newLimit < 0 || newLimit > 99) {
                return interaction.reply({ content: '❌ Inserisci un numero valido compreso tra `0` e `99`.', ephemeral: true });
            }

            roomData.userLimit = newLimit;

            const guild = interaction.guild;
            const vc = guild.channels.cache.get(vcId);
            if (vc) {
                await vc.setUserLimit(newLimit);
            }

            await interaction.deferUpdate();

            // Aggiorna il pannello originale nella chat della vocale in tempo reale
            try {
                const messages = await vc.messages.fetch({ limit: 10 });
                const panelMessage = messages.find(m => m.embeds.length > 0 && m.embeds[0].title?.includes('Pannello di Controllo Stanza Vocale'));

                if (panelMessage) {
                    const updatedEmbed = generateControlPanel(guild, roomData.ownerId, roomData.isPublic, roomData.userLimit);
                    const updatedRows = generateControlRows(vcId, roomData.isPublic);
                    await panelMessage.edit({ embeds: [updatedEmbed], components: updatedRows });
                }
            } catch (e) {}
        }
    }
};
