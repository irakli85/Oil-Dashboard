import { randomUUID } from 'node:crypto'
import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { createPresignedPost } from '@aws-sdk/s3-presigned-post'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { maxDocumentSize } from '../src/data/documents.js'

export function createDocumentStorage() {
  const { NEON_STORAGE_ENDPOINT: endpoint, NEON_STORAGE_BUCKET: bucket, NEON_STORAGE_REGION: region,
    NEON_STORAGE_ACCESS_KEY_ID: accessKeyId, NEON_STORAGE_SECRET_ACCESS_KEY: secretAccessKey } = process.env
  if (!endpoint || !bucket || !region || !accessKeyId || !secretAccessKey) {
    throw Object.assign(new Error('დოკუმენტების საცავი არ არის კონფიგურირებული'), { code: 'STORAGE_NOT_CONFIGURED' })
  }
  const client = new S3Client({
    endpoint, region, forcePathStyle: true, credentials: { accessKeyId, secretAccessKey },
    requestChecksumCalculation: 'WHEN_REQUIRED', responseChecksumValidation: 'WHEN_REQUIRED',
  })
  const activeKey = (id) => `documents/${id}.pdf`
  const stageKey = (id, uploadId) => `staging/${id}/${uploadId}.pdf`

  return {
    async metadata(id) {
      const response = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: activeKey(id) }))
      const updatedAt = response.Metadata?.['updated-at']
      if (!updatedAt || !Number.isFinite(Date.parse(updatedAt))) throw new Error('Document update date is missing or invalid')
      return { id, updatedAt }
    },
    async downloadUrl(id) {
      return getSignedUrl(client, new GetObjectCommand({
        Bucket: bucket, Key: activeKey(id), ResponseContentDisposition: `attachment; filename="${id}.pdf"`,
      }), { expiresIn: 60 })
    },
    async begin(id) {
      const uploadId = randomUUID()
      const post = await createPresignedPost(client, {
        Bucket: bucket, Key: stageKey(id, uploadId), Expires: 600,
        Fields: { 'Content-Type': 'application/pdf' },
        Conditions: [['content-length-range', 1, maxDocumentSize], { 'Content-Type': 'application/pdf' }],
      })
      return { uploadId, ...post }
    },
    async readStage(id, uploadId) {
      const Key = stageKey(id, uploadId)
      const head = await client.send(new HeadObjectCommand({ Bucket: bucket, Key }))
      if (!head.ContentLength || head.ContentLength > maxDocumentSize) {
        throw Object.assign(new Error('ფაილის ზომა დაუშვებელია'), { code: 'INVALID_INPUT' })
      }
      const response = await client.send(new GetObjectCommand({ Bucket: bucket, Key, IfMatch: head.ETag }))
      const chunks = []
      let size = 0
      for await (const chunk of response.Body) {
        size += chunk.length
        if (size > maxDocumentSize) throw Object.assign(new Error('ფაილის ზომა დაუშვებელია'), { code: 'INVALID_INPUT' })
        chunks.push(chunk)
      }
      if (size !== head.ContentLength) throw new Error('Uploaded document size changed while reading')
      return Buffer.concat(chunks, size)
    },
    async publish(id, bytes, updatedAt) {
      await client.send(new PutObjectCommand({
        Bucket: bucket, Key: activeKey(id), Body: bytes, ContentType: 'application/pdf',
        CacheControl: 'no-store', Metadata: { 'updated-at': updatedAt },
      }))
    },
    async removeStage(id, uploadId) {
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: stageKey(id, uploadId) }))
    },
    async cleanStaleStages() {
      let continuationToken
      do {
        const page = await client.send(new ListObjectsV2Command({
          Bucket: bucket, Prefix: 'staging/', ContinuationToken: continuationToken,
        }))
        for (const object of page.Contents || []) {
          if (object.Key && object.LastModified && Date.now() - object.LastModified.getTime() > 60 * 60 * 1000) {
            await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: object.Key }))
          }
        }
        continuationToken = page.IsTruncated ? page.NextContinuationToken : undefined
      } while (continuationToken)
    },
    async seed(id, bytes, updatedAt) {
      try {
        await client.send(new HeadObjectCommand({ Bucket: bucket, Key: activeKey(id) }))
        return false
      } catch (error) {
        if (error.$metadata?.httpStatusCode !== 404 && error.name !== 'NotFound' && error.name !== 'NoSuchKey') throw error
      }
      await this.publish(id, bytes, updatedAt)
      return true
    },
  }
}
