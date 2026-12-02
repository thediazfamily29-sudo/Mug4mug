function isModerator(member) {
    if (!member) return false;

    return (
        member.permissions?.has('ManageGuild') ||
        member.roles?.cache?.has(process.env.MOD_ROLE_ID)
    );
}

module.exports = { isModerator };
