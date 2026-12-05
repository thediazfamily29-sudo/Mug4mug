const {
    SlashCommandBuilder,
    EmbedBuilder
} = require('discord.js');

const database = require('../database/database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('admin')
        .setDescription('View the MUG 4 MUG moderator dashboard.')
        .addSubcommand(subcommand =>
            subcommand
                .setName('overview')
                .setDescription('View bot and exchange statistics.')
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('reports')
                .setDescription('View the number of submitted reports.')
        ),

    async execute(interaction) {
        try {
            const action = interaction.options.getSubcommand();

            const exchanges = database.exchanges.getAllExchanges() || [];
            const reports = database.reports.getAllReports() || [];

            if (action === 'overview') {
                const active = exchanges.filter(
                    item => item.status !== 'cancelled' && !item.published
                ).length;

                const published = exchanges.filter(
                    item => item.published
                ).length;

                const cancelled = exchanges.filter(
                    item => item.status === 'cancelled'
                ).length;

                const embed = new EmbedBuilder()
                    .setColor(0xB7FF5A)
                    .setTitle('MUG 4 MUG | ADMIN DASHBOARD')
                    .setDescription('Private moderator overview.')
                    .addFields(
                        {
                            name: 'Total Exchanges',
                            value: String(exchanges.length),
                            inline: true
                        },
                        {
                            name: 'Active Exchanges',
                            value: String(active),
                            inline: true
                        },
                        {
                            name: 'Published Exchanges',
                            value: String(published),
                            inline: true
                        },
                        {
                            name: 'Cancelled Exchanges',
                            value: String(cancelled),
                            inline: true
                        },
                        {
                            name: 'Total Reports',
                            value: String(reports.length),
                            inline: true
                        }
                    )
                    .setTimestamp();

                return interaction.reply({
                    embeds: [embed],
                    ephemeral: true
                });
            }

            if (action === 'reports') {
                return interaction.reply({
                    content: `**MUG 4 MUG REPORTS**\n\nTotal reports submitted: **${reports.length}**\n\nUse your report review process to investigate individual reports.`,
                    ephemeral: true
                });
            }

        } catch (error) {
            console.error('[ADMIN ERROR]', error);

            const response = {
                content: 'Could not load the admin dashboard.',
                ephemeral: true
            };

            if (interaction.replied || interaction.deferred) {
                return interaction.followUp(response);
            }

            return interaction.reply(response);
        }
    }
};
