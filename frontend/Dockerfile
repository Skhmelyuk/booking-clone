FROM node:22-alpine AS build
WORKDIR /client
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG VITE_GOOGLE_CLIENT_ID=""
ARG VITE_PAYMENT_PROVIDER=mock
ARG VITE_STRIPE_PUBLIC_KEY=""
RUN npm run build
FROM nginx:alpine
COPY --from=build /client/dist /usr/share/nginx/html
