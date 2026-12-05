const { SlashCommandBuilder } = require('discord.js');
const database = require('../database/database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('approve')
        .setDescription('Approve a participant’s MUG 4 MUG artwork.')
        .addStringOption(option =>
            option
                .setName('exchange_id')
                .setDescription('The exchange channel ID.')
                .setRequired(true)
        )
        .addUserOption(option =>
            option
                .setName('participant')
                .setDescription('The participant whose artwork you are approving.')
                .setRequired(true)
        ),

    async execute(interaction) {
        const exchangeId = interaction.options.getString('exchange_id');
        const participant = interaction.options.getUser('participant');

        try {
            const exchange = database.exchanges.getExchange(exchangeId);

            if (!exchange) {
                return interaction.reply({
                    content: 'Exchange not found.',
                    ephemeral: true
                });
            }

            if (
                exchange.status === 'cancelled' ||
                exchange.published
            ) {
                return interaction.reply({
                    content: 'This exchange is cancelled or already published.',
                    ephemeral: true
                });
            }

            if (
                participant.id !== exchange.user1 &&
                participant.id !== exchange.user2
            ) {
                return interaction.reply({
                    content: 'That user is not a participant in this exchange.',
                    ephemeral: true
                });
            }

            const submission = database.submissions.getSubmission(
                exchangeId,
                participant.id
            );

            if (!submission) {
                return interaction.reply({
                    content: 'That participant has not submitted artwork.',
                    ephemeral: true
                });
            }

            database.submissions.approveSubmission(
                exchangeId,
                participant.id
            );

            return interaction.reply({
                content: `Approved the artwork submitted by <@${participant.id}>. Both participants still need to consent before publication.`,
                ephemeral: true
            });

        } catch (error) {
            console.error('[APPROVE ERROR]', error);

            return interaction.reply({
                content: 'Could not approve this submission. Check the bot logs.',
                ephemeral: true
            });
        }
    }
};
