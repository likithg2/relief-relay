# Shared depot deployment

This service is separate from the static offline edition. Use a single instance behind an HTTPS reverse proxy. The proxy must preserve Host, replace X-Forwarded-Proto with https, restrict login attempts and block direct external access to the container port. Configure TLS at the proxy. Never expose the Node port directly to the internet.

Build the supplied Dockerfile. Mount a persistent directory at /data writable by UID 1000 and configure the following environment variables.

- RELAY_DB is /data/relay.db
- RELAY_ORIGIN is your exact public HTTPS origin without trailing slash
- RELAY_USERS is a secret JSON object keyed by operator alias. Each entry contains role and token. Assign dispatcher for requests and reservations, depot for stock and dispatch, receiver for final receipts or observer for read-only access. Each operator needs a unique random 32-byte value encoded as 64 lowercase hex characters.
- PORT defaults to 8080.

Use your hosting provider's secret manager. Keep credentials out of Git, logs and frontend files. The browser asks for the operator alias and token through HTTP Basic authentication. Use individual browser profiles, close the session after use and rotate or remove credentials by updating secrets and restarting the service. All operators see the whole ledger.

Before use, test unauthorized, read-only, cross-role and stale requests against the deployed proxy. Confirm the data persists after restarting the instance. Stop writes before backing up the database and test restoring the backup into an isolated instance. A single SQLite volume has no automatic failover. No field validation, external security review or hosted durability test is claimed. Do not use for emergency operations.
