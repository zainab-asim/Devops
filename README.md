# CloudPulse DevSecOps: Microservices Platform & 12-Stage CI/CD Pipeline

[![DevSecOps 12-Stage Pipeline](https://img.shields.io/badge/Pipeline-12%20Stages-success?style=for-the-badge&logo=githubactions)](.github/workflows/ci-cd.yml)
[![Docker](https://img.shields.io/badge/Docker-Multi--Stage-blue?style=for-the-badge&logo=docker)](docker-compose.yml)
[![AWS Infrastructure](https://img.shields.io/badge/AWS-Multi--AZ%20HA-orange?style=for-the-badge&logo=amazon-aws)](infrastructure/cloudformation/devsecops-infrastructure.yml)
[![Security Hardened](https://img.shields.io/badge/Security-Gitleaks%20%7C%20Snyk%20%7C%20Trivy-red?style=for-the-badge&logo=securityscorecard)](SECURITY.md)

A complete, containerized DevSecOps demonstration application deployed on AWS using an automated 12-stage DevSecOps pipeline with continuous delivery, automated smoke testing, failure self-healing, and automated rollback capabilities.

---

## Table of Contents
1. [Project Overview & Application Theme](#project-overview--application-theme)
2. [12-Stage DevSecOps Pipeline](#12-stage-devsecops-pipeline)
3. [Branching Strategy & Version Control](#branching-strategy--version-control)
4. [Shell Scripting & Automation](#shell-scripting--automation)
5. [Containerization & Local Stack](#containerization--local-stack)
6. [AWS High Availability & Scalability Architecture](#aws-high-availability--scalability-architecture)
7. [Observability, Monitoring & Alarms](#observability-monitoring--alarms)
8. [Deploying from Scratch on AWS](#deploying-from-scratch-on-aws)
9. [Teardown & Clean Up](#teardown--clean-up)
10. [Group Members & Contributions](#group-members--contributions)

---

## 1. Project Overview & Application Theme

**CloudPulse** is a containerized microservices task and incident management portal designed for cloud engineering teams. The system is partitioned into two distinct microservices and an isolated database layer:
- **Frontend Service**: Modern React + Vite Single Page Application (SPA) served via an unprivileged Nginx web server on port 8080.
- **Backend API Service**: Node.js & Express REST API on port 5000 providing health probes (`/health`), system telemetry (`/api/info`), and CRUD endpoints (`/api/tasks`).
- **Database Layer**: PostgreSQL database with health checks and volume persistence.

---

## 2. 12-Stage DevSecOps Pipeline

The automated CI/CD pipeline enforces 12 distinct, sequential stages. **Stages 1 to 10 execute on every push and pull request.** A failure in any stage immediately terminates the run and blocks merging to `main`. **Stages 11 and 12 trigger automatically upon merging to `main`.**

```
+-----------------------------------------------------------------------------------------------------------------+
|                                 STAGES 1 - 10: RUN ON PUSH & PULL REQUEST                                       |
+-------------------+-------------------+--------------------+--------------------+-------------------------------+
| 1. Secret Scan    | 2. Code Lint      | 3. Format Check    | 4. Docker Lint     | 5. Unit Tests & Coverage      |
|    Gitleaks       |    ESLint         |    Prettier        |    Hadolint        |    Jest & Vitest       |
+-------------------+-------------------+--------------------+--------------------+-------------------------------+
| 6. Static SAST    | 7. Dependency     | 8. Image Build     | 9. Image Scan      | 10. CI Merge Gate             |
|    SonarCloud     |    Snyk (High/Crit)|    Docker Buildx   |    Trivy (High/Crit)|    All Checks Enforced        |
+-------------------+-------------------+--------------------+--------------------+-------------------------------+
|                                 STAGES 11 - 12: RUN AUTOMATICALLY ON MERGE TO MAIN                              |
+----------------------------------------------------+------------------------------------------------------------+
| 11. Continuous Delivery                            | 12. Post-Deployment Smoke Test & Auto-Rollback             |
|     Amazon ECR Push (Immutability) & ASG Refresh   |     scripts/smoke-test.sh (Triggers rollback on failure)   |
+----------------------------------------------------+------------------------------------------------------------+
```

---

## 3. Branching Strategy & Version Control

- **Branch Structure**:
  - `main`: Protected production branch. Direct pushes are blocked.
  - `feature/<name>`: Feature branches for active development.
  - `fix/<name>`: Bug fix and security remediation branches.
- **Pull Request Rules**:
  - Requires at least one approving peer review from another group member.
  - Requires all 10 pre-merge CI status checks to pass before the merge button is enabled.
- **Commit History**:
  - Every team member contributes through traceable commits and pull request discussions.

---

## 4. Shell Scripting & Automation

All shell scripts reside in the [`scripts/`](scripts/) directory, adhere to `set -euo pipefail` error handling, and pass ShellCheck:

1. **[`scripts/smoke-test.sh`](scripts/smoke-test.sh)** (*Pipeline Stage 12*):
   - Probes the Application Load Balancer, root endpoint, `/healthz`, `/health`, and API CRUD operations.
   - Automatically triggers [`scripts/rollback.sh`](scripts/rollback.sh) if health verification fails.
2. **[`scripts/rollback.sh`](scripts/rollback.sh)** (*Automated & Manual Rollback Engine*):
   - Identifies the previous verified ECR image tag.
   - Initiates zero-downtime rolling instance refresh on the AWS Auto Scaling Group.
3. **[`scripts/deploy.sh`](scripts/deploy.sh)** (*Pipeline Stage 11*):
   - Automates rolling updates to AWS EC2 nodes via AWS Systems Manager or ASG instance refresh.
4. **[`scripts/backup-db.sh`](scripts/backup-db.sh)**:
   - Automated PostgreSQL dump, gzip compression, SHA-256 integrity checksumming, and S3 replication.
5. **[`scripts/simulate-failure.sh`](scripts/simulate-failure.sh)** (*Chaos & Resilience Testing*):
   - Injects deliberate failures (kills container, terminates EC2 node in AZ-A, or stresses CPU) to verify CloudWatch alarms, SNS notifications, and self-healing.

---

## 5. Containerization & Local Stack

Every service uses Docker best practices:
- Multi-stage builds separating compilers from runtime.
- Pinned minimal base images (e.g. `node:20.18.0-alpine3.20`, `nginxinc/nginx-unprivileged:1.27.2-alpine-slim`).
- Strict non-root execution (`USER node`, `USER nginx`).
- `.dockerignore` configured to eliminate secrets, tests, and build artifacts.

### Running Locally with One Command
```bash
# Clone the repository
git clone https://github.com/zainab-asim/Devops.git
cd Devops

# Start all microservices and database
docker compose up --build
```

Access the local services:
- **Frontend Dashboard**: [http://localhost:8080](http://localhost:8080)
- **Backend Health Check**: [http://localhost:5000/health](http://localhost:5000/health)
- **Backend API**: [http://localhost:5000/api/tasks](http://localhost:5000/api/tasks)

---

## 6. AWS High Availability & Scalability Architecture

```
                       [ Internet ]
                            │
               [ Application Load Balancer ]
             (Public Subnets in 2 Availability Zones)
                            │
        ┌───────────────────┴───────────────────┐
        ▼                                       ▼
  [ Private Subnet AZ-A ]             [ Private Subnet AZ-B ]
   EC2 Instance (Docker)               EC2 Instance (Docker)
   ├── Frontend (80:8080)                 ├── Frontend (80:8080)
   └── Backend (5000)                  └── Backend (5000)
        │                                       │
        └───────────────────┬───────────────────┘
                            ▼
              [ PostgreSQL Database Layer ]
```

- **Multi-AZ VPC**: Deployed across `ap-southeast-2a` and `ap-southeast-2b` with public and private subnets.
- **Private Subnet Isolation**: EC2 instances reside strictly in private subnets with no public IPs.
- **Application Load Balancer (ALB)**: Exposes HTTP port 80 to the internet and routes `/` to frontend and `/api/*`, `/health` to backend target groups.
- **Zero Open SSH**: Port 22 is completely closed. Access is managed via AWS SSM Session Manager.
- **Auto Scaling Group (ASG)**: Min 2, Desired 2, Max 4 instances with Target Tracking Scaling on Average CPU (50%).

---

## 7. Observability, Monitoring & Alarms

- **Centralized CloudWatch Dashboard**: Real-time graphs for:
  - ALB Request Count & Target Response Time (Latency)
  - Active ASG In-Service Instances across Availability Zones
  - Target 5XX Error Rates & UnHealthy Host Count
- **Alarms with SNS Notifications**:
  - `cloudpulse-backend-unhealthy`: Fires if any instance target becomes unhealthy.
  - `cloudpulse-target-errors`: Fires if 5XX errors reach 5 in a 1-minute period.

---

## 8. Deploying from Scratch on AWS

### Step 1: Deploy Infrastructure with CloudFormation
```bash
aws cloudformation deploy \
  --template-file infrastructure/cloudformation/devsecops-infrastructure.yml \
  --stack-name cloudpulse-production \
  --parameter-overrides \

    OperatorEmail=your-email@example.com \
  --capabilities CAPABILITY_IAM \
  --region ap-southeast-2
```

### Step 2: Configure GitHub Repository Secrets
Under **Settings -> Secrets and variables -> Actions**, add:
- `AWS_CI_ROLE_ARN`: OIDC role for publishing verified images to ECR.
- `AWS_CI_ROLE_ARN`: OIDC role for publishing verified images to ECR.
- `AWS_DEPLOYMENT_ROLE_ARN`: ARN of the GitHub OIDC deployment IAM role.
- `ALB_DNS_NAME`: DNS name of the created Application Load Balancer.
- `SNYK_TOKEN`: Snyk API authentication token.
- `SONAR_TOKEN`: SonarCloud authentication token.

### Step 3: Trigger Deployment
Merge a pull request into `main`. The pipeline will build, scan, push to ECR, deploy, and verify via smoke test.

---

## 9. Teardown & Clean Up

To eliminate all cloud resources and avoid ongoing AWS costs:

```bash
# Delete CloudFormation Stack (deletes ALB, ASG, Launch Template, SGs, NAT GW, VPC)
aws cloudformation delete-stack --stack-name cloudpulse-production --region ap-southeast-2

# Delete ECR repositories if created
aws ecr delete-repository --repository-name devsecops-backend --force --region ap-southeast-2
aws ecr delete-repository --repository-name devsecops-frontend --force --region ap-southeast-2
```

---

## 10. Group Members & Contributions

| Name | Role / Area of Ownership | Key Deliverables |
| :--- | :--- | :--- |
| **Zainab Asim** | Team Lead & Pipeline Architect | Backend API, 12-Stage CI/CD GitHub Actions, ECR Immutability, SonarCloud |
| **Muhammad Zain Aslam** | Frontend & Containerization | React SPA, Nginx configuration, Multi-stage Dockerfiles, Docker Compose |
| **Waleed Ahmad** | Cloud Infrastructure & Automation | CloudFormation VPC, ALB, ASG, Launch Template, Smoke Test & Rollback Scripts |

---

## 11. Evaluation & Demo Runbook
For step-by-step AWS OIDC setup, ECR creation, k6 load testing, SSM Session Manager access, and submission proof instructions, see [`EVALUATION_CHECKLIST.md`](EVALUATION_CHECKLIST.md).


### Actual AWS deployment configuration

- Region: ap-southeast-2 (Sydney).
- VPC: 10.0.0.0/16.
- Public subnets: 10.0.1.0/24 and 10.0.2.0/24.
- Private subnets: 10.0.10.0/24 and 10.0.20.0/24.
- EC2 instance type: t3.small.
- ASG capacity: minimum 2, desired 2, maximum 4.
- CPU target tracking: 50 percent.
- Database: private, encrypted Amazon RDS PostgreSQL.
- Public traffic enters through the HTTP load balancer.
- EC2 accepts ports 80 and 5000 from the ALB only.
- PostgreSQL port 5432 accepts traffic from the application security group.
- A NAT gateway provides outbound access for private instances.
- The application tier spans two availability zones. RDS and the NAT gateway are single-AZ cost-saving choices for this lab.
- EC2 bootstrap uses an explicitly versioned ECR image and generates a production Docker Compose configuration.
- Database credentials are retrieved from AWS Secrets Manager.
- The active release is stored in SSM Parameter Store at /devsecops/app/current_version.

### Deployment prerequisites

Before creating the CloudFormation stack, create both immutable ECR repositories, publish security-verified initial images and initialize the SSM release parameter. Configure the separate CI and deployment OIDC roles. Confirm the SNS email subscription after stack creation.

Live application: http://cloudpulse-alb-1804297585.ap-southeast-2.elb.amazonaws.com

### Verified evaluation results

- Successful automated deployments through GitHub Actions.
- Manual rollback from v1.68.2 to v1.61.2 and successful restoration.
- EC2 self-healing with 24 successful sampled health checks and zero failures.
- Load test: 7,200 successful HTTP requests and zero failures.
- Capacity increased automatically from two to four instances and returned to two after load removal.
- Request-based target tracking at 180 requests per target per minute was used for the controlled scaling demonstration.
- CloudWatch detected unhealthy targets and successfully invoked SNS.
- PR #32 demonstrates a synthetic credential being rejected by Gitleaks.

### CI and monitoring notes

SonarCloud analysis is enforced on main and pull requests. Independent feature-branch analysis is subject to the SonarCloud subscription limitation.

CloudWatch monitors request rate, response latency, HTTP errors, CPU, memory, ASG capacity and unhealthy targets. Service logs are centralized in /cloudpulse/frontend and /cloudpulse/backend.

Keep the deployment and evaluation evidence available until grading is complete.


### Actual AWS deployment configuration

- Region: ap-southeast-2 (Sydney).
- VPC: 10.0.0.0/16.
- Public subnets: 10.0.1.0/24 and 10.0.2.0/24.
- Private subnets: 10.0.10.0/24 and 10.0.20.0/24.
- EC2 instance type: t3.small.
- ASG capacity: minimum 2, desired 2, maximum 4.
- CPU target tracking: 50 percent.
- Database: private, encrypted Amazon RDS PostgreSQL.
- Public traffic enters through the HTTP load balancer.
- EC2 accepts ports 80 and 5000 from the ALB only.
- PostgreSQL port 5432 accepts traffic from the application security group.
- A NAT gateway provides outbound access for private instances.
- The application tier spans two availability zones. RDS and the NAT gateway are single-AZ cost-saving choices for this lab.
- EC2 bootstrap uses an explicitly versioned ECR image and generates a production Docker Compose configuration.
- Database credentials are retrieved from AWS Secrets Manager.
- The active release is stored in SSM Parameter Store at /devsecops/app/current_version.

### Deployment prerequisites

Before creating the CloudFormation stack, create both immutable ECR repositories, publish security-verified initial images and initialize the SSM release parameter. Configure the separate CI and deployment OIDC roles. Confirm the SNS email subscription after stack creation.

Live application: http://cloudpulse-alb-1804297585.ap-southeast-2.elb.amazonaws.com

### Verified evaluation results

- Successful automated deployments through GitHub Actions.
- Manual rollback from v1.68.2 to v1.61.2 and successful restoration.
- EC2 self-healing with 24 successful sampled health checks and zero failures.
- Load test: 7,200 successful HTTP requests and zero failures.
- Capacity increased automatically from two to four instances and returned to two after load removal.
- Request-based target tracking at 180 requests per target per minute was used for the controlled scaling demonstration.
- CloudWatch detected unhealthy targets and successfully invoked SNS.
- PR #32 demonstrates a synthetic credential being rejected by Gitleaks.

### CI and monitoring notes

SonarCloud analysis is enforced on main and pull requests. Independent feature-branch analysis is subject to the SonarCloud subscription limitation.

CloudWatch monitors request rate, response latency, HTTP errors, CPU, memory, ASG capacity and unhealthy targets. Service logs are centralized in /cloudpulse/frontend and /cloudpulse/backend.

Keep the deployment and evaluation evidence available until grading is complete.
