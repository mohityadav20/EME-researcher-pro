# EME-Researcher-Pro

A modular tool designed for researching and analyzing Encrypted Media Extensions (EME) in Chromium-based browsers. This project demonstrates how EME calls can be intercepted and analyzed for educational purposes.

## Features
- **EME Interception**: Real-time logging of PSSH, ClearKey, and license requests.
- **Python Integration**: Uses Pyodide to run custom analysis scripts directly in the browser.
- **Extensible Schemes**: Support for multiple license request protocols via modular Python schemes.
- **Advanced Interception**: captures network traffic and headers required for stream analysis.

## Installation
1. Clone this repository.
2. Open Chrome/Edge and navigate to `chrome://extensions/`.
3. Enable **Developer mode**.
4. Click **Load unpacked** and select this folder.

## Usage
1. Open a website using EME.
2. Open the extension popup to view captured session data.
3. Use the integrated Python environment to analyze session keys.

## Dependencies
- This tool is for metadata analysis and logging. For stream downloading, users typically use external tools like [N_m3u8DL-RE](https://github.com/nilaoda/N_m3u8DL-RE).
- To use the analysis features, you must provide your own CDM research data (`device.wvd`) in the root directory.

## Legal Disclaimer
This project is for **educational and research purposes only**. It is intended to help developers and security researchers understand how EME works. Do not use this tool to violate the Terms of Service of any streaming platform or to infringe on copyrighted material.

## License
MIT
