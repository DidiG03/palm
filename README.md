# Palm

Palm is a Mac app that turns a hand pose into a Mac action. Open the app, hold your hand in front of the camera, and the Mac can change the volume, mute, play or pause, skip a track, open Mission Control, or save a screenshot.

The camera picture stays on your Mac. Palm does not upload it.

## Poses

| Pose | Default action |
| --- | --- |
| Thumbs up | Volume up, and it keeps rising while you hold it |
| Thumbs down | Volume down, and it keeps falling while you hold it |
| Fist | Mute or unmute |
| Open palm | Play or pause |
| Peace | Next track |
| Point | Previous track |
| OK sign | Screenshot, saved on the Desktop |
| Three fingers | Mission Control |

Each pose can be pointed at a different action, including Show desktop, Lock screen, or Do nothing. Lock screen asks you to hold the pose a little longer.

Live starts off, so opening Palm does not change the Mac until you turn it on.

## Open Palm on your Mac

```bash
npm install
npm start
```

`npm start` builds Palm and opens its window. Turn Live on, allow the camera, and hold a pose until the ring closes.

For day-to-day development, `npm run dev` opens the same window and reloads the interface as you edit.

Volume and mute work as soon as Palm is running on the Mac. The first time you play music, open Mission Control, show the desktop, take a screenshot, or lock the screen, macOS asks for permission:

- **Accessibility** for Mission Control, show desktop, and lock screen
- **Automation** for Music or Spotify
- **Camera** for the hand view
- **Screen Recording** for screenshots

If you launched Palm with `npm start`, macOS may list it as Electron until you install the app. Pick Music or Spotify in the side panel. That choice is remembered on this Mac.

On a computer that is not a Mac, Palm still opens and recognizes poses. The action log marks those as Preview: it shows what would happen, and the Mac is left alone.

## Install a Palm icon in Applications

On your Mac:

```bash
npm run pack
```

The installer is written to `release/`. The first time you open it, Control-click Palm and choose Open, because the build is not signed with an Apple developer account.

## Tests

```bash
npm test
```
