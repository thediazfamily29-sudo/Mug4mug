const {
    SlashCommandBuilder,
    ChannelType,
    PermissionFlagsBits
} = require('discord.js');

const { randomUUID } = require('crypto');
const database = require('../database/database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ticket')
        .setDescription('Open a private MUG 4 MUG support ticket.')
        .addStringOption(option =>
            option
                .setName('reason')
                .setDescription('Briefly explain what you need help with.')
                .setRequired(true)
                .setMaxLength(500)
        ),

    async execute(interaction) {
        const moderatorRoleId = process.env.MOD_ROLE_ID;

        if (!interaction.guild) {
            return interaction.reply({
                content: 'Tickets can only be opened inside the server.',
                ephemeral: true
            });
        }

        await interaction.deferReply({ ephemeral: true });

        let ticketChannel;

        try {
            // Check for an existing ticket using BOTH IDs.
            const existingTicket = database.tickets.getOpenTicketForUser(
                interaction.guild.id,
                interaction.user.id
            );

            if (existingTicket) {
                return interaction.editReply({
                    content: `You already have an open ticket: <#${existingTicket.channel_id}>`
                });
            }

            const reason = interaction.options.getString('reason');

            const permissionOverwrites = [
                {
                    id: interaction.guild.id,
                    deny: [PermissionFlagsBits.ViewChannel]
                },
                {
                    id: interaction.user.id,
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

            if (moderatorRoleId) {
                permissionOverwrites.push({
                    id: moderatorRoleId,
                    allow: [
                        PermissionFlagsBits.ViewChannel,
                        PermissionFlagsBits.SendMessages,
                        PermissionFlagsBits.ReadMessageHistory
                    ]
                });
            }

            ticketChannel = await interaction.guild.channels.create({
                name: `ticket-${interaction.user.username}`
                    .toLowerCase()
                    .replace(/[^a-z0-9-]/g, '')
                    .slice(0, 90),
                type: ChannelType.GuildText,
                permissionOverwrites,
                topic: `Private support ticket for ${interaction.user.tag}`
            });

            // Save ticket with all four required arguments.
            database.tickets.createTicket(
                randomUUID(),
                interaction.guild.id,
                ticketChannel.id,
                interaction.user.id
            );

            await ticketChannel.send({
                content: [
                    '**MUG 4 MUG SUPPORT TICKET**',
                    '',
                    `Welcome <@${interaction.user.id}>!`,
                    '',
                    `**Reason:** ${reason}`,
                    '',
                    'A moderator will assist you when available.',
                    'Please do not share passwords, private account details, or personal photos.',
                    '',
                    'Use `/closeticket` when your issue is resolved.'
                ].join('\n'),
                allowedMentions: {
                    users: [interaction.user.id]
                }
            });

            return interaction.editReply({
                content: `Your private ticket has been created: ${ticketChannel}`
            });

        } catch (error) {
            console.error('[TICKET ERROR]', error);

            if (ticketChannel) {
                await ticketChannel.delete().catch(() => {});
            }

            return interaction.editReply({
                content: 'Could not create your ticket. Please contact a moderator.'
            });
        }
    }
};
