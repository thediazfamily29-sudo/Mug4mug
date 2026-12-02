const { SlashCommandBuilder, ChannelType, PermissionFlagsBits } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('report')
        .setDescription('Privately report a concern to the moderators')
        .addStringOption(option =>
            option.setName('details')
                .setDescription('Explain the concern. Do not include private photos.')
                .setRequired(true)
                .setMaxLength(1000)
        ),

    async execute(interaction) {
        const details = interaction.options.getString('details', true);
        const reviewChannelId = process.env.MUG_REVIEW_CHANNEL_ID;

        if (!reviewChannelId) {
            return interaction.reply({
                content: 'Reporting is not configured yet. Please contact a moderator directly.',
                ephemeral: true
            });
        }

        const channel = await interaction.guild.channels.fetch(reviewChannelId).catch(() => null);

        if (!channel || channel.type !== ChannelType.GuildText) {
            return interaction.reply({
                content: 'The moderator report channel is not configured correctly.',
                ephemeral: true
            });
        }

        await channel.send({
            content: `**Private member report**\\nFrom: ${interaction.user.tag} (${interaction.user.id})\\nDetails: ${details}`
        });

        await interaction.reply({
            content: 'Your report has been sent to the moderators.',
            ephemeral: true
        });
    }
};
