const { EmbedBuilder, PermissionFlagsBits } = require('discord.js');

const channelCooldowns = new Map();
const COOLDOWN_MS = 60 * 1000; // 60 secondi per canale

const RULES = [
    {
        keywords: ['prezzo', 'prezzi', 'quanto costa', 'preventivo', 'costo', 'costa'],
        title: '💶 Preventivi & Prezzi — Gaming Relax',
        reply: 'I prezzi dipendono sempre dalle funzionalità richieste. Per ricevere un preventivo preciso su misura, apri un ticket nel canale dedicato oppure prenota una consulenza!'
    },
    {
        keywords: ['bot discord', 'creare un bot', 'sito web', 'fare un sito', 'web app'],
        title: '💻 Sviluppo su Misura',
        reply: 'Realizziamo bot Discord, siti web, web app e software personalizzati. Apri un ticket e descrivici la tua idea: il team ti seguirà passo passo!'
    },
    {
        keywords: ['consulenza', 'appuntamento', 'prenotare'],
        title: '📅 Consulenze Tecniche',
        reply: 'Puoi prenotare una consulenza direttamente dal pannello nel canale consulenze cliccando sul pulsante **Prenota**.'
    }
];

module.exports = {
    async handleMessage(message) {
        if (!message.guild || message.author.bot) return;

        // Ignora i canali ticket e lo staff
        if (message.channel.name && message.channel.name.startsWith('ticket-')) return;
        if (message.member && message.member.permissions.has(PermissionFlagsBits.ManageMessages)) return;

        const now = Date.now();
        const lastUsed = channelCooldowns.get(message.channel.id) || 0;
        if (now - lastUsed < COOLDOWN_MS) return;

        const content = message.content.toLowerCase();

        const matchedRule = RULES.find(rule =>
            rule.keywords.some(keyword => content.includes(keyword))
        );

        if (!matchedRule) return;

        channelCooldowns.set(message.channel.id, now);

        const embed = new EmbedBuilder()
            .setColor('#5865F2')
            .setTitle(matchedRule.title)
            .setDescription(matchedRule.reply)
            .setFooter({ text: 'Gaming Relax • Risposta Automatica' });

        await message.reply({ embeds: [embed], allowedMentions: { repliedUser: false } }).catch(() => {});
    }
};