const {
    SlashCommandBuilder,
    EmbedBuilder
} = require('discord.js');

const database = require('../database/database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('post')
        .setDescription('Publish an approved MUG 4 MUG poll.')
        .addStringOption(option =>
            option
                .setName('exchange_id')
                .setDescription('The exchange channel ID.')
                .setRequired(true)
        ),

    async execute(interaction) {
        const publicChannelId = process.env.MUG_PUBLIC_CHANNEL_ID;

        if (!publicChannelId) {
            return interaction.reply({
                content: 'The public poll channel has not been configured.',
                ephemeral: true
            });
        }

        await interaction.deferReply({ ephemeral: true });

        try {
            const exchangeId = interaction.options.getString('exchange_id');

            const exchange = database.exchanges.getExchange(exchangeId);

            if (!exchange) {
                return interaction.editReply({
                    content: 'That exchange could not be found.'
                });
            }

            if (
                exchange.status === 'cancelled' ||
                exchange.published
            ) {
                return interaction.editReply({
                    content: 'This exchange is cancelled or has already been published.'
                });
            }

            const submissions = database.submissions
                .getExchangeSubmissions(exchangeId);

            if (!submissions || submissions.length !== 2) {
                return interaction.editReply({
                    content: 'Both participants must submit artwork before publishing.'
                });
            }

            const participants = [exchange.user1, exchange.user2];

            for (const participantId of participants) {
                const submission = submissions.find(
                    item => item.user_id === participantId
                );

                if (!submission) {
                    return interaction.editReply({
                        content: 'A participant is missing a submission.'
                    });
                }

                if (!submission.consent_to_publish) {
                    return interaction.editReply({
                        content: 'Both participants must use /consent and approve publication.'
                    });
                }

                if (!submission.moderator_approved) {
                    return interaction.editReply({
                        content: 'Both submissions must be approved by moderators first.'
                    });
                }

                if (!submission.attachment_url) {
                    return interaction.editReply({
                        content: 'A submission is missing its image.'
                    });
                }
            }

            const publicChannel = await interaction.client.channels.fetch(
                publicChannelId
            ).catch(() => null);

            if (!publicChannel || !publicChannel.isTextBased()) {
                return interaction.editReply({
                    content: 'The public poll channel could not be found.'
                });
            }

            const first = submissions.find(
                item => item.user_id === exchange.user1
            );

            const second = submissions.find(
                item => item.user_id === exchange.user2
            );

            const firstEmbed = new EmbedBuilder()
                .setColor(0xB7FF5A)
                .setTitle('1.) Entry 1')
                .setImage(first.attachment_url);

            const secondEmbed = new EmbedBuilder()
                .setColor(0xFF69B4)
                .setTitle('2.) Entry 2')
                .setImage(second.attachment_url);

            const pollMessage = await publicChannel.send({
                content: '@everyone\n**1.) Entry 1 vs 2.) Entry 2**',
                embeds: [firstEmbed, secondEmbed],
                allowedMentions: {
                    parse: ['everyone']
                }
            });

            await pollMessage.react('<:bluey_number1:1578847039071191130>');
            await pollMessage.react('<:bluey_number2:1578846949812207766>');

            database.exchanges.markPublished(exchangeId);

            return interaction.editReply({
                content: `The MUG 4 MUG poll was published successfully: ${pollMessage.url}`
            });

        } catch (error) {
            console.error('[POST ERROR]', error);

            return interaction.editReply({
                content: 'The poll could not be published. Check the bot logs or contact a developer.'
            });
        }
    }
};
