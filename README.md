# Snowdrift ❄

**Let it snow on your actual website.**

[Live demo](https://catchmikey.github.io/snowdrift/) · [Pick your effects and copy the code](https://webodew.com/snow)

Most holiday snow scripts rain dots over your page. Snowdrift reads your layout. The snow lands on your headlines (on the actual letters, line by line), piles up on your buttons and images, and flies off when you swipe it with your mouse.

One script tag. No dependencies. Works in Webflow, WordPress, Framer, Squarespace, plain HTML, anything.

## What it does

- **Snow that lands.** Headings, buttons and images become ledges. Piles grow over time with soft, rounded edges.
- **Swipe it off.** Drag your cursor through a pile and the snow flies, then falls and lands somewhere else.
- **Click to shake it.** Click a snowy button and its snow pops off. The click still goes through.
- **Scroll hard, it falls.** A fast flick of the page shakes the piles loose.
- **String lights.** A swinging garland across the top of the screen. Brush it with your cursor and it sways. Scroll and it bounces. The bulbs twinkle, chase and blink.
- **Frost.** The glass frosts over at the edges with ice ferns. Wipe it clear with your cursor. It freezes back after a few seconds.
- **A snowman.** He rolls himself up out of the snowbank, watches your cursor and waves. Knock him over and he builds himself again.
- **Santa's sleigh.** Rides along the bottom of the screen as you scroll down the page.
- **Turns itself off.** Set an end date and it disappears on its own in January.

## Install

Paste this before the closing `</body>` tag:

```html
<script src="https://webodew.com/snowdrift/snowdrift-1.0.7.js"
        data-effects="snow lights"
        data-until="2027-01-06"
        defer></script>
```

Want to pick your effects and copy a ready-made line? Use the picker at [webodew.com/snow](https://webodew.com/snow).

Rather load it from GitHub? jsDelivr serves any tagged version of this repo, minified:

```html
<script src="https://cdn.jsdelivr.net/gh/catchmikey/snowdrift@1.0.7/snowdrift.min.js" data-effects="snow lights" defer></script>
```

### In Webflow

1. Open **Site settings** and go to the **Custom code** tab.
2. Paste the script into **Footer code**.
3. Save and publish.

Want it on one page only? Paste it into that page's settings under **Before `</body>` tag** instead.

## Options

Set them as `data-` attributes on the script tag.

| Attribute | What it does | Default |
| --- | --- | --- |
| `data-effects` | Any mix of `snow`, `lights`, `frost` | `snow lights` |
| `data-until` | Switches itself off after this date (`YYYY-MM-DD`) | never |
| `data-surfaces` | CSS selector for what snow lands on | `h1, h2, h3, button, .button, .w-button, img, [data-snowdrift]` |
| `data-flakes` | How much snow. `0.5` is gentle, `2` is a storm | `1` |
| `data-max-pile` | Tallest pile, in pixels | `22` |
| `data-pile-rate` | How fast the piles build up | `1` |
| `data-start-pile` | From `0` to `1`. Piles already there when the page loads, so nobody has to wait | `0` |
| `data-ground` | Snowbank along the bottom of the screen | `true` |
| `data-ground-height` | Height of that snowbank, in pixels | `26` |
| `data-wind` | From `-1` (blows left) to `1` (blows right) | `0.2` |
| `data-frost-target` | CSS selector. Frost one section (like your hero) instead of the whole screen | whole screen |
| `data-frost-strength` | From `0` to `1`. How thick the frost is | `1` |
| `data-lights-sag` | How loose the lights hang. `1.02` is tight (stays clear of a nav), `1.15` is droopy | `1.09` |
| `data-flake-size` | Bigger or smaller flakes. `1.3` is 30% bigger | `1` |
| `data-click-puff` | A little puff of snow wherever someone clicks or taps | `true` |
| `data-frost-fade-bottom` | Pixels. Softens the bottom edge of `data-frost-target` | `0` |
| `data-lights-anchor` | CSS selector of a fixed bar (your nav). The lights hang from its bottom edge | top of screen |
| `data-snowman` | `true`, or a CSS selector so he only shows up on pages that match | `false` |
| `data-snowman-after` | Seconds before he builds himself. `0` means he's standing at load | `45` |
| `data-snowman-again` | Seconds before he rebuilds after a knock | `40` |
| `data-sleigh` | Santa's sleigh rides along the bottom as scroll progress | `false` |
| `data-sleigh-avoid` | CSS selector of bottom bars (a cookie banner) the sleigh flies over | none |
| `data-weave` | CSS selector of a headline. A light string weaves through its letters | none |
| `data-drift` | CSS selector of headings where snow banks up at the base of the letters | none |
| `data-toggle` | Small snowflake button so visitors can turn it off | `true` |
| `data-remember` | The button remembers "off" on the next visit (uses localStorage). Set `false` to store nothing | `true` |
| `data-autostart` | Set to `false` to start it yourself with JavaScript | `true` |

### Element attributes

| Attribute | What it does |
| --- | --- |
| `data-snowdrift` | Snow lands on this element too. Add it to cards, logos, anything. |
| `data-snowdrift="text"` | Treat it like a headline: snow sits on each line of text. |
| `data-snowdrift-ignore` | Snow never lands on this element or anything inside it. |
| `data-snowdrift-cover` | A bar that piles should hide behind when they scroll under it. Sticky `header`, `nav` and `.w-nav` are detected for you. |

## JavaScript API

```js
Snowdrift.start({ effects: 'snow frost', flakes: 1.5 }); // start with options
Snowdrift.set({ effects: 'snow lights frost' });        // change effects on the fly
Snowdrift.blizzard(10);                                  // 10 seconds of heavy snow
Snowdrift.fill(0.8);                                     // pre-load every pile to 80%
Snowdrift.clear();                                       // melt everything
Snowdrift.stop();  Snowdrift.resume();                   // pause and play
Snowdrift.destroy();                                     // remove it completely
```

## Plays nice

- **Clicks still work.** The effects draw on one canvas that ignores the mouse, so every link and button behaves normally.
- **Reduced motion.** If a visitor has reduced motion turned on, it starts switched off. They can still turn it on with the toggle.
- **Remembers "off".** If a visitor turns it off, it stays off for them on every page.
- **Pauses in background tabs.** No wasted battery.
- **Light.** One canvas, no images, no libraries. About 0.5 ms per frame on a laptop.

## How it works

Every matching element gets a tiny height map along its top edge (one column every 4 pixels). For headlines it measures each line of text and the real top of the letters, so the snow sits on the type and not on the invisible box around it. Flakes that fall onto a ledge add to the height map, and the snow slumps sideways until it settles at a natural angle with rounded ends. Your mouse, clicks and scroll speed take snow back out of the map and throw it into the air as real particles, which can land again somewhere else.

The lights are a rope simulation (Verlet integration) pinned across the top of the screen. The frost is painted once with branching ice ferns, and your cursor erases a mask on top of it that slowly fills back in.

## License

MIT. Made by [Webodew](https://webodew.com).
