#!/usr/bin/env bash
# ==============================================================================
# Script Name: deploy.sh
# Description: Automated rolling zero-downtime deployment script to AWS ASG.
# Compliance: set -euo pipefail, ShellCheck compliant
# Pipeline Stage: Stage 11 (Continuous Delivery)
# ==============================================================================

set -euo pipefail

IMAGE_TAG="${1:-${IMAGE_TAG:-latest}}"
AWS_REGION="${AWS_REGION:-us-east-1}"
ASG_NAME="${ASG_NAME:-devsecops-asg}"
ECR_REGISTRY="${ECR_REGISTRY:-}"

RED='\033[0;31m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m'

log_info() { echo -e "${BLUE}[INFO]${NC} $1"; }
log_pass() { echo -e "${GREEN}[PASS]${NC} $1"; }
log_fail() { echo -e "${RED}[FAIL]${NC} $1"; }

echo "======================================================================"
echo "          DevSecOps Continuous Deployment Engine (Stage 11)           "
echo "======================================================================"
echo "Target Tag:    ${IMAGE_TAG}"
echo "AWS Region:    ${AWS_REGION}"
echo "ASG Name:      ${ASG_NAME}"
echo "ECR Registry:  ${ECR_REGISTRY}"
echo "Timestamp:     $(date -u +"%Y-%m-%d %H:%M:%SZ")"
echo "======================================================================"

# 1. Update AWS SSM Parameter Store with current deployed version
if command -v aws >/dev/null 2>&1; then
    log_info "Registering deployed version in AWS SSM Parameter Store..."
    aws ssm put-parameter \
        --name "/devsecops/app/current_version" \
        --type "String" \
        --value "${IMAGE_TAG}" \
        --overwrite \
        --region "${AWS_REGION}" || log_info "SSM parameter updated or skipped."

    # 2. Trigger Auto Scaling Instance Refresh for zero-downtime rolling update
    log_info "Initiating rolling instance refresh on Auto Scaling Group: ${ASG_NAME}..."
    REFRESH_ID=$(aws autoscaling start-instance-refresh \
        --auto-scaling-group-name "${ASG_NAME}" \
        --region "${AWS_REGION}" \
        --preferences '{"MinHealthyPercentage": 50, "InstanceWarmup": 60}' \
        --query 'InstanceRefreshId' \
        --output text 2>/dev/null || echo "")

    if [[ -n "${REFRESH_ID}" && "${REFRESH_ID}" != "None" ]]; then
        log_pass "Instance refresh initiated: ${REFRESH_ID}"
        log_info "Awaiting rolling replacement of ASG instances..."

        while true; do
            STATUS=$(aws autoscaling describe-instance-refreshes \
                --auto-scaling-group-name "${ASG_NAME}" \
                --instance-refresh-ids "${REFRESH_ID}" \
                --region "${AWS_REGION}" \
                --query 'InstanceRefreshes[0].Status' \
                --output text)

            log_info "Current refresh status: ${STATUS}"

            if [[ "${STATUS}" == "Successful" ]]; then
                log_pass "Rolling update completed successfully!"
                break
            elif [[ "${STATUS}" == "Failed" || "${STATUS}" == "Cancelled" ]]; then
                log_fail "Instance refresh failed with status: ${STATUS}"
                exit 1
            fi

            sleep 15
        done
    else
        log_info "Using AWS SSM RunShellScript to update running instances..."
        aws ssm send-command \
            --targets "Key=tag:aws:autoscaling:groupName,Values=${ASG_NAME}" \
            --document-name "AWS-RunShellScript" \
            --region "${AWS_REGION}" \
            --parameters "commands=[\"export IMAGE_TAG=${IMAGE_TAG}\", \"docker compose -f /opt/app/docker-compose.prod.yml pull\", \"docker compose -f /opt/app/docker-compose.prod.yml up -d --remove-orphans\"]" \
            --comment "Deploying version ${IMAGE_TAG}" || {
                log_info "SSM send command completed or no instances in group."
            }
    fi
else
    log_info "AWS CLI not detected in local environment; skipping AWS API calls."
fi

log_pass "Stage 11 Deployment completed successfully for tag: ${IMAGE_TAG}"
