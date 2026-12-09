# Assets, recovery and game sharing

These changes are implemented locally for the Grove Guard student-flow follow-up.
This page does not announce a new public release. The original trial used
[Grove Guard](https://github.com/armorup/zero-grove-guard) and its
[ZeroHub entry](https://zero.codepet.ca/hub?kind=game&id=game-r1423346579-grove-guard&version=0.1.0).

## Add images and audio

Open your project and choose **Add assets…** in Zero, or **Zero: Add Assets…**
from the Command Palette. Select local image/audio files. Zero creates
`src/main/resources` when needed and copies the files there; your originals stay
where they were.

For matching names, **Keep both** adds a number, such as `coin (2).wav`.
**Skip existing** keeps the project's existing file. Names are compared without
case, and existing assets are never overwritten. Cancellation can leave files
that already finished copying; the result reports the actual imported/skipped
counts.

The Zero Output channel lists ready-to-paste Java string literals. **Copy asset
paths** or **Zero: Copy Imported Asset Paths** copies the paths from the latest
import in this project. Keep the quotes:

```java
Image player = loadImage("/player.png");
Sound coin = loadSound("/coin (2).wav");
```

Choose at most 100 files, each at most 25 MiB and together at most 100 MiB.
Import accepts PNG, JPEG, GIF, BMP, WebP, WAV, MP3, AIFF, M4A and OGG filenames;
actual decoding depends on the runtime. Use **Run App** to check your media.
Import does not convert files or provide an audio preview player.

## Recover one file

Open one standalone student Git project in its own window. Save or undo unsaved
edits yourself, then open the file and choose **Recovery…**.

- **Review changes** opens native Source Control.
- **Discard changes in current file…** opens Source Control with instructions.
  Find that file under **Changes**, choose its **Discard Changes** action, and
  review VS Code's confirmation. Zero's handoff has not discarded anything.
  Avoid **Discard All Changes** when recovering one file.
- **Restore an earlier file version…** lists up to 40 changes to that path in
  local Git history. Choose a version, review the earlier/current diff, then
  select **Restore file** or cancel. Restoration changes only the editor text
  and supports Undo. Review, save, run the app, then **Commit & push** to record
  the correction. Earlier commits stay intact.

Restoration supports tracked UTF-8 student Java/resource-text files, README and
LICENSE, up to 512 KiB. Toolkit, private/generated files, links, merge conflicts
and partial clones are excluded. Files must already exist; this is not a whole
project rollback or deleted-file recovery tool. Local editor Timeline remains
available separately. Changes to the project, file or Git state during review
require starting Recovery again.

## Put a game on ZeroHub

Save your work and finish **Merge to main**. In the Run menu, choose **Publish &
open app**. Zero publishes the game to your GitHub Pages site and, when app
listings are enabled, adds it to ZeroHub **Projects** with a **Play** button.
Manage it in **My Projects** on ZeroHub. Share game is no longer offered in the
editor or on ZeroHub; games already accepted through it stay listed.

## Verified browser additions

Students still write ordinary Java and update their own objects explicitly.
These exact additions passed the strict resolved-member gate and real pinned
WebFX/GWT compilation:

| API | Verified members |
| --- | --- |
| `Math` | `hypot(double, double)`, `abs(double)`, `atan2(double, double)`, `sin(double)`, `cos(double)`, `PI` |
| `ArrayList` | `isEmpty()`, `remove(Object)`; existing `remove(int)` remains distinct |
| `KeyCode` | `ESCAPE`, `DIGIT1`, `DIGIT2`, `DIGIT3` |
| `Color` | `rgb(int, int, int)`; opaque channels from 0 through 255 |

Angles use radians. Object removal deletes the first equal item and returns a
boolean; index removal returns the removed item. Approval follows the resolved
declaring type and overload. For example, `Math.abs(long)`, `List.remove(Object)`,
`ArrayList.removeAll(Collection)` and four-argument `Color.rgb(...)` are rejected.
The browser profile now supports `KeyCode.DIGIT4` with the rest of the number row.
See the [browser export guide](WEB-EXPORT.md) for the current keyboard support.

## Maintainer acceptance limits

The API evidence includes 15 attribution tests, five real pinned compiler builds,
56 Headless Chrome assertions on macOS, and native JDK math/collection plus
pinned JavaFX RGB checks. Browser checks exercise real key events, RGB pixels,
range errors and the same math/list assertion source used on the JDK.

Asset/recovery/sharing fixtures exercise cancellation, collisions, stale state,
file preservation and handoff boundaries using disposable files/Git repositories
and mocked editor/GitHub surfaces. An isolated Mac development host additionally
verified native asset selection/import, historical diff/Restore, editor Undo/Redo,
and native per-file discard while preserving the imported asset. A native retest
verified discard guidance leaves Zero controls enabled while its notification
remains visible. VS Code auto-save settings still govern whether restored text
is saved automatically; Zero does not call save for restoration.
Fresh installed-kit/live account-provider acceptance, physical Windows, other
browser engines and physical audio remain pending. The original Grove
Guard trial's public deployment is earlier evidence; this follow-up has not
pushed, deployed or republished it.
