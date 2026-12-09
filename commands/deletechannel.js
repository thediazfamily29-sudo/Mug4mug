const {
    SlashCommandBuilder,
    PermissionFlagsBits
} = require('discord.js');

const { isModerator } = require('../handlers/moderation');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('deletechannel')
        .setDescription('Delete the current channel (administrators only).'),

    async execute(interaction) {
        if (!isModerator(interaction.member)) {
            return interaction.reply({
                content: 'You do not have permission to use this command.',
                ephemeral: true
            });
        }

        if (!interaction.guild || !interaction.channel) {
            return interaction.reply({
                content: 'This command can only be used inside a server channel.',
                ephemeral: true
            });
        }

        const channel = interaction.channel;

        await interaction.reply({
            content: `Are you sure you want to delete **#${channel.name}**? This cannot be undone.`,
            ephemeral: true
        });

        try {
            await channel.delete(
                `Deleted by administrator ${interaction.user.tag}`
            );
        } catch (error) {
            console.error('[DELETE CHANNEL ERROR]', error);

            await interaction.followUp({
                content: 'I could not delete this channel. Check the bot permissions.',
                ephemeral: true
            }).catch(() => {});
        }
    }
};
