# PES 2013 UCL Native Overlay — Prototype 0.2

## User installation confirmed
- PES 2013 executable file version: 1.4.0.0
- 32-bit x86
- SHA-256: 5B1DD4FC86B6E92696762CAA0F92E4E59F026858131D1BE6A0418D1D2B275694
- Kitserver is not installed yet.

Kitserver 13.4.0.0 supports PES 2013 v1.04:
https://github.com/NiklasOff/kitserver/releases/tag/v13.4.0.0

## What the module does
- Registers one Kitserver overlay page.
- Activates while Kitserver reports a Cup / Exhibition overlay.
- F9 shows or hides a native in-game panel.
- Draws the panel with GDI into a DIB and uploads it into a managed Direct3D 9 texture.
- Hooks only Kitserver Direct3D Present and Reset callbacks.
- Does not patch PES executable code or write EDIT.bin, dt0f.img, dt04.img, or saves.

This is a proof-of-load/UI stage, not a playable 36-club tournament.

## Correction from public Kitserver source review
The exported KDrawText / KDrawTextAbsolute implementation in Kitserver 13.4 is commented out and returns immediately. The original 0.1 source would load but would not draw text. Version 0.2 avoids this no-op and draws its own D3D9 texture.

## Build
The included GitHub Actions workflow checks out the pinned Kitserver tag v13.4.0.0, injects this module source into its CMake tree, then builds x86 (Win32) Release using the Microsoft toolchain on a Windows runner. The resulting ucloverlay.dll is published as an Actions artifact.

## Test-copy installation only
1. Keep the original game in Program Files untouched.
2. Make a separate PES folder outside Program Files.
3. Install Kitserver 13.4.0.0 in that copy and Attach it only to the copied pes2013.exe.
4. Put ucloverlay.dll in kitserver/modules.
5. Add dll = modules\ucloverlay.dll under the existing [kload] section.
6. Launch the test copy, open Cup / Exhibition overlay, press F9.
7. Detach Kitserver or restore the untouched EXE copy to roll back.
