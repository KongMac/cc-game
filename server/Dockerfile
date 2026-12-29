FROM node:22-slim

WORKDIR /app
COPY index.mjs ./

ENV NODE_ENV=production
ENV PORT=8787
ENV DATA_DIR=/data

VOLUME ["/data"]
EXPOSE 8787

CMD ["node", "index.mjs"]
