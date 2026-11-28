# WALLPAPER HUB

A free wallpaper website with search, filters, likes, real file downloads, and a password-protected admin page.

## Files in this project
```
WALLPAPER HUB/
  package.json      list of tools the site needs
  config.json       YOUR admin password and port number
  server.js         the backend (database, uploads, downloads, login)
  data/db.json      the database (wallpaper info is saved here)
  uploads/          wallpaper image files
  public/index.html, style.css, app.js   the website
  public/admin.html                       the admin dashboard
```

## Run it on your computer
1. Install **Node.js** (LTS version) from https://nodejs.org and restart your computer.
2. Unzip this folder. Open `config.json` in Notepad and change `adminPassword` to your own password.
3. Open a terminal inside the folder:
   - Windows: open the folder, click the address bar, type `cmd`, press Enter.
   - Mac: right-click the folder, choose "New Terminal at Folder".
4. Type `npm install` and press Enter. Wait until it finishes (needs internet, only once).
5. Type `npm start` and press Enter.
6. Open **http://localhost:3000** in your browser. Stop the server with Ctrl+C.

## Upload your own wallpapers
1. Go to **http://localhost:3000/admin.html** and log in with your password.
2. Fill in the title, description and category.
3. Choose an image file for each resolution you have (Full HD, 2K, 4K, 8K). Leave the others empty: visitors only see download buttons for the files you upload. JPG and PNG are supported.
4. Click **Upload wallpaper**. Use Edit / Delete in the list below to manage wallpapers; download counts are shown there too.

The 16 sample wallpapers are generated placeholders: delete them in the admin page and add your own. Only upload images you own or have permission to share.

## Putting it online
Use a host that runs Node.js and keeps files permanently (for example Render or Railway with a persistent disk, or any VPS). Upload this folder, run `npm install` and `npm start`. Always change the admin password first, and use HTTPS.
