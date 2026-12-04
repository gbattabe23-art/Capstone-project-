# SignSense AI frontend

This directory contains the React and Vite client for SignSense AI. The website is on GitHub but has not been deployed to public hosting.

## Run locally

Install dependencies and start the frontend:

```bash
npm install
npm run dev
```

Vite normally serves the client at `http://localhost:5173` and proxies `/api` requests to the backend at `http://localhost:4000`.

For login, recognition history, feedback, and other API features, also start the backend in a separate terminal. See the root [README](../README.md) for MongoDB, backend, and Raspberry Pi setup.

## Build

```bash
npm run build
```

Building the client does not deploy or publish the website.
