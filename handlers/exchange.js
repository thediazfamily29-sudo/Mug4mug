
const {
    ChannelType,
    PermissionFlagsBits,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle
} = require('discord.js');

const database = require('../database/database');

// =============================================
// CREATE EXCHANGE INVITATION
// =============================================

async function createRequest(interaction, target) {
    if (!interaction.guild) {
        return interaction.reply({
            content: 'This must be used inside a server.',
            ephemeral: true
        });
    }

    if (!target || target.bot || target.id === interaction.user.id) {
        return interaction.reply({
            content: 'Please select another server member.',
            ephemeral: true
        });
    }

    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(
                `mug_accept:${interaction.guild.id}:${interaction.user.id}:${target.id}`
            )
            .setLabel('Accept')
            .setStyle(ButtonStyle.Success),

        new ButtonBuilder()
            .setCustomId(
                `mug_decline:${interaction.guild.id}:${interaction.user.id}:${target.id}`
            )
            .setLabel('Decline')
            .setStyle(ButtonStyle.Danger)
    );

    try {
        await target.send({
            content:
                `**MUG 4 MUG INVITATION**\n\n` +
                `${interaction.user.username} invited you to participate.\n\n` +
                `Would you like to accept?`,
            components: [row]
        });

        return interaction.reply({
            content: `Your invitation was sent to ${target.username}.`,
            ephemeral: true
        });

    } catch (error) {
        console.error('[INVITATION ERROR]', error);

        return interaction.reply({
            content: 'I could not DM that member. Their DMs may be disabled.',
            ephemeral: true
        });
    }
}

// =============================================
// ACCEPT OR DECLINE INVITATION
// =============================================

async function handleDecision(
    interaction,
    decision,
    guildId,
    inviterId,
    targetId
) {
    if (interaction.user.id !== targetId) {
        return interaction.reply({
            content: 'This invitation was not sent to you.',
            ephemeral: true
        });
    }

    if (interaction.user.id === inviterId) {
        return interaction.reply({
            content: 'You cannot accept your own invitation.',
            ephemeral: true
        });
    }

    if (decision === 'decline') {
        return interaction.update({
            content: 'You declined the MUG 4 MUG invitation.',
            components: []
        });
    }

    const guild = await interaction.client.guilds
        .fetch(guildId)
        .catch(() => null);

    if (!guild) {
        return interaction.reply({
            content: 'The original server could not be found.',
            ephemeral: true
        });
    }

    const inviter = await guild.members
        .fetch(inviterId)
        .catch(() => null);

    const participant = await guild.members
        .fetch(targetId)
        .catch(() => null);

    if (!inviter || !participant) {
        return interaction.reply({
            content: 'Both participants must still be server members.',
            ephemeral: true
        });
    }

    let channel;

    try {
        const permissionOverwrites = [
            {
                id: guild.roles.everyone.id,
                deny: [PermissionFlagsBits.ViewChannel]
            },
            {
                id: inviter.id,
                allow: [
                    PermissionFlagsBits.ViewChannel,
                    PermissionFlagsBits.SendMessages,
                    PermissionFlagsBits.ReadMessageHistory
                ]
            },
            {
                id: participant.id,
                allow: [
                    PermissionFlagsBits.ViewChannel,
                    PermissionFlagsBits.SendMessages,
                    PermissionFlagsBits.ReadMessageHistory
                ]
            },
            {
                id: interaction.client.user.id,
                allow: [
                    PermissionFlagsBits.ViewChannel,
                    PermissionFlagsBits.SendMessages,
                    PermissionFlagsBits.ReadMessageHistory,
                    PermissionFlagsBits.ManageChannels
                ]
            }
        ];

        const moderatorRoleId = process.env.MOD_ROLE_ID;

        if (moderatorRoleId &&
            guild.roles.cache.has(moderatorRoleId)) {
            permissionOverwrites.push({
                id: moderatorRoleId,
                allow: [
                    PermissionFlagsBits.ViewChannel,
                    PermissionFlagsBits.SendMessages,
                    PermissionFlagsBits.ReadMessageHistory
                ]
            });
        }

        const safeUsername = participant.user.username
            .toLowerCase()
            .replace(/[^a-z0-9-]/g, '')
            .slice(0, 70) || 'member';

        channel = await guild.channels.create({
            name: `mug-${safeUsername}`,
            type: ChannelType.GuildText,
            permissionOverwrites
        });

        // Save exchange using the channel ID.
        database.createExchange(
            channel.id,
            inviter.id,
            participant.id
        );

        // Cancellation button.
        const cancelRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('mug_cancel')
                .setLabel('Cancel Exchange')
                .setStyle(ButtonStyle.Danger)
        );

        await channel.send({
            content: [
                `Welcome to your private MUG 4 MUG exchange!`,
                '',
                `${inviter} and ${participant}`,
                '',
                '**EXCHANGE RULES**',
                '1. Both participants must submit their own non-identifying avatar or artwork.',
                '2. Submissions are sent privately for moderator review.',
                '3. Both participants must explicitly consent before publication.',
                '4. A moderator must approve both submissions.',
                '5. No face photos, personal videos, or identifying images.',
                '',
                'You can cancel your participation using the button below.',
                '',
                'Have fun!'
            ].join('\n'),
            components: [cancelRow],
            allowedMentions: {
                users: [inviter.id, participant.id]
            }
        });

        return interaction.update({
            content: `You accepted! Your private exchange is ready: ${channel}`,
            components: []
        });

    } catch (error) {
        console.error('[EXCHANGE CREATION ERROR]', error);

        if (channel) {
            database.deleteExchange(channel.id);

            await channel.delete('Exchange setup failed')
                .catch(() => {});
        }

        if (interaction.replied || interaction.deferred) {
            return interaction.followUp({
                content: 'I could not create your exchange. Please contact a moderator.',
                ephemeral: true
            });
        }

        return interaction.reply({
            content: 'I could not create your exchange. Please contact a moderator.',
            ephemeral: true
        });
    }
}

// =============================================
// CANCEL EXCHANGE
// =============================================

async function cancelExchange(interaction) {
    if (!interaction.guild || !interaction.channel) {
        return interaction.reply({
            content: 'Use this button inside your exchange channel.',
            ephemeral: true
        });
    }

    const exchange = database.getExchange(interaction.channel.id);

    if (!exchange) {
        return interaction.reply({
            content: 'This is not a registered MUG 4 MUG exchange.',
            ephemeral: true
        });
    }

    if (![exchange.user1, exchange.user2].includes(interaction.user.id)) {
        return interaction.reply({
            content: 'Only an exchange participant can cancel this exchange.',
            ephemeral: true
        });
    }

    if (exchange.status === 'cancelled' || exchange.published) {
        return interaction.reply({
            content: 'This exchange cannot be cancelled.',
            ephemeral: true
        });
    }

    database.updateExchange(interaction.channel.id, 'cancelled');

    for (const userId of [exchange.user1, exchange.user2]) {
        await interaction.channel.permissionOverwrites.edit(userId, {
            SendMessages: false
        }).catch(error => {
            console.error('[CANCEL PERMISSION ERROR]', error);
        });
    }

    await interaction.channel.send({
        content:
            `This exchange was cancelled by <@${interaction.user.id}>.\n` +
            'Submissions and publication for this exchange must stop.',
        allowedMentions: {
            users: [interaction.user.id]
        }
    });

    return interaction.reply({
        content: 'Exchange cancelled. The channel history has been preserved.',
        ephemeral: true
    });
}

// =============================================
// EXPORTS
// =============================================

module.exports = {
    createRequest,
    handleDecision,
    cancelExchange
};
