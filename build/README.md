# Build Assets

This folder contains assets needed for building the installer.

## Icon Files

You need to create icon files for each platform:

### Windows (icon.ico)
- **Format**: .ico file
- **Size**: 256x256 pixels (or multiple sizes: 16, 32, 48, 64, 128, 256)
- **Tools**: 
  - Use [ICO Convert](https://icoconvert.com/) online
  - Or [png2ico](http://www.winterdrache.de/freeware/png2ico/) tool

### macOS (icon.icns)
- **Format**: .icns file
- **Sizes**: Multiple (16, 32, 64, 128, 256, 512, 1024)
- **Tools**:
  - Use Image2Icon (Mac app)
  - Or `iconutil` command line tool on Mac

### Linux (icon.png)
- **Format**: .png file
- **Size**: 512x512 pixels minimum
- **Format**: PNG with transparency

## How to Create Icons

1. **Start with a high-quality logo** (1024x1024 PNG recommended)
2. **Use online converters**:
   - Windows: https://icoconvert.com/
   - macOS: https://cloudconvert.com/png-to-icns
   - Linux: Just resize your PNG to 512x512

3. **Place files in this folder**:
   ```
   build/
   ├── icon.ico     (Windows)
   ├── icon.icns    (macOS)
   └── icon.png     (Linux)
   ```

## Default Icon

If no icon is provided, electron-builder will use the default Electron icon.

