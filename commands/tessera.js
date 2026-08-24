const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const StaffCard = require('../models/StaffCard'); // Modifica il percorso in base alla struttura del tuo progetto

const CHANNEL_ID = '1541376374085001326';

// Configurazione dei colori e delle emoji per ogni Team
const teamConfig = {
    "Amministrazione": { color: 0xFFD700, emoji: "👑" }, // Oro
    "Moderazione": { color: 0x3498DB, emoji: "🛡️" },     // Blu
    "Builder": { color: 0x2ECC71, emoji: "🧱" },         // Verde
    "Eventi": { color: 0xE91E63, emoji: "🎉" }           // Rosa
};

module.exports = {
    data: new SlashCommandBuilder()
        .setName('tessera')
        .setDescription('Gestisci la tessera digitale dello staff')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator) // Modifica i permessi a seconda di chi può rilasciarla
        .addSubcommand(sub =>
            sub.setName('crea')
                .setDescription('Crea o aggiorna la tessera per un membro dello staff')
                .addUserOption(opt => opt.setName('utente').setDescription('Lo staffer').setRequired(true))
                .addStringOption(opt => 
                    opt.setName('team')
                        .setDescription('Team di appartenenza')
                        .setRequired(true)
                        .addChoices(
                            { name: 'Amministrazione', value: 'Amministrazione' },
                            { name: 'Moderazione', value: 'Moderazione' },
                            { name: 'Builder', value: 'Builder' },
                            { name: 'Eventi', value: 'Eventi' }
                        ))
                .addStringOption(opt => opt.setName('grado').setDescription('Nome del grado (es. Senior Mod)').setRequired(true))
        )
        .addSubcommand(sub =>
            sub.setName('rimuovi')
                .setDescription('Rimuove la tessera dello staffer')
                .addUserOption(opt => opt.setName('utente').setDescription('Lo staffer').setRequired(true))
        ),

    async execute(interaction) {
        await interaction.deferReply({ ephemeral: true });
        const sub = interaction.options.getSubcommand();
        const targetUser = interaction.options.getUser('utente');
        const channel = await interaction.client.channels.fetch(CHANNEL_ID).catch(() => null);

        if (!channel) {
            return interaction.editReply({ content: "❌ Errore: Impossibile trovare il canale delle tessere specificato." });
        }

        if (sub === 'crea') {
            const team = interaction.options.getString('team');
            const rank = interaction.options.getString('grado');
            const config = teamConfig[team] || { color: 0x95A5A6, emoji: "📌" };
            const issueDate = new Date().toLocaleDateString('it-IT');

            // Cerca se esiste già una tessera per questo utente
            let cardData = await StaffCard.findOne({ userId: targetUser.id });

            const embed = new EmbedBuilder()
                .setTitle(`${config.emoji} TESSERA UFFICIALE STAFF - ${team.toUpperCase()}`)
                .setColor(config.color)
                .setThumbnail(targetUser.displayAvatarURL({ dynamic: true, size: 256 }))
                .addFields(
                    { name: '👤 Membro', value: `${targetUser} (${targetUser.tag})`, inline: true },
                    { name: '🛡️ Team', value: `${config.emoji} ${team}`, inline: true },
                    { name: '⭐ Grado', value: `\`${rank}\``, inline: true },
                    { name: '📅 Data Rilascio', value: `\`${issueDate}\``, inline: false }
                )
                .setFooter({ text: `ID Staffer: ${targetUser.id} • Sistema Tesseramento`, iconURL: interaction.guild.iconURL() })
                .setTimestamp();

            try {
                if (cardData && cardData.cardMessageId) {
                    // Tenta di aggiornare il messaggio esistente nel canale
                    try {
                        const oldMessage = await channel.messages.fetch(cardData.cardMessageId);
                        if (oldMessage) await oldMessage.edit({ embeds: [embed] });
                    } catch (err) {
                        // Se il messaggio è stato eliminato manualmente, ne invia uno nuovo
                        const newMessage = await channel.send({ embeds: [embed] });
                        cardData.cardMessageId = newMessage.id;
                    }
                } else {
                    // Invia un nuovo messaggio nel canale tessere
                    const newMessage = await channel.send({ embeds: [embed] });
                    
                    if (!cardData) {
                        cardData = new StaffCard({ userId: targetUser.id });
                    }
                    cardData.cardMessageId = newMessage.id;
                }

                // Aggiorna o salva i dati nel DB
                cardData.staffName = targetUser.username;
                cardData.team = team;
                cardData.rank = rank;
                cardData.issueDate = issueDate;
                await cardData.save();

                return interaction.editReply({ content: `✅ Tessera creata/aggiornata con successo per ${targetUser} nel canale dedicato!` });

            } catch (error) {
                console.error(error);
                return interaction.editReply({ content: "❌ Si è verificato un errore durante il salvataggio della tessera." });
            }

        } else if (sub === 'rimuovi') {
            const cardData = await StaffCard.findOne({ userId: targetUser.id });

            if (!cardData) {
                return interaction.editReply({ content: "❌ Questo utente non possiede una tessera registrata." });
            }

            // Prova a eliminare il messaggio dal canale
            if (cardData.cardMessageId) {
                try {
                    const message = await channel.messages.fetch(cardData.cardMessageId);
                    if (message) await message.delete();
                } catch (err) {
                    console.log("Messaggio della tessera già eliminato o non trovato.");
                }
            }

            await StaffCard.deleteOne({ userId: targetUser.id });
            return interaction.editReply({ content: `🗑️ La tessera di ${targetUser} è stata rimossa con successo.` });
        }
    }
};
