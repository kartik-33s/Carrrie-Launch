pipeline {
    agent any

    options {
        disableConcurrentBuilds()
        buildDiscarder(logRotator(numToKeepStr: '20', artifactNumToKeepStr: '10'))
        timestamps()
        timeout(time: 45, unit: 'MINUTES')
    }

    environment {
        BACKEND_IMAGE_NAME = 'careerlaunch-backend'
        FRONTEND_IMAGE_NAME = 'careerlaunch-frontend'
        // Optional registry prefix (e.g., 123456789012.dkr.ecr.ap-south-1.amazonaws.com)
        IMAGE_REGISTRY = ''
        TRIVY_CACHE_DIR = "${WORKSPACE}/.trivy-cache"
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
                sh 'mkdir -p "${WORKSPACE}/reports" "${TRIVY_CACHE_DIR}"'
                script {
                    env.PROJECT_DIR = fileExists('careerlaunch/docker-compose.yml') ? 'careerlaunch' : '.'
                    def resolvedSha = sh(
                        script: 'git rev-parse --short=12 HEAD 2>/dev/null || echo "build-${BUILD_NUMBER}"',
                        returnStdout: true
                    ).trim()
                    env.GIT_SHA_SHORT = resolvedSha
                    env.IMAGE_TAG = "sha-${resolvedSha}"
                    def registryPrefix = env.IMAGE_REGISTRY?.trim() ? "${env.IMAGE_REGISTRY.trim()}/" : ''
                    env.BACKEND_IMAGE_REF = "${registryPrefix}${env.BACKEND_IMAGE_NAME}:${env.IMAGE_TAG}"
                    env.FRONTEND_IMAGE_REF = "${registryPrefix}${env.FRONTEND_IMAGE_NAME}:${env.IMAGE_TAG}"
                    echo "Prepared immutable build tag: ${env.IMAGE_TAG} (project directory: ${env.PROJECT_DIR})"
                }
            }
        }

        stage('Backend Dependency Installation') {
            steps {
                dir("${env.PROJECT_DIR}/backend") {
                    sh '''#!/usr/bin/env bash
                        set -euo pipefail
                        python3 -m venv .venv-ci
                        .venv-ci/bin/python -m pip install --upgrade pip --quiet
                        .venv-ci/bin/pip install --no-cache-dir -r requirements-dev.txt --quiet
                    '''
                }
            }
        }

        stage('Backend Linting and Tests') {
            steps {
                dir("${env.PROJECT_DIR}/backend") {
                    sh '''#!/usr/bin/env bash
                        set -euo pipefail
                        # Verify Python bytecode compilation and Ruff lint checks
                        .venv-ci/bin/python -m compileall -q app scripts tests
                        .venv-ci/bin/ruff check app scripts tests

                        # Run tests in isolated mode without touching Development or Production databases
                        env -u DATABASE_URL -u POSTGRES_HOST -u POSTGRES_USER -u POSTGRES_PASSWORD -u FLAGSMITH_API_TOKEN -u FLAGSMITH_ENVIRONMENT_KEY -u FLAGSMITH_EXPERIMENT_ID \
                            APP_ENV=testing \
                            PYTHONPATH=. \
                            .venv-ci/bin/pytest tests/ -v --junitxml="${WORKSPACE}/reports/backend-junit.xml"
                    '''
                }
            }
        }

        stage('Frontend npm ci') {
            steps {
                dir("${env.PROJECT_DIR}/frontend") {
                    sh '''#!/usr/bin/env bash
                        set -euo pipefail
                        npm ci --no-audit --no-fund
                    '''
                }
            }
        }

        stage('Frontend Lint and TypeScript Checks') {
            steps {
                dir("${env.PROJECT_DIR}/frontend") {
                    sh '''#!/usr/bin/env bash
                        set -euo pipefail
                        npm run lint
                    '''
                }
            }
        }

        stage('Frontend Vitest Tests') {
            steps {
                dir("${env.PROJECT_DIR}/frontend") {
                    sh '''#!/usr/bin/env bash
                        set -euo pipefail
                        npx vitest run --reporter=default --reporter=junit --outputFile="${WORKSPACE}/reports/frontend-junit.xml"
                    '''
                }
            }
        }

        stage('Frontend Production Build') {
            steps {
                dir("${env.PROJECT_DIR}/frontend") {
                    withCredentials([
                        string(
                            credentialsId: 'careerlaunch-flagsmith-client-env-id',
                            variable: 'VITE_FLAGSMITH_ENVIRONMENT_ID'
                        )
                    ]) {
                        sh '''#!/usr/bin/env bash
                            set -euo pipefail
                            set +x
                            # Explicitly isolate frontend build from any server-side Flagsmith Management tokens
                            unset FLAGSMITH_API_TOKEN VITE_FLAGSMITH_API_TOKEN
                            export VITE_API_BASE_URL="/"
                            export VITE_FLAGSMITH_QA_MODE="false"
                            npm run build

                            # Fail if backend token markers appear anywhere in compiled frontend assets
                            if grep -rnE "FLAGSMITH_API_TOKEN|(^|[^A-Za-z0-9_])ser\.[A-Za-z0-9_-]{12,}" dist/; then
                                echo "ERROR: Sensitive backend token detected in frontend dist/ bundle!" >&2
                                exit 1
                            fi
                        '''
                    }
                }
            }
        }

        stage('Docker Backend Image Build') {
            steps {
                dir("${env.PROJECT_DIR}/backend") {
                    sh '''#!/usr/bin/env bash
                        set -euo pipefail
                        docker build \
                            --pull \
                            --label "org.opencontainers.image.revision=${GIT_SHA_SHORT}" \
                            --label "org.opencontainers.image.source=careerlaunch-backend" \
                            -t "${BACKEND_IMAGE_REF}" \
                            .

                        # Security gate: ensure no .env secrets were copied into the backend container image
                        if docker run --rm --entrypoint sh "${BACKEND_IMAGE_REF}" -c 'find /app -maxdepth 3 -name ".env*" ! -name ".env.example" | grep -q .'; then
                            echo "ERROR: .env file detected inside backend Docker image!" >&2
                            exit 1
                        fi
                    '''
                }
            }
        }

        stage('Docker Frontend Image Build') {
            steps {
                dir("${env.PROJECT_DIR}/frontend") {
                    withCredentials([
                        string(
                            credentialsId: 'careerlaunch-flagsmith-client-env-id',
                            variable: 'VITE_FLAGSMITH_ENVIRONMENT_ID'
                        )
                    ]) {
                        sh '''#!/usr/bin/env bash
                            set -euo pipefail
                            set +x
                            docker build \
                                --pull \
                                --build-arg VITE_API_BASE_URL="/" \
                                --build-arg VITE_FLAGSMITH_ENVIRONMENT_ID="${VITE_FLAGSMITH_ENVIRONMENT_ID}" \
                                --label "org.opencontainers.image.revision=${GIT_SHA_SHORT}" \
                                --label "org.opencontainers.image.source=careerlaunch-frontend" \
                                -t "${FRONTEND_IMAGE_REF}" \
                                .

                            # Security gate: ensure no .env files or Flagsmith Management keys exist in Nginx image
                            if docker run --rm --entrypoint sh "${FRONTEND_IMAGE_REF}" -c 'find /usr/share/nginx/html -name ".env*" | grep -q . || grep -rnE "FLAGSMITH_API_TOKEN|(^|[^A-Za-z0-9_])ser\.[A-Za-z0-9_-]{12,}" /usr/share/nginx/html'; then
                                echo "ERROR: Sensitive environment file or token detected inside frontend Docker image!" >&2
                                exit 1
                            fi
                        '''
                    }
                }
            }
        }

        stage('Trivy Vulnerability Scanning') {
            steps {
                sh '''#!/usr/bin/env bash
                    set -euo pipefail
                    # Scan repository source for accidental committed secrets (fail on any finding)
                    trivy fs --scanners secret --skip-dirs "${PROJECT_DIR}/backend/.venv-ci,${PROJECT_DIR}/frontend/node_modules,${PROJECT_DIR}/frontend/dist" --exit-code 1 --no-progress "${PROJECT_DIR}"

                    # Generate JSON vulnerability reports and fail pipeline on CRITICAL CVEs
                    trivy image --format json --output "${WORKSPACE}/reports/trivy-backend.json" --severity HIGH,CRITICAL --no-progress "${BACKEND_IMAGE_REF}"
                    trivy image --format json --output "${WORKSPACE}/reports/trivy-frontend.json" --severity HIGH,CRITICAL --no-progress "${FRONTEND_IMAGE_REF}"

                    trivy image --exit-code 1 --severity CRITICAL --ignore-unfixed --no-progress "${BACKEND_IMAGE_REF}"
                    trivy image --exit-code 1 --severity CRITICAL --ignore-unfixed --no-progress "${FRONTEND_IMAGE_REF}"
                '''
            }
        }

        stage('Docker Compose Configuration Validation') {
            steps {
                dir("${env.PROJECT_DIR}") {
                    sh '''#!/usr/bin/env bash
                        set -euo pipefail
                        set +x
                        # Validate Compose YAML syntax and required variable resolution with synthetic placeholders only
                        POSTGRES_DB="careerlaunch" \
                        POSTGRES_USER="ci_validation_user" \
                        POSTGRES_PASSWORD="ci_validation_placeholder" \
                        CORS_ORIGINS="https://careerlaunch.example.com" \
                        docker compose --profile redis config -q

                        POSTGRES_DB="careerlaunch" \
                        POSTGRES_USER="ci_validation_user" \
                        POSTGRES_PASSWORD="ci_validation_placeholder" \
                        docker compose -f docker-compose.yml -f docker-compose.dev.yml --profile redis config -q
                    '''
                }
            }
        }

        stage('Deployment Approval') {
            steps {
                timeout(time: 30, unit: 'MINUTES') {
                    input(
                        message: "Approve CareerLaunch immutable build ${env.IMAGE_TAG} for production release?",
                        ok: 'Approve Release'
                    )
                }
                echo "Manual approval recorded for immutable tag ${env.IMAGE_TAG}."
                echo "Deployment execution is disabled in Phase 4 (no AWS deployment, no Flagsmith Production changes, no Development DB migrations)."
            }
        }
    }

    post {
        always {
            junit allowEmptyResults: true, testResults: 'reports/*-junit.xml'
            archiveArtifacts artifacts: 'reports/**/*', allowEmptyArchive: true, fingerprint: true
            sh '''#!/usr/bin/env bash
                set +e
                rm -rf "${PROJECT_DIR}/backend/.venv-ci"
            '''
        }
        success {
            echo "CareerLaunch CI pipeline succeeded for ${env.IMAGE_TAG}."
        }
        failure {
            echo "CareerLaunch CI pipeline failed. Review JUnit and Trivy reports in build artifacts."
        }
    }
}
