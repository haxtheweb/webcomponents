# voice-commands

One shared table of voice commands for HAX. Merlin (super-daemon), the goggles and read aloud each register what can be said while it applies; `hal-9000` listens for the merged table. `<voice-commands>` shows what can be said right now.

## Why

Before this package, Merlin and the goggles each built their own command table and handed it to `hal-9000`, replacing whatever was there. A third feature (read aloud) would have been a third copy, and two features listening at once would have overwritten each other. The registry is the one place that says what can be said, settles phrases two features share, and tracks which features want the microphone.

## Registering commands

```js
import { voiceCommands } from "@haxtheweb/voice-commands/lib/voice-command-registry.js";

voiceCommands.register("read-aloud", {
  wake: true, // "Hey Future" / "Ok Future" in front is optional
  priority: 20, // higher claims a shared phrase first
  commands: [
    { id: "pause", say: ["pause", "hold on"], label: "Pause", run: () => reader.pause() },
    { id: "slower", say: "slower", run: () => reader.slower() },
  ],
  phrases: ["pause", "slower"], // words to bias recognition toward
});
voiceCommands.want("read-aloud", true); // ask hal-9000 to listen

// when the commands stop applying
voiceCommands.unregister("read-aloud"); // also stops wanting to listen
```

`commands` can also be an object keyed by phrase with a callback as the value, the form `hal-9000` has always taken.

Phrases use hal-9000's grammar: `(word)` is optional, `:name` takes one word, `*name` takes the rest of what was said.

| Option | What it does |
| --- | --- |
| `commands` | A list of `{ id, say, run, bare, label, hidden }`, or `{ phrase: callback }` |
| `priority` | Higher claims a phrase two features share; on a tie the most recent registration wins |
| `mutes` | Features silenced while this one is registered (the goggles mute `merlin` and `hal-9000`) |
| `wake` | Put the optional "Hey Future" / "Ok Future" in front of each phrase, except commands with `bare: true` |
| `phrases` | Words to bias recognition toward, where the browser supports it |

Fixed phrases are always tried before phrases that catch words (`*what`), so one feature's catch-all never takes another feature's command.

### Who registers what

| Feature | Priority | Notes |
| --- | --- | --- |
| `read-aloud` | 20 | Only while reading aloud with Voice control on; the commands change with the reading state (pause, resume, yes/no at a clip) |
| `goggles` | 10 | While Voice is on in the goggles' pod; mutes `merlin` and `hal-9000` |
| `merlin` | 0 | Merlin's commands while voice search is on |
| `hal-9000` | -100 | Anything set straight on `hal-9000`'s `commands` property |

## Reading the table

- `commandMap()`: the merged `{ phrase: callback }` table, the one `hal-9000` listens for
- `conflicts()`: phrases two features claimed at the last `commandMap()`, and who kept them
- `list(feature?, splat?)`: one line per command (its first phrase, without the wake words) for a list of things to say
- `phrases()`: the bias phrases of the active features
- `listening` / `wanting`: whether, and which, features want the microphone
- `subscribe(fn)`: hear every change; returns a function that stops

## `<voice-commands>`

```html
<voice-commands feature="read-aloud"></voice-commands>
```

Shows "You can say: “pause”, “next”, …" for one feature, or for everything that can be said now when `feature` is empty. It follows the registry and renders nothing when nothing can be said. It never listens.

## Rules the features keep

- Listening is off until the person turns voice on, behind HAX's speech consent (`HaxConsent`). Nothing starts listening because something else started.
- Every voice command is also a button.
- Spoken prompts use the same translation strings as the buttons.
- Speech goes to the browser's own recognition (on the device where available); nothing goes to a HAX service.

## Commands

- `yarn start`: development server
- `yarn run build`: format, analyze and write the docs data
- `yarn test`: run the tests

# Credits

A brighter future dreamed and developed by the Penn State [HAXTheWeb](https://hax.psu.edu/) initiative.
