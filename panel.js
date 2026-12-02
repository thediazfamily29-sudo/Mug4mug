const {
    SlashCommandBuilder,
    EmbedBuilder,
    PermissionFlagsBits
} = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('panel')
        .setDescription('Post the MUG 4 MUG information panel')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

    async execute(interaction) {
        const embed = new EmbedBuilder()
            .setColor(0xB6F23A)
            .setTitle('MUG 4 MUG')
            .setDescription([
                'Welcome to MUG 4 MUG.',
                '',
                'This panel is the starting point for the photo-exchange system.',
                'The exchange and consent workflow still needs to be configured before photos can be submitted or shared.',
                '',
                '**Privacy first:** only submit a photo of yourself, and only share it if you are comfortable with the agreed audience.'
            ].join('\\n'))
            .setFooter({ text: 'MUG 4 MUG • Respect consent and privacy' });

        await interaction.reply({ embeds: [embed] });
    }
};
