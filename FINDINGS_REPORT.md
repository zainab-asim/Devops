# DevSecOps Engineering Findings & Post-Incident Report

**Project Title**: Microservices DevSecOps Infrastructure & 12-Stage Automated Pipeline  
**Repository**: [github.com/zainab-asim/Devops](https://github.com/zainab-asim/Devops)  
**Date**: November 2026  

---

## 1. Group Members & Contribution Matrix

| Member Name | Roll Number | Primary Assigned Responsibilities | Traceable Contributions |
| :--- | :--- | :--- | :--- |
| **Zainab Asim** | (Lead) | Microservices backend, pipeline architecture, ECR setup | Backend API, Jest tests, Dockerfile, CI/CD pipeline |
| **Group Member 2** | (Member) | Frontend UI, containerization, nginx reverse proxy | React dashboard, Vite config, frontend Dockerfile & tests |
| **Group Member 3** | (Member) | AWS Cloud infrastructure, VPC, ALB, ASG & Launch Template | CloudFormation template, AWS CLI scripts, network design |
| **Group Member 4** | (Member) | DevSecOps security hardening, Snyk, Gitleaks, Trivy | `.gitleaks.toml`, `SECURITY.md`, Trivy & Snyk gates |
| **Group Member 5** | (Member) | Observability, CloudWatch dashboards, alarms, smoke test | `scripts/smoke-test.sh`, `scripts/rollback.sh`, load testing |

*Note: Rotating reviews, pull requests, and multi-stage testing were shared collaboratively across all members.*

---

## 2. Key Learnings & Engineering Insights

1. **Shift-Left DevSecOps**:
   Integrating scanners early in the pipeline (Gitleaks, ESLint, Hadolint, Snyk, Trivy) fundamentally transformed how we view code quality. Catching misconfigurations, secrets, and outdated base images on pull requests eliminated vulnerabilities long before code reached AWS.
2. **True Zero-Downtime Reliability**:
   Deploying across multiple Availability Zones with an Application Load Balancer and Auto Scaling Group demonstrated how cloud resiliency actually works. When instances were terminated during failure drills, the ALB immediately rerouted traffic to healthy nodes in the alternate AZ without any user interruption.
3. **Automated Rollbacks & Smoke Testing**:
   Deploying is only half of continuous delivery; verifying health post-deployment and having automated rollback mechanisms in place (`scripts/smoke-test.sh` & `scripts/rollback.sh`) provided the safety net required for true continuous deployment.
4. **Least-Privilege Security & Zero-Trust**:
   Eliminating SSH keys and port 22 in favor of AWS Systems Manager (SSM) Session Manager, combined with IAM OIDC role assumption from GitHub Actions, removed the major attack vectors of leaked private keys and long-lived cloud credentials.

---

## 3. Challenges Faced & Technical Solutions

| Problem Encountered | Root Cause | Engineering Solution Implemented |
| :--- | :--- | :--- |
| **Gitleaks false positives on test mocks** | Gitleaks flagged mock database test strings in test files. | Created custom `.gitleaks.toml` with strict allowlists for unit tests and dummy data while enforcing strict scanning across full git history. |
| **Container base image vulnerabilities** | Default `node:latest` and standard Debian images contained 80+ high/critical OS CVEs. | Migrated to pinned minimal Alpine images (`node:20.18.0-alpine3.20` and `nginxinc/nginx-unprivileged:1.27.2-alpine-slim`). Trivy reported 0 high/critical CVEs. |
| **ALB target deregistration timeout** | Rolling updates took over 5 minutes waiting for connection draining. | Tuned target group `deregistration_delay.timeout_seconds` to 30s and configured health check grace periods to 15s. |
| **ECR Image Tag Immutability conflicts** | Rebuilding without version updates failed due to ECR immutability checks. | Enforced semantic versioning combined with Git commit SHAs (`v1.0.0-${GITHUB_SHA::7}`), guaranteeing unique immutable artifacts. |

---

## 4. Post-Incident Review: Simulated Failure Drill

- **Incident Description**: Deliberate failure injection by simulating an unhandled backend process crash (`scripts/simulate-failure.sh kill-backend`) and EC2 instance termination in `us-east-1a`.
- **Detection & Alarm**:
  - The ALB target health check (`/health`) failed 3 consecutive probes within 45 seconds.
  - CloudWatch Alarm `devsecops-prod-UnhealthyHostCount` moved into `ALARM` state.
  - SNS notification dispatched an alert email to the operations team within 60 seconds.
- **Root Cause & Diagnosis**:
  - CloudWatch Metrics confirmed `UnHealthyHostCount = 1`.
  - CloudWatch centralized logs recorded process termination signal.
- **Mitigation & Recovery**:
  - The ALB automatically re-routed 100% of incoming web traffic to the second node in `us-east-1b`.
  - The Auto Scaling Group health check flagged the unhealthy instance and initiated automatic instance replacement.
  - The new instance completed bootstrapping, passed ALB health checks, and returned the cluster to full capacity.
  - Total user downtime: **0 seconds (zero customer impact)**.

---

## 5. Impact on Understanding of DevOps & Security

This project bridge the gap between theoretical knowledge and production-grade engineering. Implementing the 12-stage automated pipeline demystified how modern cloud enterprises enforce security compliance at scale. We learned that DevOps is not merely running containers; it is the discipline of creating self-healing, automated, observable, and strictly guarded infrastructure where every change is verified, tested, and traceable.
