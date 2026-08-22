const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, AttachmentBuilder } = require('discord.js');

const WELCOME_CHANNEL_ID = '1540385892307574904';
const ROLE_TO_ASSIGN_ID = '1540361370149724240';

const CHANNEL_IDS = {
    regolamento: '1540384404072042546',
    annunci: '1540384640743903292',
    partner: '1540384470471802942',
    generale: '1540356565096468574',
    store: '1540384541565386792'
};

module.exports = {
    async execute(member) {
        const { guild, user } = member;

        try {
            await member.roles.add(ROLE_TO_ASSIGN_ID).catch(console.error);

            let welcomeChannel = guild.channels.cache.get(WELCOME_CHANNEL_ID) || await guild.channels.fetch(WELCOME_CHANNEL_ID).catch(() => null);
            if (!welcomeChannel) return;

            // Carichiamo due file: il logo piccolo (thumbnail) e il banner grande (image)
            const logo = new AttachmentBuilder('./logo.png', { name: 'logo.png' });
            const banner = new AttachmentBuilder('./benvenuto.jpg', { name: 'benvenuto.jpg' });

            const welcomeEmbed = new EmbedBuilder()
                .setColor('#2b2d31')
                .setTitle(`Benvenuto @${user.username}`)
                .setDescription(`Hey ${user.username}! Gaming Relax ti apre le porte di un mondo senza limiti!`)
                .setThumbnail('attachment://logo.png') // Il logo piccolo a destra
                .addFields(
                    { name: '📖 Regolamento', value: 'Leggi le regole per evitare sanzioni.', inline: false },
                    { name: '📢 Annunci', value: 'Resta aggiornato su tutte le novità.', inline: false },
                    { name: '🤝 Partner', value: 'Scopri come diventare nostro partner.', inline: false },
                    { name: '💬 Generale', value: 'Passa a salutare in chat.', inline: false },
                    { name: '🛒 Store', value: 'Visita il nostro shop online.', inline: false }
                )
                .setImage('attachment://benvenuto.jpg') // Il banner grande sotto
                .setFooter({ text: 'Gaming Relax | Gestione Custom' });

            // Creazione bottoni
            const row1 = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setLabel('Regolamento').setStyle(ButtonStyle.Link).setURL(`https://discord.com/channels/${guild.id}/${CHANNEL_IDS.regolamento}`),
                new ButtonBuilder().setLabel('Annunci').setStyle(ButtonStyle.Link).setURL(`https://discord.com/channels/${guild.id}/${CHANNEL_IDS.annunci}`)
            );
            
            const row2 = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setLabel('Partner').setStyle(ButtonStyle.Link).setURL(`https://discord.com/channels/${guild.id}/${CHANNEL_IDS.partner}`),
                new ButtonBuilder().setLabel('Generale').setStyle(ButtonStyle.Link).setURL(`https://discord.com/channels/${guild.id}/${CHANNEL_IDS.generale}`),
                new ButtonBuilder().setLabel('Store').setStyle(ButtonStyle.Link).setURL(`https://discord.com/channels/${guild.id}/${CHANNEL_IDS.store}`)
            );

            await welcomeChannel.send({
                content: `<@${user.id}>`,
                embeds: [welcomeEmbed],
                files: [logo, banner], // Inviamo entrambi i file
                components: [row1, row2]
            });

        } catch (error) {
            console.error('Errore nel sistema di benvenuto:', error);
        }
    }
};
