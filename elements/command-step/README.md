# &lt;command-step&gt;

One setup step: a command to run, what you should see when it works, and what to do if it doesn't.

```html
<command-step
  title="Check your files"
  command="ls -la ~/strongbad-emails"
  output="-rw-r--r--  1 strongbad  staff  1024 Dec  8 09:00 email-1.txt"
>
  <p>Check that you are in your home folder with <code>pwd</code>, then try again.</p>
</command-step>
```

| Attribute | What it is |
|---|---|
| `title` | What this step does, shown in the block header |
| `command` | The command to run. Plain text; line breaks are kept |
| `output` | What the command prints when it works. Leave it out to hide "You should see" |

The element's own content is the fixes, written in place in HAX with any blocks. It shows under **If it does not match**, closed for learners and open while HAX is editing. With no content, that part is hidden.

- The command and output are shown as text, never as HTML.
- **Copy** in the header copies the command and says whether it worked.
- A command or output too wide for the page scrolls inside its box, which joins the tab order only while it overflows.

## Usage

```js
import '@haxtheweb/command-step/command-step.js';
```

```html
<script type="module" src="https://cdn.hax.cloud/cdn/build/es6/node_modules/@haxtheweb/command-step/command-step.js"></script>
```

## Develop / Demo

```bash
yarn start
```

## License
[Apache-2.0 License](http://opensource.org/licenses/Apache-2.0)
