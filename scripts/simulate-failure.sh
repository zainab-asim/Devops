#!/usr/bin/env bash
# ==============================================================================
# Script Name: simulate-failure.sh
# Description: Deliberate failure injection tool for Requirement 9:
#              Observability, CloudWatch Alarm trigger, and Incident Verification.
# Compliance: set -euo pipefail, ShellCheck compliant
# ==============================================================================

set -euo pipefail

SCENARIO="${1:-help}"
AWS_REGION="${AWS_REGION:-us-east-1}"
ASG_NAME="${ASG_NAME:-devsecops-asg}"

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

log_info() { echo -e "${BLUE}[INFO]${NC} $1"; }
log_pass() { echo -e "${GREEN}[PASS]${NC} $1"; }
log_warn() { echo -e "${YELLOW}[WARN]${NC} $1"; }
log_fail() { echo -e "${RED}[FAIL]${NC} $1"; }

case "${SCENARIO}" in
    terminate-instance)
        log_info "Injecting Failure: Terminating one EC2 instance from ASG '${ASG_NAME}'..."
        if command -v aws >/dev/null 2>&1; then
            TARGET_INSTANCE=$(aws autoscaling describe-auto-scaling-groups \
                --auto-scaling-group-names "${ASG_NAME}" \
                --region "${AWS_REGION}" \
                --query 'AutoScalingGroups[0].Instances[0].InstanceId' \
                --output text)

            if [[ -n "${TARGET_INSTANCE}" && "${TARGET_INSTANCE}" != "None" ]]; then
                log_warn "Terminating instance ${TARGET_INSTANCE} to test failure recovery and ALB health re-routing..."
                aws ec2 terminate-instances --instance-ids "${TARGET_INSTANCE}" --region "${AWS_REGION}"
                log_pass "Instance termination requested. Observe ALB failover and ASG automatic replacement."
            else
                log_fail "No active instance found in ASG ${ASG_NAME}"
            fi
        else
            log_warn "AWS CLI not detected. Simulating instance termination."
        fi
        ;;

    kill-backend)
        log_warn "Injecting Failure: Stopping backend container to trigger 5XX / Unhealthy Target Alarm..."
        if command -v docker >/dev/null 2>&1; then
            docker stop devsecops-backend || log_warn "Container devsecops-backend not running locally."
            log_pass "Backend stopped. CloudWatch Alarm for UnhealthyHostCount will trigger within evaluation period."
        fi
        ;;

    exhaust-cpu)
        log_warn "Injecting Failure: Triggering 100% CPU stress to test ASG Scale-Out target tracking..."
        if command -v docker >/dev/null 2>&1; then
            docker run --rm -d --name cpu-stress progrium/stress --cpu 4 --timeout 180s || {
                log_info "Starting lightweight stress loop..."
                python3 -c "import time; [sum(i*i for i in range(1000000)) for _ in range(100)]" &
            }
            log_pass "CPU load generated. CloudWatch High CPU Alarm and ASG Scale-out policy active."
        fi
        ;;

    *)
        echo "Usage: $0 [terminate-instance | kill-backend | exhaust-cpu]"
        echo ""
        echo "Scenarios:"
        echo "  terminate-instance : Terminates an active ASG instance to prove Multi-AZ HA self-healing."
        echo "  kill-backend       : Stops backend container to trigger ALB Unhealthy Host Alarm & SNS."
        echo "  exhaust-cpu        : Induces CPU load to trigger CloudWatch Alarm and ASG Scale-Out."
        exit 0
        ;;
esac
