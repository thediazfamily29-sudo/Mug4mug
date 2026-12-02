# MUG 4 MUG

A consent-first Discord bot starter.

## Included
- `/panel` for moderators to post a member selector
- Private invitation with accept/decline
- Private channel for two participants after acceptance
- `/rules`
- `/report` to the configured review channel
- `/mug-submit` status message

## Important limitations
This starter does **not** collect, store, review, forward, or publish photos. Photo exchange and public posting are intentionally disabled. Do not enable photo handling without a careful consent and moderation workflow. Only appropriate, non-intimate content should ever be allowed.

The invitation is sent by DM. The bot needs permission to create channels and manage channel permissions. If a member has DMs disabled, they may not receive the invitation.

## Setup
1. Install Node.js 20 or newer.
2. Run `npm install`.
3. Copy `.env.example` to `.env` and fill in the values locally. Never upload `.env` or share your bot token.
4. In Discord Developer Portal, enable the bot and invite it with `bot` and `applications.commands` scopes. Give it View Channels, Send Messages, Embed Links, Manage Channels, and Manage Roles only as needed.
5. Run `npm run deploy` locally to register slash commands.
6. Run `npm start` locally, or deploy to Render with Build Command `npm install` and Start Command `npm start`.
7. On Render, add the environment variables from `.env.example` in the service dashboard. Do not commit secrets.

## Environment variables
- `DISCORD_TOKEN`: bot token
- `CLIENT_ID`: application ID
- `GUILD_ID`: server ID for guild command registration
- `MOD_ROLE_ID`: moderator role ID
- `MUG_REVIEW_CHANNEL_ID`: private moderator report channel ID
- `MUG_PUBLIC_CHANNEL_ID`: reserved for a future consent-based publishing feature; unused here

## Render note
The default filesystem on a typical Render web service may not be durable across deploys/restarts. This starter does not persist exchange records. Use a durable database before depending on records.
