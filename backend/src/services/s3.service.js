const {
  S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand, DeleteObjectCommand,
} = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const { aws } = require('../config/env');
const ApiError = require('../utils/ApiError');

let client = null;
const URL_EXPIRES_SECONDS = 300; // presigned URLs are valid for 5 minutes

function getS3() {
  if (!aws.bucket || aws.bucket === 'your-healthcare-bucket') {
    throw new ApiError(503, 'File storage is not configured. Set AWS_S3_BUCKET in backend/.env');
  }
  if (!client) {
    client = new S3Client({
      region: aws.region,
      // With no keys, the SDK uses the IAM role (EC2 / ECS / Elastic Beanstalk) - best practice on AWS.
      ...(aws.accessKeyId && aws.secretAccessKey
        ? { credentials: { accessKeyId: aws.accessKeyId, secretAccessKey: aws.secretAccessKey } }
        : {}),
    });
  }
  return client;
}

/** URL the BROWSER uploads to directly - the file never passes through our server. */
const createUploadUrl = (key, contentType) =>
  getSignedUrl(getS3(), new PutObjectCommand({ Bucket: aws.bucket, Key: key, ContentType: contentType }), {
    expiresIn: URL_EXPIRES_SECONDS,
  });

/** Short-lived download link. The bucket itself stays fully private. */
const createDownloadUrl = (key, fileName) =>
  getSignedUrl(
    getS3(),
    new GetObjectCommand({
      Bucket: aws.bucket,
      Key: key,
      ResponseContentDisposition: `inline; filename="${fileName.replace(/["\\\r\n]/g, '_')}"`,
    }),
    { expiresIn: URL_EXPIRES_SECONDS }
  );

/** Returns object metadata, or null if the object does not exist. */
async function headObject(key) {
  try {
    return await getS3().send(new HeadObjectCommand({ Bucket: aws.bucket, Key: key }));
  } catch (err) {
    if (err.name === 'NotFound' || err.$metadata?.httpStatusCode === 404) return null;
    throw err;
  }
}

const deleteObject = (key) => getS3().send(new DeleteObjectCommand({ Bucket: aws.bucket, Key: key }));

module.exports = { getS3, createUploadUrl, createDownloadUrl, headObject, deleteObject, URL_EXPIRES_SECONDS };
