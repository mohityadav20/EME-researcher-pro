# Implementation Plan: N_m3u8DL-RE Command Generator

This plan outlines the addition of an automated command generator to the Widevine L3 Decryptor extension. The goal is to eliminate manual parsing of cURL data and keys, providing a one-click "Copy Command" experience.

## Goal Description
Create a "Download Command" tab in the extension popup that automatically assembles a complete, PowerShell-safe `N_m3u8DL-RE` command using captured network data and decrypted keys.

## Proposed Changes

### Extension Popup UI
#### [MODIFY] [popup/main.html](file:///d:/Brew/L3%20decryptor/widevine-l3-decryptor-master/popup/main.html)
- Add a "Download Command" section or tab.
- Add a read-only textarea to display the generated command.
- Add a "Copy Command" button.
- Add a settings input for the `N_m3u8DL-RE.exe` binary path (persisted in local storage).

### Extension Logic
#### [MODIFY] [popup/main.js](file:///d:/Brew/L3%20decryptor/widevine-l3-decryptor-master/popup/main.js)
- **Binary Path Management**: Load and save the user's local path to the downloader executable.
- **Command Assembly Logic**: Create a function `generateDownloadCommand()` that:
    1. Retrieves the currently selected MPD/M3U8 URL.
    2. Extracts headers (`Cookie`, `User-Agent`, `Referer`) from the captured request.
    3. Formats headers with single quotes (`'`) for PowerShell compatibility.
    4. Retrieves the keys from the result textarea.
    5. Combines everything into a single-line command starting with the `&` operator.
- **Auto-Update**: Trigger command generation whenever keys are successfully found or a different manifest is selected.

### External cURL Parser (Optional Tool)
#### [NEW] [popup/parser.js](file:///d:/Brew/L3%20decryptor/widevine-l3-decryptor-master/popup/parser.js)
- Add a utility to parse a raw `curl` string pasted from Chrome DevTools.
- This allows the user to manually paste data if the extension missed a specific request.

## Verification Plan

### Automated Verification
- I will verify that the generated string correctly escapes special characters (like `&` and `$`) found in Hotstar cookies.
- I will verify that the binary path is correctly saved and loaded from `chrome.storage.local`.

### Manual Verification
1. Open the extension on a site like JioHotstar.
2. Get the keys via the "Guess" button.
3. Check the "Download Command" section.
4. Verify that the generated command contains the correct URL, headers, and keys.
5. Copy and paste the command into PowerShell to verify successful download initialization.
