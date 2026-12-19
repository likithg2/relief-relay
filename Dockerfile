FROM node:24-bookworm-slim
WORKDIR /app
COPY server.js ledger.js core.js access.js shared.js index.html style.css app.js ./
USER node
EXPOSE 8080
CMD ["node","shared.js"]
