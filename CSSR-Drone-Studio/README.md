# CSSR Drone Studio | Self-hosted edition

This source package includes the portfolio, drone animation, media, Owner Studio and standalone server. The website runs without a ChatGPT account. The owner signs in with a password. The public site and media are visible to anyone who can reach the server.

## Start in VS Code

1. Install Node.js 24. Extract the entire ZIP and use **File → Open Folder** to open the folder containing package.json.
2. Choose **Terminal → New Terminal** and run `node server.mjs`. Alternatively, press F5 and choose CSSR website and Studio. No package installation or build step is needed.
3. Open [the homepage](http://127.0.0.1:3000/) and [Owner Studio](http://127.0.0.1:3000/studio/). The username is `owner`. The first local run prints a temporary password in the terminal. It changes on each restart unless you configure one.
4. To keep the password, copy `.env.example` to `.env` and fill in STUDIO_PASSWORD with a unique value at least 16 characters long. Restart the server. Keep this file private.
5. Refresh the page after editing frontend files. Restart the server after backend changes. Ctrl+C stops it. Run `npm test` to exercise the backend using temporary files.

Use the Node server for the full experience. Opening index.html directly or using a static VS Code Live Server skips authentication, storage and the upload API.

## Editing guide

| File | What to edit |
| --- | --- |
| public/index.html | Homepage, headings, sections, navigation, email and social links |
| public/style.css and public/palette.css | Layout, responsive styles, fonts, Blue, Gold and Emerald themes |
| public/portfolio.js | Services, WhatsApp number, gallery, enquiries, process and FAQ |
| public/content.js | Starter video, package prices and client feedback |
| public/flight.js and public/rotors.js | Flight path, hover, timing and propeller positions |
| public/assets | CSSR logo, brochure, hero image, drone renders, helipad, cursor, sample film and cover |
| public/studio/index.html and editor.css | Owner Studio layout and styles |
| public/studio/editor.js | Media management, categories, packages and uploads |
| public/studio/frames.js and picker.js | Automatic frame selection and manual thumbnail picker |
| server.mjs | Owner login, streaming, saving, uploads and deletion |
| model.py | Blender source for the drone |
| reference/sites-worker.mjs | Original hosting-specific backend with owner identifier removed. The standalone server does not run it. |

The included film is the web-optimised Noah Sports Turf video from the website. Files and settings added separately through the private hosted Studio are stored outside the source repository and are not included. Upload those files again in your own Studio and check titles, categories, prices and contact details before launch. The hosted site remains independent.

## Managing the portfolio

Choose a theme, upload photos or videos and type a category for each film. Select **Pick video frame** for a new upload or **Change thumbnail** for a saved video. Scrub the timeline, choose **Use this frame**, then **Save changes**. You can also upload an image for the cover. The automatic picker checks up to 16 frames. Browser support varies by codec, particularly for MOV. H.264 MP4 is a practical choice. For external links, browser restrictions may prevent frame extraction.

The first save creates data/portfolio.json. Saved content then takes precedence over public/content.js. Uploaded files and thumbnails live in data/media. Back up the entire data directory together before deployments or deletions. Removing an uploaded item and saving deletes its unreferenced files. Bundled assets stay in public/assets until you remove them from the source. Interrupted uploads may leave temporary files in data/temporary. Clear these only with the server stopped and no pending uploads.

## Deploy on your domain

Use a single Node.js process on a host with persistent writable storage or use the included Dockerfile. Serve the app at the root of your domain. Static-only hosting cannot run this backend.

1. Transfer the project to the host. Keep .env, data and backups out of version control. Set the following configuration through your host's environment settings.
2. Set NODE_ENV to production, HOST to 0.0.0.0 on a private container network, PORT to the port expected by the host, and STUDIO_PASSWORD to a strong unique secret. Set DATA_DIR to a mounted persistent directory outside public, such as /data. Grant the app write access.
3. Start with `node server.mjs`. Route your domain to the service through HTTPS. Preserve the original Host and Authorization headers. Allow at least 10 MiB per request for the 8 MiB upload chunks. Restrict direct access to the backend port and rate-limit sign-in attempts at the proxy. Use HTTPS for the owner login.
4. Check the homepage and /studio/ on your domain. Test a small upload, save, restart the service and confirm the item remains. Keep one server instance per data directory. Use a private browser window for Studio on shared devices and close it when done.

### Docker option

From the project root, set STUDIO_PASSWORD in your shell or deployment secrets. The Dockerfile sets the remaining production defaults. These commands bind the service to the local machine for testing or an HTTPS reverse proxy.

```sh
docker build -t cssr-studio .
docker volume create cssr-data
docker run -d --name cssr --restart unless-stopped -p 127.0.0.1:3000:3000 -e STUDIO_PASSWORD -v cssr-data:/data cssr-studio
```

### Optional 3D edits

The website already includes all 61 rendered views. To regenerate them, back up the renders and rotors.js, install Blender 4.3, and run these commands from the project root. This overwrites the existing renders and rotor coordinates.

```sh
cd public
blender -b -P ../model.py -- -30 31
```
