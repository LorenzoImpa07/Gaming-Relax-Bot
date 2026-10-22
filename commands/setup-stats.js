const { SlashCommandBuilder, PermissionFlagsBits, ChannelType, EmbedBuilder } = require('discord.js');
const fs = require('fs');
const path = require('path');

const configPath = path.join(__dirname, '../config.json');

// Funzione di supporto per leggere/scrivere la configurazione nel file config.json esistente
function updateStatsConfig(guildId, statsData) {
    let config = {};
    if (fs.existsSync(configPath)) {
        try {
            config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
        } catch (e) {}
    }
    
    if (!config.stats) config.stats = {};
    config.stats[guildId] = statsData;
    
    fs.writeFileSync(configPath, JSON.stringify(config, null, 4), 'utf8');
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('setup-stats')
        .setDescription('Configura i canali vocali statistici in cima al server')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addBooleanOption(o => o.setName('membri_totali').setDescription('Attiva il contatore membri totali').setRequired(true))
        .addBooleanOption(o => o.setName('online').setDescription('Attiva il contatore membri online').setRequired(true))
        .addBooleanOption(o => o.setName('in_vocale').setDescription('Attiva il contatore utenti in vocale').setRequired(true)),

    async execute(interaction) {
        if (!interaction.member.permissions.has(PermissionFlagsBits.Administrator)) {
            return interaction.reply({ content: '❌ Non hai i permessi per configurare le statistiche.', ephemeral: true });
        }

        await interaction.deferReply({ ephemeral: true });

        const totalEnabled = interaction.options.getBoolean('membri_totali');
        const onlineEnabled = interaction.options.getBoolean('online');
        const voiceEnabled = interaction.options.getBoolean('in_vocale');

        const guild = interaction.guild;

        // Salva le preferenze nel file di configurazione
        updateStatsConfig(guild.id, { total: totalEnabled, online: onlineEnabled, voice: voiceEnabled });

        const createdChannels = [];

        try {
            // Crea la categoria dedicata alle statistiche (opzionale, ma tiene tutto ordinato)
            const category = await guild.channels.create({
                name: '📊 STATISTICHE SERVER',
                type: ChannelType.GuildCategory,
                permissionOverwrites: [
                    {
                        id: guild.id,
                        deny: [PermissionFlagsBits.Connect, PermissionFlagsBits.Speak] // Impedisce a chiunque di entrare nei canali vocali statistici
                    }
                ]
            });

            // Calcola i valori iniziali
            const totalMembers = guild.memberCount;
            const onlineMembers = guild.members.cache.filter(m => m.presence && m.presence.status !== 'offline').size;
            const voiceMembers = guild.members.cache.filter(m => m.voice.channel).size;

            if (totalEnabled) {
                const ch = await guild.channels.create({
                    name: `👥 Membri Totali: ${totalMembers}`,
                    type: ChannelType.GuildVoice,
                    parent: category.id
                });
                createdChannels.push(ch.id);
            }

            if (onlineEnabled) {
                const ch = await guild.channels.create({
                    name: `🟢 Online: ${onlineMembers}`,
                    type: ChannelType.GuildVoice,
                    parent: category.id
                });
                createdChannels.push(ch.id);
            }

            if (voiceEnabled) {
                const ch = await guild.channels.create({
                    name: `🎙️ In Vocale: ${voiceMembers}`,
                    type: ChannelType.GuildVoice,
                    parent: category.id
                });
                createdChannels.push(ch.id);
            }

            const embed = new EmbedBuilder()
                .setColor('#57f287')
                .setTitle('📊 Statistiche Server Configurate')
                .setDescription('I canali vocali statistici sono stati creati con successo in cima al server.\n*Nota: I canali si aggiorneranno automaticamente nel corso del tempo.*');

            await interaction.editReply({ embeds: [embed] });

        } catch (error) {
            console.error('Errore durante la creazione dei canali statistici:', error);
            await interaction.editReply({ content: '❌ Si è verificato un errore durante la creazione dei canali. Assicurati che il bot abbia i permessi di "Gestione Canali".' });
        }
    }
};
