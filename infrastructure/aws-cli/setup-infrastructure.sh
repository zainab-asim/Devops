#!/usr/bin/env bash
# ==============================================================================
# Script Name: setup-infrastructure.sh
# Description: Automated AWS CLI provisioning script for DevSecOps Multi-AZ
#              Infrastructure, ALB, Launch Template, ASG, and Monitoring.
# Compliance: set -euo pipefail, ShellCheck compliant
# ==============================================================================

set -euo pipefail

AWS_REGION="${AWS_REGION:-us-east-1}"
ENV_NAME="${ENV_NAME:-devsecops-prod}"
STACK_NAME="${STACK_NAME:-${ENV_NAME}-stack}"
OPERATOR_EMAIL="${OPERATOR_EMAIL:-zainab@cognaratraining.com}"

RED='\033[0;31m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m'

log_info() { echo -e "${BLUE}[INFO]${NC} $1"; }
log_pass() { echo -e "${GREEN}[PASS]${NC} $1"; }
log_fail() { echo -e "${RED}[FAIL]${NC} $1"; }

echo "======================================================================"
echo "           DevSecOps AWS Infrastructure Automated Deployer             "
echo "======================================================================"
echo "Stack Name:      ${STACK_NAME}"
echo "Region:          ${AWS_REGION}"
echo "Operator Email:  ${OPERATOR_EMAIL}"
echo "Timestamp:       $(date -u +"%Y-%m-%d %H:%M:%SZ")"
echo "======================================================================"

if ! command -v aws >/dev/null 2>&1; then
    log_fail "AWS CLI is required to execute this deployment script. Please install or configure AWS CLI."
    exit 1
fi

TEMPLATE_FILE="infrastructure/cloudformation/devsecops-infrastructure.yml"
if [[ ! -f "${TEMPLATE_FILE}" ]]; then
    log_fail "CloudFormation template file not found at ${TEMPLATE_FILE}"
    exit 1
fi

log_info "Validating CloudFormation template syntax..."
aws cloudformation validate-template \
    --template-body "file://${TEMPLATE_FILE}" \
    --region "${AWS_REGION}" >/dev/null
log_pass "Template validation successful!"

log_info "Deploying CloudFormation stack: ${STACK_NAME}..."
aws cloudformation deploy \
    --template-file "${TEMPLATE_FILE}" \
    --stack-name "${STACK_NAME}" \
    --parameter-overrides \
        EnvironmentName="${ENV_NAME}" \
        OperatorEmail="${OPERATOR_EMAIL}" \
    --capabilities CAPABILITY_IAM \
    --region "${AWS_REGION}"

log_pass "CloudFormation deployment complete!"

log_info "Fetching Stack Outputs..."
ALB_URL=$(aws cloudformation describe-stacks \
    --stack-name "${STACK_NAME}" \
    --region "${AWS_REGION}" \
    --query "Stacks[0].Outputs[?OutputKey=='LoadBalancerURL'].OutputValue" \
    --output text)

ASG_NAME_OUT=$(aws cloudformation describe-stacks \
    --stack-name "${STACK_NAME}" \
    --region "${AWS_REGION}" \
    --query "Stacks[0].Outputs[?OutputKey=='AutoScalingGroupName'].OutputValue" \
    --output text)

echo "======================================================================"
log_pass "INFRASTRUCTURE READY!"
echo "Load Balancer URL:     ${ALB_URL}"
echo "Auto Scaling Group:    ${ASG_NAME_OUT}"
echo "======================================================================"
