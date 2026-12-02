# MUG 4 MUG — Discord bot starter

## Included
- Discord.js v14 bot entry point
- Render Web Service health-check HTTP endpoint
- Slash-command loader
- Slash-command deployment script
- `/panel`, `/rules`, `/report`, and `/mug-submit` starter commands
- Placeholder exchange, moderation, and database modules

## Important status
This is a starter project, not a complete photo-exchange system.
`/mug-submit` intentionally does not store or forward photos. The member-selection,
acceptance, private-channel, two-party consent, moderator approval, and removal
workflow must be implemented and tested before real photo exchanges are enabled.

## GitHub setup
1. Upload the contents of this folder to the root of your `Mug4mug` repository.
2. Make sure `commands` is a folder containing the `.js` files.
3. Do not upload `.env` or your Discord token.
4. Keep `.env.example` as a blank template.

## Local command registration
Create a local `.env` file using `.env.example`, fill in the values privately,
then run:

```bash
npm install
npm run deploy
npm start
```

The deploy script registers guild slash commands using `CLIENT_ID` and `GUILD_ID`.

## Render Web Service
- Build command: `npm install`
- Start command: `npm start`
- Environment variables: `DISCORD_TOKEN`, `CLIENT_ID`, `GUILD_ID`,
  `MOD_ROLE_ID`, `MUG_REVIEW_CHANNEL_ID`, `MUG_PUBLIC_CHANNEL_ID`

The HTTP health endpoint listens on `PORT` (or 3000 locally).
