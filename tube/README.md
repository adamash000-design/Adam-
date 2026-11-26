# AdamTube

A video site in YouTube's dark style. Videos play through YouTube's embed player. Tapping the search button 3 times quickly opens a passcode screen (in French); the right code opens a private vault (styled with the Adam Glass design system, in `public/adam-glass/`) for links, notes, images and files, stored in Vercel Blob. A wrong code goes straight back to the video site.

## Deploying on Vercel
- Root Directory: `tube`
- Storage: a **private** Blob store connected to the project (this sets `BLOB_READ_WRITE_TOKEN`)
- The vault code is 1809 (only its hash is in `lib/auth.js`). An environment variable `VAULT_PIN` overrides it.

After 10 wrong codes in an hour, the vault refuses every code for that hour.

## Editing videos
`public/videos.js` holds the home-page list. Videos added with "יצירה" are kept in that browser only.

## Rebuilding the upload library
`npm install && npm run vendor` rebuilds `public/vendor/blob-client.js` from `@vercel/blob`.

This repository is deployed from the `tube` folder.
