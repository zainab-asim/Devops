#!/usr/bin/env bash
set -euo pipefail

IMAGE_TAG="${1:?An image tag is required}"
AWS_REGION="${AWS_REGION:-ap-southeast-2}"
ASG_NAME="${ASG_NAME:-devsecops-asg}"

if [[ "$IMAGE_TAG" == "latest" ]]; then
    echo "An immutable image tag is required."
    exit 1
fi

echo "Deploying CloudPulse version: $IMAGE_TAG"
echo "Region: $AWS_REGION"
echo "Auto Scaling Group: $ASG_NAME"

aws ssm put-parameter \
    --name "/devsecops/app/current_version" \
    --type String \
    --value "$IMAGE_TAG" \
    --overwrite \
    --region "$AWS_REGION"

REFRESH_ID=$(aws autoscaling start-instance-refresh \
    --auto-scaling-group-name "$ASG_NAME" \
    --region "$AWS_REGION" \
    --preferences '{"MinHealthyPercentage":100,"MaxHealthyPercentage":150,"InstanceWarmup":60,"SkipMatching":false}' \
    --query InstanceRefreshId \
    --output text)

echo "Instance refresh started: $REFRESH_ID"

DEADLINE=$((SECONDS + 1800))

while (( SECONDS < DEADLINE )); do
    STATUS=$(aws autoscaling describe-instance-refreshes \
        --auto-scaling-group-name "$ASG_NAME" \
        --instance-refresh-ids "$REFRESH_ID" \
        --region "$AWS_REGION" \
        --query 'InstanceRefreshes[0].Status' \
        --output text)

    echo "Refresh status: $STATUS"

    case "$STATUS" in
        Successful)
            echo "Rolling deployment completed: $IMAGE_TAG"
            exit 0
            ;;
        Failed|Cancelled|RollbackFailed|RollbackSuccessful)
            echo "Deployment did not succeed: $STATUS" >&2
            exit 1
            ;;
    esac

    sleep 15
done

echo "Deployment timed out." >&2
exit 1
