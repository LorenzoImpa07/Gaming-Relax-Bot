const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const fs = require('fs');
const path = require('path');

const configPath = path.join(__dirname, '../config.json'); // Assicurati che il percorso punti correttamente al tuo config.json

module.exports = {
    data: new SlashCommandBuilder()
        .setName('social-config')
        .setDescription('Configura i canali e i link per le notifiche social')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addStringOption(option =>
            option.setName('piattaforma')
                .setDescription('Seleziona la piattaforma social')
                .setRequired(true)
                .addChoices(
                    { name: 'TikTok', value: 'tiktok' },
                    { name: 'Instagram', value: 'instagram' },
                    { name: 'YouTube', value: 'youtube' }
                ))
        .addChannelOption(option =>
            option.setName('canale')
                .setDescription('Canale Discord dove inviare le notifiche')
                .addChannelTypes(ChannelType.GuildText)
                .setRequired(true))
        .addStringOption(option =>
            option.setName('link_profilo')
                .setDescription('Link ufficiale del profilo social')
                .setRequired(true)),

    async execute(interaction) {
        const platform = interaction.options.getString('piattaforma');
        const channel = interaction.options.getChannel('canale');
        const profileLink = interaction.options.getString('link_profilo');

        // Legge il file config.json esistente o ne crea uno vuoto se non esiste
        let configFile = {};
        if (fs.existsSync(configPath)) {
            try {
                configFile = JSON.parse(fs.readFileSync(configPath, 'utf8'));
            } catch (error) {
                console.error('Errore nella lettura del file config.json:', error);
            }
        }

        // Inizializza l'oggetto socials se non è presente
        if (!configFile.socials) {
            configFile.socials = {};
        }

        // Salva/aggiorna la configurazione per la piattaforma selezionata
        configFile.socials[platform] = {
            channelId: channel.id,
            profileUrl: profileLink
        };

        // Scrive i dati aggiornati nel file
        fs.writeFileSync(configPath, JSON.stringify(configFile, null, 2), 'utf8');

        await interaction.reply({
            content: `Configurazione salvata con successo per **${platform.toUpperCase()}**!\n- **Canale:** ${channel}\n- **Link Profilo:** ${profileLink}`,
            ephemeral: true
        });
    }
};
