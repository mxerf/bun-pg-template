FROM postgres:16-alpine

RUN apk add --no-cache aws-cli bash

COPY . /backup/
RUN chmod +x /backup/*.sh /backup/storage/*.sh

ENTRYPOINT ["/backup/cron-entrypoint.sh"]
