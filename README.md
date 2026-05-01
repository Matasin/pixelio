# Pixelio

Pixelio is a browser-based pixel art editor built with React, TypeScript, and Vite.

## Features

- Pencil, eraser, fill bucket, and color picker tools
- Color palette with custom color input
- Adjustable brush size
- Layer add, duplicate, remove, select, and visibility controls
- Undo and redo
- Grid toggle and zoom controls
- Local autosave
- PNG export
- Netlify static deployment config

## Local Development

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run build
npm run preview
```

## Netlify

Netlify can use the included `netlify.toml`:

- Build command: `npm run build`
- Publish directory: `dist`
