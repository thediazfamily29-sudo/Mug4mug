const {
    SlashCommandBuilder,
    EmbedBuilder,
    ActionRowBuilder,
    UserSelectMenuBuilder,
    PermissionFlagsBits
} = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('panel')
        .setDescription('Post the MUG 4 MUG exchange panel.')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

    async execute(interaction) {
        const embed = new EmbedBuilder()
            .setColor('#B6FF00')
            .setTitle('📸 MUG 4 MUG')
            .setDescription(
                [
                    'Welcome to **MUG 4 MUG**!',
                    '',
                    'Ready to exchange pictures with another member?',
                    '',
                    '**HOW IT WORKS**',
                    '01 — Select a member below.',
                    '02 — Wait for them to accept.',
                    '03 — Both members submit their own photos.',
                    '04 — A moderator reviews the exchange.',
                    '05 — Photos are only shared publicly after approval and consent.',
                    '',
                    '━━━━━━━━━━━━━━━━━━━━',
                    '*Only select someone who agrees to participate.*'
                ].join('\n')
            )
            .setFooter({
                text: 'MUG 4 MUG • Your choice. Your consent.'
            });

        const selectMenu = new UserSelectMenuBuilder()
            .setCustomId('mug_select_member')
            .setPlaceholder('Choose someone to exchange with...')
            .setMinValues(1)
            .setMaxValues(1);

        const row = new ActionRowBuilder()
            .addComponents(selectMenu);

        await interaction.reply({
            content: 'Your MUG 4 MUG panel has been posted!',
            ephemeral: true
        });

        await interaction.channel.send({
            embeds: [embed],
            components: [row]
        });
    }
};
