
const {
    ChannelType,
    PermissionFlagsBits,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle
} = require('discord.js');

async function createRequest(interaction, target) {
    if (!interaction.guild) {
        return interaction.reply({
            content: 'This command must be used in the server.',
            ephemeral: true
        });
    }

    if (target.id === interaction.user.id || target.bot) {
        return interaction.reply({
            content: 'Please select another server member.',
            ephemeral: true
        });
    }

    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`mug_accept:${interaction.user.id}`)
            .setLabel('Accept')
            .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
            .setCustomId(`mug_decline:${interaction.user.id}`)
            .setLabel('Decline')
            .setStyle(ButtonStyle.Danger)
    );

    try {
        await target.send({
            content: `${interaction.user.username} invited you to MUG 4 MUG. Do you accept?`,
            components: [row]
        });

        return interaction.reply({
            content: 'Invitation sent!',
            ephemeral: true
        });
    } catch {
        return interaction.reply({
            content: 'I could not DM that member. They may have DMs disabled.',
            ephemeral: true
        });
    }
}

async function handleDecision(interaction, decision, inviterId) {
    if (decision === 'decline') {
        return interaction.update({
            content: 'Invitation declined.',
            components: []
        });
    }

    const guild = interaction.client.guilds.cache.find(g =>
        g.members.cache.has(inviterId) &&
        g.members.cache.has(interaction.user.id)
    );

    if (!guild) {
        return interaction.reply({
            content: 'I could not find the shared server.',
            ephemeral: true
        });
    }

    const inviter = await guild.members.fetch(inviterId);
    const participant = await guild.members.fetch(interaction.user.id);

    const channel = await guild.channels.create({
        name: `mug-${interaction.user.username}`.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 90),
        type: ChannelType.GuildText,
        permissionOverwrites: [
            {
                id: guild.roles.everyone.id,
                deny: [PermissionFlagsBits.ViewChannel]
            },
            {
                id: inviter.id,
                allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages]
            },
            {
                id: participant.id,
                allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages]
            },
            {
                id: interaction.client.user.id,
                allow: [
                    PermissionFlagsBits.ViewChannel,
                    PermissionFlagsBits.SendMessages,
                    PermissionFlagsBits.ManageChannels
                ]
            }
        ]
    });

    await channel.send(
        `Welcome to your private MUG 4 MUG exchange, ${inviter} and ${participant}!\n\nBoth participants must agree before anything is shared publicly. Photo submission and publishing are not enabled yet.`
    );

    return interaction.update({
        content: `You accepted! Your private exchange channel is ${channel}.`,
        components: []
    });
}

async function cancelExchange(interaction) {
    return interaction.reply({
        content: 'Please contact a moderator to close this exchange.',
        ephemeral: true
    });
}

module.exports = {
    createRequest,
    handleDecision,
    cancelExchange
};
