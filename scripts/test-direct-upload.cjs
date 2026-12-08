// Direct uploads must work whether the API routes them to S3 or Azure Blob.
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const ts = require('typescript');
const Module = require('module');

const file = path.join(__dirname, '..', 'src', 'util', 'DirectUpload.ts');
const out = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019, esModuleInterop: true },
}).outputText;
const m = new Module(file);
m.paths = Module._nodeModulePaths(path.dirname(file));
m._compile(out, file);
const D = m.exports;

// Capabilities are always declared, and caller-provided ones are kept.
assert.deepStrictEqual(D.withUploadCapabilities({ a: 1 }), { a: 1, capabilities: ['upload_headers', 'azure_block'] });
assert.deepStrictEqual(D.withUploadCapabilities({ capabilities: ['x'] }).capabilities, ['x', 'upload_headers', 'azure_block']);
assert.deepStrictEqual(D.withUploadCapabilities().capabilities, ['upload_headers', 'azure_block']);

// Headers: exactly upload_headers; Content-Type only for older APIs.
assert.deepStrictEqual(D.directUploadHeaders({ upload_headers: { 'x-ms-blob-type': 'BlockBlob', 'Content-Type': 'video/mp4' } }, 'image/png'), { 'x-ms-blob-type': 'BlockBlob', 'Content-Type': 'video/mp4' });
assert.deepStrictEqual(D.directUploadHeaders({ upload_url: 'u' }, 'application/zip'), { 'Content-Type': 'application/zip' });
assert.deepStrictEqual(D.directUploadHeaders(null), {});

// Provider detection.
assert.strictEqual(D.isAzureMultipart({ provider: 'azure' }), true);
assert.strictEqual(D.isAzureMultipart({ upload_id: 'azblk_01H' }), true);
assert.strictEqual(D.isAzureMultipart({ provider: 's3', upload_id: 'abc' }), false);
assert.strictEqual(D.isAzureMultipart(undefined), false);

const MB = 1024 * 1024;
// S3 unchanged: preferred size kept, 10,000 part cap.
assert.deepStrictEqual(D.planMultipartUpload(100 * MB, 25 * MB, { provider: 's3', upload_id: 'x' }), { chunkSize: 25 * MB, totalParts: 4, maxParts: 10000 });
assert.strictEqual(D.planMultipartUpload(10001 * MB, MB, { provider: 's3' }).totalParts <= 10000, true);
// Azure: chunk shrinks to max_part_size_bytes, part count capped at max_parts.
assert.deepStrictEqual(D.planMultipartUpload(100 * MB, 25 * MB, { provider: 'azure', max_part_size_bytes: 10 * MB, max_parts: 50000 }), { chunkSize: 10 * MB, totalParts: 10, maxParts: 50000 });
const big = D.planMultipartUpload(60000 * MB, MB, { provider: 'azure', max_part_size_bytes: 100 * MB, max_parts: 50000 });
assert.ok(big.totalParts <= 50000 && big.chunkSize <= 100 * MB);
assert.throws(() => D.planMultipartUpload(10 * MB, MB, { provider: 'azure', max_part_size_bytes: MB, max_parts: 5 }));

// Complete payloads: Azure part numbers only, S3 with ETags, both ascending.
assert.deepStrictEqual(D.multipartCompleteParts([{ PartNumber: 2 }, { PartNumber: 1 }], { upload_id: 'azblk_1' }), [{ PartNumber: 1 }, { PartNumber: 2 }]);
assert.deepStrictEqual(D.multipartCompleteParts([{ PartNumber: 2, ETag: '"b"' }, { PartNumber: 1, ETag: '"a"' }], { provider: 's3' }), [{ PartNumber: 1, ETag: '"a"' }, { PartNumber: 2, ETag: '"b"' }]);

// API methods declare the capabilities.
const media = fs.readFileSync('src/api/Media.ts', 'utf8');
const titles = fs.readFileSync('src/api/Titles.ts', 'utf8');
const index = fs.readFileSync('src/index.ts', 'utf8');
assert(/getPresignedUrl, withUploadCapabilities\(/.test(media), 'Media.getPresignedUrl must send capabilities');
assert(/getDeploymentUploadUrl, withUploadCapabilities\(/.test(titles), 'Titles.getDeploymentUploadUrl must send capabilities');
assert(/initiateMultipartUpload, withUploadCapabilities\(/.test(titles), 'Titles.initiateMultipartUpload must send capabilities');
assert(index.includes('DirectUpload : DirectUpload'), 'Glitch.util.DirectUpload is not exported');

console.log('Direct upload SDK tests passed.');
