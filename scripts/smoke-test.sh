#!/usr/bin/env bash
# ==============================================================================
# Script Name: smoke-test.sh
# Description: Post-deployment smoke test suite verifying end-to-end ALB
#              and microservice health with automated rollback triggering.
# Compliance: set -euo pipefail, ShellCheck compliant
# Pipeline Stage: Stage 12 (Post-deployment verification)
# ==============================================================================

set -euo pipefail

# Configurable variables with defaults
TARGET_URL="${1:-${SMOKE_TEST_URL:-http://localhost}}"
MAX_RETRIES="${2:-${SMOKE_TEST_MAX_RETRIES:-12}}"
RETRY_INTERVAL="${3:-${SMOKE_TEST_INTERVAL:-10}}"
PREVIOUS_IMAGE_TAG="${PREVIOUS_IMAGE_TAG:-}"
AUTO_ROLLBACK="${AUTO_ROLLBACK:-true}"

echo "======================================================================"
echo "          DevSecOps Post-Deployment Smoke Test (Stage 12)             "
echo "======================================================================"
echo "Target URL:        ${TARGET_URL}"
echo "Max Retries:       ${MAX_RETRIES}"
echo "Retry Interval:    ${RETRY_INTERVAL}s"
echo "Auto Rollback:     ${AUTO_ROLLBACK}"
echo "Previous Tag:      ${PREVIOUS_IMAGE_TAG:-None specified}"
echo "Timestamp:         $(date -u +"%Y-%m-%d %H:%M:%SZ")"
echo "======================================================================"

# Color formatting helpers
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_pass() {
    echo -e "${GREEN}[PASS]${NC} $1"
}

log_warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

log_fail() {
    echo -e "${RED}[FAIL]${NC} $1"
}

# Function to execute automated rollback
trigger_rollback() {
    log_warn "Smoke test failed! Triggering automatic rollback procedure..."
    if [[ -f "./scripts/rollback.sh" ]]; then
        log_info "Executing ./scripts/rollback.sh with tag: ${PREVIOUS_IMAGE_TAG}"
        bash ./scripts/rollback.sh "${PREVIOUS_IMAGE_TAG}" || {
            log_fail "Automated rollback script encountered an error!"
            exit 1
        }
        log_pass "Rollback command dispatched successfully."
    else
        log_fail "Rollback script not found at ./scripts/rollback.sh"
    fi
}

# Wait for ALB and containers to be ready
wait_for_availability() {
    log_info "Verifying base target reachability at ${TARGET_URL}/health..."
    local attempt=1
    while (( attempt <= MAX_RETRIES )); do
        local http_code
        http_code=$(curl -s -o /dev/null -w "%{http_code}" --connect-timeout 5 --max-time 10 "${TARGET_URL}/health" || echo "000")
        
        if [[ "${http_code}" == "200" ]]; then
            log_pass "Target reached with HTTP 200 on attempt ${attempt}/${MAX_RETRIES}"
            return 0
        fi

        log_warn "Attempt ${attempt}/${MAX_RETRIES}: Received HTTP ${http_code}. Waiting ${RETRY_INTERVAL}s..."
        sleep "${RETRY_INTERVAL}"
        (( attempt++ ))
    done

    log_fail "Target failed to respond with HTTP 200 after ${MAX_RETRIES} attempts."
    return 1
}

# Test 1: Frontend root reachability
test_frontend_root() {
    log_info "Test 1: Checking Frontend Root (GET ${TARGET_URL}/)..."
    local http_code
    http_code=$(curl -s -o /dev/null -w "%{http_code}" --connect-timeout 5 --max-time 10 "${TARGET_URL}/" || echo "000")
    if [[ "${http_code}" == "200" ]]; then
        log_pass "Frontend root served successfully (HTTP 200)"
        return 0
    else
        log_fail "Frontend root check failed with HTTP ${http_code}"
        return 1
    fi
}

# Test 2: Backend health endpoint check
test_backend_health() {
    log_info "Test 2: Checking Backend Health (GET ${TARGET_URL}/health)..."
    local response
    response=$(curl -s --connect-timeout 5 --max-time 10 "${TARGET_URL}/health" || echo "")

    if [[ -z "${response}" ]]; then
        log_fail "Empty response from /health"
        return 1
    fi

    if echo "${response}" | grep -q '"status":"healthy"'; then
        log_pass "Backend health reported 'healthy': ${response}"
        return 0
    else
        log_fail "Backend health check failed. Response: ${response}"
        return 1
    fi
}

# Test 3: API Tasks retrieval check
test_api_tasks_get() {
    log_info "Test 3: Checking API Tasks Listing (GET ${TARGET_URL}/api/tasks)..."
    local http_code
    local response
    response=$(curl -s -w "\n%{http_code}" --connect-timeout 5 --max-time 10 "${TARGET_URL}/api/tasks" || echo -e "\n000")
    http_code=$(echo "${response}" | tail -n1)
    local body
    body=$(echo "${response}" | sed '$d')

    if [[ "${http_code}" == "200" ]] && echo "${body}" | grep -q '"success":true'; then
        log_pass "API tasks endpoint functioning properly (HTTP 200)"
        return 0
    else
        log_fail "API tasks listing failed (HTTP ${http_code})"
        return 1
    fi
}

# Test 4: End-to-end API Mutation (Create & Delete test task)
test_api_crud_flow() {
    log_info "Test 4: Running End-to-End API Mutation Lifecycle..."
    local timestamp
    timestamp=$(date +%s)
    local test_payload="{\"title\":\"Smoke Test Probe ${timestamp}\",\"description\":\"Automated pipeline verification\",\"priority\":\"low\",\"status\":\"todo\"}"
    
    local create_response
    create_response=$(curl -s -w "\n%{http_code}" -X POST \
        -H "Content-Type: application/json" \
        -d "${test_payload}" \
        --connect-timeout 5 --max-time 10 "${TARGET_URL}/api/tasks" || echo -e "\n000")

    local create_status
    create_status=$(echo "${create_response}" | tail -n1)
    local create_body
    create_body=$(echo "${create_response}" | sed '$d')

    if [[ "${create_status}" != "201" ]]; then
        log_fail "Task creation probe failed with HTTP ${create_status}. Body: ${create_body}"
        return 1
    fi

    # Extract created task ID using grep/sed
    local task_id
    task_id=$(echo "${create_body}" | grep -o '"id":[0-9]*' | head -n1 | cut -d: -f2)

    if [[ -z "${task_id}" ]]; then
        log_fail "Could not extract task ID from creation response: ${create_body}"
        return 1
    fi

    log_pass "Test task created successfully with ID: ${task_id}"

    # Clean up test probe
    local delete_status
    delete_status=$(curl -s -o /dev/null -w "%{http_code}" -X DELETE \
        --connect-timeout 5 --max-time 10 "${TARGET_URL}/api/tasks/${task_id}" || echo "000")

    if [[ "${delete_status}" == "200" ]]; then
        log_pass "Test probe task ID ${task_id} deleted successfully (HTTP 200)"
        return 0
    else
        log_warn "Task cleanup returned HTTP ${delete_status}, but creation passed."
        return 0
    fi
}

# Main execution routine
main() {
    local exit_code=0

    if ! wait_for_availability; then
        exit_code=1
    elif ! test_frontend_root; then
        exit_code=1
    elif ! test_backend_health; then
        exit_code=1
    elif ! test_api_tasks_get; then
        exit_code=1
    elif ! test_api_crud_flow; then
        exit_code=1
    fi

    if (( exit_code != 0 )); then
        log_fail "Post-deployment smoke test FAILED!"
        if [[ "${AUTO_ROLLBACK}" == "true" ]]; then
            trigger_rollback
        fi
        exit 1
    fi

    echo "======================================================================"
    log_pass "ALL SMOKE TESTS PASSED! Deployment verified healthy."
    echo "======================================================================"
    exit 0
}

main "$@"
