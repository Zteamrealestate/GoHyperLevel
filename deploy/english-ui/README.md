# English interface deployment overlay

Built from source commit b79b0d2618e900f2f8a0ef5cbd135652f680b5c1 with `npm run build`.
The Brotli archive maps relative build-output paths to base64 bytes. It contains frontend assets, form runtime assets and the server modules changed by the form-content and English-interface updates. Existing Hostinger startup customizations run after extraction. Contact data, messages and forms are preserved. The untouched built-in German team-chat channel is renamed to general.

SHA-256: `00a884a9870c1f0106cb38ff0a087e650830e4dfe2001426644cfaa095e4e7d7`
