# 串物研究所 · PocketBase 后端
# 构建时下载对应架构的 PocketBase 二进制，挂上 pb_migrations / pb_hooks。
FROM alpine:3.20
ARG PB_VERSION=0.39.4
ARG TARGETARCH=amd64
RUN apk add --no-cache ca-certificates unzip wget

WORKDIR /pb
ADD https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}/pocketbase_${PB_VERSION}_linux_${TARGETARCH}.zip /tmp/pb.zip
RUN unzip /tmp/pb.zip -d /pb && rm /tmp/pb.zip && chmod +x /pb/pocketbase

# 数据模型/种子（迁移）与微信胶水（hooks）随镜像分发；首次启动自动建表+播种
COPY pb_migrations /pb/pb_migrations
COPY pb_hooks /pb/pb_hooks

EXPOSE 8090
# pb_data 用 volume 持久化；WX_APPID/WX_SECRET 可选（见 pb_hooks/wechat.pb.js）
CMD ["/pb/pocketbase", "serve", "--http=0.0.0.0:8090"]
