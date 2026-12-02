const { SlashCommandBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('mug-submit')
        .setDescription('Submit your own photo for a future approved exchange')
        .addAttachmentOption(option =>
            option.setName('photo')
                .setDescription('A photo of yourself that you choose to submit')
                .setRequired(true)
        ),

    async execute(interaction) {
        const photo = interaction.options.getAttachment('photo', true);

        if (!photo.contentType || !photo.contentType.startsWith('image/')) {
            return interaction.reply({
                content: 'Please attach an image file.',
                ephemeral: true
            });
        }

        // This starter intentionally does not store or forward photos.
        // Add the consent, private exchange, and moderator approval workflow
        // before enabling photo collection or publication.
        await interaction.reply({
            content: 'Your image was received by Discord for this interaction, but this starter bot does not store or forward it. The private exchange and moderator-consent workflow must be implemented before photo submissions are enabled.',
            ephemeral: true
        });
    }
};
