# DevSecOps Final Evaluation & AWS Deployment Runbook

This runbook provides the exact step-by-step commands and verification checklist for demonstrating every project requirement during evaluation.

---

## 1. Repository & Version Control Proof
- **Protected `main` branch**: Requires all 10 CI status checks to pass and at least **1 peer review approval** from a group member; direct pushes are blocked.
- **Collaborators & Ownership**:
  - `zainab-asim` (Zainab Asim — Lead, Backend, 12-stage CI/CD, ECR)
  - `Mzainjutt41` (Muhammad Zain Aslam — Frontend, Nginx, Dockerfiles, Compose)
  - `M-Waleed-SE` (Waleed Ahmad — AWS Multi-AZ Infra, CloudWatch, Shell Scripts)
- **Blocked Security PR Evidence**:
  - **PR #29** (`test/trivy-security-gate-block`) demonstrates Stage 9 (**Trivy**) detecting High/Critical CVEs in an unpatched image and blocking merge to `main`.
  - **PR #26**, **PR #27**, **PR #28** demonstrate full 10-stage green runs and remediation commits.

---

## 2. AWS OIDC & Least-Privilege IAM Setup (No Long-Lived Keys)

### 2.1 Create GitHub OIDC Identity Provider in AWS
```bash
aws iam create-open-id-connect-provider \
  --url https://token.actions.githubusercontent.com \
  --client-id-list sts.amazonaws.com \
  --thumbprint-list 6938fd4d98bab03faadb97b34396831e3780aea1
```

### 2.2 OIDC Trust Policy (`trust-policy.json`)
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "Federated": "arn:aws:iam::<AWS_ACCOUNT_ID>:oidc-provider/token.actions.githubusercontent.com"
      },
      "Action": "sts:AssumeRoleWithWebIdentity",
      "Condition": {
        "StringEquals": {
          "token.actions.githubusercontent.com:aud": "sts.amazonaws.com"
        },
        "StringLike": {
          "token.actions.githubusercontent.com:sub": "repo:zainab-asim/Devops:ref:refs/heads/main"
        }
      }
    }
  ]
}
```

### 2.3 Create Deployment Role & ECR Repositories with Tag Immutability
```bash
aws iam create-role \
  --role-name devsecops-github-deployer \
  --assume-role-policy-document file://trust-policy.json

# Create ECR repositories with IMMUTABLE tags
aws ecr create-repository \
  --repository-name devsecops-backend \
  --image-tag-mutability IMMUTABLE \
  --image-scanning-configuration scanOnPush=true \
  --region us-east-1

aws ecr create-repository \
  --repository-name devsecops-frontend \
  --image-tag-mutability IMMUTABLE \
  --image-scanning-configuration scanOnPush=true \
  --region us-east-1
```

---

## 3. Deploy AWS Multi-AZ Infrastructure
```bash
# Deploy VPC (2 AZs), Public/Private Subnets, NAT GW, ALB, Launch Template, ASG, CloudWatch Dashboard & SNS Alarms
bash infrastructure/aws-cli/setup-infrastructure.sh
```
After stack creation:
1. Confirm the SNS subscription email sent to `zainabasim0104@gmail.com`.
2. Add the required GitHub Actions Secrets under **Settings -> Secrets and variables -> Actions**:
   - `AWS_DEPLOYMENT_ROLE_ARN`
   - `ALB_DNS_NAME` (e.g. `http://devsecops-prod-alb-xxxxx.us-east-1.elb.amazonaws.com`)
   - `SNYK_TOKEN`
   - `SONAR_TOKEN`

---

## 4. Scalability, High Availability & Failure Demonstrations

### 4.1 Auto Scaling Load Test (Scale-Out & Scale-In)
```bash
k6 run --env TARGET_URL=http://<ALB_DNS_NAME> tests/load/k6-load-test.js
```
Capture screenshots of:
- CloudWatch CPU Utilization exceeding 50%
- ASG Activity History showing scale-out (>2 instances) and subsequent scale-in (back to 2)

### 4.2 High Availability Failure Tolerance (Zero-Downtime EC2 Termination)
```bash
bash scripts/simulate-failure.sh terminate-instance
```
Verify `/health` remains `200 OK` via ALB while ASG automatically provisions a replacement node in the private subnet.

### 4.3 Deliberate Failure & Alarm Firing + SSM Session Manager Diagnosis
```bash
# Connect to private EC2 node without SSH (port 22 closed) via SSM Session Manager
aws ssm start-session --target <INSTANCE_ID> --region us-east-1

# Trigger UnhealthyHostCount / 5XX alarm
bash scripts/simulate-failure.sh kill-backend
```
Capture screenshots of the CloudWatch Alarm in `ALARM` state and the SNS alert email.

### 4.4 Manual Rollback Verification
Navigate to **GitHub Actions -> Manual Rollback Workflow -> Run workflow**, enter a previous immutable tag (e.g., `v1.0.0-<short-sha>`), and verify Stage 12 smoke test passes after rollback.
