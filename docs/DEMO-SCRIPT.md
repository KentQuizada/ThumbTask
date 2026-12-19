# ThumbTask: Demo Script (10 minutes)

**IT 120 Final Project: Dockerized Application** · Presenters: **Kent**, **Cedric**, **Melykris**
**[SCREEN]** = what to show or type. **[SAY]** = what to say. Numbers like *(A3)* or *(B10)* point to the required demonstration items in the project instructions, so you can tick them off.

## Run order and team

| Time | Presenter | Part | Required items |
|---|---|---|---|
| 0:00 – 0:45 | **Kent** | Intro: system, purpose, features | A1 |
| 0:45 – 3:30 | **Melykris** | Design pattern: what, why, diagram, code, live demo, benefits | A2 – A7 |
| 3:30 – 5:15 | **Kent** | Containerization, Dockerfile, build image | B8 – B10 |
| 5:15 – 7:00 | **Cedric** | Compose up, running containers, ports, app + database | B11 – B13, B16 |
| 7:00 – 9:00 | **Kent** and **Cedric** | Lifecycle commands, volume and persistence | B14, B15 |
| 9:00 – 10:00 | **All three** | Advantages and limitations of Docker, close | B17 |

The order follows the instructor's list: pattern first (Part A), then Docker (Part B).

## Before you record (do this 10 minutes early)

```powershell
cd "D:\IT 120 FINAL PROJ\taskflow\taskflow"
docker compose down -v          # clean database
docker compose up --build -d    # build and start
docker compose ps               # wait until web and mongo are "healthy"
docker compose down             # stop again: the demo starts them live
```

- Tabs ready: browser, terminal in the project folder, VS Code with the project open.
- Keep `docker compose down` (not `-v`) so the image is already built and cached; the live build in section 3 then finishes in seconds.
- Browser zoom 110%, notifications off, terminal font 16pt or larger.
- Open these files in VS Code tabs: `Dockerfile`, `compose.yaml`, `src/repositories/BaseRepository.js`, `src/repositories/index.js`, `src/repositories/mongo/` (task repository), `src/repositories/memory/MemoryTaskRepository.js`, `src/services/TaskService.js`, `src/events/TaskEventBus.js`, `src/observers/activityLogObserver.js`.
- Have the pattern diagram on screen (the diagram in `README.md` under *Design patterns*, or the one in your documentation PDF).
- Backup: `docs/ThumbTask-Presentation.pptx` and `screenshots/`.

---

## 1. Intro (0:00 – 0:45) · Kent *(A1)*

**[SCREEN]** Members page with the three polaroids, then the dashboard at `localhost:8080`. *(Start the app first, or show the screenshots in `screenshots/` and bring the app up in section 4.)*

**[SAY]** "Hi, I'm Kent, with Cedric and Melykris. This is **ThumbTask**, our Task Management System for the IT 120 final project. Its purpose is to help a team create tasks, assign them to members, and track progress. Every task is a pinned note on a cork board. Main features: create, edit and delete tasks; a drag-and-drop Kanban board; search and filters; team members with photos; a dashboard; and an automatic activity log. It's built with Node.js, Express and EJS, with MongoDB, and deployed with Docker Compose. Melykris will start with the design pattern."

---

## 2. Software design pattern (0:45 – 3:30) · Melykris *(A2 – A7)*

### Identify, purpose, reason (0:45 – 1:25) *(A2, A3)*
**[SAY]** "Our selected pattern is the **Repository pattern**. Its purpose is to separate data-access code from business logic, so the rest of the app asks a repository for data and never knows how it's stored. We chose it because ThumbTask has real data operations: tasks, members and activities. We wanted to be able to swap MongoDB for an in-memory store. We also use the **Observer pattern** for the activity log, and the project follows **MVC**."

### Diagram (1:25 – 1:50) *(A4)*
**[SCREEN]** The diagram:

```
Controller ──► TaskService ──► «contract» BaseRepository
                                     ▲               ▲
                         MongoTaskRepository   MemoryTaskRepository
                           (Mongoose/MongoDB)     (JavaScript Map)
```

**[SAY]** "Controllers call the service. The service depends only on the `BaseRepository` contract. Two implementations sit under it: one that uses Mongoose and MongoDB, one that uses a JavaScript Map."

### Source code (1:50 – 2:35) *(A5)*
**[SCREEN]** VS Code, in this order:
1. `BaseRepository.js`: "This is the contract: `findAll`, `findById`, `create`, `update`, `delete`, `count`."
2. The Mongo task repository: "The MongoDB implementation. This is the only place that uses Mongoose."
3. `MemoryTaskRepository.js`: "The same methods, but backed by a Map."
4. `repositories/index.js`: "The `REPOSITORY_DRIVER` setting chooses which one is created."
5. `TaskService.js`: "The service receives a repository through its constructor. This is dependency injection. There is no `mongoose` import here."

### Live demonstration (2:35 – 3:15) *(A6)*
**[SCREEN]** Terminal:

```powershell
npm test
```

**[SAY]** "Proof that it works: 11 automated tests pass in seconds with no database, because they use the in-memory repository, and the same service code is used in production with MongoDB."

**[SCREEN]** (Observer, 20 seconds) `TaskEventBus.js`, then `activityLogObserver.js`. "When a task changes, the service publishes an event, and observers react. One writes the Activity log. The service doesn't know the observers exist." *(The live Activity-log demo comes in section 4.)*

### Benefits and limitations (3:15 – 3:30) *(A7)*
**[SAY]** "Benefits: better organization, because data access is in one place; flexibility, since we can swap the database; and easy testing. A limitation is extra files and indirection, which is more than a tiny app needs. Now Kent will show the Docker side."

---

## 3. Containerization, Dockerfile and image build (3:30 – 5:15) · Kent *(B8 – B10)*

### Why Docker (3:30 – 4:00) *(B8)*
**[SAY]** "Containerization packages an app with everything it needs to run: runtime, libraries and configuration. Unlike a virtual machine, which runs a full guest operating system on a hypervisor, containers share the host's kernel, so they're lighter, start in seconds, and use less memory. We use Docker so ThumbTask runs the same on any computer, with one command, and the web app and the database are separate, manageable services."

**[SCREEN]** Terminal:

```powershell
docker --version
docker compose version
```

### The Dockerfile (4:00 – 4:45) *(B9)*
**[SCREEN]** `Dockerfile`, scroll slowly.
**[SAY]** "It starts from `node:20-alpine`, a small official image. `WORKDIR /app` sets the working folder. We copy `package.json` first and run `npm ci`, so Docker caches the dependency layer and rebuilds are fast. Then we copy the source. We switch to the non-root `node` user for security. `EXPOSE 3000` documents the port. The `HEALTHCHECK` calls our `/health` endpoint, and `CMD` starts the server."

### Build the image (4:45 – 5:15) *(B10)*

```powershell
docker build -t thumbtask-web:1.0 .
docker images
```

**[SAY]** "This builds the image from the Dockerfile. It's quick because most layers are cached. `docker images` lists `thumbtask-web` at tag 1.0." *(If asked: `docker history thumbtask-web:1.0` shows the layers.)*

---

## 4. Compose, containers, ports and database (5:15 – 7:00) · Cedric *(B11 – B13, B16)*

### Compose (5:15 – 5:40) *(B11)*
**[SCREEN]** `compose.yaml` for ~15 seconds, then:

```powershell
docker compose up --build -d
docker compose ps
```

**[SAY]** "Thanks, Kent. Compose defines two services. `web` is our app, and `mongo` is MongoDB 7. Passwords come from a git-ignored `.env` file, not from the code. `web` waits until Mongo's health check passes. Both are healthy."

### Running containers and ports (5:40 – 6:10) *(B12, B13)*

```powershell
docker ps
```

**[SAY]** "`docker ps` shows both containers. Look at the web container's ports: `0.0.0.0:8080->3000`. That's the port mapping. Host port 8080 forwards to container port 3000. Mongo has no published port, so it's reachable only inside the Docker network."

**[SCREEN]** Browser: open `http://localhost:8080`. Also `http://localhost:8080/health`.

### App and database communicate (6:10 – 7:00) *(B16)*
**[SCREEN]** Browser: **New task**, title `Docker demo`, assign to a member, save. Drag it across the board. Open the **Activity** page and show the entries.
**[SAY]** "The app works: we create a task and move it, and the activity log records it automatically through the Observer pattern. To prove the web container is really talking to the database container, we look inside MongoDB."

```powershell
docker exec -it thumbtask-mongo mongosh -u <user> -p <password> --authenticationDatabase admin thumbtask
> db.tasks.find().pretty()
> exit
```

**[SAY]** "Our new task is stored here. The app reached the database through the Compose network, using the service name `mongo`." *(Type the user and password from `.env` off-camera, or blur it; never show the password in the video.)*

---

## 5. Lifecycle, volumes and persistence (7:00 – 9:00) · Kent and Cedric *(B14, B15)*

### Container lifecycle (7:00 – 8:00) · Kent *(B15)*
**[SAY]** "Now the container lifecycle. First I'll create a separate container from the same image, running with the in-memory repository."

```powershell
docker run -d --name thumbtask-solo -p 3000:3000 -e REPOSITORY_DRIVER=memory thumbtask-web:1.0
docker ps
docker logs thumbtask-solo --tail 5
docker inspect thumbtask-solo --format "{{.State.Status}} {{.NetworkSettings.Ports}}"
docker stop thumbtask-solo
docker ps -a
docker start thumbtask-solo
docker rm -f thumbtask-solo
```

**[SAY]** "Create with `run`; list with `ps`; view logs; inspect its state and ports; stop it; it still shows in `ps -a`; start it again; then remove it." *(Optional: open `localhost:3000` while it runs.)*

### Volumes and persistence (8:00 – 9:00) · Cedric *(B14)*

```powershell
docker volume ls
docker compose down
docker ps -a
docker compose up -d
```

**[SAY]** "Data lives in the named volume `thumbtask-mongo-data`, defined in `compose.yaml` and mounted at `/data/db` in the Mongo container. `docker compose down` removes the containers, and `docker ps -a` shows they're gone. Now `up -d` creates brand-new ones." **[SCREEN]** Wait until healthy, refresh the browser. **[SAY]** "Our `Docker demo` task is still here. The data is in the volume, not in the container. Only `down -v` would delete it."

---

## 6. Advantages, limitations and close (9:00 – 10:00) · All *(B17)*

**Kent (advantages):** "Advantages of Docker for this project: it's portable, so one command runs the whole system anywhere; it's consistent, because the same image runs everywhere; it isolates services; and it supports modern practices like DevOps and CI/CD, because the image can be built and tested automatically."

**Cedric (limitations):** "Limitations: there's a learning curve; Docker Desktop uses memory on a laptop; networking and volumes can confuse beginners; and a single Compose host doesn't scale like Kubernetes would."

**Melykris (pattern recap):** "And our design pattern, the Repository pattern, with Observer, gave us a cleaner structure, a swappable database and tests that run without MongoDB."

**All:** "We're Kent, Cedric and Melykris. Thank you for watching."

**[SCREEN]** End on the board with the README or repository visible.

---

## Rubric check (100 points: five criteria, 20 each)

| Criterion | What the grader looks for | Where this script covers it |
|---|---|---|
| 1. System functionality | All key features work reliably | Sections 1, 4 (create, move, activity log), and the dashboard, board and members |
| 2. Design pattern | Appropriate pattern; code, diagram, rationale, working demo, explanation | Section 2 (identify, purpose, reason, diagram, code, tests, benefits and limits) |
| 3. Dockerfile, image, lifecycle | Correct Dockerfile; image builds; create, start, stop, inspect, logs, remove | Sections 3 and 5 |
| 4. Compose and configuration | 2+ services; ports, volumes and env variables correct | Sections 4 and 5 (ports, volume, `.env`, network, health checks) |
| 5. Documentation and presentation | Complete repo and README; clear demo of system, pattern, Docker | Whole video, plus the items below |

## Items outside the video (don't lose points here)

- [ ] **Documentation PDF** with a dedicated section titled **Software Design Pattern Implementation**: 1) selected pattern, 2) purpose, 3) reason for selection, 4) implementation, 5) code snippets with explanations, 6) diagram, 7) benefits and limitations. It also needs the system overview, technologies, Docker architecture, implementation and testing results. *The README links to documentation that is an online page, so export a PDF.*
- [ ] **Screenshots**: image build, running containers, port mapping, volumes, app accessible, and the pattern code.
- [ ] **GitHub repository** with source, Dockerfile, `compose.yaml`, README (replace `<your-username>` in the clone URL), and `.env` **not** committed.
- [ ] **README tested** in a clean environment (clone fresh, follow the steps).
- [ ] **YouTube video** set to Public or Unlisted; submit only the link, not the file. Replace the "add after uploading" line in the README.
- [ ] **Every member** can explain the pattern and the Docker setup (the instructor may ask anyone).
- [ ] **Deadline: December 20, 2026.**

## Fallbacks

| If this happens | Do this |
|---|---|
| Port 8080 already in use | Set `APP_PORT=8090` in `.env`, run `docker compose up -d`, use 8090 |
| `mongo` still "starting" | Wait about 30 seconds; first start is slow |
| Image build is slow | Build before recording so layers are cached |
| Docker misbehaves live | Cut to the screenshots in `screenshots/` or `docs/ThumbTask-Presentation.pptx` |

**If you run over:** shorten the Observer mention and the app tour. Never cut the pattern code, the Dockerfile, lifecycle, or persistence; they are graded.
