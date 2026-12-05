
const {
    SlashCommandBuilder,
    EmbedBuilder,
    ChannelType
} = require('discord.js');

const database = require('../database/database');
const { isModerator } = require('../handlers/moderation');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('submit')
        .setDescription('Privately submit your MUG 4 MUG artwork.')
        .addAttachmentOption(option =>
            option
                .setName('artwork')
                .setDescription('Upload your non-identifying avatar artwork.')
                .setRequired(true)
        ),

    async execute(interaction) {
        const reviewChannelId = process.env.MUG_REVIEW_CHANNEL_ID;

        if (!reviewChannelId) {
            return interaction.reply({
                content: 'The moderator review channel has not been configured.',
                ephemeral: true
            });
        }

        if (!interaction.guild || !interaction.channel) {
            return interaction.reply({
                content: 'Use this command inside your MUG 4 MUG exchange channel.',
                ephemeral: true
            });
        }

        const exchange = database.exchanges.getAllExchanges()
            .find(item =>
                item.id === interaction.channel.id &&
                (item.user1 === interaction.user.id ||
                 item.user2 === interaction.user.id)
            );

        if (!exchange || exchange.status === 'cancelled') {
            return interaction.reply({
                content: 'This channel is not an active MUG 4 MUG exchange.',
                ephemeral: true
            });
        }

        if (exchange.published) {
            return interaction.reply({
                content: 'This exchange has already been published.',
                ephemeral: true
            });
        }

        const attachment = interaction.options.getAttachment('artwork');

        if (!attachment.contentType?.startsWith('image/')) {
            return interaction.reply({
                content: 'Please upload an image file.',
                ephemeral: true
            });
        }

        const maxSize = 8 * 1024 * 1024;

        if (attachment.size > maxSize) {
            return interaction.reply({
                content: 'Your image must be 8 MB or smaller.',
                ephemeral: true
            });
        }

        const reviewChannel = await interaction.guild.channels.fetch(
            reviewChannelId
        ).catch(() => null);

        if (
            !reviewChannel ||
            reviewChannel.type !== ChannelType.GuildText
        ) {
            return interaction.reply({
                content: 'The moderator review channel could not be found.',
                ephemeral: true
            });
        }

        const existingSubmission = database.submissions
            .getSubmission(exchange.id, interaction.user.id);

        if (existingSubmission) {
            return interaction.reply({
                content: 'You have already submitted artwork for this exchange. Contact a moderator if you need it changed.',
                ephemeral: true
            });
        }

        await interaction.deferReply({ ephemeral: true });

        try {
            const reviewEmbed = new EmbedBuilder()
                .setColor(0xB7FF5A)
                .setTitle('New MUG 4 MUG Submission')
                .setDescription(
                    'A participant submitted artwork for moderator review.'
                )
                .addFields(
                    {
                        name: 'Exchange',
                        value: exchange.id,
                        inline: true
                    },
                    {
                        name: 'Submitted by',
                        value: `<@${interaction.user.id}>`,
                        inline: true
                    },
                    {
                        name: 'Consent',
                        value: 'Not yet given',
                        inline: true
                    }
                )
                .setImage(attachment.url)
                .setFooter({
                    text: 'Review privately. Do not publish without both participants’ consent.'
                })
                .setTimestamp();

            const reviewMessage = await reviewChannel.send({
                embeds: [reviewEmbed],
                files: [attachment.url],
                allowedMentions: { parse: [] }
            });

            database.submissions.createSubmission(
                exchange.id,
                interaction.user.id,
                attachment.url
            );

            await interaction.editReply({
                content: 'Your artwork was submitted privately for moderator review. Remember, both participants must consent before anything is published.'
            });

            console.log(
                `[SUBMISSION] ${interaction.user.id} submitted for exchange ${exchange.id}. Review message: ${reviewMessage.id}`
            );

        } catch (error) {
            console.error('[SUBMIT ERROR]', error);

            await interaction.editReply({
                content: 'Your submission could not be saved. Please contact a moderator.'
            });
        }
    }
};
