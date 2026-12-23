# Project README

## Overview

This project contains the source code for the BonDior application. This guide explains how to run it and use it locally.

## Prerequisites

Before starting, make sure you have:

- Git
- A recent version of Node.js and npm (for JavaScript/TypeScript projects)
- Any additional dependencies listed in the project configuration

## Installation

1. Clone or download the project:

   ```bash
   git clone <repository-url>
   cd Bonn
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

## Running the application

Start the development server:

```bash
npm start
```

If the project uses a different script, run:

```bash
npm run dev
```

Then open the local address printed in your terminal, usually:

```text
http://localhost:3000
```

To create a production build:

```bash
npm run build
```

## Usage

1. Open the application in your browser.
2. Follow the controls and instructions shown in the interface.
3. Enter or upload the required data when prompted.
4. Review the generated result and use the available actions to export or save it.

## Common commands

| Command | Description |
| --- | --- |
| `npm install` | Install project dependencies |
| `npm start` | Start the application |
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm test` | Run automated tests |

## Troubleshooting

- If dependencies fail to install, update Node.js and npm, delete `node_modules`, and run `npm install` again.
- If the app does not start, check the terminal for missing environment variables or scripts.
- Ensure required ports are not already in use.
