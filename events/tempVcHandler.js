const { ChannelType, PermissionFlagsBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, UserSelectMenuBuilder } = require('discord.js');

// Mappa per memorizzare i dati delle stanze: key = vocalChannelId, value = { ownerId }
const activePrivateRooms = new Map();

// ID del canale vocale generatore (MODIFICALO con il tuo ID)
const CREATOR_CHANNEL_ID = '1560154445445074994';

// ID della categoria in cui verranno creati i canali vocali temporanei (puoi modificarlo o lasciarlo vuoto se usi la stessa categoria del generatore)
const TEMP_VC_CATEGORY_ID = '1560161153512906833'; 

module.exports = {
    activePrivateRooms,
    CREATOR_CHANNEL_ID,

    async handleVoiceState(oldState, newState, client) {
        const member = newState.member;
        const guild = newState.guild;

        // Utente entra nel canale generatore
        if (newState.channelId === CREATOR_CHANNEL_ID) {
            try {
                // Usa la categoria dedicata se impostata, altrimenti quella del generatore
                const parentCategory = TEMP_VC_CATEGORY_ID || newState.channel.parentId;

                // Crea il canale vocale privato (con chat testuale integrata nativa)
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

                // Salva nella mappa (non serve più il canale testuale separato!)
                activePrivateRooms.set(voiceChannel.id, {
                    ownerId: member.id
                });

                // Embed estetico in pieno stile Gaming Relax
                const embed = new EmbedBuilder()
                    .setColor('#8A2BE2')
                    .setTitle('🔐 Pannello Gestione Stanza Privata')
                    .setDescription(
                        `Benvenuto nella tua stanza, <@${member.id}>!\n\n` +
                        `Questa vocale è protetta e **privata**. Solo tu decidi chi può entrare.\n` +
                        `Usa i pulsanti sottostanti per gestire l'accesso, i posti o lo stato della stanza direttamente qui nella chat della vocale!\n\n` +
                        `_Nota: La stanza si eliminerà automaticamente pochi secondi dopo che l'ultimo utente sarà uscito._`
                    )
                    .setFooter({ text: 'Gaming Relax • Voice Manager', iconURL: guild.iconURL() || null })
                    .setTimestamp();

                // Pulsanti di controllo principali
                const row1 = new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId(`vc_invite_${voiceChannel.id}`).setLabel('Invita Utente').setStyle(ButtonStyle.Success).setEmoji('➕'),
                    new ButtonBuilder().setCustomId(`vc_kick_${voiceChannel.id}`).setLabel('Espelli Utente').setStyle(ButtonStyle.Danger).setEmoji('👢')
                );

                const row2 = new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId(`vc_lock_${voiceChannel.id}`).setLabel('Stato: Privata / Pubblica').setStyle(ButtonStyle.Secondary).setEmoji('🔒'),
                    new ButtonBuilder().setCustomId(`vc_limit_${voiceChannel.id}`).setLabel('Cambia Posti').setStyle(ButtonStyle.Secondary).setEmoji('👥')
                );

                // Invia il pannello direttamente nella chat integrata della vocale appena creata!
                await voiceChannel.send({
                    content: `<@${member.id}>`,
                    embeds: [embed],
                    components: [row1, row2]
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
                            // Elimina direttamente il canale vocale (che rimuoverà in automatico anche la sua chat integrata)
                            await freshChannel.delete().catch(() => {});
                        }
                    } catch (e) {}
                }, 5000);
            }
        }
    },

    async handleButtonOrMenu(interaction) {
        if (!interaction.isButton() && !interaction.isUserSelectMenu()) return;
        
        const customId = interaction.customId;

        // Gestione dei pulsanti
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
                const currentPerms = vc.permissionOverwrites.cache.get(guild.id);
                const isPublic = currentPerms && currentPerms.allow.has(PermissionFlagsBits.Connect);

                if (isPublic) {
                    await vc.permissionOverwrites.edit(guild.id, { Connect: null });
                    await interaction.reply({ content: '🔒 La stanza è ora **privata** (solo su invito o autorizzati).', ephemeral: true });
                } else {
                    await vc.permissionOverwrites.edit(guild.id, { Connect: true });
                    await interaction.reply({ content: '🔓 La stanza è ora **pubblica** (chiunque può entrare).', ephemeral: true });
                }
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
                const limits = [2, 5, 10, 0]; // 0 = illimitati
                const currentLimit = vc.userLimit;
                const nextLimitIndex = (limits.indexOf(currentLimit) + 1) % limits.length;
                const newLimit = limits[nextLimitIndex];

                await vc.setUserLimit(newLimit);
                await interaction.reply({ content: `👥 Limite posti aggiornato a: **${newLimit === 0 ? 'Illimitati' : newLimit}**`, ephemeral: true });
            }
        }

        // Gestione dei menu a tendina per la selezione utente (Invito / Espulsione)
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
    }
};
