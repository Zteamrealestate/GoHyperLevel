# English interface deployment overlay

Built from source commit b61b3241e17eb467ceac36f5faed5e498ed04e53 with `npm run build`.
The Brotli archive maps relative build-output paths to base64 bytes. It contains frontend assets, form runtime assets and the server modules changed by the form-content and English-interface updates. Existing Hostinger startup customizations run after extraction. Contact data, messages and forms are preserved. The untouched built-in German team-chat channel is renamed to general.

SHA-256: `c33beeb07442b07f7b812db82a9abc9aa86eb2ff4023feb38dac3b71d22dee59`
