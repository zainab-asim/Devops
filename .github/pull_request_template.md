## DevSecOps Pull Request

### Description
<!-- Summarize the changes introduced in this PR -->

### Related Issue / Task
<!-- Link to issue or task tracker item -->

### Pipeline Verification Checklist
- [ ] Stage 1: Gitleaks Secret Scanning passed (no credentials committed)
- [ ] Stage 2: ESLint passed with 0 errors
- [ ] Stage 3: Prettier formatting verified
- [ ] Stage 4: Hadolint Dockerfile linting passed
- [ ] Stage 5: Automated unit tests pass with required code coverage (>80%)
- [ ] Stage 6: SonarCloud quality gate passed
- [ ] Stage 7: Snyk dependency vulnerability scan passed (0 High/Critical)
- [ ] Stage 8: Docker image build successful for both services
- [ ] Stage 9: Trivy container image scan passed (0 High/Critical CVEs)
- [ ] Stage 10: CI Gate status verified

### Reviewer Checklist (Minimum 1 Peer Review Required)
- [ ] Code follows least-privilege security principles
- [ ] No hardcoded secrets, endpoints, or unpinned dependencies
- [ ] Microservice health check preserved (`/health` & `/healthz`)
- [ ] Tested locally via `docker compose up --build`
