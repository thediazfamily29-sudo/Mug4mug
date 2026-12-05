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
            const ticket = database.tickets.getTicketByChannel(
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

            const owner = await interaction.guild.members.fetch(
                ticket.user_id
            ).catch(() => null);

            if (owner) {
                await interaction.channel.permissionOverwrites.edit(
                    owner.id,
                    {
                        SendMessages: false
                    }
                );
            }

            database.tickets.closeTicket(ticket.channel_id);

            await interaction.editReply({
                content: [
                    '🔒 **TICKET CLOSED**',
                    '',
                    `Closed by <@${interaction.user.id}>.`,
                    'This channel is locked for the ticket owner.',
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
