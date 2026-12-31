# game-for-two · Midnight Isle

A phone-first, two-person New Year's Eve game. The Next.js project is independent of the portfolio.

## Play locally

Use Node 24 or newer. Run `npm ci`, then `npm run dev`. Open http://localhost:3100 and choose **Explore a sample island**, or fill in the form. For production mode run `npm run build` followed by `npm start`. Both use server.mjs locally so game WebSockets and Next.js upgrades have separate handlers.

Without credentials, accounts and media live in the git-ignored .local-island directory. This is for single-machine development only. Use sample data and a unique test password for local HTTP. Open the site using the computer's LAN address on both phones for same-network testing. A localhost invitation only works on the computer itself.

## A night for two

1. Choose two names and a gender. Add up to 15 photos, a private wish and optionally a YouTube link. Create a password-protected account. Each creator has one active world. A new login replaces the previous creator session.
2. Tap Share in the top right. Send the link privately. The first browser to press Join claims the partner seat for that device. The creator can replace the invitation to revoke access. Sessions use a 30-day cookie.
3. Drag the view, double-tap to reset, tap the floor to walk, and use Map to travel. The creator leads. Both players can use Emotes, Together and Song.
4. In Gallery, tap a picture or use arrows to approach a frame. Tap the count to see the full image and the footprints to return. The creator can add more photos.
5. Sangeet shares a YouTube link that opens externally. For in-game playback the creator can upload an MP3 they have permission to share, under 4 MB. Each device starts its own player. Playback continues after closing the song panel.
6. Choose a dance or a swing speed. Launch fireworks at Aasmani Jhula to reveal the wish. Close the wish by tapping it. Delete the island from Settings to start over.

## Vercel

Deploy the New-Year folder as a separate Next.js project with Node 24, Fluid compute and the default build command. Leave the output directory on automatic. No custom server is needed on Vercel. The /api/ws route uses @vercel/functions. The client reconnects and falls back to HTTP polling on connection failure. Cross-instance updates read the current MongoDB revision every 650 ms per socket. Size the database accordingly.

Set server-only environment variables in Vercel before deployment and redeploy after any changes. For local cloud testing copy .env.example to .env.local.

- MONGODB_URI — MongoDB Atlas connection string with access to the midnight_isle database and permission to create indexes. Configure Atlas network access for your deployment.
- CLOUDINARY_URL — full Cloudinary environment URL from the console. Images and MP3s use authenticated delivery. Keep API secrets off the client.

Never commit .env files, private photos or local test data. Production requires MongoDB for accounts and Cloudinary for uploads. Test a private preview with two separate browser profiles before sharing. For public registration configure request limits and upload quotas in your hosting environment. There is no email verification or password recovery. Deleting an island removes its records and attempts media deletion. Check Cloudinary after provider outages.

## Tests

With the server running, use `npm test` with Google Chrome installed. The test creates a disposable account, opens two phone-sized sessions, tests invite and photo access, exchanges events and visits every venue, then closes the island. Use a development database. Screenshots go to test-results. Set BASE_URL to override localhost.
