# Recording plan: 88 seconds

Film the live site. Do not use the local rehearsal clips as live footage.

## Set up (10 minutes)
1. Open a clean Chrome window with no address bar, tabs or bookmarks:

```bash
open -na "Google Chrome" --args --app=https://home-tongue-cas2a.sprites.app --user-data-dir=/tmp/ht-film --window-size=1280,748
```

Log in if the site is still private. Press Cmd+Option+I, type `innerWidth + "x" + innerHeight` in the console (expect about 1280x720), then close the tools. **Do not quit this window until filming ends**: quitting loses the visitor's cloth.
2. OBS: canvas 2560×1440, output 1920×1080, 60 fps. Add **macOS Screen Capture** (that Chrome window) and, for the sound, **macOS Audio Capture** set to Google Chrome (names vary by OBS version). Mute the microphone.
3. Notifications off. In the app the speaker icon must be on.
4. Record 10 seconds pressing **Hear Nana Rose** and play it back. The line under the button must read *"A synthetic voice (Deepgram)"*. If it says your device is reading, stop: that is not the product's voice. Then close the window, delete `/tmp/ht-film`, and open it again for a fresh cloth.

## Cursor
Move in one slow, straight motion. Rest half a second before each click. While she speaks or text is being read, park the pointer on the wood at the far left, off the cloth.

## Take A: one continuous recording
| Edit time | What to do | What is heard | Caption to burn in |
|---|---|---|---|
| 0:00–0:09 | Hold the opening 1 s, press **Hear Nana Rose**, wait for her to finish | `hello`, 8 s | *Fictional family. Synthetic voice.* |
| 0:09–0:19 | **Cook the first one**. Read 2 s. Drag the "just below the first knuckle" thread onto the square. Let "It holds" appear | sewing sounds | *You learn what the card says.* |
| 0:19–0:34 | **Nana Rose has something to add**. **Stay until her voice ends (15 s)** | `note`, 15 s | *…and what it doesn't.* |
| 0:34–0:42 | **Take up her needle**. **No, fold the rice away**. Wait. **No, fold the batch away** | knocks | *Fold away what doesn't matter.* |
| 0:42–0:50 | Click the **thin pot, high flame** square. Watch the needle. Click **4** | knocks | *How far does one stitch reach?* |
| 0:50–0:56 | Let it unfold to "One stitch, four places" | plucks | |
| 0:56–1:02 | Drag the ribbon **slowly**, pause halfway for 1 s, then pull to the end | plucks | *Nothing is saved until she pulls.* |
| 1:02–1:10 | Hold still on "Four changed. Twelve didn't move." until her voice ends | `close`, 3 s | *Four change. Twelve don't.* |

Then **stop touching the page**. Do not press "Back to your side".

## Take B: the agent, between visits
This wakes the Sprite once. **It needs your approval.** Close nothing except the tab (Cmd+W is fine, do not Cmd+Q). From a checkout of `a383698`:

```bash
scripts/qualify-worker.sh start
```

Wait 6 minutes, then:

```bash
scripts/qualify-worker.sh check
```

Start recording, reopen the site in the same profile (rerun the `open` command without deleting `/tmp/ht-film`), and hold 7 s on *"While you were away, the agent found something nobody has asked her… by the scheduled job"*. If that line is not there, say nothing about it: check the verdict and try one more run.

| Edit time | Picture | Caption |
|---|---|---|
| 1:10–1:17 | The return screen | *Between visits, an agent finds what nobody asked. It can't answer for her.* |

## Take C: evidence
In a terminal with a large font, set a bare prompt, clear, and print the saved verdict of a confirmed run (`ls evidence-live/` shows the file names):

```bash
PROMPT='$ '; clear
```

```bash
cat evidence-live/<stamp>-verdict.txt
```

The verdict names no account or organization. For transcription, show your earlier `voice --listen` output **cropped to the transcript and confidence** (no request ID), or put the sentence on a plain card. Do not rerun it just for the camera: it is a paid call.

| Edit time | Picture | Caption |
|---|---|---|
| 1:17–1:21 | Verdict | *Started by Fly's scheduler, checked against Fly's record.* |
| 1:21–1:24 | Transcript | *Deepgram Aura-2 speaks; Nova-3 read her closing line back, 13 of 13 words.* |
| 1:24–1:28 | The finished cloth and card from take A, slow zoom out | **Home Tongue. Ask while you can.** |

## Editing
- Her audio must stay the captured audio. In 0:19–0:34 you may detach it and lay the folding footage over its last 8 seconds.
- Cut waiting time, never the pull or the moment the four squares change.
- No music under her voice. Export 1080p; check it once with sound off (captions must carry it).
- Delete `/tmp/ht-film` afterwards.
