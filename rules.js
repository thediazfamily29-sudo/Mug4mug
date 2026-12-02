const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('rules')
        .setDescription('Show the MUG 4 MUG participation rules'),

    async execute(interaction) {
        const embed = new EmbedBuilder()
            .setColor(0x31C7C5)
            .setTitle('MUG 4 MUG Rules')
            .setDescription([
                '1. Only submit photos of yourself.',
                '2. Participation must be voluntary for everyone involved.',
                '3. Never repost, save, or redistribute someone’s photo without their permission.',
                '4. Do not pressure anyone to participate or share a photo.',
                '5. Follow moderator instructions and report concerns privately.',
                '6. A moderator must approve any public post.',
                '',
                'You can leave an exchange or ask moderators to remove your submission.'
            ].join('\\n'));

        await interaction.reply({ embeds: [embed], ephemeral: true });
    }
};
