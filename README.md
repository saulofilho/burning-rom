# OREN BURNING ROM

![A CD burning at 8x while a pixel Rome burns behind the window](media/burning.png)

An ode to burning CDs in 1999: the capacity bar, the log, the buffer, and ten
minutes of not touching the computer. An emperor is said to have played the
fiddle while Rome burned. Read his name backwards and you get Oren. Here the
city burns while your disc does, and you get the fiddle.

**Live:** https://saulofilho.github.io/burning-rom/

It runs in the browser and needs nothing installed.

## How it goes

1. Pick songs, or drop in your own. The bar shows how close you are to 74 minutes.
2. Choose a speed and press **Burn**. A full disc takes about a minute at 8x.
3. Leave the PC alone. Moving windows, messages left open and saying yes to
   things all slow the PC down and empty the buffer.
4. Play the fiddle with <kbd>A</kbd> to <kbd>;</kbd>. Every note costs buffer too.
5. If the buffer reaches zero, the disc is a coaster: a CD good only
   for putting a mug on. It stays on your shelf with a coffee ring on it.

If an audio CD survives, what you played is burned after the last song as a
hidden track. Leave the disc running to hear it.

| A mix, written on with a marker | A coaster |
| --- | --- |
| ![Label side with handwriting](media/label.png) | ![A failed disc with a coffee ring](media/coaster.png) |

## Data CDs are real

Start a **New data CD**, add your own files, burn it, and press **Save .iso**.
The image is a valid ISO 9660 + Joliet disc and mounts like any other. Files
never leave the page. They are also forgotten when you reload it, so save the
image before that. Everything goes in one flat folder.

## What is true and what is not

- **True:** the spiral runs from 25 to 58 mm, so written minutes map to area.
  The burned part turns darker. The disc spins slower as the laser moves out.
- **Nearly true:** the pits under the microscope are your track titles, coded
  with the 14-bit run-length rule CDs use, but not with the official table.
- **Not true:** the clock runs nine times too fast, and very small jobs are
  slowed down so you can see them. No real disc is written.

## Install it

OREN BURNING ROM is an app: install it from the browser menu ("Install", or "Add to Home Screen" on a phone) and it opens in its own window, also without internet. `sw.js` lists the files it keeps; it is generated, and needs a rebuild when a file is added, renamed or removed.

## Run it

```bash
python3 -m http.server 9273 --directory burning-rom
```

Vanilla ES modules, no build, no libraries, no samples: the drive, the fiddle
and all 17 songs are synthesized with Web Audio.

```
src/main.js      windows, compilation, burn, shelf
src/burner.js    buffer, load and the phases of a burn
src/disc.js      both sides of the disc, and the microscope
src/rome.js      the city and the fire
src/audio.js     drive, fiddle, songs
src/iso.js       ISO 9660 + Joliet writer
src/library.js   made-up bands and files
```

## Names and marks

Oren, the bands, the songs and the icons are invented. This is a tribute to
the disc-burning programs of the late 90s, not a copy of one, and it is not
connected to any of them.
