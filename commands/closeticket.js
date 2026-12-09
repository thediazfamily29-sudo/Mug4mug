const {
    SlashCommandBuilder,
    PermissionFlagsBits
} = require('discord.js');

const database = require('../database/database');
const { isModerator } = require('../handlers/moderation');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('closeticket')
        .setDescription('Close and lock a support ticket or MUG 4 MUG exchange.'),

    async execute(interaction) {
        try {
            if (!interaction.guild || !interaction.channel) {
                return interaction.reply({
                    content: 'Use this command inside a ticket or exchange channel.',
                    ephemeral: true
                });
            }

            const channelId = interaction.channel.id;

            // Find the channel in both database systems.
            const ticket = database.getTicketByChannel(channelId);
            const exchange = database.getExchange(channelId);

            if (!ticket && !exchange) {
                return interaction.reply({
                    content: 'This channel is not registered as a support ticket or MUG 4 MUG exchange.',
                    ephemeral: true
                });
            }

            // Check permissions.
            const moderator = isModerator(interaction.member);

            const isTicketOwner =
                Boolean(ticket) &&
                ticket.user_id === interaction.user.id;

            const isExchangeParticipant =
                Boolean(exchange) &&
                [exchange.user1, exchange.user2].includes(interaction.user.id);

            if (!moderator && !isTicketOwner && !isExchangeParticipant) {
                return interaction.reply({
                    content: 'Only the ticket owner, an exchange participant, or a moderator can close this channel.',
                    ephemeral: true
                });
            }

            // Check whether the channel is already closed.
            if (ticket && ticket.status !== 'open') {
                return interaction.reply({
                    content: 'This support ticket is already closed.',
                    ephemeral: true
                });
            }

            if (
                exchange &&
                ['closed', 'cancelled', 'published'].includes(exchange.status)
            ) {
                return interaction.reply({
                    content: 'This MUG 4 MUG exchange is already closed or inactive.',
                    ephemeral: true
                });
            }

            await interaction.deferReply({
                ephemeral: true
            });

            // Lock the ticket owner.
            if (ticket) {
                await interaction.channel.permissionOverwrites.edit(
                    ticket.user_id,
                    {
                        [PermissionFlagsBits.SendMessages]: false
                    }
                );

                const closed = database.closeTicket(ticket.id);

                if (!closed) {
                    throw new Error('The support ticket could not be marked closed in the database.');
                }
            }

            // Lock both exchange participants.
            if (exchange) {
                for (const userId of [exchange.user1, exchange.user2]) {
                    await interaction.channel.permissionOverwrites.edit(
                        userId,
                        {
                            [PermissionFlagsBits.SendMessages]: false
                        }
                    );
                }

                const updated = database.updateExchange(
                    exchange.id,
                    'closed'
                );

                if (!updated || updated.status !== 'closed') {
                    throw new Error('The exchange could not be marked closed in the database.');
                }
            }

            // Announce the closure.
            await interaction.channel.send({
                content: [
                    '🔒 **CHANNEL CLOSED**',
                    '',
                    `Closed by <@${interaction.user.id}>.`,
                    'This channel is now locked.',
                    'The conversation history has been preserved.'
                ].join('\n'),
                allowedMentions: {
                    users: [interaction.user.id]
                }
            });

            return interaction.editReply({
                content: 'Successfully closed and locked this channel. Its history has been preserved.'
            });

        } catch (error) {
            console.error('[CLOSE TICKET ERROR]', error);

            const response = {
                content: 'I could not fully close this channel. Please check the bot permissions and Render logs.',
                ephemeral: true
            };

            if (interaction.deferred || interaction.replied) {
                await interaction.followUp(response).catch(() => {});
            } else {
                await interaction.reply(response).catch(() => {});
            }
        }
    }
};
