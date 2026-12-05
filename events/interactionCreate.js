const { isModerator } = require('../handlers/moderation');
const exchange = require('../handlers/exchange');

// Commands restricted to moderators
const MODERATOR_COMMANDS = [
    'panel',
    'admin',
    'post',
    'closeticket'
];

module.exports = async function interactionCreate(interaction) {
    try {

        // ================================================
        // SLASH COMMANDS
        // ================================================

        if (interaction.isChatInputCommand()) {
            const command = interaction.client.commands.get(
                interaction.commandName
            );

            if (!command) {
                return interaction.reply({
                    content: 'Command not found. Please contact a moderator.',
                    ephemeral: true
                });
            }

            // Check moderator permissions
            if (MODERATOR_COMMANDS.includes(interaction.commandName)) {
                const allowed = isModerator(interaction.member);

                if (!allowed) {
                    return interaction.reply({
                        content: 'You do not have permission to use this command.',
                        ephemeral: true
                    });
                }
            }

            return await command.execute(interaction);
        }

        // ================================================
        // MEMBER SELECTION
        // ================================================

        if (
            interaction.isUserSelectMenu() &&
            interaction.customId === 'mug_select_member'
        ) {
            const targetId = interaction.values[0];

            const target = await interaction.client.users.fetch(targetId);

            return await exchange.createRequest(
                interaction,
                target
            );
        }

        // ================================================
        // BUTTON INTERACTIONS
        // ================================================

        if (interaction.isButton()) {

            const [action, guildId, inviterId] =
                interaction.customId.split(':');

            // ACCEPT INVITATION
            if (action === 'mug_accept') {
                if (interaction.user.id === inviterId) {
                    return interaction.reply({
                        content: 'You cannot accept your own invitation.',
                        ephemeral: true
                    });
                }

                return await exchange.handleDecision(
                    interaction,
                    'accept',
                    guildId,
                    inviterId
                );
            }

            // DECLINE INVITATION
            if (action === 'mug_decline') {
                if (interaction.user.id === inviterId) {
                    return interaction.reply({
                        content: 'You cannot decline your own invitation.',
                        ephemeral: true
                    });
                }

                return await exchange.handleDecision(
                    interaction,
                    'decline',
                    guildId,
                    inviterId
                );
            }

            // CANCEL EXCHANGE
            if (interaction.customId === 'mug_cancel') {
                return await exchange.cancelExchange(interaction);
            }
        }

    } catch (error) {
        console.error('[INTERACTION ERROR]', error);

        const response = {
            content: 'Something went wrong. Please try again or contact a moderator.',
            ephemeral: true
        };

        try {
            if (interaction.replied || interaction.deferred) {
                await interaction.followUp(response);
            } else if (interaction.isRepliable()) {
                await interaction.reply(response);
            }
        } catch (replyError) {
            console.error('[INTERACTION REPLY ERROR]', replyError);
        }
    }
};
