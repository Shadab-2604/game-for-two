# game-for-two · Midnight Isle

A phone-first, two-person New Year's Eve game. The Next.js project is independent of the portfolio.

## Play locally

Use Node 24 or newer. Run `npm ci`, then `npm run dev`. Open http://localhost:3100 and choose **Explore a sample island**, or fill in the form. For production mode run `npm run build` followed by `npm start`. Both use server.mjs locally so game WebSockets and Next.js upgrades have separate handlers.

Without credentials, accounts and media live in the git-ignored .local-island directory. This is for single-machine development only. Use sample data and a unique test password for local HTTP. Open the site using the computer's LAN address on both phones for same-network testing. A localhost invitation only works on the computer itself.

## A night for two

1. Choose two names and a gender. Add up to 15 photos, a private wish and optionally a YouTube link. Create a password-protected account. Each creator has one active world. A new login replaces the previous creator session.
2. Tap Share in the top right. Send the link privately. The first browser to press Join claims the partner seat for that device. The creator can replace the invitation to revoke access. Sessions use a 30-day cookie.
3. Walk independently with the touch stick, floor taps, WASD or arrow keys. Drag to look around and double-tap to reset. Walk across the bridges or use Map to jump to a destination. The creator can request Hold hands or Leave hands. The partner approves or declines each request. Approving Hold hands brings the partner to the creator and links travel until release. Both players can use Emotes, Together and Song.
4. In Gallery, tap a picture or use arrows to approach a frame. Tap the count to see the full image and the footprints to return. The creator can add more photos.
5. Open Theater is an open-air theater. Paste an embeddable YouTube link, take a seat, then press Play video on the central screen. Both players share the selection and control playback locally. Each player can stand up independently unless holding hands. For in-game playback the creator can upload an MP3 they have permission to share, under 4 MB. Each device starts its own player. Playback continues after closing the song panel.
6. At Aasmani Jhula choose Board wheel to ride or Get off to resume walking. Players holding hands board together. The creator chooses the dance, adjusts the Ferris wheel speed and launches fireworks to reveal the wish. An empty message gets a default New Year love note. Close the wish by tapping it. Delete the island from Settings to start over.

7. At Heart Plaza the creator can launch a heart-shaped fireworks display. Cross the northern bridges to visit Moonrise Castle. At Hot Air Balloon either player can board, join a flight or land. Holding hands links boarding and landing. The creator can launch hearts during the flight. Use the view button to switch between the basket, open island panorama and wide shot.

## Keyboard controls

Use WASD or arrow keys to walk, Q and R to turn, and C to center the view. V switches balloon views. E boards or exits the balloon or wheel, sits down or stands up at Open Theater, and enters or leaves the gallery. M opens the map and P opens video selection. The creator can use H to request or cancel a hand change and F to launch fireworks at the wheel. Escape closes the open panel or stops viewing. Click outside the embedded video to return keyboard focus to the game.

## Vercel

Deploy the New-Year folder as a separate Next.js project with Node 24, Fluid compute and the default build command. Leave the output directory on automatic. No custom server is needed on Vercel. The /api/ws route uses @vercel/functions. The client reconnects and falls back to HTTP polling on connection failure. Cross-instance updates read the current MongoDB revision every 650 ms per socket. Size the database accordingly.

Set server-only environment variables in Vercel before deployment and redeploy after any changes. For local cloud testing copy .env.example to .env.local.

- MONGODB_URI — MongoDB Atlas connection string with access to the midnight_isle database and permission to create indexes. Configure Atlas network access for your deployment.
- CLOUDINARY_URL — full Cloudinary environment URL from the console. Images and MP3s use authenticated delivery. Keep API secrets off the client.

Never commit .env files, private photos or local test data. Production requires MongoDB for accounts and Cloudinary for uploads. Test a private preview with two separate browser profiles before sharing. For public registration configure request limits and upload quotas in your hosting environment. There is no email verification or password recovery. Deleting an island removes its records and attempts media deletion. Check Cloudinary after provider outages.

## Tests

Run `node --test walk.test.mjs` to check all twelve bridges and the movement model. With the server running, use `npm test` with Google Chrome installed. The test creates a disposable account, opens two phone-sized sessions, tests invite and photo access, exchanges events and visits every venue, then closes the island. Use a development database. Screenshots go to test-results. Set BASE_URL to override localhost.
