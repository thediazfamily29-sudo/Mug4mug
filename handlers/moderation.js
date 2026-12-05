const { PermissionFlagsBits } = require('discord.js');

function isModerator(member) {
    if (!member) return false;

    const hasManageGuild = member.permissions?.has(
        PermissionFlagsBits.ManageGuild
    );

    const moderatorRoleId = process.env.MOD_ROLE_ID;

    const hasModeratorRole = moderatorRoleId
        ? member.roles?.cache?.has(moderatorRoleId)
        : false;

    return Boolean(hasManageGuild || hasModeratorRole);
}

module.exports = { isModerator };
