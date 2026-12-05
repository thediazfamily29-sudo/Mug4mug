const { SlashCommandBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('mug-submit')
        .setDescription('Information about MUG 4 MUG submissions.'),

    async execute(interaction) {
        return interaction.reply({
            content: [
                '📸 **MUG 4 MUG SUBMISSIONS**',
                '',
                'The submission system is being updated.',
                '',
                'When submissions open, you will be able to privately submit your own non-identifying avatar or artwork.',
                '',
                'No face photos, personal videos, or identifying images are accepted.',
                '',
                'Both participants must consent before anything is published.'
            ].join('\n'),
            ephemeral: true
        });
    }
};
