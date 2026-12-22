"""Bootstrap a dedicated, local S3-compatible demo store."""

import json
import os
import time
import boto3
from botocore.exceptions import ClientError, EndpointConnectionError


def setup():
    bucket = os.environ["S3_BUCKET"]
    s3 = boto3.client(
        "s3",
        endpoint_url=os.environ["S3_ENDPOINT"],
        region_name="us-east-1",
        aws_access_key_id=os.environ["S3_ACCESS_KEY"],
        aws_secret_access_key=os.environ["S3_SECRET_KEY"],
    )
    for attempt in range(30):
        try:
            if not any(x["Name"] == bucket for x in s3.list_buckets()["Buckets"]):
                s3.create_bucket(Bucket=bucket)
            s3.put_bucket_policy(
                Bucket=bucket,
                Policy=json.dumps(
                    {
                        "Version": "2012-10-17",
                        "Statement": [
                            {
                                "Effect": "Allow",
                                "Principal": {"AWS": ["*"]},
                                "Action": ["s3:GetObject"],
                                "Resource": [f"arn:aws:s3:::{bucket}/media/*"],
                            }
                        ],
                    }
                ),
            )
            return
        except (EndpointConnectionError, ClientError):
            if attempt == 29:
                raise
            time.sleep(2)


if __name__ == "__main__":
    setup()
