# Troll media (optional)

The troll ("iPhone (7)") shows a cartoon and plays a sound until the team
mutes them. By default both are made in code:

- **Video:** a dancing teapot in sunglasses (`Teapot.tsx`).
- **Sound:** a kazoo jingle (the notes are `kazooTune` in `../content.ts`).

## Use your own clip

1. Film something short and silly (a few seconds; it loops). Keep it kind and
   only film people who said yes.
2. Put the files in this folder, e.g. `troll.mp4` and `troll.mp3`.
3. Check the names in `../content.ts`:
   ```ts
   trollVideo: 'troll.mp4', // .mp4 .webm .mov, or a picture/.gif
   trollSound: 'troll.mp3', // .mp3 .m4a .ogg .wav, or the same .mp4 to use its own sound
   ```
4. Restart `npm run dev`. If a file is missing, the teapot/kazoo is used, so
   nothing breaks.

The video always plays muted (the sound goes through the game's volume cap
and stops when the troll is muted). Keep files small (under ~2 MB): every
phone downloads them.

These files are committed with the code. If the clip shows youth members,
do not commit it: put it here only on the machine you deploy from.
