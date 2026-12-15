#!/usr/bin/env bash
set -e

echo "Starting Cloud-Native Task Orchestration Platform..."
echo "This will build and start all containers including worker agents and both frontends."

docker compose --profile single-cell up -d --build

echo ""
echo "Platform Started Successfully!"
echo "-------------------------------------------------------------"
echo "E-Commerce Frontend:        http://localhost:5174"
echo "Operations Command Center:  http://localhost:5173"
echo "E-Commerce Backend:         http://localhost:3001"
echo "Control Plane API:          http://localhost:8081"
echo "Keycloak Admin Console:     http://localhost:8180 (admin/admin)"
echo "MinIO Object Storage:       http://localhost:9001 (minioadmin/minioadmin)"
echo "RabbitMQ Management:        http://localhost:15672 (guest/guest)"
echo "-------------------------------------------------------------"
echo ""
echo "To view real-time operations, navigate to:"
echo "http://localhost:5173/operations/command-center"
echo ""
