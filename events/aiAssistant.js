const { OpenAI } = require('openai');

const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY
});

// Prompt di sistema per istruire l'IA sul contesto di Gaming Relax
const SYSTEM_PROMPT = `
Sei l'assistente virtuale ufficiale del server Discord di "Gaming Relax", una community e uno store italiano dedicato al gaming, al tech e soprattutto alle tastiere custom e alle consulenze/build PC.
Il tuo compito è aiutare gli utenti e i clienti rispondendo a domande su:
- Tastiere custom (pronte o da assemblare, componentistica come switch, keycap, case, PCB).
- Consulenze hardware e prenotazioni PC.
- Regolamento del server, store e policy di acquisto/pagamenti.
- Indicazioni su come aprire un ticket per problemi o ordini.

Regole comportamentali:
- Sii sempre cortese, disponibile, professionale e amichevole.
- Rispondi in italiano.
- Se un utente ha un problema complesso con un ordine, un pagamento o richiede modifiche specifiche a una tastiera custom che richiedono l'intervento umano, consiglia sempre di attendere o taggare lo staff all'interno del ticket.
- Non inventarti prezzi precisi o sconti se non specificati, rimanda allo store ufficiale o al ticket con lo staff.
`;

module.exports = {
    async handleMessage(message) {
        // Ignora i messaggi dei bot o i messaggi vuoti
        if (message.author.bot) return;

        const clientUser = message.client.user;
        const isMentioned = message.mentions.has(clientUser);
        
        // Controlla se il messaggio è all'interno di un canale ticket (puoi personalizzare il nome o la categoria dei ticket)
        const isTicketChannel = message.channel.name && (message.channel.name.startsWith('ticket-') || message.channel.name.startsWith('support-'));

        // L'IA risponde se viene menzionata direttamente OPPure se ci troviamo dentro un canale ticket (ma ignoriamo i comandi o se l'utente parla tra di sé, qui risponde a tutti i messaggi nei ticket tranne quelli che iniziano con prefissi strani)
        if (!isMentioned && !isTicketChannel) return;

        // Se è in un ticket ma l'utente sta parlando con qualcun altro o manda comandi, puoi filtrare. Qui facciamo rispondere l'IA nei ticket come prima linea di supporto.
        try {
            await message.channel.sendTyping();

            // Estrai la cronologia recente o crea il contesto del messaggio
            const response = await openai.chat.completions.create({
                model: 'gpt-4o-mini', // Modello veloce ed economico perfetto per bot Discord
                messages: [
                    { role: 'system', content: SYSTEM_PROMPT },
                    { role: 'user', content: `${message.author.username}: ${message.content}` }
                ],
                max_tokens: 500,
                temperature: 0.7
            });

            const replyText = response.choices[0].message.content;

            // Rispondi al messaggio dell'utente
            await message.reply(replyText);

        } catch (error) {
            console.error('Errore con l\'Assistente IA:', error);
            if (isMentioned) {
                await message.reply('❌ Mi dispiace, al momento si è verificato un errore con il mio cervello IA. Riprova più tardi o contatta lo staff!').catch(() => {});
            }
        }
    }
};
