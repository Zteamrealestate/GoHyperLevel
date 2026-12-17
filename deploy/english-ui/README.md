# English interface deployment overlay

Built from source commit d6a81b674e4f42604d10b8cd00bcbacd704bb60f with `npm run build`.
The Brotli archive maps relative build-output paths to base64 bytes. It contains frontend assets, form runtime assets and the server modules changed by the form-content and English-interface updates. Existing Hostinger startup customizations run after extraction. Contact data, messages and forms are preserved. The untouched built-in German team-chat channel is renamed to general.

SHA-256: `4fad2d4cdc8356dc117d5ba2339672dcd5684b8c6eb89cf282315102a5ff1fa3`
