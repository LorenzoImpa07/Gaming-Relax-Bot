const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

module.exports = {
    data: [
        // Comando per creare un sondaggio interattivo
        new SlashCommandBuilder()
            .setName('sondaggio')
            .setDescription('Crea un sondaggio interattivo per la community')
            .addStringOption(option =>
                NOME = option.setName('domanda')
                    .setDescription('La domanda o l\'argomento del sondaggio')
                    .setRequired(true))
            .addStringOption(option =>
                NOME = option.setName('opzione1')
                    .setDescription('Prima opzione (es. Sì / Favorevole)')
                    .setRequired(true))
            .addStringOption(option =>
                NOME = option.setName('opzione2')
                    .setDescription('Seconda opzione (es. No / Contrario)')
                    .setRequired(true)),

        // Comando per annunciare un evento imminente con promemoria
        new SlashCommandBuilder()
            .setName('evento')
            .setDescription('Annuncia un evento o un drop imminente nel server')
            .addStringOption(option =>
                NOME = option.setName('titolo')
                    .setDescription('Titolo dell\'evento o del drop')
                    .setRequired(true))
            .addStringOption(option =>
                NOME = option.setName('descrizione')
                    .setDescription('Dettagli sull\'evento')
                    .setRequired(true))
            .addStringOption(option =>
                NOME = option.setName('orario')
                    .setDescription('Quando si terrà (es. Domani alle 15:00)')
                    .setRequired(true))
    ],

    async execute(interaction) {
        if (!interaction.member.permissions.has('ManageMessages')) {
            return interaction.reply({ content: '❌ Non hai i permessi per usare questo comando.', ephemeral: true });
        }

        const commandName = interaction.commandName;

        if (commandName === 'sondaggio') {
            const domanda = interaction.options.getString('domanda');
            const op1 = interaction.options.getString('opzione1');
            const op2 = interaction.options.getString('opzione2');

            const embed = new EmbedBuilder()
                .setColor('#5865F2')
                .setTitle('📊 Sondaggio — Gaming Relax')
                .setDescription(`**${domanda}**\n\n1️⃣ ${op1}\n2️⃣ ${op2}`)
                .setFooter({ text: `Sondaggio avviato da ${interaction.user.tag}` })
                .setTimestamp();

            await interaction.deferReply({ ephemeral: true });
            await interaction.deleteReply().catch(() => {});

            const pollMessage = await interaction.channel.send({ embeds: [embed] });
            await pollMessage.react('1️⃣');
            await pollMessage.react('2️⃣');
        } 
        else if (commandName === 'evento') {
            const titolo = interaction.options.getString('titolo');
            const descrizione = interaction.options.getString('descrizione');
            const orario = interaction.options.getString('orario');

            const embed = new EmbedBuilder()
                .setColor('#FF0000')
                .setTitle(`🚨 PROSSIMO EVENTO / DROP: ${titolo}`)
                .setDescription(`${descrizione}\n\n⏰ **Orario:** ${orario}`)
                .setFooter({ text: 'Gaming Relax • Eventi & Drop' })
                .setTimestamp();

            await interaction.deferReply({ ephemeral: true });
            await interaction.deleteReply().catch(() => {});

            // Tagga direttamente il ruolo Announcements o Giveaway se lo desideri
            await interaction.channel.send({
                content: '📢 `@everyone` Un nuovo evento o drop sta per iniziare!',
                embeds: [embed]
            });
        }
    }
};
