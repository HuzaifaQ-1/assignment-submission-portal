pipeline {
  agent { label 'csc418-docker' }
  options {
    skipDefaultCheckout(true)
    disableConcurrentBuilds()
    timeout(time: 25, unit: 'MINUTES')
    timestamps()
  }

  stages {
    stage('Checkout') {
      steps {
        deleteDir()
        script {
          def revision = checkout scm
          // The job reads Jenkinsfile only from main. Test the exact signed push.
          if (env.PUSH_SHA) {
            sh 'git checkout --detach "$PUSH_SHA"'
          }
          env.REVISION = sh(script: 'git rev-parse HEAD', returnStdout: true).trim()
          env.PORTAL_IMAGE = "csc418-portal:${env.REVISION}"
        }
      }
    }
    stage('Docker versions') {
      steps {
        sh 'docker version && docker compose version'
      }
    }
    stage('Build') {
      steps {
        sh 'docker build -t "$PORTAL_IMAGE" .'
      }
    }
    stage('Test with Docker') {
      steps {
        sh '''
          name="csc418-docker-$BUILD_NUMBER"
          trap 'docker rm -f "$name" >/dev/null 2>&1 || true' EXIT
          rc=0
          docker run --name "$name" --network none "$PORTAL_IMAGE" npm run test:container || rc=$?
          docker cp "$name:/tmp/junit.xml" docker.xml
          exit "$rc"
        '''
      }
      post { always { junit testResults: 'docker.xml', skipMarkingBuildUnstable: true } }
    }
    stage('Test with Compose') {
      steps {
        sh '''
          name="csc418-compose-$BUILD_NUMBER"
          trap 'docker rm -f "$name" >/dev/null 2>&1 || true' EXIT
          rc=0
          docker compose run --name "$name" --no-deps -T tests || rc=$?
          docker cp "$name:/tmp/junit.xml" compose.xml
          exit "$rc"
        '''
      }
      post { always { junit testResults: 'compose.xml', skipMarkingBuildUnstable: true } }
    }
    stage('Deploy') {
      when { expression { env.PUSH_REF == 'refs/heads/main' } }
      steps {
        sh 'docker compose up -d --no-build portal'
      }
    }
    stage('Publish to Docker Hub') {
      when { expression { env.PUSH_REF == 'refs/heads/main' } }
      steps {
        withCredentials([usernamePassword(credentialsId: 'dockerhub-creds', usernameVariable: 'HUB_USER', passwordVariable: 'HUB_TOKEN')]) {
          sh '''
            set +x
            export DOCKER_CONFIG="$(mktemp -d)"
            trap 'rm -rf "$DOCKER_CONFIG"' EXIT
            target="$HUB_USER/assignment-submission-portal:$REVISION"
            printf '%s' "$HUB_TOKEN" | docker login -u "$HUB_USER" --password-stdin
            unset HUB_TOKEN
            docker tag "$PORTAL_IMAGE" "$target"
            docker push "$target"
          '''
        }
      }
    }
    stage('Health check') {
      when { expression { env.PUSH_REF == 'refs/heads/main' } }
      steps {
        sh '''
          docker compose up --no-build -d --wait --wait-timeout 90 portal
          cid=$(docker compose ps -q portal)
          test "$(docker inspect -f '{{.Config.Image}}' "$cid")" = "$PORTAL_IMAGE"
          docker inspect -f 'Deployed {{.Config.Image}} | {{.State.Health.Status}}' "$cid"
          docker compose exec -T portal node -e '
            (async () => {
              for (const path of ["/health", "/"]) {
                const r = await fetch("http://127.0.0.1:3000" + path, {signal: AbortSignal.timeout(5000)});
                console.log("GET", path, "HTTP", r.status);
                if (!r.ok) process.exit(1);
              }
            })().catch(e => { console.error(e); process.exit(1); });
          '
        '''
      }
    }
  }
  post {
    always {
      sh 'docker rm -f "csc418-docker-$BUILD_NUMBER" "csc418-compose-$BUILD_NUMBER" >/dev/null 2>&1 || true'
    }
  }
}
