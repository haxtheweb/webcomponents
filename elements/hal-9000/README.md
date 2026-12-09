# &lt;hal-9000&gt;

9000
> Robot assistant tag, hopefully not evil

## Usage
To use this web component in your project you can utilize one of the following styles of syntax.

```js
/* In an existing JS module / web component */
import '@haxtheweb/hal-9000/hal-9000.js';

/* CDN */
<script type="module" src="https://cdn.hax.cloud/cdn/build/es6/node_modules/@haxtheweb/hal-9000/hal-9000.js"></script>
```

## Commands come from the shared registry

What hal-9000 listens for comes from [`@haxtheweb/voice-commands`](../voice-commands/README.md), where Merlin, the goggles and read aloud each register their own commands. Commands set on hal-9000's own `commands` property still work: they are registered as `hal-9000`, below every feature. It listens while `enabled` is on, or while any feature in the registry asks to (`voiceCommands.want(feature)`), continuously in that case.

Another voice on the page (read aloud reading a paragraph) can tell hal-9000 what it is saying with `noteSpoken(text, speaking)`, so the microphone never takes it for a command.

## Develop / Demo
Running `npm start` will start a local development server and open your default browser to display it. It will start watching *.js and lib/*.js files for changes automatically for your demo.
```bash
$ npm start
```


## Contributing

1. Fork it! `git clone https://github.com/haxtheweb/webcomponents.git`
2. Create your feature branch: `git checkout -b my-new-feature`
3. Commit your changes: `git commit -m 'Add some feature'`
4. Push to the branch: `git push origin my-new-feature`
5. Submit a pull request :D

9000

## License
[Apache-2.0 License](http://opensource.org/licenses/Apache-2.0)