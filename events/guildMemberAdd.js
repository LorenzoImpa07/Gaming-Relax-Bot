const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

const WELCOME_CHANNEL_ID = '1540385892307574904';
const ROLE_TO_ASSIGN_ID = '1540361370149724240';

// ID dei canali per i bottoni
const CHANNEL_IDS = {
    regolamento: '1540384404072042546',
    partner: '1540384470471802942',
    store: '1540384541565386792',
    annunci: '1540384640743903292'
};

module.exports = {
    async execute(member) {
        const { guild, user } = member;

        try {
            // 1. Assegnazione automatica del ruolo
            await member.roles.add(ROLE_TO_ASSIGN_ID).catch(err => console.error('Errore assegnazione ruolo:', err));

            // 2. Recupero forzato del canale di benvenuto tramite fetch
            let welcomeChannel = guild.channels.cache.get(WELCOME_CHANNEL_ID);
            if (!welcomeChannel) {
                welcomeChannel = await guild.channels.fetch(WELCOME_CHANNEL_ID).catch(() => null);
            }

            if (!welcomeChannel) {
                console.error(`[Benvenuto] Canale con ID ${WELCOME_CHANNEL_ID} non trovato!`);
                return;
            }

            // 3. Costruzione dell'Embed
            const welcomeEmbed = new EmbedBuilder()
                .setColor('#2b2d31')
                .setAuthor({ 
                    name: `Benvenuto @${user.username}`, 
                    iconURL: user.displayAvatarURL({ dynamic: true }) 
                })
                .setDescription(
                    `> Hey ${user.username}! Gaming Relax ti apre le porte di un mondo senza limiti!\n\n` +
                    `📋 Prima di accedere ai canali, leggi attentamente il **regolamento**.\n\n` +
                    `📢 Controlla la sezione **annunci** per rimanere aggiornato sulle novità.\n\n` +
                    `💼 Scopri come attivare il ruolo PARTNER nella sezione **informazioni**.\n\n` +
                    `💬 Presentati in **generale** e conosci persone fantastiche con cui giocare!\n\n` +
                    `🛒 Visita il nostro **Store ufficiale**.`
                )
                .setImage('https://i.imgur.com/8QxW5Zq.jpg')
                .setFooter({ 
                    text: 'Gaming Relax | Gestione Custom', 
                    iconURL: guild.iconURL() || null 
                });

            // 4. Creazione dei bottoni di collegamento rapido ai canali
            const row1 = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('btn_regolamento') // Messo temporaneamente come placeholder se dà problemi il link diretto, oppure usiamo direttamente il Link corretto:
            );

            // Ricostruiamo i bottoni di tipo Link in modo pulito e sicuro
            const buttonRegolamento = new ButtonBuilder()
                .setLabel('Regolamento')
                .setEmoji('📖')
                .setStyle(ButtonStyle.Link)
                .setURL(`https://discord.com/channels/${guild.id}/${CHANNEL_IDS.regolamento}`);

            const buttonAnnunci = new ButtonBuilder()
                .setLabel('Annunci')
                .setEmoji('📢')
                .setStyle(ButtonStyle.Link)
                .setURL(`https://discord.com/channels/${guild.id}/${CHANNEL_IDS.annunci}`);

            const buttonPartner = new ButtonBuilder()
                .setLabel('Partner')
                .setEmoji('🤝')
                .setStyle(ButtonStyle.Link)
                .setURL(`https://discord.com/channels/${guild.id}/${CHANNEL_IDS.partner}`);

            const buttonStore = new ButtonBuilder()
                .setLabel('Store')
                .setEmoji('🛒')
                .setStyle(ButtonStyle.Link)
                .setURL(`https://discord.com/channels/${guild.id}/${CHANNEL_IDS.store}`);

            const rowA = new ActionRowBuilder().addComponents(buttonRegolamento, buttonAnnunci);
            const rowB = new ActionRowBuilder().addComponents(buttonPartner, buttonStore);

            // 5. Invio del messaggio nel canale
            await welcomeChannel.send({
                content: `<@${user.id}>`,
                embeds: [welcomeEmbed],
                components: [rowA, rowB]
            });

            console.log(`[Benvenuto] Pannello inviato con successo per l'utente ${user.tag}`);

        } catch (error) {
            console.error('Errore critico nel sistema di benvenuto:', error);
        }
    }
};
