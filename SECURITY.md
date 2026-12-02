# Security Policy & DevSecOps Governance

## 1. Security Philosophy & Standards
This project implements security as code across every phase of the software development lifecycle (SDLC). Security is not an afterthought or an out-of-band audit; no code reaches production without passing every security gate in our 12-stage automated pipeline.

Disabling scanners, suppressing severity thresholds, or bypassing PR checks is strictly prohibited.

---

## 2. DevSecOps Scanning Matrix

| Pipeline Stage | Security Tool | Scope | Blocking Threshold |
| :--- | :--- | :--- | :--- |
| **Stage 1** | **Gitleaks** | Full git commit history (`fetch-depth: 0`) | Any detected secret / credential |
| **Stage 2** | **ESLint** | Backend & Frontend source code | Any syntax or lint error |
| **Stage 3** | **Prettier** | Backend & Frontend source code | Any unformatted code |
| **Stage 4** | **Hadolint** | `Dockerfile` for all microservices | Any rule violation (`error` level) |
| **Stage 5** | **Jest & Vitest** | Automated unit tests & coverage | Test failures or configured coverage threshold violations |
| **Stage 6** | **SonarCloud** | Static Application Security Testing (SAST) | Failed Quality Gate |
| **Stage 7** | **Snyk** | Open-source dependencies (npm packages) | Any High or Critical CVE |
| **Stage 8** | **Docker Build** | Multi-stage container builds | Build errors / unpinned base |
| **Stage 9** | **Trivy** | Container OS packages and libraries | Any High or Critical CVE |
| **Dependabot**| **GitHub Dependabot** | Automated weekly security PRs | High/Critical alerts |

---

## 3. Least-Privilege IAM & Authentication Architecture

### 3.1 GitHub Actions to AWS (Zero Long-Lived Keys)
- **OIDC Federation**: Long-lived `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` are **never used** in GitHub Actions.
- GitHub Actions assumes separate IAM roles (`AWS_CI_ROLE_ARN` and `AWS_DEPLOYMENT_ROLE_ARN`) via OpenID Connect (OIDC).
- The trust policy strictly scopes `sub` claim to `repo:zainab-asim@219136415/Devops@1472261289:ref:refs/heads/main`.

### 3.2 EC2 Instance IAM Role
- Attached via Instance Profile.
- Granted `AmazonSSMManagedInstanceCore` for interactive management without opening port 22 (SSH).
- Granted read-only ECR access (`AmazonEC2ContainerRegistryReadOnly`) to pull production images.

---

## 4. Network Hardening & Zero-Trust Access
- **Port 22 (SSH) is completely closed** in all security groups.
- All remote administration, diagnostics, and debugging are executed securely via **AWS Systems Manager (SSM) Session Manager**.
- Application instances reside in **private subnets** with no public IP addresses.
- Application Security Group permits inbound traffic **strictly from the Application Load Balancer (ALB)** Security Group.
- Direct inbound access from the public internet is rejected at the network layer.

---

## 5. Secret Management
- Secrets are stored exclusively in:
  - **GitHub Secrets** for CI/CD pipeline environment variables.
  - **AWS Systems Manager Parameter Store / AWS Secrets Manager** with KMS encryption.
- No secrets, tokens, private keys, or passwords may ever be committed to git.

---

## 6. Container Security Standards
- **Multi-Stage Builds**: Build tooling, compilers, and dev dependencies are purged from the final runtime image.
- **Pinned Minimal Base Images**: No `latest` tags. Pinned specifically (e.g. `node:20.18.0-alpine3.20`, `nginxinc/nginx-unprivileged:1.27.2-alpine-slim`).
- **Non-Root Execution**: Backend runs as `USER node` (UID 1000); Frontend runs as `USER nginx` (UID 101).
- **Immutable ECR Tags**: ECR repositories have **Tag Immutability enabled** to prevent image tampering or overwrites. Images are dual-tagged with Semantic Version (e.g., `v1.0.0`) and Git commit SHA.

---

## 7. Vulnerability Disclosure & Exception Handling
If an unfixed upstream CVE or false positive occurs that cannot be resolved immediately by a package upgrade:
1. It must be investigated and documented here in `SECURITY.md`.
2. Must specify: CVE identifier, affected package, rationale for non-exploitability in our environment, and expected patch date.
3. Currently, **0 High or Critical exceptions are active**.


## Security validation evidence

PR #32 demonstrates Gitleaks rejecting a synthetic, nonfunctional credential. The demonstration branch must never be merged into main.


## Security validation evidence

PR #32 demonstrates Gitleaks rejecting a synthetic, nonfunctional credential. The demonstration branch must never be merged into main.
