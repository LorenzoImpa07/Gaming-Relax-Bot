const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, SlashCommandBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('setup-temp-vc')
        .setDescription('Invia il pannello informativo per la creazione delle stanze vocali private'),
    async execute(interaction) {
        if (!interaction.member.permissions.has('Administrator')) {
            return interaction.reply({ content: '❌ Non hai i permessi per usare questo comando.', ephemeral: true });
        }

        const embed = new EmbedBuilder()
            .setColor('#5865F2')
            .setTitle('🔐 Stanze private')
            .setDescription(
                'Entra in **➕│Crea Stanza** e il bot crea una stanza vocale privata col tuo nome, spostandoti dentro.\n\n' +
                '**Far entrare gli amici**\n' +
                'Nella chat della tua stanza trovi un pannello: con **Invita** scegli chi far entrare, e la stanza gli compare nella lista dei canali.\n\n' +
                'Quando la stanza resta vuota per qualche minuto viene chiusa.\n\n' +
                '_Riservato agli utenti verificati._'
            )
            .setFooter({ text: 'Gaming Relax | Sistema Stanze Temporanee' });

        await interaction.channel.send({ embeds: [embed] });
        await interaction.reply({ content: '✅ Pannello stanze private inviato con successo!', ephemeral: true });
    }
};
