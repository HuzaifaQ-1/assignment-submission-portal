# Assignment submission portal

CSC418 DevOps Lab Final · FA23-BAI-004 · Huzaifa Qazi

The Node.js portal accepts a name, registration number, assignment title and HTTP(S) link. Visit [the local portal](http://localhost:3000). The application listens on `0.0.0.0` in the container, with the published port restricted to the local computer. `PORT` defaults to 3000. `DATA_DIR` contains `submissions.json` and defaults to the project's data directory.

## Run with Docker

Use Docker Desktop in Linux container mode. Run each command in the repository root. Use one method at a time on port 3000. If the pipeline already manages the portal, run the manual demonstration on port 3001 with a separate volume instead.

```sh
docker build -t csc418-portal:local .
docker run --rm --network none csc418-portal:local npm run test:container
docker run -d --name csc418-manual -p 127.0.0.1:3000:3000 -e PORT=3000 -e DATA_DIR=/app/data -v csc418-submissions:/app/data csc418-portal:local
```

Submit a valid entry in the browser and note its ID at [/api/submissions](http://localhost:3000/api/submissions). Replace the container and check for the same ID.

```sh
docker rm -f csc418-manual
docker run -d --name csc418-manual -p 127.0.0.1:3000:3000 -v csc418-submissions:/app/data csc418-portal:local
curl http://localhost:3000/api/submissions
docker rm -f csc418-manual
```

## Run with Compose

```sh
docker compose up -d --build --wait
docker compose run --rm tests
docker compose ps
curl http://localhost:3000/health
```

Save another entry, then recreate the services.

```sh
docker compose down
docker compose up -d --wait
curl http://localhost:3000/api/submissions
docker volume ls --filter name=csc418-submissions
docker volume inspect csc418-submissions
```

Both methods mount the same named volume. Compose can warn that the volume was first created by Docker. A normal `down` preserves it. **Do not use `docker compose down -v` on the deployed project.** That option requests removal of declared named volumes and anonymous volumes, which can erase the submissions. Set `HOST_PORT` and `PORTAL_VOLUME` to override the defaults. Use a separate Compose project name for any parallel experiment.

## Test isolation

All five Jest/Supertest cases use a fresh temporary directory per test and remove it afterwards. They cover valid submission, missing registration number, invalid URL, unsafe protocol and persistence across an application restart. Neither container test mounts the submissions volume. The test service uses a profile so ordinary startup only launches the portal.

## Jenkins and GitHub

1. Use a trusted, exclusive Linux agent labeled `csc418-docker` with Git, Docker CLI, Buildx, Compose and access to the target Docker engine. Restrict who can change the repository and run work on this node. Docker socket access grants control of that engine.
2. Enable Pipeline, Git, Credentials Binding, JUnit, Timestamper and Generic Webhook Trigger. Store a Docker Hub username and a write-enabled access token as `dockerhub-creds` in Jenkins. Keep the trigger token and webhook signing secret in secret-text credentials `csc418-trigger` and `csc418-webhook`.
3. Create a Pipeline job named `CSC418-Final` using **Pipeline script from SCM**, Git, `https://github.com/HuzaifaQ-1/assignment-submission-portal.git`, branch `*/main`, script path `Jenkinsfile`.
4. Configure Generic Webhook Trigger on the job using the trigger credential. Extract `PUSH_SHA` from `$.after` and `PUSH_REF` from `$.ref`. Disable payload logging. Route GitHub push events as JSON through the Smee channel with the webhook signing secret and TLS verification enabled. The local relay checks the HMAC and repository, then sends only the ref and SHA to the internal Jenkins trigger endpoint. Keep the relay, controller and agent running throughout the demonstration.
5. The GitHub Actions workflow from the Mid project is manual. Jenkins starts on pushes without polling. A push builds its exact commit. Only main deploys and publishes.

## Release checks

Jenkins records Docker and Compose versions, builds a commit-tagged image, then tests it with Docker and Compose. JUnit XML is copied out before each temporary container is removed, even when tests fail. A failure stops subsequent stages before the live service changes. Compose deploys the tested tag without rebuilding and keeps the same volume.

The [Docker Hub repository](https://hub.docker.com/r/huzaifa1001/assignment-submission-portal) uses the full commit SHA as the tag. The pipeline uses a temporary Docker configuration and sends the token through standard input. The final stage waits up to 90 seconds for Compose health, confirms the running image and requests both `/health` and `/`. An unhealthy service or a failed HTTP request fails the build.

For the live demonstration, compare a passing push, a deliberately incorrect validation message and its correction. Save an entry after the first deployment. Check the record ID and container ID after the failed build, then confirm the same record in the replacement container. The local [Jenkins job](http://localhost:8080/job/CSC418-Final/) retains the stage results and test reports.
