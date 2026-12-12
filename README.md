# Exiled Exchange 2 (Exile Lens fork)

The PoE 2 UI of [Exile Lens](https://github.com/vspsecond/exile-lens), a price
check overlay for Path of Exile 1 and 2. This repo is not an app on its own:
Exile Lens builds `renderer/` and ships it as `frontends/poe2`.
Download Exile Lens from its [download page](https://vspsecond.github.io/exile-lens/).

Based on [Exiled Exchange 2](https://github.com/Kvan7/Exiled-Exchange-2) by kvan7, itself a fork of Awakened PoE Trade by Alexander Drozdov (SnosMe),
trimmed to price check, settings, chat hotkeys, stash search and the
item and map check, and restyled. Only
`renderer/` (the Vue UI) and `ipc/` (the host contract) are kept; upstream's
Electron app, docs site and tooling stay in the original repo
(`scripts/trimmed-paths.txt` lists what is left out).

Not affiliated with or endorsed by Grinding Gear Games.

## License

MIT, see [LICENSE](LICENSE) (copyright of the original authors, kept as is).

Item names, game data and item images belong to Grinding Gear Games. The
images in `renderer/public/images/items/` (items the game's trade site has
no icon for, listed in `renderer/public/data/item-icons.json`) come from
[poe2db.tw](https://poe2db.tw).
