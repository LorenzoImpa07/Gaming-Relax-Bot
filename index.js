const { Client, GatewayIntentBits, Partials, REST, Routes, SlashCommandBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder, ChannelSelectMenuBuilder, ChannelType, EmbedBuilder, AttachmentBuilder } = require('discord.js');
const fs = require('fs');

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

// Mappa temporanea per memorizzare i dati dei pannelli (Annunci / Regolamento)
const panelSetupCache = new Map();

// -------------------------------------------------------------
// GESTIONE EVENTO INGRESSO UTENTE (Benvenuto & Ruolo automatico)
// -------------------------------------------------------------
client.on('guildMemberAdd', async member => {
    await guildMemberAdd.execute(member);
});

client.on('interactionCreate', async interaction => {
    
    // 1. Gestione dei menu a tendina o bottoni dentro ai ticket
    if (interaction.isButton() || (interaction.isStringSelectMenu() && interaction.customId !== 'ticket_main_menu' && interaction.customId !== 'select_panel_channel')) {
        await ticketButtons.execute(interaction);
        return;
    }

    // 2. Gestione del menu a tendina principale del pannello ticket
    if (interaction.isStringSelectMenu() && interaction.customId === 'ticket_main_menu') {
        await ticketHandler.execute(interaction);
        return;
    }
     
    // 3. Command handling (Slash Commands: /setup-ticket, /annunci, /regolamento)
    if (interaction.isChatInputCommand()) {
        if (interaction.commandName === 'setup-ticket') {
            await setupCommand.execute(interaction);
        } 
        else if (interaction.commandName === 'annunci' || interaction.commandName === 'regolamento') {
            const type = interaction.commandName;
            const titleName = type === 'annunci' ? '📢 Crea Annuncio' : '📖 Crea Regolamento';

            const modal = new ModalBuilder()
                .setCustomId(`setup_panel_modal_${type}`)
                .setTitle(titleName);

            const titleInput = new TextInputBuilder()
                .setCustomId('panel_title')
                .setLabel('Titolo del messaggio')
                .setStyle(TextInputStyle.Short)
                .setPlaceholder('Es: IMPORTANTE o Regolamento Ufficiale')
                .setRequired(true);

            const messageInput = new TextInputBuilder()
                .setCustomId('panel_message')
                .setLabel('Testo / Contenuto')
                .setStyle(TextInputStyle.Paragraph)
                .setPlaceholder('Scrivi qui il testo del messaggio...')
                .setRequired(true);

            modal.addComponents(
                new ActionRowBuilder().addComponents(titleInput),
                new ActionRowBuilder().addComponents(messageInput)
            );

            await interaction.showModal(modal);
        }
    }

    // 4. Gestione Invio Modale (Annunci / Regolamento)
    else if (interaction.isModalSubmit()) {
        if (interaction.customId === 'setup_panel_modal_annunci' || interaction.customId === 'setup_panel_modal_regolamento') {
            const type = interaction.customId.includes('annunci') ? 'annunci' : 'regolamento';
            const title = interaction.fields.getTextInputValue('panel_title');
            const messageText = interaction.fields.getTextInputValue('panel_message');

            panelSetupCache.set(interaction.user.id, { type, title, messageText });

            const channelSelect = new ChannelSelectMenuBuilder()
                .setCustomId('select_panel_channel')
                .setPlaceholder('Seleziona il canale in cui inviarlo (#canale)')
                .addChannelTypes(ChannelType.GuildText)
                .setMinValues(1)
                .setMaxValues(1);

            await interaction.reply({
                content: '✅ Dati salvati con successo!\n📍 **Adesso seleziona il canale** in cui desideri pubblicare questo pannello:',
                components: [new ActionRowBuilder().addComponents(channelSelect)],
                ephemeral: true
            });
        }
    }

    // 5. Selezione del Canale per l'invio del Pannello con Immagini
    else if (interaction.isChannelSelectMenu()) {
        if (interaction.customId === 'select_panel_channel') {
            const data = panelSetupCache.get(interaction.user.id);
            if (!data) {
                return interaction.reply({ content: '❌ Dati scaduti o non trovati. Riprova a digitare il comando.', ephemeral: true });
            }

            const targetChannelId = interaction.values[0];
            const targetChannel = await client.channels.fetch(targetChannelId).catch(() => null);

            if (!targetChannel) {
                return interaction.reply({ content: '❌ Canale non valido o non trovato.', ephemeral: true });
            }

            panelSetupCache.delete(interaction.user.id);

            try {
                // Utilizza i file locali presenti nella root del progetto: logo.png e benvenuto.jpg
                const logo = new AttachmentBuilder('./logo.png', { name: 'logo.png' });
                const banner = new AttachmentBuilder('./benvenuto.jpg', { name: 'benvenuto.jpg' });

                const embed = new EmbedBuilder()
                    .setColor('#2b2d31')
                    .setTitle(data.title)
                    .setDescription(data.messageText)
                    .setThumbnail('attachment://logo.png') // Logo piccolo in alto a destra
                    .setImage('attachment://benvenuto.jpg')   // Banner grande in basso
                    .setFooter({ text: 'Gaming Relax | Gestione Custom' })
                    .setTimestamp();

                await targetChannel.send({
                    embeds: [embed],
                    files: [logo, banner]
                });

                await interaction.update({
                    content: `✅ Pannello **${data.type}** pubblicato con successo in <#${targetChannelId}>!`,
                    components: []
                });

            } catch (err) {
                console.error('Errore durante l invio del pannello:', err);
                await interaction.update({
                    content: '❌ Si è verificato un errore. Assicurati che `logo.png` e `benvenuto.jpg` siano presenti nella cartella principale.',
                    components: []
                });
            }
        }
    }
});

client.once('ready', async () => {
    console.log(`Bot online come ${client.user.tag}!`);
    
    // Registrazione automatica dei comandi Slash su Discord
    const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);
    await rest.put(Routes.applicationCommands(client.user.id), {
        body: [
            new SlashCommandBuilder()
                .setName('setup-ticket')
                .setDescription('Invia il pannello dei ticket'),
            new SlashCommandBuilder()
                .setName('annunci')
                .setDescription('Crea e invia un pannello di annunci personalizzato'),
            new SlashCommandBuilder()
                .setName('regolamento')
                .setDescription('Crea e invia un pannello di regolamento personalizzato')
        ]
    });
});

client.login(process.env.DISCORD_TOKEN);
