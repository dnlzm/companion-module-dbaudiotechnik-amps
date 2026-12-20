# d&b audiotechnik Amps - community BETA

> ## ⚠️ WARNING - READ THIS BEFORE YOU INSTALL
>
> **This is an unofficial community prototype made for fun. It is NOT a solid, reliable tool.**
>
> - **Use it entirely at your own risk.** It can switch inputs, change gain, EQ, delay and CPL, mute and power
>   amplifiers. A wrong click, a bug or a reconnect can send **unexpected, very loud signals through your PA**.
> - **There be dragons.** Do not use it on a live show, in a venue, or with any system where a sudden blast
>   could hurt people or damage loudspeakers. Test only with the amps muted or the loudspeakers disconnected.
> - **No support.** By using this module you give up any support request and any complaint about the connected
>   equipment, to the author or to **d&b audiotechnik**. This project is **not made, endorsed or supported by
>   d&b audiotechnik** (or Bitfocus). Do not contact the manufacturer about it.
> - **No warranty** of any kind, see [LICENSE](./LICENSE). Whatever happens is on you.
>
> If you do not accept this, do not install it.

## What is this

A fork of [bitfocus/companion-module-dbaudiotechnik-amps](https://github.com/bitfocus/companion-module-dbaudiotechnik-amps)
(MIT, original work by Alexander Kettner and contributors) with extra features for the **U357N** and a
Stream Deck+:

- **EQ dials:** band select (EQ1 / EQ2, bands 1-16), frequency, Q (slope on shelving filters), gain, band on/off.
- **Input page:** M1-M4 and A1 on/off and input gain.
- **Delay** (ms, on/off) and **CPL** (-9..+5 dB).
- Values are read from the amp when connecting and follow changes made in R1.

It has a different module id (`dbaudiotechnik-amps-community-beta`), so it does **not** replace the official
module and does not touch your existing connections to it.

## Install (Companion developer modules path)

1. Download this repository (branch `argus-improvements`) as a ZIP from GitHub, or a release ZIP if one is
   attached, and unpack it into its own folder, for example `C:\companion-dev-modules\companion-module-dbaudiotechnik-amps`.
2. A plain download has no dependencies. Install [Node.js](https://nodejs.org) and run `npm install` (or `yarn`)
   inside the module folder, unless the ZIP already contains a `node_modules` folder.
3. In Companion open **Settings, Advanced, Developer modules path** and select the folder that **contains**
   the module folder (here `C:\companion-dev-modules`). Restart Companion.
4. Add a connection, choose **d&b audiotechnik Amps (community beta)**, enter the IP of the amp and set the
   amp type to **U357N**.
5. Open **Presets**, connection **U357N**, and drag the tiles and knobs onto the Stream Deck+ pages.
   Presets are copies: after updating the module, drag them again to get the changes.

To update, download again, replace the folder and restart Companion.

Maintainer note: `companion/manifest.beta.json` is the manifest with the separate beta module id. For a beta ZIP, copy it over `companion/manifest.json`. The development copy keeps the original id, because changing the id detaches existing connections.

## Known limits

- Only tested with one U357N and Companion 5 on Windows. Other amps and platforms are untested.
- The delay does not go below about 1.1 ms on the tested amp.
- A long press on a Stream Deck+ touch tile cannot be detected (hardware driver limit).
- Expect bugs. Report them as GitHub issues if you like, but there is no guarantee of any reply or fix.

## Credits and licence

Original module: Alexander Kettner and Linus Wileryd (Bitfocus community). Beta features: dnlzm.
See [HELP.md](./companion/HELP.md) and [LICENSE](./LICENSE) (MIT).

## Updates

2.1.0-beta.1 - Community beta: U357N EQ dials, input / delay / CPL dials, own module id
<br>
0.1.0 - Start Projekt implment Power / Mute Actions and Feedback
<br>
0.1.1 - Add Variables Amp Infos/ Power State / Mute State
<br>
0.1.2 - Fix Reconnection after close with Error
<br>
0.1.3 - Name change to companion-module-d&b-amp
<br>
0.2.0 - Start of implementation different types of amplifiers
<br>
0.2.1 - Add Support 40D
<br>
0.3.0 - Add Support for 10D, 30D, D20, D80 and array processing preset selection for D20 amps
<br>
0.3.1 - update dependency AES70
<br>
0.4.0 - Add AmpPreset Recall and Variables AmpPreset Names / AmpPreset State
<br>
1.0.0 - Add Variable Last Amp Preset Recall / Feedback Last Amp Preset Recall (First release)
<br>
1.0.1 - Name changed to companion-module-dbaudiotechnik-amps to adapt to other modules from d&b audiotechni
<br>
1.0.2 - Update HELP.md Note that some actions still need to be tested removed. Testing completed!
<br>
1.1.0 - Add EQ Control | Delay Control | Input Gain Bypass | Channel Level Set 
<br>
1.1.1 - Fix Dealy readout and set (5D)
<br>
1.1.2 - Fix Mute State Feedback
<br>
1.2.0 - Fix EQState feedback, setAmpPower missing type arg for 5D, SeqFrequency typo in OcaFilterDB, switch-case block scope in eqBandToObjKey, destroy() syntax error, replace console.log with this.log in 5D delay, fix label typos in feedbacks and actions
<br>
2.0.0 - Add EQ Parameter Variables and Feedbacks | Add support for 25D, D25 and D90 | Simplify Delay Readout and Set | Fix EQ actions not working correctly | Breaking: EQ bypass and delay bypass variables renamed (numbered 1-4)