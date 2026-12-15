FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm install --legacy-peer-deps
COPY . .

ARG VITE_API_BASE_URL=http://localhost:8081/api/v1
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL

ARG VITE_KEYCLOAK_URL=http://localhost:8180
ENV VITE_KEYCLOAK_URL=$VITE_KEYCLOAK_URL

ARG VITE_PLATFORM_TENANT_ID=11111111-1111-1111-1111-111111111111
ENV VITE_PLATFORM_TENANT_ID=$VITE_PLATFORM_TENANT_ID

ARG VITE_PLATFORM_NAMESPACE_ID=44444444-4444-4444-4444-444444444444
ENV VITE_PLATFORM_NAMESPACE_ID=$VITE_PLATFORM_NAMESPACE_ID

RUN npx vite build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
# SPA routing config
RUN echo 'server { listen 80; location / { root /usr/share/nginx/html; index index.html index.htm; try_files $uri $uri/ /index.html =404; } }' > /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
