
const { isModerator } = require('../handlers/moderation');
const exchange = require('../handlers/exchange');

// Commands that only moderators can use
const MODERATOR_COMMANDS = [
    'panel',
    'admin',
    'post',
    'closeticket'
];

module.exports = async function interactionCreate(interaction) {
    try {

        // =================================================
        // SLASH COMMANDS
        // =================================================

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

            // MODERATOR PERMISSIONS
            if (MODERATOR_COMMANDS.includes(interaction.commandName)) {
                const allowed = await isModerator(interaction.member);

                if (!allowed) {
                    return interaction.reply({
                        content: 'You do not have permission to use this command.',
                        ephemeral: true
                    });
                }
            }

            // EXECUTE COMMAND
            return await command.execute(interaction);
        }

        // =================================================
        // MEMBER SELECTION
        // =================================================

        if (
            interaction.isUserSelectMenu() &&
            interaction.customId === 'mug_select_member'
        ) {
            const target = await interaction.client.users.fetch(
                interaction.values[0]
            );

            return await exchange.createRequest(interaction, target);
        }

        // =================================================
        // BUTTON INTERACTIONS
        // =================================================

        if (interaction.isButton()) {

            const [action, inviterId] = interaction.customId.split(':');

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
            content: 'Something went wrong. Please contact a moderator.',
            ephemeral: true
        };

        try {
            if (interaction.replied || interaction.deferred) {
                await interaction.followUp(response);
            } else {
                await interaction.reply(response);
            }
        } catch (replyError) {
            console.error('[INTERACTION REPLY ERROR]', replyError);
        }
    }
};
