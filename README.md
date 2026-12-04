# SignSense AI

## Project status

The source code is on the GitHub `main` branch. The website has **not** been deployed or published to public hosting. It is currently intended to run locally for development and testing. Hardware and ML validation are still in progress.

## Backend and database

The API uses Node.js and MongoDB through Mongoose. User passwords are stored as salted scrypt hashes. Production deployments should use MongoDB Atlas; the application reads its connection from `MONGODB_URI` and does not require a local MongoDB server.

For local development, copy `server/.env.example` to `server/.env`, set `NODE_ENV=development`, and use your development values. The local database example is `mongodb://127.0.0.1:27017/signsense`. Run `npm install` and `npm start` from `server`, then run `npm run dev` from `client`. Vite proxies `/api` to the local API.

### SenseAI collections

The API creates the following collections and Mongoose indexes. MongoDB JSON Schema validators are also applied in Atlas.

- `Users`: profile fields, salted password hash and salt, role, and timestamps. Username and email have unique indexes. Password fields are excluded from API responses.
- `recognitions`: user reference, predicted text, optional confidence from 0 to 1, source, and timestamps. Indexed by user and creation time.
- `feedbacks`: user reference, original and predicted text, comments, status, and timestamps.

## API routes

- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- `GET /api/recognitions`, `POST /api/recognitions` (signed-in user)
- `POST /api/feedback` (signed-in user)
- `POST /api/device/prediction` (device key), `GET /api/device/prediction` (signed-in user)
- `GET /api/admin/users`, `/api/admin/feedback`, `/api/admin/recognitions`, `/api/admin/stats` (admin)
- `GET /api/health`

The recognition page displays incoming predictions and saves a stable symbol to the signed-in user's Atlas history. Sample connection predictions are not saved.

## Raspberry Pi integration

The current workflow is controlled from the Pi terminal. `hardware/pi_prediction_bridge.py` wraps either existing prediction script, forwards its printed predictions to the website, and converts confidence percentages to the API's 0–1 range. It expects output like `Prediction: A Confidence: 97.2%`. Press **Ctrl+C** in that Pi terminal to stop it. Run only one prediction script at a time.

For local development, run the website and API on the laptop and connect the Pi and laptop to the same hotspot or LAN. The API must be reachable from the Pi on port 4000; allow that port through the laptop firewall on the trusted local network if needed. On the Pi, download the bridge to `~/Desktop/capstone/pi_prediction_bridge.py` from `http://<laptop-lan-ip>:4000/api/device/bridge.py`. Set `SIGNSENSE_API_URL` to `http://<laptop-lan-ip>:4000/api/device/prediction` and `SIGNSENSE_DEVICE_KEY` to the same secret as `DEVICE_API_KEY` in `server/.env`. Keep the key private.

Run one of these commands from the Pi terminal:

```bash
python3 ~/Desktop/capstone/pi_prediction_bridge.py ~/Desktop/capstone/realtime_glove1.py
python3 ~/Desktop/capstone/pi_prediction_bridge.py ~/Desktop/capstone/realtime_two_glove.py
```

To check connectivity without the gloves, download `http://<laptop-lan-ip>:4000/api/device/sample.py` to `~/Desktop/capstone/send_sample_prediction.py` and run it while the signed-in recognition page is open:

```bash
python3 ~/Desktop/capstone/send_sample_prediction.py
```

For a future hosted setup, point `SIGNSENSE_API_URL` at the hosted HTTPS API and configure the matching `DEVICE_API_KEY` as a host secret. The local laptop IP is for development only.

## Deployment plan (not yet deployed)

No hosting service has been configured and no deployment has been performed. The notes below describe what must be configured when deployment is approved.

The Node server serves both the API and built React application on one domain. `render.yaml` provides a Render service configuration; it builds `client/dist` and starts the Node server.

Set these environment variables in the deployment service:

- `MONGODB_URI`: Atlas URI for the `SenseAI` database
- `JWT_SECRET`: long, unique random value
- `ADMIN_EMAIL` and `ADMIN_PASSWORD`: seeded administrator credentials
- `DEVICE_API_KEY`: private key shared with the Pi bridge

In Atlas Network Access, allow the backend service's outbound IP addresses or CIDR ranges. Keep credentials in deployment environment settings, never in source control. `server/.env` is local-only and must not be committed. Compass can connect to Atlas using the same cluster connection URI.

## Future scope

- Install a persistent Pi agent that starts at boot, polls for authenticated website commands, and launches/stops the selected glove script. This would remove the need to start prediction scripts manually in the Pi terminal; the current workflow remains terminal-controlled.
- Use durable device-command and connection state for production rather than in-memory state.
- Expand the landing page demo video and add captions or supporting walkthrough content.
