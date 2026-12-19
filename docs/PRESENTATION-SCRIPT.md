# ThumbTask: Presentation, then Demo (10 minutes)

**Deck:** `docs/ThumbTask-Presentation.pptx` (17 slides) · **Presenters:** Kent, Cedric, Melykris
**[SLIDE n]** = show that slide. **[SCREEN]** = switch to browser, terminal or VS Code. **[SAY]** = spoken words. *(A#/B#)* = the instructor's required demo item.

## Overview

| Part | Time | What happens |
|---|---|---|
| **Part 1: Presentation** | 0:00 – 5:00 | Slides 1 – 16 only. No switching apps. Explain the app, Docker, the pattern, the Dockerfile and Compose. |
| **Part 2: Live demo** | 5:00 – 10:00 | Show it all working: the app, the pattern in code, build, Compose, volumes, lifecycle. End on slide 17. |

## Who speaks when

| Time | Speaker | Content | Items |
|---|---|---|---|
| 0:00 – 1:00 | **Kent** | Slides 1 – 3: intro, features, stack | A1 |
| 1:00 – 1:45 | **Cedric** | Slides 4 – 6: containers vs VMs, how Docker works, why Docker | B8 |
| 1:45 – 2:35 | **Kent** | Slides 7 – 8: Repository pattern, purpose, reason, diagram | A2 – A4 |
| 2:35 – 3:50 | **Cedric** | Slides 9 – 12: pattern code, benefits, Observer, Dockerfile | A5, A7, B9 |
| 3:50 – 4:30 | **Melykris** | Slides 13 – 15: Compose, volumes, lifecycle | B11 – B15 |
| 4:30 – 5:00 | **Kent** | Slide 16: Docker pros and cons, hand-off to the demo | B17 |
| 5:00 – 6:00 | **Kent** | Demo 1: the app | A1 |
| 6:00 – 7:00 | **Cedric** | Demo 2: the pattern in code, live | A5 – A7 |
| 7:00 – 7:40 | **Cedric** | Demo 3: Docker version, build image | B10 |
| 7:40 – 8:30 | **Melykris** | Demo 4: Compose, running containers, ports, app + database | B11 – B13, B16 |
| 8:30 – 9:10 | **Melykris** | Demo 5: volume and persistence | B14 |
| 9:10 – 9:50 | **Melykris** | Demo 6: container lifecycle | B15 |
| 9:50 – 10:00 | **All** | Slide 17: thank you | |

## Setup before you start (10 minutes early)

```powershell
cd "D:\IT 120 FINAL PROJ\taskflow\taskflow"
docker compose up -d            # app running at http://localhost:8080
docker images                   # confirm thumbtask-web:1.0 exists (so the live build is fast)
```

- The stack stays **running** during Part 1; the demo builds and re-runs Compose on top of it. It is safe and quick because the layers are cached.
- Tabs ready: browser (`localhost:8080`), terminal in the project folder, VS Code with `BaseRepository.js`, `MongoTaskRepository.js`, `MemoryTaskRepository.js`, `repositories/index.js`, `TaskService.js`, `Dockerfile`, `compose.yaml`, `.env.example`.
- Browser zoom 110%, terminal font 16pt+, notifications off.
- **Never show the real `.env` or type the Mongo password on camera.**

---

# PART 1: PRESENTATION (0:00 – 5:00)

*Stay on the slides. Say what you will show; show it in Part 2.*

### SLIDE 1 · Title (0:00 – 0:15) · Kent *(A1)*
**[SAY]** "Good day. We are Kent, Cedric and Melykris, and this is **ThumbTask**, a task management system that we packaged and deployed with Docker."

### SLIDE 2 · What ThumbTask does (0:15 – 0:40) · Kent *(A1)*
**[SAY]** "ThumbTask lets a team create tasks, assign them to members, track them on a cork board, and see every change in an activity log. Red strings tie a note to the task it waits for, the dashboard has a wall calendar, and there are four seasons. We'll show all of it live in the demo."

### SLIDE 3 · How we built it (0:40 – 1:00) · Kent
**[SAY]** "It's built with Node.js and Express. Pages are rendered on the server with EJS, data is in MongoDB through Mongoose, and everything runs in Docker containers started with Docker Compose. We also wrote 11 automated tests."

### SLIDE 4 · Virtual machine vs container (1:00 – 1:25) · Cedric *(B8)*
**[SAY]** "Thanks, Kent. **Containerization** means packing an app with its runtime and libraries and running it as an isolated process on the host. On the left, a virtual machine needs a hypervisor and a full guest operating system for every app. On the right, containers share the host's kernel through Docker Engine. With no guest OS, they're small and start in seconds."

### SLIDE 5 · How Docker works (1:25 – 1:35) · Cedric *(B8)*
**[SAY]** "The Docker **client** sends commands to the **daemon**. The daemon builds **images** and runs **containers**, and pulls base images from a **registry**, Docker Hub: `node:20-alpine` and `mongo:7`. Our own image is `thumbtask-web:1.0`."

### SLIDE 6 · Why we used Docker (1:35 – 1:45) · Cedric *(B8)*
**[SAY]** "One command, `docker compose up --build -d`, gives every member and our instructor the same setup. No local Node or MongoDB, an isolated database, and data that stays in a volume."

### SLIDE 7 · Our pattern: Repository (1:45 – 2:15) · Kent *(A2, A3)*
**[SAY]** "Our main design pattern is the **Repository pattern**. We also use **Observer** for the activity log, and **MVC** for the folder structure. The Repository pattern separates data access from business logic. It fits ThumbTask because almost every feature reads or writes tasks, and our database runs in its own container. Services ask a repository for data and never talk to MongoDB directly, and tests can run with no database at all."

### SLIDE 8 · How the pattern fits together (2:15 – 2:35) · Kent *(A4)*
**[SAY]** "The controller calls `TaskService`, which only knows the `BaseRepository` contract: `findAll`, `findById`, `create`, `update`, `delete`, `count`. Two classes implement it: `MongoTaskRepository` with Mongoose, and `MemoryTaskRepository` with a JavaScript Map. `createRepositories` picks one from `REPOSITORY_DRIVER`."

### SLIDE 9 · The pattern in our code (2:35 – 3:00) · Cedric *(A5)*
**[SAY]** "Here's the code. `BaseRepository` is the contract; each method throws until a class implements it. In `TaskService`, the repository is injected through the constructor, and `create` validates, calls `this.tasks.create`, and publishes an event. There is no database code. We'll open the real files in the demo."

### SLIDE 10 · What the pattern gives us (3:00 – 3:25) · Cedric *(A7)*
**[SAY]** "Our code is **organized**: controllers for HTTP, services for rules, repositories for storage. It's **flexible**: a new database means new repository classes only. It's **reusable**, because both services share the repositories, and **testable**: 11 tests run with no database. The trade-offs are more files, two implementations to keep in sync, and Mongo-only features needing a new contract method. We think it's worth it."

### SLIDE 11 · Observer and MVC (3:25 – 3:40) · Cedric *(A6)*
**[SAY]** "The Observer pattern powers the activity log. `TaskService` publishes events to the `TaskEventBus`; `ActivityLogObserver` writes the Activity page, and `ConsoleNotifierObserver` prints `[notify]` lines. MVC is our folders: models, views and controllers."

### SLIDE 12 · Our Dockerfile (3:40 – 3:50) · Cedric *(B9)*
**[SAY]** "Our Dockerfile uses a small `node:20-alpine` base, copies `package.json` first so dependencies are cached, runs as the non-root `node` user, and has a `HEALTHCHECK` that calls `/health`. A `.dockerignore` keeps `.env` and `node_modules` out of the image."

### SLIDE 13 · Docker Compose: two services (3:50 – 4:10) · Melykris *(B11, B13)*
**[SAY]** "Thanks, Cedric. Compose defines two services on one bridge network. `web` is our Node app; host port 8080 maps to container port 3000. `mongo` is MongoDB 7 with a health check and **no host port**, so only the web container can reach it, by the service name `mongo`. Passwords come from a git-ignored `.env`."

### SLIDE 14 · Volumes keep our data (4:10 – 4:20) · Melykris *(B14)*
**[SAY]** "MongoDB writes to `/data/db`, which is the named volume `thumbtask-mongo-data`. Containers come and go; the volume stays. Only `down -v` deletes it."

### SLIDE 15 · Container lifecycle (4:20 – 4:30) · Melykris *(B15)*
**[SAY]** "A container goes Created, Up, Exited, then Removed, using `create`, `start`, `stop` and `rm`, with `logs` and `inspect` along the way. We'll show a standalone container that uses the in-memory repository, so no database is needed."

### SLIDE 16 · Docker: pros and cons (4:30 – 5:00) · Kent *(B17)*
**[SAY]** "Advantages: the same environment on every machine, one command starts everything, an isolated database, data that survives in a volume, and a small image that starts in seconds. Limitations: a learning curve with images, volumes and networks; Docker Desktop needs a lot of memory; data is lost without a volume; and debugging inside containers takes extra steps. Now let's see it running."

---

# PART 2: LIVE DEMO (5:00 – 10:00)

### DEMO 1 · The app (5:00 – 6:00) · Kent *(A1)*
**[SCREEN]** Browser at `localhost:8080`:
1. **Dashboard**: "Task counts, progress, and a wall calendar of what's due this week."
2. **Board**: "Notes sit in To Do, In Progress and Done." Drag a blocker to **Done**: "The red string goes slack and the waiting note says *Cleared*." Press **Ctrl+Z** to undo.
3. Press **S**: "Four seasons."
4. **Members**: "Each member has a polaroid; an uploaded photo shows on every note they own."

### DEMO 2 · The pattern in code, live (6:00 – 7:00) · Cedric *(A5, A6, A7)*
**[SCREEN]** VS Code, about 8 seconds each:
1. `BaseRepository.js`: "The contract."
2. `MongoTaskRepository.js`: "`buildQuery` and `findAll`: the only Mongoose queries."
3. `MemoryTaskRepository.js`: "The same criteria with a Map."
4. `repositories/index.js`: "The switch on the driver."
5. `TaskService.js`: "The constructor receives `taskRepository`; `create()` has no database code."

**[SCREEN]** Browser: create a task, filter the list by priority ("this goes through `buildQuery`"), move a task to **Done**, open **Activity**: "The Observer wrote that entry." Then terminal:

```powershell
npm test
```

**[SAY]** "All 11 tests pass with no database, because the same service runs on the in-memory repository."

### DEMO 3 · Dockerfile and image build (7:00 – 7:40) · Cedric *(B9, B10)*
**[SCREEN]** VS Code `Dockerfile` for a few seconds, then terminal:

```powershell
docker --version
docker compose version
docker build -t thumbtask-web:1.0 .
docker images
```

**[SAY]** "The image is built from our Dockerfile and tagged `thumbtask-web` version 1.0. It's fast because the layers are cached."

### DEMO 4 · Compose, containers, ports, database (7:40 – 8:30) · Melykris *(B11, B12, B13, B16)*
**[SCREEN]** `compose.yaml` and `.env.example` (never the real `.env`), then terminal:

```powershell
docker compose up --build -d
docker compose ps
docker ps
```

**[SAY]** "Compose creates the network, the volume and two containers. Both show healthy. Look at the port column: `0.0.0.0:8080->3000/tcp`. Host port 8080 maps to container port 3000."

**[SCREEN]** Browser `localhost:8080`, then the **System** page. "The hostname matches the container ID in `docker ps`. The web container reaches the database by its service name, `mongo`, over `thumbtask-net`; the tasks we created are stored there."

### DEMO 5 · Volume and persistence (8:30 – 9:10) · Melykris *(B14)*
**[SCREEN]** Browser: create a task named **Persistence test**. Terminal:

```powershell
docker compose down
docker ps -a
docker compose up -d
docker volume ls
docker volume inspect thumbtask-mongo-data
```

**[SAY]** "`docker compose down` removes the containers, and `docker ps -a` shows they're gone. `up -d` creates new ones." **[SCREEN]** Wait for healthy, refresh. "The task is still here, because the data is in the named volume, not in the container."

### DEMO 6 · Container lifecycle (9:10 – 9:50) · Melykris *(B15)*
**[SAY]** "Last, the lifecycle, with a standalone container on the in-memory repository."

```powershell
docker create --name thumbtask-solo -p 3000:3000 -e REPOSITORY_DRIVER=memory thumbtask-web:1.0
docker start thumbtask-solo
docker ps
docker logs thumbtask-solo
docker inspect thumbtask-solo
docker stop thumbtask-solo
docker ps -a
docker rm thumbtask-solo
```

**[SAY]** "Create, start, logs, inspect, stop, remove. Status goes Created, Up, Exited, then gone. No database was needed: that's the Repository pattern again." *(Point at Ports, Env and Health in `inspect`. Optional if time allows: `docker logs thumbtask-web --tail 5` for the `[notify]` lines.)*

### SLIDE 17 · Thank you (9:50 – 10:00) · All
**[SLIDE 17]**
**[SAY]** "Try it yourself with `docker compose up --build -d` and open `localhost:8080`. Our source code and demo video are in the README. We're Kent..." **Cedric:** "...Cedric..." **Melykris:** "...and Melykris. Thank you for watching."

---

## Rubric coverage (5 criteria, 20 points each)

| Criterion | Where |
|---|---|
| 1. System functionality | Demo 1, 2, 4, 5 (board, red strings, filter, activity log, persistence) |
| 2. Design pattern | Slides 7 – 11, Demo 2 (purpose, reason, diagram, code, benefits and trade-offs, live behavior, tests) |
| 3. Dockerfile, image, lifecycle | Slide 12, 15, Demo 3, 6 |
| 4. Compose and configuration | Slides 13, 14, Demo 4, 5 (two services, ports, volume, env variables, health checks, network) |
| 5. Documentation and presentation | Slides 1 – 17, README, documentation PDF |

## Still to do outside the video

- [ ] Documentation **PDF** with a section titled **Software Design Pattern Implementation** (7 required parts). The README links to an online page, so export a PDF.
- [ ] README: replace `<your-username>` in the clone URL, add the YouTube link.
- [ ] YouTube video **Public or Unlisted**; submit the link only.
- [ ] Every member must be able to explain the pattern and the Docker setup.
- [ ] **Deadline: December 20, 2026.**

## If something goes wrong

| Problem | Do this |
|---|---|
| Port 8080 in use | Set `APP_PORT=8090` in `.env`, run `docker compose up -d`, use 8090 |
| `mongo` still starting | Wait about 30 seconds |
| Port 3000 busy for `thumbtask-solo` | Use `-p 3001:3000` |
| Over time | Shorten Demo 1 and the slides 5 – 6. Don't cut the pattern code, Dockerfile, volumes or lifecycle |
