# Form content deployment overlay

Built from source commit e55de5d with `npm run build`.
The Brotli archive is a JSON map of relative build output paths to base64 bytes.
It updates frontend assets and only the server modules needed for Header and Image fields.
The existing Hostinger startup customizations run after extraction. Persistent data is untouched.

SHA-256: `bea8b8801a1872f4f8e855b3caaf9f35c25c19da7a4a2076a40f2718da184619`
