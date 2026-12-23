FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts && mkdir /data && chown node:node /data
COPY --chown=node:node index.html directory.json server.js ./
COPY --chown=node:node assets/ assets/
COPY --chown=node:node cjstudents/ cjstudents/
COPY --chown=node:node adowa/ adowa/
COPY --chown=node:node tkc/ tkc/
COPY --chown=node:node umojaresidence/ umojaresidence/
COPY --chown=node:node billiongroup/ billiongroup/
ENV DATA_DIR=/data HOST=0.0.0.0 PORT=3000
VOLUME ["/data"]
USER node
EXPOSE 3000
CMD ["node","server.js"]
