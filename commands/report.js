
const {
    SlashCommandBuilder,
    ChannelType,
    EmbedBuilder
} = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('report')
        .setDescription('Privately report a concern to the moderators.')
        .addStringOption(option =>
            option.setName('details')
                .setDescription('Explain the concern. Do not include private images.')
                .setRequired(true)
                .setMaxLength(1000)
        ),

    async execute(interaction) {
        if (!interaction.guild) {
            return interaction.reply({
                content: 'Use this command inside the MUG 4 MUG server.',
                ephemeral: true
            });
        }

        const details = interaction.options.getString('details', true);
        const reviewChannelId = process.env.MUG_REVIEW_CHANNEL_ID;

        if (!reviewChannelId) {
            return interaction.reply({
                content: 'Reporting is not configured yet. Please contact a moderator.',
                ephemeral: true
            });
        }

        const channel = await interaction.guild.channels
            .fetch(reviewChannelId)
            .catch(() => null);

        if (!channel || channel.type !== ChannelType.GuildText) {
            return interaction.reply({
                content: 'The moderator report channel is not configured correctly.',
                ephemeral: true
            });
        }

        const embed = new EmbedBuilder()
            .setColor('#B6FF00')
            .setTitle('📩 Private Member Report')
            .addFields(
                {
                    name: 'Reported by',
                    value: `${interaction.user.tag} (${interaction.user.id})`
                },
                {
                    name: 'Details',
                    value: details
                }
            )
            .setTimestamp();

        await channel.send({
            embeds: [embed],
            allowedMentions: { parse: [] }
        });

        return interaction.reply({
            content: 'Your report has been sent privately to the moderators.',
            ephemeral: true
        });
    }
};
