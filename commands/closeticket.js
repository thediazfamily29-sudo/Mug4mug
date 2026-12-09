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
                    content: 'Use this command inside a ticket channel.',
                    ephemeral: true
                });
            }

            const channelId = interaction.channel.id;

            // Check both ticket systems.
            const ticket = database.getTicketByChannel(channelId);
            const exchange = database.getExchange(channelId);

            if (!ticket && !exchange) {
                return interaction.reply({
                    content: 'This channel is not a registered support ticket or MUG 4 MUG exchange.',
                    ephemeral: true
                });
            }

            const moderator = isModerator(interaction.member);

            // Check whether the user owns or participates in this channel.
            const isTicketOwner =
                ticket && ticket.user_id === interaction.user.id;

            const isExchangeParticipant =
                exchange &&
                [exchange.user1, exchange.user2].includes(interaction.user.id);

            if (!moderator && !isTicketOwner && !isExchangeParticipant) {
                return interaction.reply({
                    content: 'Only the ticket owner, an exchange participant, or a moderator can close this channel.',
                    ephemeral: true
                });
            }

            // Check whether it is already closed.
            if (ticket && ticket.status === 'closed') {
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

            await interaction.deferReply({ ephemeral: true });

            // Announce closure before locking participants.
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

            // Lock the regular support ticket owner.
            if (ticket) {
                await interaction.channel.permissionOverwrites.edit(
                    ticket.user_id,
                    {
                        [PermissionFlagsBits.SendMessages]: false
                    }
                );

                database.closeTicket(ticket.id);
            }

            // Lock BOTH MUG 4 MUG exchange participants.
            if (exchange) {
                for (const userId of [exchange.user1, exchange.user2]) {
                    await interaction.channel.permissionOverwrites.edit(
                        userId,
                        {
                            [PermissionFlagsBits.SendMessages]: false
                        }
                    );
                }

                database.updateExchange(channelId, 'closed');
            }

            return interaction.editReply({
                content: 'The channel has been successfully closed and locked. Its history has been preserved.'
            });

        } catch (error) {
            console.error('[CLOSE TICKET ERROR]', error);

            const response = {
                content: 'Could not close this channel. Please contact a moderator.',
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
