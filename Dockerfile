# Production image: static build served by nginx, /api proxied to the ResolveIQ FastAPI backend.
#   docker build -t resolveiq-frontend .
#   docker run -p 8080:8080 -e API_UPSTREAM=http://host.docker.internal:8000 resolveiq-frontend
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:1.27-alpine
ENV API_UPSTREAM=http://resolveiq-api:8000
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
