#!/bin/bash
echo -e "\033[1;36m🚀 Starting Cloud-Native Task Orchestration Platform...\033[0m"
echo "This will build and start all containers including worker agents and both frontends."

docker compose --profile single-cell up -d --build

echo ""
echo -e "\033[1;32m✅ Platform Started Successfully!\033[0m"
echo "─────────────────────────────────────────────────────────────"
echo -e "🌐 E-Commerce Frontend:        \033[4;34mhttp://localhost:5174\033[0m"
echo -e "🌐 Operations Command Center:  \033[4;34mhttp://localhost:5173\033[0m"
echo -e "⚙️  E-Commerce Backend:        \033[4;34mhttp://localhost:3001\033[0m"
echo -e "⚙️  Control Plane API:         \033[4;34mhttp://localhost:8081\033[0m"
echo -e "🔐 Keycloak Admin Console:     \033[4;34mhttp://localhost:8080\033[0m"
echo -e "📦 MinIO Object Storage:       \033[4;34mhttp://localhost:9001\033[0m (minioadmin/minioadmin)"
echo -e "🐰 RabbitMQ Management:        \033[4;34mhttp://localhost:15672\033[0m (guest/guest)"
echo "─────────────────────────────────────────────────────────────"
echo ""
echo "To view real-time operations, navigate to:"
echo -e "\033[1;33mhttp://localhost:5173/operations/command-center\033[0m"
echo ""
