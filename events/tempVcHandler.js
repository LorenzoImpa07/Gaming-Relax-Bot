const { ChannelType, PermissionFlagsBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, UserSelectMenuBuilder } = require('cii') // Discord.js nativo sotto
const { ChannelType, PermissionFlagsBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

// Mappa per memorizzare i dati delle stanze: key = vocalChannelId, value = { ownerId, textChannelId }
const activePrivateRooms = new Map();

// ID del canale vocale che fa da generatore (MODIFICALO con l'ID del tuo canale "Crea Stanza")
const CREATOR_CHANNEL_ID = 'INSERISCI_QUI_ID_DEL_CANALE_VOCALE_CREATORE';

module.exports = {
    activePrivateRooms,
    CREATOR_CHANNEL_ID,

    async handleVoiceState(oldState, newState, client) {
        const member = newState.member;
        const guild = newState.guild;

        // Utente entra nel canale generatore
        if (newState.channelId === CREATOR_CHANNEL_ID) {
            try {
                // Trova la categoria in cui creare la stanza (opzionale, usa la stessa del generatore)
                const parentCategory = newState.channel.parentId;

                // Crea il canale vocale privato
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

                // Crea il canale testuale privato associato (visibile solo al proprietario)
                const textChannel = await guild.channels.create({
                    name: `💬│stanza-${member.user.username}`.toLowerCase().replace(/[^a-z0-9-_]/g, ''),
                    type: ChannelType.GuildText,
                    parent: parentCategory,
                    permissionOverwrites: [
                        { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
                        { id: member.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] }
                    ]
                });

                // Sposta l'utente nel suo nuovo canale vocale
                await member.voice.setChannel(voiceChannel);

                // Salva nella mappa
                activePrivateRooms.set(voiceChannel.id, {
                    ownerId: member.id,
                    textChannelId: textChannel.id
                });

                // Invia il pannello di controllo nella chat testuale della stanza (stile secondo screenshot)
                const embed = new EmbedBuilder()
                    .setColor('#2b2d31')
                    .setTitle('🔐 La tua stanza')
                    .setDescription(
                        `<@${member.id}>, questa stanza è tua ed è **privata**: entra solo chi fai entrare tu.\n\n` +
                        'Usa i bottoni qui sotto per gestirla. Quando resta vuota per qualche minuto viene chiusa.'
                    );

                const row1 = new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId(`vc_invite_${voiceChannel.id}`).setLabel('Invita').setStyle(ButtonStyle.Success).setEmoji('➕'),
                    new ButtonBuilder().setCustomId(`vc_kick_${voiceChannel.id}`).setLabel('Espelli').setStyle(ButtonStyle.Danger).setEmoji('👢')
                );

                const row2 = new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId(`vc_lock_${voiceChannel.id}`).setLabel('Pubblica o privata').setStyle(ButtonStyle.Secondary).setEmoji('🔒'),
                    new ButtonBuilder().setCustomId(`vc_limit_${voiceChannel.id}`).setLabel('Posti').setStyle(ButtonStyle.Secondary).setEmoji('👥')
                );

                await textChannel.send({
                    content: `<@${member.id}> Benvenuto nella tua stanza privata!`,
                    embeds: [embed],
                    components: [row1, row2]
                });

            } catch (err) {
                console.error('Errore nella creazione della stanza vocale temporanea:', err);
            }
        }

        // Controllo svuotamento stanze (quando un utente esce da una stanza privata)
        if (oldState.channel && activePrivateRooms.has(oldState.channelId)) {
            const roomData = activePrivateRooms.get(oldState.channelId);
            const channel = oldState.channel;

            // Se il canale vocale è rimasto vuoto
            if (channel.members.size === 0) {
                setTimeout(async () => {
                    try {
                        // Ricontrolla se è ancora vuoto dopo qualche secondo
                        const freshChannel = guild.channels.cache.get(oldState.channelId);
                        if (freshChannel && freshChannel.members.size === 0) {
                            activePrivateRooms.delete(oldState.channelId);
                            await freshChannel.delete().catch(() => {});
                            
                            const textCh = guild.channels.cache.get(roomData.textChannelId);
                            if (textCh) await textCh.delete().catch(() => {});
                        }
                    } catch (e) {}
                }, 5000); // 5 secondi di attesa prima di eliminare
            }
        }
    },

    async handleButton(interaction) {
        if (!interaction.isButton()) return;
        const customId = interaction.customId;
        if (!customId.startsWith('vc_')) return;

        const parts = customId.split('_');
        const action = parts[1];
        const vcId = parts[2];

        const roomData = activePrivateRooms.get(vcId);
        if (!roomData) {
            return interaction.reply({ content: '❌ Questa stanza non è più attiva o è stata chiusa.', ephemeral: true });
        }

        // Solo il proprietario della stanza può usare i bottoni
        if (roomData.ownerId !== interaction.user.id) {
            return interaction.reply({ content: '❌ Solo il creatore della stanza può utilizzare questi comandi di gestione!', ephemeral: true });
        }

        const guild = interaction.guild;
        const vc = guild.channels.cache.get(vcId);

        if (action === 'lock') {
            // Alterna permessi: Aperta a tutti / Chiusa
            const currentPerms = vc.permissionOverwrites.cache.get(guild.id);
            const isPublic = currentPerms && currentPerms.allow.has(PermissionFlagsBits.Connect);

            if (isPublic) {
                await vc.permissionOverwrites.edit(guild.id, { Connect: null });
                await interaction.reply({ content: '🔒 La stanza è ora **privata** (solo su invito).', ephemeral: true });
            } else {
                await vc.permissionOverwrites.edit(guild.id, { Connect: true });
                await interaction.reply({ content: '🔓 La stanza è ora **pubblica** (tutti possono entrare).', ephemeral: true });
            }
        }
        else if (action === 'invite') {
            await interaction.reply({ content: '💡 Per far entrare un amico, trascinalo direttamente dentro la vocale o digita il suo nome nei permessi del canale.', ephemeral: true });
        }
        else if (action === 'kick') {
            await interaction.reply({ content: '👢 Per espellere qualcuno, disconnettilo temporaneamente dal canale vocale.', ephemeral: true });
        }
        else if (action === 'limit') {
            const limits = [2, 5, 10, 0]; // 0 = illimitati
            const currentLimit = vc.userLimit;
            const nextLimitIndex = (limits.indexOf(currentLimit) + 1) % limits.length;
            const newLimit = limits[nextLimitIndex];

            await vc.setUserLimit(newLimit);
            await interaction.reply({ content: `👥 Limite posti aggiornato a: **${newLimit === 0 ? 'Illimitati' : newLimit}**`, ephemeral: true });
        }
    }
};
