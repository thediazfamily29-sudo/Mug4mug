
const {
    SlashCommandBuilder,
    PermissionFlagsBits
} = require('discord.js');

const database = require('../database/database');
const { isModerator } = require('../handlers/moderation');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('closeticket')
        .setDescription('Close and lock a support ticket.'),

    async execute(interaction) {
        try {
            const ticket = database.getTicketByChannel(
                interaction.channel.id
            );

            if (!ticket || ticket.status === 'closed') {
                return interaction.reply({
                    content: 'This is not an open support ticket.',
                    ephemeral: true
                });
            }

            const moderator = isModerator(interaction.member);
            const ticketOwner = ticket.user_id === interaction.user.id;

            if (!moderator && !ticketOwner) {
                return interaction.reply({
                    content: 'Only the ticket owner or a moderator can close this ticket.',
                    ephemeral: true
                });
            }

            await interaction.deferReply();

            // Lock the ticket owner's ability to send messages.
            await interaction.channel.permissionOverwrites.edit(
                ticket.user_id,
                {
                    [PermissionFlagsBits.SendMessages]: false
                }
            );

            // The database expects the ticket ID, not the channel ID.
            const closed = database.closeTicket(ticket.id);

            if (!closed) {
                throw new Error('Database could not update the ticket status.');
            }

            return interaction.editReply({
                content: [
                    '🔒 **TICKET CLOSED**',
                    '',
                    `Closed by <@${interaction.user.id}>.`,
                    'The ticket owner can no longer send messages.',
                    'The conversation history has been preserved.'
                ].join('\n')
            });

        } catch (error) {
            console.error('[CLOSE TICKET ERROR]', error);

            const response = {
                content: 'Could not close this ticket. Please contact a moderator.',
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
