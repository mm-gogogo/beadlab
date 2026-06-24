# 串物研究所 · Next 前端(:41338,经 next.config rewrites 代理到 PocketBase)
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
# PB_URL 在运行时由 next.config rewrites 读取，指向 PocketBase（compose 内部地址）
ENV PB_URL=http://beadlab-pb:8090
COPY --from=build /app ./
EXPOSE 41338
CMD ["npm", "run", "start"]
