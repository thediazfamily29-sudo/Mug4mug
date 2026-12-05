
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

        if (!interaction.guild || !interaction.channel) {
            return interaction.reply({
                content: 'This command must be used inside a server.',
                ephemeral: true
            });
        }

        const embed = new EmbedBuilder()
            .setColor('#B6FF00')
            .setTitle('📸 MUG 4 MUG')
            .setDescription([
                'Welcome to **MUG 4 MUG**!',
                '',
                'Ready to participate in an artwork exchange?',
                '',
                '**HOW IT WORKS**',
                '01 — Select a member below.',
                '02 — Wait for them to accept.',
                '03 — Both members privately submit their own non-identifying avatar or artwork.',
                '04 — A moderator reviews both submissions.',
                '05 — Both participants must consent before publication.',
                '06 — A moderator publishes the approved poll.',
                '',
                '━━━━━━━━━━━━━━━━━━━━',
                '*Participation is voluntary. Never submit someone else’s image.*'
            ].join('\n'))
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
