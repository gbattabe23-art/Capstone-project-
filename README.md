# SignSense AI

## Backend and database

The API uses Node.js and MongoDB through Mongoose. User passwords are stored as salted scrypt hashes. Production deployments should use MongoDB Atlas (or another hosted MongoDB provider); the application reads its connection from `MONGODB_URI` and does not require a local database server.

For local development, copy `server/.env.example` to `server/.env`, set `NODE_ENV=development`, put development values in it, and use `mongodb://127.0.0.1:27017/signsense` as the local URI. Run `npm install` and `npm start` from `server`, then run `npm run dev` from `client`. Vite proxies `/api` to the local API.

## Deployment

The Node server serves both the API and the built React application, so the site and API can share one HTTPS domain. `render.yaml` provides a Render web-service setup. It builds `client/dist`, then starts the Node server.

Before deployment, create a MongoDB Atlas cluster and database user. In the deploy service's environment settings, provide:

- `MONGODB_URI`: Atlas connection URI for the `SenseAI` database
- `JWT_SECRET`: a long, unique random value
- `ADMIN_EMAIL` and `ADMIN_PASSWORD`: credentials for the seeded administrator

Render generates `JWT_SECRET` from the blueprint. Set the Atlas URI and admin credentials as secret environment variables. In Atlas Network Access, allow the backend service's outbound IP addresses or CIDR ranges; Render lists them under the service's Connect panel. The first API startup creates the collections and admin account. Keep database credentials in environment settings, never in source control.

To browse the hosted database with MongoDB Compass, connect Compass to the same Atlas URI. For a local development database, use `mongodb://127.0.0.1:27017/signsense`.

### SenseAI collection structure

The API uses Mongoose schemas and creates these collections on startup:

- `Users`: `firstName`, `lastName`, `username`, `email`, `job`, `age`, `gender`, `state`, `passwordHash`, `passwordSalt`, `role`, and timestamps. Username and email have unique indexes. Password values are salted hashes and are excluded from API responses.
- `recognitions`: user reference, `predictedText`, optional confidence from 0 to 1, source, and timestamps. Indexed by user and creation time.
- `feedbacks`: user reference, `originalText`, `predictedText`, comments, status, and timestamps. Indexed by user and creation time.

The application validates documents with Mongoose. MongoDB server-side JSON Schema validators are defined in `server/src/database.js`; applying them to an existing Atlas database requires the one-time `collMod` permission. The runtime database user currently lacks that permission, so the validators have not been installed in Atlas.

### API routes

- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- `GET /api/recognitions`, `POST /api/recognitions` (signed-in user)
- `POST /api/feedback` (signed-in user)
- `GET /api/device/status`, `POST /api/device/control` (signed-in user)
- `GET /api/device/agent/command`, `POST /api/device/agent/status`, `POST /api/device/prediction` (device key)
- `GET /api/admin/users`, `GET /api/admin/feedback`, `GET /api/admin/recognitions`, `GET /api/admin/stats` (admin)
- `GET /api/health`

Recognition records can be submitted with `{ "predictedText": "A", "confidence": 0.98 }`. The Raspberry Pi prediction bridge forwards outputs from the existing glove scripts; the signed-in recognition page displays live predictions and saves stable symbols to history.

### Raspberry Pi prediction bridge

The Pi bridge forwards the existing prediction scripts' terminal output without changing their model or CSV. It expects the scripts to print lines in the form `Prediction: A Confidence: 97.2%`.

For local integration, run the website/API on the laptop and connect the Pi and laptop to the same hotspot or LAN. Set `DEVICE_API_KEY` in `server/.env` and restart the API. On the Pi, download the bridge with `curl -f http://<laptop-lan-ip>:4000/api/device/bridge.py -o ~/Desktop/capstone/pi_prediction_bridge.py`, then set `SIGNSENSE_DEVICE_KEY` to the same secret and `SIGNSENSE_API_URL` to `http://<laptop-lan-ip>:4000/api/device/prediction`. Start the Pi agent with `python3 ~/Desktop/capstone/pi_prediction_bridge.py`; it polls the API for website start/stop requests and launches only the fixed single- or two-glove script. Keep the agent running while using the recognition controls. The Pi uses an outbound connection to the API, so the website does not need to open a connection back to the Pi.

To check the prediction route before gloves are available, download `http://<laptop-lan-ip>:4000/api/device/sample.py` and run it while the signed-in recognition page is open. It displays a short sample without saving it to history. For example:

```bash
python3 ~/Desktop/capstone/send_sample_prediction.py
```

The agent converts confidence percentages to the API's 0–1 format. The signed-in recognition page displays incoming symbols and saves a stable symbol to that user's Atlas history. The API server must be reachable from the Pi on port 4000; allow that port through the laptop firewall on the trusted local network if needed. The local-IP bridge is for development; production needs a secure reachable API URL and the same device key configured as a server secret.
