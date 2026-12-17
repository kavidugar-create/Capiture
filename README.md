# Capiture
A financial-literacy life simulation. Live four independent lives, make realistic money decisions, and learn why each choice matters.

The game is published with GitHub Pages at **https://5tanv.github.io/Capiture/**.


## Run the local account edition

Double-click **Start Capiture.command** in Finder to start the compiled website and display a local testing invitation. Open the loopback address printed in Terminal. For the first launch on a Mac, the local server certificate needs to be trusted for this address before signing in.

With Node 24 and OpenSSL installed, run `npm run build` after installing the locked dependencies. If the compiled `dist` folder is already present, start directly with `node server/local.mjs`. The service prints its HTTPS loopback address. Its self-signed certificate is specific to this computer. The server binds to 127.0.0.1. The static Pages build supports guest play.

The local server writes its server-only certificate to `capiture-server.pem` in the private account directory. It is valid for 180 days and identifies only `127.0.0.1`. On macOS, a user who chooses to trust this local service can add the **public certificate** to their own login keychain with SSL trust limited to that IP. For the default data directory, run the following once after the server has started.

```sh
security add-trusted-cert -r trustRoot -p ssl -s 127.0.0.1 -k "$HOME/Library/Keychains/login.keychain-db" "$HOME/.capiture-local/capiture-server.pem"
security verify-cert -L -p ssl -n 127.0.0.1 -c "$HOME/.capiture-local/capiture-server.pem"
```

Run `node server/local.mjs invite` to issue a single-use invitation for an adult testing this local copy. It expires in 24 hours. In **Profile → Use invitation**, choose a nickname and a unique password. Keep the password in a password manager. Signing in opens a separate account game. Guest backups never become verified first-answer results.

The operator can run `node server/local.mjs requests` to see nicknames that requested privacy help. Respond to the local tester directly. A player can download their data or delete their account in Profile. There is no email delivery or identity-based password recovery. If a password is lost, an operator must verify the requester outside the game before any administrative intervention.

`CAPITURE_DATA_DIR` selects a private directory for SQLite, the save encryption key and TLS files. It defaults to `~/.capiture-local`. Keep this directory outside the website and protect it with OS permissions and disk encryption. Test runs should use a temporary directory. A single key protects account save snapshots. Possession of the key and database allows decryption. Account nicknames, server-scored first answers and privacy-request flags are stored in SQLite separately from those encrypted snapshots.

## Tests and release checks

`npm test` covers the browser game and campaigns. `npm run test:accounts` exercises registration, sessions, isolated saves, first answers, conflicts and deletion. The Pages workflow gates the static build on both. The test suites use the Node test runner. Vite compiles TypeScript and asset imports for the tests without starting a web server. The large campaign module includes the four authored story banks.

For curriculum changes, review the lesson's linked sources, fictional assumptions and quiz explanations, and update the lesson version if the assessment changes. Record the reviewer and review date in the change that publishes it. For a public service serving children, establish the actual operator and family contact, age and consent process, hosting and retention practices, incident response and art permissions before accepting personal data. Local invitations do not verify parental consent. Font and library notices are bundled in `public/licenses.txt`; the supplied project does not identify the rights holder of each illustration.
