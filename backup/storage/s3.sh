#!/bin/bash

s3_cmd() {
  local args=("$@")

  if [ -n "${S3_ENDPOINT:-}" ]; then
    aws --endpoint-url "${S3_ENDPOINT}" "${args[@]}"
  else
    aws "${args[@]}"
  fi
}

s3_upload() {
  local tmpfile="$1"
  local filename="$2"
  local prefix="${S3_PREFIX:-backups/}"
  local dest="s3://${S3_BUCKET}/${prefix}${filename}"

  export AWS_ACCESS_KEY_ID="${S3_ACCESS_KEY}"
  export AWS_SECRET_ACCESS_KEY="${S3_SECRET_KEY}"
  export AWS_DEFAULT_REGION="${S3_REGION:-us-east-1}"

  s3_cmd s3 cp "${tmpfile}" "${dest}"
  echo "[s3] Uploaded to ${dest}"
}

s3_rotate() {
  local days="${BACKUP_RETENTION_DAYS:-7}"
  local prefix="${S3_PREFIX:-backups/}"
  local cutoff_date
  cutoff_date=$(date -d "-${days} days" +%Y-%m-%d 2>/dev/null || date -v-"${days}"d +%Y-%m-%d)

  export AWS_ACCESS_KEY_ID="${S3_ACCESS_KEY}"
  export AWS_SECRET_ACCESS_KEY="${S3_SECRET_KEY}"
  export AWS_DEFAULT_REGION="${S3_REGION:-us-east-1}"

  local listing
  listing=$(s3_cmd s3 ls "s3://${S3_BUCKET}/${prefix}")

  while read -r line; do
    local file_date file_name
    file_date=$(echo "$line" | awk '{print $1}')
    file_name=$(echo "$line" | awk '{print $4}')

    if [ -z "$file_name" ]; then continue; fi

    if [[ "$file_date" < "$cutoff_date" ]]; then
      s3_cmd s3 rm "s3://${S3_BUCKET}/${prefix}${file_name}"
      echo "[s3] Rotated: ${file_name}"
    fi
  done <<< "$listing"
}
