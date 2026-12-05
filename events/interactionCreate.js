
const { isModerator } = require('../handlers/moderation');
const exchange = require('../handlers/exchange');

// =============================================
// MODERATOR-ONLY COMMANDS
// =============================================

const MODERATOR_COMMANDS = [
    'panel',
    'admin',
    'post',
    'closeticket'
];

// =============================================
// INTERACTION HANDLER
// =============================================

module.exports = async function interactionCreate(interaction) {
    try {

        // =====================================
        // SLASH COMMANDS
        // =====================================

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

            // Moderator permission check
            if (MODERATOR_COMMANDS.includes(interaction.commandName)) {
                if (!isModerator(interaction.member)) {
                    return interaction.reply({
                        content: 'You do not have permission to use this command.',
                        ephemeral: true
                    });
                }
            }

            return await command.execute(interaction);
        }

        // =====================================
        // MEMBER SELECTION MENU
        // =====================================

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

        // =====================================
        // BUTTON INTERACTIONS
        // =====================================

        if (interaction.isButton()) {

            // CANCEL EXCHANGE
            if (interaction.customId === 'mug_cancel') {
                return await exchange.cancelExchange(interaction);
            }

            // INVITATION BUTTONS
            const [
                action,
                guildId,
                inviterId,
                targetId
            ] = interaction.customId.split(':');

            // ACCEPT INVITATION
            if (action === 'mug_accept') {
                return await exchange.handleDecision(
                    interaction,
                    'accept',
                    guildId,
                    inviterId,
                    targetId
                );
            }

            // DECLINE INVITATION
            if (action === 'mug_decline') {
                return await exchange.handleDecision(
                    interaction,
                    'decline',
                    guildId,
                    inviterId,
                    targetId
                );
            }
        }

    } catch (error) {
        console.error('[INTERACTION ERROR]', error);

        const response = {
            content: 'Something went wrong. Please try again or contact a moderator.',
            ephemeral: true
        };

        try {
            if (interaction.isRepliable()) {
                if (interaction.replied || interaction.deferred) {
                    await interaction.followUp(response);
                } else {
                    await interaction.reply(response);
                }
            }
        } catch (replyError) {
            console.error('[INTERACTION REPLY ERROR]', replyError);
        }
    }
};
