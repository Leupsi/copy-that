# Copy That

**English** · [Deutsch](README.de.md)

Copy That imports photos, RAW files, videos and audio from memory cards or folders. Preview new files, see where each one will go and check how much space you need before you start.

**Windows x64** · English and German · [MIT license](LICENSE)

**[Download Copy That 6.2.0 for Windows](https://github.com/Leupsi/copy-that/releases/download/v6.2.0/Copy-That-Setup-6.2.0-x64.exe)** · [Release notes and SHA-256 checksum](https://github.com/Leupsi/copy-that/releases/tag/v6.2.0)

![Import preview showing six new files, two existing files and three skipped video thumbnails](docs/import.png)

## Choose a language

Copy That starts in English. Select **DE** in the top right to switch to German or **EN** to switch back. The app remembers your choice the next time you open it.

## Your first import

1. Select your memory card under **Source** and a separate folder under **Destination**.
2. Open **Import options** to choose file types and a folder layout. You can group files by date or by media type and date, keep the card’s folder structure or put everything in one folder. Date folders use each file’s last modified date.
3. Click **Create preview**. Check the destination folders and files marked **Existing**.
4. Choose **Copy** or **Move**, then click the button at the bottom right to start. The progress bar tracks bytes written, even when you’re transferring a single large video.

When you group files by **Type and date**, Copy That reuses an existing `Photos` or `Fotos` folder even after you switch languages.

When you choose **Move**, Copy That removes each file from the source once it has been successfully copied. If you cancel, completed transfers stay in place and Copy That removes the partial copy of the current file. Create a fresh preview to try again.

## Which files does Copy That skip?

**Video thumbnails.** Some cameras save a small JPEG alongside a video such as `C0042.MP4`. Copy That looks for common naming patterns, camera folders such as `THMBNL` and small JPEGs that share a video’s base name. The preview shows how many thumbnails were skipped. To include them, enable **Include video thumbnails** in the import options and create a fresh preview.

**Existing files.** Copy That treats a matching destination path and file size as an existing file. The scan does not compare file contents. If the name matches but the size differs, Copy That adds a suffix such as `(2)` to the new file’s name.

## Run from source

Install Node.js 22 or later and npm, then run these commands in the project folder.

```sh
npm ci
npm test
npm run build
npx electron .
```

`npm run dev` opens a browser demo with sample data. Use the Electron app to access local folders.

On Windows, `npm run electron:build:win` creates the installer in `dist-electron/`. The project also includes a macOS build target. Version 6.2.0 was tested on Windows.

## Contributing

[Bug reports](https://github.com/Leupsi/copy-that/issues) and pull requests are welcome. If Copy That misidentifies a thumbnail, please include the camera model, folder structure and a sample pair of filenames. Anonymized filenames are fine.

## License

Copyright © 2026 leupsi.com. Copy That is available under the [MIT license](LICENSE).
