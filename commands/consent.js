const { SlashCommandBuilder } = require('discord.js');
const database = require('../database/database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('consent')
        .setDescription('Manage your permission to publish your MUG 4 MUG artwork.')
        .addStringOption(option =>
            option
                .setName('choice')
                .setDescription('Choose whether you allow your artwork to be published.')
                .setRequired(true)
                .addChoices(
                    { name: 'Approve publication', value: 'approve' },
                    { name: 'Withdraw permission', value: 'withdraw' }
                )
        ),

    async execute(interaction) {
        if (!interaction.guild || !interaction.channel) {
            return interaction.reply({
                content: 'Use this command inside your MUG 4 MUG exchange channel.',
                ephemeral: true
            });
        }

        const exchange = database.exchanges.getAllExchanges().find(item =>
            item.id === interaction.channel.id &&
            (
                item.user1 === interaction.user.id ||
                item.user2 === interaction.user.id
            )
        );

        if (!exchange || exchange.status === 'cancelled') {
            return interaction.reply({
                content: 'You are not in an active MUG 4 MUG exchange.',
                ephemeral: true
            });
        }

        if (exchange.published) {
            return interaction.reply({
                content: 'This exchange has already been published.',
                ephemeral: true
            });
        }

        const submission = database.submissions.getSubmission(
            exchange.id,
            interaction.user.id
        );

        if (!submission) {
            return interaction.reply({
                content: 'Submit your artwork with /submit before giving publication consent.',
                ephemeral: true
            });
        }

        const choice = interaction.options.getString('choice');

        try {
            if (choice === 'approve') {
                database.submissions.givePublicationConsent(
                    exchange.id,
                    interaction.user.id
                );

                return interaction.reply({
                    content: 'You approved publication of your submitted artwork. Your approval is saved.',
                    ephemeral: true
                });
            }

            database.submissions.removePublicationConsent(
                exchange.id,
                interaction.user.id
            );

            return interaction.reply({
                content: 'Your publication permission has been withdrawn. Your artwork cannot be published using your previous approval.',
                ephemeral: true
            });

        } catch (error) {
            console.error('[CONSENT ERROR]', error);

            return interaction.reply({
                content: 'Your choice could not be saved. Please contact a moderator.',
                ephemeral: true
            });
        }
    }
};
