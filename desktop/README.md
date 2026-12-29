# NIQ STUDIO AI — Windows Desktop

Independent Windows 11 desktop application. The GitHub Pages web app remains separate and is not modified by this desktop project.

## Product requirements

- Vocal-production workflow only: record/import voice, edit vocal takes, process and mix.
- Native low-latency audio engine with selectable input/output devices, sample rate and buffer size.
- VST3 64-bit host: scan installed plug-ins, validate binaries, instantiate effects, display the plug-in editor, process audio in real time, bypass/reorder/remove effects, and save/restore plug-in state.
- Keep plug-ins installed on the user's computer. Never copy, bundle, patch, or bypass licensing for Waves, Antares, or other commercial plug-ins.
- Native vocal tools (cleanup, EQ, de-esser, compression, limiter) remain available when third-party plug-ins are absent.
- Windows installer and versioned releases; the website's download link will point to the Releases page.

## Technical direction

Use a native C++ audio application and Steinberg's VST 3 SDK (MIT-licensed) for plug-in hosting. The VST 3 SDK is the plug-in/host interface, not a complete audio engine or finished host; NIQ must implement device I/O, plug-in discovery, lifecycle management, audio processing, state persistence, crash handling, and UI.

The first supported plug-in format is VST3 x64. VST2 and AAX are out of scope unless separately validated and legally supported. Plug-ins are discovered from standard Windows VST3 locations and user-selected folders; discovery must never assume every installed plug-in is compatible.

## Build milestones

1. Native Windows app shell and audio-device engine.
2. VST3 scanner and compatibility report.
3. Load one effect safely and pass live audio through it.
4. Build the vocal channel and effect chain (insert, reorder, bypass, remove).
5. Persist sessions and plug-in state; recover safely from plug-in failures.
6. Installer, signing/release process, and in-app update notification.

## Quality gates

- No changes to the web DAW as part of desktop work unless explicitly requested.
- No claim that a plug-in works until tested on Windows 11 with that actual plug-in.
- No claim that an installer is ready until a Windows build has completed and the artifact has been checked.
- Test with dry voice, loud peaks, silence/noise, long sessions, and common sample rates/buffer sizes.
- Report unsupported plug-ins clearly instead of crashing the whole DAW.

## Licensing and third-party software

The VST 3 SDK is MIT licensed; retain its required copyright and license notices when incorporating it. Third-party plug-ins remain the user's licensed software and are loaded from their installed locations. Review each dependency's license before distribution.
