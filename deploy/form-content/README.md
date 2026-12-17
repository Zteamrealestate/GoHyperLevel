# Form content deployment overlay

Built from source commit 25eef0fd2a6ab478e5934d66091a0a77a92801bc with `npm run build`.
The Brotli archive is a JSON map of relative build output paths to base64 bytes.
It updates frontend assets and only the server modules needed for Header and Image fields.
The existing Hostinger startup customizations run after extraction. Persistent data is untouched.

SHA-256: `575a504bfe1cf9071a27c32efe3410adb39e7b45945f27233d60cb8bc9d8e16b`
