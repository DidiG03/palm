# Palm

Palm turns a hand pose into a Mac action. Hold your hand in front of the camera, and the computer can change the volume, mute, play or pause, skip a track, open Mission Control, or save a screenshot.

The camera picture stays in the browser. After you hold a pose with Live on, Palm sends only the action name.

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

## Run it on your Mac

```bash
npm install
npm run dev
```

Open [http://127.0.0.1:3847](http://127.0.0.1:3847). Turn Live on, allow the camera, and hold a pose until the ring closes.

Volume and mute work as soon as the app is running on the Mac. The first time you play music, open Mission Control, show the desktop, take a screenshot, or lock the screen, macOS may ask you to allow `node` or the terminal:

- **Accessibility** for Mission Control, show desktop, and lock screen
- **Automation** for Music or Spotify
- **Screen Recording** for screenshots

Pick Music or Spotify in the side panel. That choice is remembered in this browser.

On a computer that is not a Mac, Palm still recognizes poses. The action log marks those as Preview: it shows what would happen, and the Mac is left alone.

## Pair a Mac from another browser

If Palm is open somewhere else and the Mac should still respond, start the bridge on the Mac and leave that window open:

```bash
npm run bridge
```

The bridge listens only on `127.0.0.1`. In Palm, choose **Look for the bridge** and enter the pairing code. A page from another site cannot run an action without that code.

## Privacy

Hand tracking runs in the browser with MediaPipe. Frames are not uploaded. With Live on, a request contains the action id, such as `volume_up`, and whether playback should use Music or Spotify.

## Tests

```bash
npm test
```
