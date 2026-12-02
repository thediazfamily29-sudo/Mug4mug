const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('rules')
        .setDescription('View the MUG 4 MUG rules.'),

    async execute(interaction) {
        const embed = new EmbedBuilder()
            .setColor('#B6FF00')
            .setTitle('📸 MUG 4 MUG — RULES')
            .setDescription([
                '**01 — Consent comes first**',
                'Never pressure anyone to participate.',
                '',
                '**02 — Respect privacy**',
                'Never repost, save, or share someone else’s pictures without permission.',
                '',
                '**03 — Be respectful**',
                'No bullying, harassment, threats, or inappropriate comments.',
                '',
                '**04 — Keep it appropriate**',
                'Only appropriate, non-intimate pictures are allowed.',
                '',
                '**05 — No fake submissions**',
                'Do not pretend to be another person.',
                '',
                '**06 — Follow moderator decisions**',
                'Moderators may stop an exchange if there is a safety concern.',
                '',
                '**07 — You can leave**',
                'Either participant can cancel at any time.'
            ].join('\n'))
            .setFooter({ text: 'MUG 4 MUG • Consent. Respect. Privacy.' });

        await interaction.reply({
            embeds: [embed],
            ephemeral: true
        });
    }
};
