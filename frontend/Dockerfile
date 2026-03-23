FROM node:20-alpine AS builder
ARG VITE_AZURE_CLIENT_ID=a280ba60-8246-4ade-bee0-279556966adf
ARG VITE_AZURE_TENANT_ID=03d7d42f-3c61-4d6d-a8bd-393098428b4c
ENV VITE_AZURE_CLIENT_ID=$VITE_AZURE_CLIENT_ID
ENV VITE_AZURE_TENANT_ID=$VITE_AZURE_TENANT_ID
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx-frontend.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
