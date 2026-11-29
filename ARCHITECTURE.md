# DevSecOps Cloud Architecture & System Design

This document details the multi-tier AWS infrastructure, networking topography, security perimeters, and 12-stage DevSecOps deployment pipeline for the Microservices Task Tracker platform.

---

## 1. High-Level Architecture Diagram

```mermaid
flowchart TD
    subgraph Internet ["Public Internet"]
        User["End User / Browser"]
        GH["GitHub Repository (zainab-asim/Devops)"]
    end

    subgraph AWS_Cloud ["AWS Cloud (Region: us-east-1)"]
        subgraph VPC ["VPC (10.0.0.0/16)"]
            
            subgraph Public_Tier ["Public Subnets (Multi-AZ)"]
                ALB["Application Load Balancer (ALB)<br/>Ports 80 / 443<br/>Public Subnet AZ-A & AZ-B"]
                NAT["NAT Gateway (Elastic IP)<br/>Public Subnet AZ-A"]
                IGW["Internet Gateway"]
            end

            subgraph Private_Tier ["Private Subnets (Multi-AZ)"]
                subgraph ASG ["Auto Scaling Group (Min 2, Max 6)"]
                    subgraph EC2_AZ1 ["EC2 Node 1 (AZ-A, 10.0.10.0/24)"]
                        FE1["Frontend Container (Nginx:8080)"]
                        BE1["Backend Container (Node:5000)"]
                    end
                    subgraph EC2_AZ2 ["EC2 Node 2 (AZ-B, 10.0.20.0/24)"]
                        FE2["Frontend Container (Nginx:8080)"]
                        BE2["Backend Container (Node:5000)"]
                    end
                end

                subgraph Data_Tier ["Data Layer"]
                    DB[("PostgreSQL Database / RDS<br/>Port 5432 (Isolated)")]
                end
            end
        end

        subgraph Management_Security ["Security & Identity Layer"]
            OIDC["IAM OIDC Identity Provider<br/>(token.actions.githubusercontent.com)"]
            CI_ROLE["IAM Role: GitHub-Actions-Deployer"]
            EC2_ROLE["IAM Role: EC2-SSM-Instance-Role<br/>(AmazonSSMManagedInstanceCore)"]
            SSM["AWS Systems Manager<br/>(Session Manager / Parameter Store)"]
            ECR["Amazon ECR (Tag Immutability)<br/>devsecops-backend | devsecops-frontend"]
        end

        subgraph Observability ["Observability & Alarms"]
            CW_LOGS["CloudWatch Logs Centralized"]
            CW_METRICS["CloudWatch Metrics & Dashboard"]
            CW_ALARMS["CloudWatch Alarms<br/>(5XX Errors & Unhealthy Hosts)"]
            SNS["Amazon SNS Topic (Operator Email Alert)"]
        end
    end

    %% User Request Flow
    User -->|HTTP / HTTPS| IGW
    IGW --> ALB
    ALB -->|Target Group Port 80| FE1 & FE2
    ALB -->|API Path /api/* & /health| BE1 & BE2
    BE1 --> DB
    BE2 --> DB

    %% Outbound internet from private nodes for updates
    EC2_AZ1 -.->|Outbound updates/ECR pull| NAT
    EC2_AZ2 -.->|Outbound updates/ECR pull| NAT
    NAT -.-> IGW

    %% CI/CD & Deploy Flow
    GH -->|1. OIDC Token Exchange| OIDC
    OIDC -->|2. Assume Role| CI_ROLE
    CI_ROLE -->|3. Push Docker Images| ECR
    CI_ROLE -->|4. Rolling Instance Refresh / SSM| ASG
    ASG -->|Pull Pinned Images| ECR

    %% Monitoring Connections
    FE1 & BE1 & FE2 & BE2 -.->|Logs & Stats| CW_LOGS
    ALB -.->|Request, Error & Latency Metrics| CW_METRICS
    ASG -.->|CPU Utilization Metrics| CW_METRICS
    CW_METRICS --> CW_ALARMS
    CW_ALARMS -->|Trigger Alert| SNS
```

---

## 2. DevSecOps 12-Stage Pipeline Workflow

```mermaid
flowchart LR
    subgraph CI_PR_Push ["Stages 1-10: Triggered on Every Push & Pull Request"]
        S1["1. Gitleaks<br/>Secret Scan"] --> S2["2. ESLint<br/>Code Quality"]
        S2 --> S3["3. Prettier<br/>Formatting"]
        S3 --> S4["4. Hadolint<br/>Dockerfile Lint"]
        S4 --> S5["5. Jest/Vitest<br/>Unit Tests & Coverage"]
        S5 --> S6["6. SonarCloud<br/>SAST Analysis"]
        S6 --> S7["7. Snyk<br/>Dependency Scan"]
        S7 --> S8["8. Docker Build<br/>Multi-Stage Build"]
        S8 --> S9["9. Trivy<br/>Image CVE Scan"]
        S9 --> S10["10. CI Gate<br/>Status Check Merge Block"]
    end

    subgraph CD_Main_Merge ["Stages 11-12: Triggered on Merge to Main"]
        S10 -.->|PR Merged| S11["11. ECR Push &<br/>AWS Rolling Deploy"]
        S11 --> S12["12. Post-Deploy<br/>Smoke Test"]
        S12 -->|Success| Complete(["Deployment Verified Live"])
        S12 -->|Failure| Rollback(["Automated Rollback to Previous Tag"])
    end
```

---

## 3. Network Design & Subnet Allocation

| Component | CIDR / Subnet | Availability Zone | Placement / Route Table | Function |
| :--- | :--- | :--- | :--- | :--- |
| **VPC** | `10.0.0.0/16` | Multi-AZ | Primary Network Boundary | Encloses all project resources |
| **Public Subnet 1** | `10.0.1.0/24` | `us-east-1a` | Public Route Table -> IGW | ALB Listener & NAT Gateway EIP |
| **Public Subnet 2** | `10.0.2.0/24` | `us-east-1b` | Public Route Table -> IGW | ALB Secondary Listener Zone |
| **Private Subnet 1**| `10.0.10.0/24`| `us-east-1a` | Private Route Table -> NAT | EC2 ASG Instances (App AZ-A) |
| **Private Subnet 2**| `10.0.20.0/24`| `us-east-1b` | Private Route Table -> NAT | EC2 ASG Instances (App AZ-B) |

---

## 4. Security Group Rules (Least Privilege)

### 4.1 Application Load Balancer Security Group (`devsecops-alb-sg`)
- **Ingress**:
  - Port 80 (HTTP) from `0.0.0.0/0` (Public Internet)
- **Egress**:
  - All outbound to VPC Subnets (`10.0.0.0/16`)

### 4.2 Application EC2 Instance Security Group (`devsecops-instance-sg`)
- **Ingress**:
  - Port 80 (Frontend) **strictly from `devsecops-alb-sg`**
  - Port 5000 (Backend API) **strictly from `devsecops-alb-sg`**
  - **Port 22 (SSH) is completely CLOSED**
- **Egress**:
  - Port 443 (HTTPS) to `0.0.0.0/0` (via NAT Gateway for Docker ECR pulls and SSM communication)
  - Port 5432 to Database Subnets

---

## 5. Microservices Inter-Service Communication

```mermaid
sequenceDiagram
    autonumber
    actor Client as User Browser
    participant ALB as Application Load Balancer
    participant FE as Frontend Container (Port 8080)
    participant BE as Backend API (Port 5000)
    participant DB as PostgreSQL Database

    Client->>ALB: GET /
    ALB->>FE: Forward to Target Group (Port 80/8080)
    FE-->>Client: Return React HTML / Static Bundle

    Client->>ALB: GET /api/tasks
    ALB->>BE: Path routed /api/* to Backend (Port 5000)
    BE->>DB: SELECT * FROM tasks
    DB-->>BE: Return rows
    BE-->>Client: Return JSON array {success: true, data: [...]}

    Client->>ALB: GET /health
    ALB->>BE: Target health check ping
    BE->>DB: Ping database connection
    BE-->>ALB: 200 OK {status: "healthy", version: "1.0.0"}
```

---

## 6. Observability, Metrics & Alarm Routing

1. **Metrics Collection**:
   - CloudWatch collects ALB metrics: `RequestCount`, `TargetResponseTime`, `HTTPCode_Target_5XX_Count`, and `UnHealthyHostCount`.
   - EC2 CloudWatch Agent streams system metrics: CPU utilization, memory utilization, and container logs.
2. **Automated Alarms**:
   - **Alarm 1 (`High5XXErrorRate`)**: Triggers when `HTTPCode_Target_5XX_Count >= 5` in 60 seconds.
   - **Alarm 2 (`UnhealthyHostCount`)**: Triggers immediately when `UnHealthyHostCount >= 1`.
3. **Notification Channel**:
   - Both alarms publish directly to the SNS Topic `devsecops-prod-alerts`, delivering immediate notification emails to the response team.
