# Gym Track App

A simple, mobile-friendly workout tracker built with HTML, CSS and JavaScript. The interface is in Catalan.

## Version 0.1.0

- Log workout sets by date, exercise, weight (kg) and repetitions.
- View, edit and delete individual sets.
- Save workout history in the browser with localStorage.

## Run locally

Open `index.html` in a modern browser, or serve this directory with a local static web server. No framework, package installation or build step is required.

## Privacy and limitations

There is no backend, account system or cross-device synchronization. Workout entries stay in the current site's browser storage; they are not sent to GitHub. Browser storage is not a backup, and clearing site data removes the saved history. Data recorded in a local copy is not automatically transferred to the deployed site.

This early release has a fixed example exercise list. Error recovery and data export are not implemented yet.

## Project

- `index.html`: form and page structure.
- `styles.css`: layout and controls.
- `app.js`: application logic and persistence.
- `AGENTS.md`: development and learning workflow.

The goal is to keep the project straightforward and improve it through real workout use.
