# ThumbTask — Dockerized Task Management System

**IT 120 – Integrative Programming and Technologies 2 · Final Project (1st Sem, 2026–2027)**

ThumbTask is a web-based task management system built with **Node.js, Express, EJS and MongoDB**. It is packaged and deployed with **Docker** and **Docker Compose**. It implements the **Repository** design pattern, our main pattern, and uses the **Observer** pattern for the activity log. It also follows an **MVC** folder structure.

> Developed by **Kent**, **Cedric** and **Melykris**. Their names also appear in the footer of every page and on the System page
> (edit the `developers` list in `src/app.js` to add surnames or roles).

![ThumbTask board](screenshots/board.png)

## Project links

| What | Where |
|---|---|
| Presentation (PowerPoint) | [`docs/ThumbTask-Presentation.pptx`](docs/ThumbTask-Presentation.pptx) |
| GitHub repository | [github.com/KentQuizada/ThumbTask](https://github.com/KentQuizada/ThumbTask) |
| Documentation (PDF) | [`docs/ThumbTask-Documentation.pdf`](docs/ThumbTask-Documentation.pdf) (includes the *Software Design Pattern Implementation* section) |
| Presentation and demo script | [`docs/PRESENTATION-SCRIPT.md`](docs/PRESENTATION-SCRIPT.md) · [PDF](docs/ThumbTask-Presentation-Script.pdf) |
| Demo video | _YouTube link: add after uploading_ |
| Ad, intro and outro videos | [`promo/ThumbTask-Ad.mp4`](promo/ThumbTask-Ad.mp4) · [`promo/ThumbTask-Intro.mp4`](promo/ThumbTask-Intro.mp4) · [`promo/ThumbTask-Outro.mp4`](promo/ThumbTask-Outro.mp4) |
| Screenshots | [`screenshots/`](screenshots) |

---

## Features

| Area | What you can do |
|---|---|
| Tasks | Create, view, edit and delete tasks. Each task has a title, description, status, priority, due date and assignee |
| Board | A cork-board Kanban (To Do / In Progress / Done). Drag notes between columns or move them with the arrow keys; Ctrl+Z undoes a move or delete |
| Notes | Each task is a pinned note: pick the paper (sticky, index card, notebook, kraft), the pin and a tag |
| Red strings | A task can *wait for* another task. A red string ties the two notes on the board; when the blocker is done the string goes slack and the note says "Cleared". Loops are refused |
| Pinning | A new note drops onto the board and gets pinned in place |
| Search & filter | Search tasks by title or tag. Filter by status, priority or assignee |
| Team members | Add, edit and remove members. Removing a member un-assigns their tasks |
| Dashboard | Task counts, a completion bar, a wall calendar of what is due this week, recent tasks and recent activity |
| Seasons | Pick a season at the top right (or press **S**): spring petals with a flower vine, summer sunshine with party flags, autumn leaves with a leaf garland, or winter snow with icicles on the shelf. Pick it again to turn it off |
| Desk lamp | Pull the cord hanging under the shelf at the top right (or press **L**): the room dims and a warm lamp light follows your pointer |
| Members | Each member gets a polaroid that develops as the page loads. Upload a photo (click or drop it on the polaroid); it is cropped and shrunk in the browser, stored in MongoDB and shown on every note they are assigned to |
| Comfort | Footer switch turns animations off (also follows the system's reduce-motion setting). On phones the columns become swipeable pages |
| Activity log | Records every change automatically (Observer pattern) |
| System page | Shows the container hostname, Node version, environment and DB connection status |
| Health check | `GET /health` returns JSON. Docker uses it for the container health status |

## Architecture

```
 Web Browser ──► http://localhost:8080 ──► [ thumbtask-web ]  ──(thumbtask-net)──►  [ thumbtask-mongo ]
                  (host port 8080)          Node.js/Express:3000                   MongoDB:27017
                                                                                    │
                                                                       volume: thumbtask-mongo-data
```

| Service | Image | Port | Purpose |
|---|---|---|---|
| `web` | built from `Dockerfile` (`thumbtask-web:1.0`) | `8080 → 3000` | The ThumbTask web app |
| `mongo` | `mongo:7` | internal only | Database. Data is kept in the named volume `thumbtask-mongo-data` |
| `mongo-express` *(optional)* | `mongo-express:1` | `8081 → 8081` | Admin UI for browsing the database. Starts only with `--profile tools` |

## Prerequisites

- **Docker Desktop** (Windows/macOS) or **Docker Engine + Compose plugin** (Linux)
- Check your installation:
  ```bash
  docker --version
  docker compose version
  ```
- Git (to clone the repository)

You do **not** need Node.js or MongoDB installed on your machine. Everything runs in containers.

## Quick start

```bash
# 1. Clone the repository
git clone https://github.com/KentQuizada/ThumbTask.git
cd ThumbTask

# 2. Create your environment file and set the passwords
cp .env.example .env              # Windows PowerShell: Copy-Item .env.example .env
#    then open .env and change MONGO_ROOT_PASSWORD (and MONGO_EXPRESS_PASSWORD)

# 3. Build the image and start all services in the background
docker compose up --build -d

# 4. Check that the services are running (wait until both show "healthy")
docker compose ps

# 5. Open the app
#    http://localhost:8080
```

On first start the app adds sample members and tasks, so there is something to look at. To start with an empty database instead, set `SEED_ON_START=false` in `.env`.

> **Password tip:** the password is placed inside a MongoDB connection URL, so avoid the characters `@ : / ? #` in `MONGO_ROOT_PASSWORD`.

To stop everything:

```bash
docker compose down          # stops and removes the containers, but KEEPS the data volume
docker compose down -v       # also deletes the volume (all tasks are lost)
```

## Environment variables

All configuration comes from environment variables. Secrets live only in `.env`, which is git-ignored.

| Variable | Default | Used by | Description |
|---|---|---|---|
| `APP_PORT` | `8080` | Compose | Host port that maps to the container's port 3000 |
| `APP_NAME` | `ThumbTask` | web | Name shown in the UI |
| `NODE_ENV` | `production` | web | Node environment |
| `SEED_ON_START` | `true` | web | Insert sample data if the database is empty |
| `MONGO_ROOT_USERNAME` | — | web, mongo | MongoDB root user |
| `MONGO_ROOT_PASSWORD` | — | web, mongo | MongoDB root password (**secret**) |
| `MONGO_DB_NAME` | `thumbtask` | web, mongo | Database name |
| `MONGO_URI` | *(built by Compose)* | web | Full connection string. The host is the service name `mongo` |
| `REPOSITORY_DRIVER` | `mongo` | web | `mongo` or `memory`. Selects the Repository implementation |

## Docker commands used in this project

### Image

```bash
docker build -t thumbtask-web:1.0 .        # build the image from the Dockerfile
docker images                             # list images
docker image inspect thumbtask-web:1.0     # show image details (layers, env, cmd)
docker history thumbtask-web:1.0           # show the image layers
```

### Single container (without Compose)

This runs the app alone with the in-memory repository, so no database is needed.

```bash
docker run -d --name thumbtask-solo -p 3000:3000 -e REPOSITORY_DRIVER=memory thumbtask-web:1.0
# open http://localhost:3000
```

### Container lifecycle

```bash
docker ps                          # running containers
docker ps -a                       # all containers, including stopped ones
docker logs thumbtask-web           # view logs (add -f to follow)
docker inspect thumbtask-web        # full container configuration (ports, env, mounts, network)
docker stop thumbtask-web           # stop (sends SIGTERM, and the app shuts down gracefully)
docker start thumbtask-web          # start again
docker restart thumbtask-web        # restart
docker exec -it thumbtask-web sh    # open a shell inside the container
docker rm thumbtask-solo            # remove a stopped container
docker rm -f thumbtask-solo         # force-remove a running container
```

### Compose

```bash
docker compose up --build -d       # build and start all services
docker compose ps                  # list the services and their health
docker compose logs                # logs of all services
docker compose logs -f web         # follow the web logs ([notify] lines come from the Observer)
docker compose stop / start        # stop or start without removing anything
docker compose down                # stop and remove the containers and network
docker compose --profile tools up -d   # also start mongo-express at http://localhost:8081
```

### Volumes and networking

```bash
docker volume ls                                     # shows thumbtask-mongo-data
docker volume inspect thumbtask-mongo-data            # where the data lives on the host
docker network inspect thumbtask-net                  # both containers on the same network
docker exec -it thumbtask-mongo mongosh -u <user> -p <password> --authenticationDatabase admin thumbtask
#   > db.tasks.find().pretty()
```

### Proving data persistence

1. Create a task in the browser.
2. `docker compose down` removes the containers.
3. `docker compose up -d` creates new containers.
4. Refresh the browser. The task is still there, because MongoDB's data is stored in the `thumbtask-mongo-data` volume and not inside the container.
5. (Optional) `docker compose down -v` followed by `docker compose up -d` starts from an empty database.

## Design patterns

### Repository pattern (main pattern)

The services never use Mongoose directly. They talk to **repositories** through a common contract (`BaseRepository`: `findAll`, `findById`, `create`, `update`, `delete`, `count`).

```
Controller ──► TaskService ──► «contract» BaseRepository
                                     ▲               ▲
                         MongoTaskRepository   MemoryTaskRepository
                           (Mongoose/MongoDB)     (JavaScript Map)
```

- `src/repositories/BaseRepository.js`: the contract
- `src/repositories/mongo/*`: MongoDB implementations
- `src/repositories/memory/*`: in-memory implementations (used by the tests)
- `src/repositories/index.js`: picks the implementation from `REPOSITORY_DRIVER`
- `src/services/TaskService.js`: business logic that receives a repository by dependency injection

### Observer pattern (supporting pattern)

`TaskService` publishes events (`task.created`, `task.statusChanged`, …) on `TaskEventBus`. Independent observers react to them:

- `ActivityLogObserver` saves an entry in the Activity log (MongoDB)
- `ConsoleNotifierObserver` prints `[notify]` lines, which you can see with `docker compose logs web`

### MVC structure

`models/` (Mongoose schemas), `views/` (EJS templates), `controllers/` (request handling), with `services/` and `repositories/` in between.

## Project structure

```
thumbtask/
├── Dockerfile               # image definition
├── compose.yaml             # web + mongo (+ optional mongo-express)
├── .dockerignore
├── .env.example             # template. Copy it to .env (never commit .env)
├── package.json
├── src/
│   ├── server.js            # entry point: connect DB, seed, listen, graceful shutdown
│   ├── app.js               # composition root: wires repositories → services → controllers
│   ├── config/              # env-based config + MongoDB connection with retry
│   ├── models/              # Mongoose schemas (Task, Member, Activity)
│   ├── repositories/        # REPOSITORY PATTERN
│   │   ├── BaseRepository.js
│   │   ├── mongo/
│   │   └── memory/
│   ├── services/            # business logic (TaskService, MemberService, seed)
│   ├── events/              # OBSERVER PATTERN: TaskEventBus (subject)
│   ├── observers/           # OBSERVER PATTERN: activity log + console notifier
│   ├── controllers/         # MVC controllers
│   ├── routes/
│   ├── views/               # EJS templates
│   └── public/              # CSS and the board JavaScript
├── tests/app.test.js        # 11 automated tests (run without a database)
├── docs/                    # presentation deck
├── promo/                   # the 29-second ad (MP4, plus the page and music it was made from)
└── screenshots/             # app screenshots for the documentation
```

## The ad

[`promo/ThumbTask-Ad.mp4`](promo/ThumbTask-Ad.mp4) is a 29-second ad (1080p, with sound). It opens in a dark room: the desk-lamp
cord is pulled, the bulb flickers on over the ThumbTask tag, and the beat drops into the board. Then come the features,
desk-lamp mode, Docker, the team who built it (with their photos), and the end card, until the lamp clicks off again.
The music is original, written in code with the Web Audio API in [`promo/music.js`](promo/music.js) (future funk, 120 BPM),
and every pin pop, string twang, stamp, cut and lamp click in the picture lands on its beat.
To play it live in a browser instead, open [`promo/index.html`](promo/index.html) through any local web server and press **Play**.

## Running the tests

The tests use the in-memory repositories, so no database is needed:

```bash
npm install
npm test
```

Or run them inside Docker:

```bash
docker run --rm -v "$PWD":/app -w /app node:20-alpine sh -c "npm install && npm test"
```

## Troubleshooting

| Problem | Fix |
|---|---|
| `port is already allocated` | Change `APP_PORT` in `.env` (e.g. `8090`), then run `docker compose up -d` again |
| Web container keeps restarting | Run `docker compose logs web`. Usually the password in `.env` contains `@`, `:` or `/` |
| You changed the Mongo password but the login fails | MongoDB creates the root user only the first time. Run `docker compose down -v` to reset the volume |
| `mongo` stays "starting" | First start can take about 30 seconds. Check `docker compose logs mongo` |
